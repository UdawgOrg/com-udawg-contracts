// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {ReentrancyGuard} from "@openzeppelin/tron-contracts/utils/ReentrancyGuard.sol";
import {IUdawgV2} from "./interfaces/IUdawgV2.sol";
import {IStakedSupply} from "./interfaces/IStakedSupply.sol";
import {ITronStakeV2} from "./interfaces/ITronStakeV2.sol";

/// @title TronStakeV2
/// @notice Holds the TRX reserve: buy, sell, the deploy-time opening mint, energy rental, and every
/// Stake 2.0 call. It is the only contract that touches native TRX and the only caller of the
/// Stake 2.0 builtins. Energy only (resource type 1). TRX is never burnt and never paid out except
/// by sell(). UDAWG is burnt, or never minted, to push the price up.
contract TronStakeV2 is ITronStakeV2, ReentrancyGuard {
  struct Slot {
    uint256 amount;
    uint64 readyAt;
  }

  struct Rental {
    address receiver;
    uint256 amount;
    uint64 endsAt;
  }

  uint256 public constant ENERGY = 1;
  uint256 public constant SUN_PER_TRX = 1_000_000;
  uint256 public constant BPS = 10_000;
  uint256 public constant PRICE_UNIT = 1e18;
  uint256 public constant BATCH_INTERVAL = 12 hours;
  /// @dev java-tron allows 32 pending unfreezes per account. Two stay spare.
  uint256 public constant MAX_SLOTS = 30;
  uint256 public constant UNFREEZE_WAIT = 14 days;
  uint256 public constant MAX_RENT_DAYS = 14;
  uint16 public constant MIN_NEVER_MINT_BPS = 1_000;
  uint16 public constant MAX_BOUNTY_BPS = 200;

  IUdawgV2 public immutable token;
  IStakedSupply public immutable locker;
  address public immutable timelock;
  address public immutable deployer;

  bool public opened;
  uint16 public liquidFloorBps = 2_000;
  uint16 public neverMintBps = 2_000;
  uint16 public bountyBps = 100;
  uint256 public bountyCapSun = 10 * SUN_PER_TRX;
  uint256 public rentBpsPerDay;

  uint256 public frozen;
  uint256 public delegated;
  uint256 public unfreezing;
  uint256 public bountyAccrued;
  uint64 public lastBatch;

  mapping(uint256 index => Slot) public slots;
  uint256 public slotHead;
  uint256 public slotTail;

  mapping(uint256 id => Rental) public rentals;
  uint256 public nextRentalId;

  modifier onlyTimelock() {
    if (msg.sender != timelock) revert NotTimelock(msg.sender);
    _;
  }

  modifier whenOpened() {
    if (!opened) revert NotOpened();
    _;
  }

  constructor(IUdawgV2 token_, IStakedSupply locker_, address timelock_, uint256 rentBpsPerDay_) {
    if (
      address(token_) == address(0) || address(locker_) == address(0) || timelock_ == address(0)
    ) {
      revert ZeroAddress();
    }
    if (rentBpsPerDay_ == 0) revert ZeroAmount();
    token = token_;
    locker = locker_;
    timelock = timelock_;
    deployer = msg.sender;
    rentBpsPerDay = rentBpsPerDay_;
  }

  // ---------------------------------------------------------------- Proof of Reserve views

  function reserve() public view returns (uint256) {
    return address(this).balance + frozen + unfreezing;
  }

  function liquid() public view returns (uint256) {
    return address(this).balance;
  }

  function price() external view returns (uint256) {
    uint256 supply = token.totalSupply();
    if (supply == 0) return 0;
    return (reserve() * PRICE_UNIT) / supply;
  }

  function quoteBuy(
    uint256 trxSun
  ) external view whenOpened returns (uint256 tokensOut, uint256 tax) {
    return _quoteBuy(trxSun, reserve());
  }

  function quoteSell(
    uint256 amount
  ) external view whenOpened returns (uint256 trxOut, uint256 tax) {
    return _quoteSell(amount);
  }

  function freezeTarget() public view returns (uint256) {
    uint256 supply = token.totalSupply();
    if (supply == 0) return 0;
    uint256 valueSun = (locker.stakedSupply() * reserve()) / supply;
    return _wholeTrx(valueSun);
  }

  function slotsUsed() public view returns (uint256) {
    return slotTail - slotHead;
  }

  function rentCost(uint256 amountSun, uint256 days_) public view returns (uint256) {
    return (amountSun * rentBpsPerDay * days_) / BPS;
  }

  // ---------------------------------------------------------------- trading

  /// @notice The 0.1% tax applies to the opening mint like any other mint. At that moment the
  /// deployer is the only holder, so the tax lands in the deployer's own reward balance.
  function open(uint256 openingMint) external payable nonReentrant {
    if (msg.sender != deployer) revert NotDeployer(msg.sender);
    if (opened) revert AlreadyOpened();
    if (msg.value == 0 || openingMint == 0) revert ZeroAmount();
    opened = true;
    uint256 tax = _tax(openingMint);
    emit Opened(msg.sender, msg.value, openingMint, tax);
    token.mint(msg.sender, openingMint - tax);
    _mintTax(tax);
  }

  function buy(
    uint256 minOut
  ) external payable nonReentrant whenOpened returns (uint256 tokensOut) {
    if (msg.value == 0) revert ZeroAmount();
    uint256 tax;
    (tokensOut, tax) = _quoteBuy(msg.value, reserve() - msg.value);
    if (tokensOut == 0) revert ZeroAmount();
    if (tokensOut < minOut) revert Slippage(tokensOut, minOut);
    emit Bought(msg.sender, msg.value, tokensOut, tax);
    token.mint(msg.sender, tokensOut);
    _mintTax(tax);
  }

  /// @notice Pays from liquid TRX only. The liquid floor limits freezing, so sells keep a buffer.
  function sell(
    uint256 amount,
    uint256 minTrxOut
  ) external nonReentrant whenOpened returns (uint256 trxOut) {
    if (amount == 0) revert ZeroAmount();
    uint256 tax;
    (trxOut, tax) = _quoteSell(amount);
    if (trxOut == 0) revert ZeroAmount();
    if (trxOut < minTrxOut) revert Slippage(trxOut, minTrxOut);
    uint256 cash = address(this).balance;
    if (trxOut > cash) revert Liquid(trxOut, cash);
    emit Sold(msg.sender, amount, trxOut, tax);
    token.burn(msg.sender, amount);
    _mintTax(tax);
    (bool ok, ) = payable(msg.sender).call{value: trxOut}("");
    if (!ok) revert TransferFailed();
  }

  // ---------------------------------------------------------------- rental

  /// @notice Paid energy delegation. The TRX paid stays in the reserve. At this moment it is priced
  /// at reserve / supply: the stakers' share is minted to the locker, the rest is never minted.
  function rent(
    address receiver,
    uint256 amountSun,
    uint256 days_
  ) external payable nonReentrant whenOpened returns (uint256 id) {
    if (receiver == address(0) || receiver == address(this)) revert InvalidReceiver(receiver);
    if (amountSun < SUN_PER_TRX || amountSun % SUN_PER_TRX != 0)
      revert InvalidRentAmount(amountSun);
    if (days_ == 0 || days_ > MAX_RENT_DAYS) revert InvalidRentDays(days_);
    uint256 cost = rentCost(amountSun, days_);
    if (cost == 0 || msg.value != cost) revert RentPayment(msg.value, cost);
    uint256 available = frozen - delegated;
    if (amountSun > available) revert NotEnoughFrozen(available, amountSun);

    delegated += amountSun;
    id = nextRentalId++;
    uint64 endsAt = uint64(_now() + days_ * 1 days);
    rentals[id] = Rental({receiver: receiver, amount: amountSun, endsAt: endsAt});
    emit Rented(id, receiver, amountSun, endsAt, msg.value);
    _creditRental(msg.value);
    payable(receiver).delegateResource(amountSun, ENERGY);
  }

  function endRental(uint256 id) external nonReentrant {
    Rental memory r = rentals[id];
    if (r.amount == 0) revert UnknownRental(id);
    if (_now() < r.endsAt) revert RentalActive(r.endsAt);
    delete rentals[id];
    delegated -= r.amount;
    emit RentalEnded(id, r.receiver, r.amount);
    payable(r.receiver).unDelegateResource(r.amount, ENERGY);
  }

  // ---------------------------------------------------------------- 12-hour batch

  function batch() external nonReentrant whenOpened {
    uint256 nowTs = _now();
    uint64 last = lastBatch;
    if (last != 0 && nowTs < last + BATCH_INTERVAL)
      revert BatchTooSoon(uint64(last + BATCH_INTERVAL));
    lastBatch = uint64(nowTs);

    // 1. Withdraw what the network says has expired. The chain is the source of truth, so a
    //    change to the network's unfreeze period cannot desync the slot queue.
    uint256 withdrawn;
    if (slotsUsed() > 0 && address(this).expireUnfreezeBalanceV2(block.timestamp) > 0) {
      uint256 before = address(this).balance;
      withdrawexpireunfreeze();
      withdrawn = address(this).balance - before;
      _retire(withdrawn);
    }

    // 2. Freeze toward the target within the liquid floor, or queue one unfreeze slot.
    uint256 target = freezeTarget();
    uint256 froze;
    uint256 unfroze;
    if (target > frozen) {
      uint256 floorSun = (reserve() * liquidFloorBps) / BPS;
      uint256 cash = address(this).balance;
      uint256 spare = cash > floorSun ? cash - floorSun : 0;
      froze = _wholeTrx(_min(target - frozen, spare));
      if (froze > 0) {
        frozen += froze;
        freezebalancev2(froze, ENERGY);
      }
    } else if (frozen > target && slotsUsed() < MAX_SLOTS) {
      unfroze = _wholeTrx(_min(frozen - target, frozen - delegated));
      if (unfroze > 0) {
        frozen -= unfroze;
        unfreezing += unfroze;
        slots[slotTail++] = Slot({amount: unfroze, readyAt: uint64(nowTs + UNFREEZE_WAIT)});
        // unfreezebalancev2 also sweeps any expired unfreeze into the balance.
        uint256 before = address(this).balance;
        unfreezebalancev2(unfroze, ENERGY);
        uint256 swept = address(this).balance - before;
        if (swept > 0) {
          withdrawn += swept;
          _retire(swept);
        }
      }
    }

    // 3. Pay the caller the accrued bounty, capped at bountyCapSun worth of UDAWG. Any excess
    //    is never minted.
    uint256 payout = bountyAccrued;
    bountyAccrued = 0;
    if (payout > 0) {
      uint256 capTokens = (bountyCapSun * token.totalSupply()) / reserve();
      if (payout > capTokens) payout = capTokens;
    }
    emit Batched(msg.sender, frozen, froze, unfroze, withdrawn, payout);
    if (payout > 0) token.mint(msg.sender, payout);
  }

  // ---------------------------------------------------------------- timelocked parameters

  function setLiquidFloorBps(uint16 bps) external onlyTimelock {
    if (bps > BPS) revert BpsOutOfRange(bps, 0, BPS);
    liquidFloorBps = bps;
    emit ParamSet("liquidFloorBps", bps);
  }

  function setNeverMintBps(uint16 bps) external onlyTimelock {
    if (bps < MIN_NEVER_MINT_BPS || bps > BPS) revert BpsOutOfRange(bps, MIN_NEVER_MINT_BPS, BPS);
    neverMintBps = bps;
    emit ParamSet("neverMintBps", bps);
  }

  function setBountyBps(uint16 bps) external onlyTimelock {
    if (bps > MAX_BOUNTY_BPS) revert BpsOutOfRange(bps, 0, MAX_BOUNTY_BPS);
    bountyBps = bps;
    emit ParamSet("bountyBps", bps);
  }

  function setBountyCapSun(uint256 capSun) external onlyTimelock {
    bountyCapSun = capSun;
    emit ParamSet("bountyCapSun", capSun);
  }

  function setRentBpsPerDay(uint256 bps) external onlyTimelock {
    if (bps == 0) revert ZeroAmount();
    rentBpsPerDay = bps;
    emit ParamSet("rentBpsPerDay", bps);
  }

  // ---------------------------------------------------------------- internals

  /// @dev Block time. Test harnesses override it; production never does.
  function _now() internal view virtual returns (uint256) {
    return block.timestamp;
  }

  function _tax(uint256 amount) internal view returns (uint256) {
    return (amount * token.taxBps()) / BPS;
  }

  /// @dev `base` is the reserve the trade is priced against (before the incoming TRX).
  function _quoteBuy(
    uint256 trxSun,
    uint256 base
  ) internal view returns (uint256 tokensOut, uint256 tax) {
    if (base == 0) revert EmptyReserve();
    uint256 gross = (trxSun * token.totalSupply()) / base;
    tax = _tax(gross);
    tokensOut = gross - tax;
  }

  function _quoteSell(uint256 amount) internal view returns (uint256 trxOut, uint256 tax) {
    uint256 supply = token.totalSupply();
    if (supply == 0) revert EmptyReserve();
    tax = _tax(amount);
    trxOut = (reserve() * (amount - tax)) / supply;
  }

  function _mintTax(uint256 tax) internal {
    if (tax == 0) return;
    token.mint(address(token), tax);
    token.creditReward(tax);
  }

  function _creditRental(uint256 incomeSun) internal {
    if (locker.stakedSupply() == 0) {
      emit RentalCredited(incomeSun, 0, 0);
      return;
    }
    uint256 reserveBefore = reserve() - incomeSun;
    uint256 tokens = (incomeSun * token.totalSupply()) / reserveBefore;
    uint256 toStakersGross = (tokens * (BPS - neverMintBps)) / BPS;
    uint256 bounty = (toStakersGross * bountyBps) / BPS;
    uint256 toStakers = toStakersGross - bounty;
    bountyAccrued += bounty;
    emit RentalCredited(incomeSun, toStakers, bounty);
    if (toStakers > 0) token.mint(address(locker), toStakers);
  }

  /// @dev Retires withdrawn TRX from the head of the slot queue, oldest first.
  function _retire(uint256 amount) internal {
    unfreezing -= _min(amount, unfreezing);
    uint256 left = amount;
    while (left > 0 && slotTail > slotHead) {
      uint256 head = slots[slotHead].amount;
      if (head > left) {
        slots[slotHead].amount = head - left;
        return;
      }
      left -= head;
      delete slots[slotHead];
      slotHead++;
    }
  }

  function _wholeTrx(uint256 amountSun) internal pure returns (uint256) {
    return (amountSun / SUN_PER_TRX) * SUN_PER_TRX;
  }

  function _min(uint256 a, uint256 b) internal pure returns (uint256) {
    return a < b ? a : b;
  }
}
