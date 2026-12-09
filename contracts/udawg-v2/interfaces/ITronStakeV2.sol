// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {IProofOfReserve} from "./IProofOfReserve.sol";

/// @title ITronStakeV2
/// @notice The TRX reserve: buy, sell, the deploy-time opening mint, energy rental, and every
/// Stake 2.0 call. Nobody can freeze, delegate, undelegate or unfreeze except through paid
/// rent(), expired endRental() and the 12-hour batch().
interface ITronStakeV2 is IProofOfReserve {
  event Opened(address indexed deployer, uint256 trxIn, uint256 openingMint, uint256 tax);
  event Bought(address indexed buyer, uint256 trxIn, uint256 tokensOut, uint256 tax);
  event Sold(address indexed seller, uint256 tokensIn, uint256 trxOut, uint256 tax);
  event Rented(
    uint256 indexed id,
    address indexed receiver,
    uint256 amountSun,
    uint64 endsAt,
    uint256 paid
  );
  event RentalEnded(uint256 indexed id, address indexed receiver, uint256 amountSun);
  event RentalCredited(uint256 incomeSun, uint256 toStakers, uint256 bounty);
  event Batched(
    address indexed caller,
    uint256 frozenNow,
    uint256 froze,
    uint256 unfroze,
    uint256 withdrawn,
    uint256 bountyPaid
  );
  event ParamSet(bytes32 indexed name, uint256 value);

  error NotDeployer(address caller);
  error NotTimelock(address caller);
  error AlreadyOpened();
  error NotOpened();
  error ZeroAddress();
  error ZeroAmount();
  error EmptyReserve();
  error Slippage(uint256 out, uint256 limit);
  error Liquid(uint256 needed, uint256 liquid);
  error BatchTooSoon(uint64 nextAt);
  error InvalidRentAmount(uint256 amountSun);
  error InvalidRentDays(uint256 days_);
  error InvalidReceiver(address receiver);
  error RentPayment(uint256 paid, uint256 cost);
  error NotEnoughFrozen(uint256 available, uint256 needed);
  error RentalActive(uint64 endsAt);
  error UnknownRental(uint256 id);
  error BpsOutOfRange(uint256 bps, uint256 min, uint256 max);
  error TransferFailed();

  /// @notice Deployer only, once: TRX in, the opening mint out. Price = msg.value / openingMint.
  function open(uint256 openingMint) external payable;

  /// @notice Buys with msg.value at reserve / supply. Reverts below minOut.
  function buy(uint256 minOut) external payable returns (uint256 tokensOut);

  /// @notice Sells `amount` of the caller's tokens for liquid TRX. Reverts below minTrxOut.
  function sell(uint256 amount, uint256 minTrxOut) external returns (uint256 trxOut);

  /// @notice Pays exactly rentCost(amountSun, days_) to delegate that much frozen energy to receiver.
  function rent(
    address receiver,
    uint256 amountSun,
    uint256 days_
  ) external payable returns (uint256 id);

  /// @notice Anyone, after a rental's end: undelegates it.
  function endRental(uint256 id) external;

  /// @notice Anyone, once per BATCH_INTERVAL: withdraws expired unfreezes, freezes toward the
  /// target or queues one unfreeze slot, and pays the caller the capped bounty.
  function batch() external;

  /// @notice Whole TRX the locker's staked supply is worth at reserve / supply.
  function freezeTarget() external view returns (uint256);

  /// @notice Pending unfreeze slots this contract holds (at most MAX_SLOTS).
  function slotsUsed() external view returns (uint256);

  /// @notice TRX cost of a rental, in sun.
  function rentCost(uint256 amountSun, uint256 days_) external view returns (uint256);

  function setLiquidFloorBps(uint16 bps) external;
  function setNeverMintBps(uint16 bps) external;
  function setBountyBps(uint16 bps) external;
  function setBountyCapSun(uint256 capSun) external;
  function setRentBpsPerDay(uint256 bps) external;
}
