// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {TRC20} from "@openzeppelin/tron-contracts/token/TRC20/TRC20.sol";
import {ITRC20} from "@openzeppelin/tron-contracts/token/TRC20/ITRC20.sol";
import {ITRC20Metadata} from "@openzeppelin/tron-contracts/token/TRC20/extensions/ITRC20Metadata.sol";
import {TRC20Burnable} from "@openzeppelin/tron-contracts/token/TRC20/extensions/TRC20Burnable.sol";
import {TRC20Permit} from "@openzeppelin/tron-contracts/token/TRC20/extensions/TRC20Permit.sol";
import {ITRC20Permit} from "@openzeppelin/tron-contracts/token/TRC20/extensions/ITRC20Permit.sol";
import {ITRC5267} from "@openzeppelin/tron-contracts/interfaces/ITRC5267.sol";
import {TRC165} from "@openzeppelin/tron-contracts/utils/introspection/TRC165.sol";
import {UdawgRewards} from "./UdawgRewards.sol";
import {IUdawgRewards} from "./interfaces/IUdawgRewards.sol";
import {IUdawgV2} from "./interfaces/IUdawgV2.sol";

/// @title UdawgV2
/// @notice UpDawg v2 token. A wallet-to-wallet transfer withholds taxBps (0.1% at deploy) into the
/// reward pool. TronStakeV2 is the only minter and burner and charges the same tax on a buy and a
/// sell. The token holds no TRX and does not stake. permit (TIP-2612) comes from TRC20Permit.
/// Any holder may burn their own tokens (TRC20Burnable): the reserve stays, supply falls, and the
/// price rises for everyone else, as burn() does on v1.
contract UdawgV2 is TRC20, TRC20Burnable, TRC20Permit, TRC165, UdawgRewards, IUdawgV2 {
  uint16 public constant TAX_CAP = 100;
  uint16 internal constant BPS = 10_000;

  address public immutable deployer;
  address public immutable timelock;

  uint16 public taxBps = 10;
  address public stake;

  modifier onlyStake() {
    if (msg.sender != stake) revert NotStake(msg.sender);
    _;
  }

  constructor(address timelock_) TRC20("UpDawg", "UDAWG") TRC20Permit("UpDawg") {
    if (timelock_ == address(0)) revert ZeroAddress();
    deployer = msg.sender;
    timelock = timelock_;
  }

  // ---------------------------------------------------------------- admin

  /// @inheritdoc IUdawgV2
  function bindStake(address stake_) external {
    if (msg.sender != deployer) revert NotDeployer(msg.sender);
    if (stake != address(0)) revert StakeAlreadyBound(stake);
    if (stake_ == address(0) || stake_ == address(this)) revert ZeroAddress();
    stake = stake_;
    emit StakeBound(stake_);
  }

  /// @inheritdoc IUdawgV2
  function setTaxBps(uint16 next) external {
    if (msg.sender != timelock) revert NotTimelock(msg.sender);
    if (next > TAX_CAP) revert TaxTooHigh(next, TAX_CAP);
    taxBps = next;
    emit TaxBpsSet(next);
  }

  // ---------------------------------------------------------------- TronStakeV2 only

  /// @inheritdoc IUdawgV2
  function mint(address to, uint256 amount) external onlyStake {
    _mint(to, amount);
  }

  /// @inheritdoc IUdawgV2
  function burn(address from, uint256 amount) external onlyStake {
    _burn(from, amount);
  }

  /// @inheritdoc IUdawgV2
  function creditReward(uint256 amount) external onlyStake {
    uint256 held = balanceOf(address(this));
    if (rewardPool + amount > held) revert UnbackedReward(rewardPool, amount, held);
    _creditReward(amount);
  }

  // ---------------------------------------------------------------- rewards

  /// @inheritdoc IUdawgRewards
  function claim() external returns (uint256 payout) {
    _settle(msg.sender);
    payout = unclaimed[msg.sender];
    if (payout == 0) revert NothingToClaim();
    unclaimed[msg.sender] = 0;
    rewardPool -= payout;
    super._update(address(this), msg.sender, payout);
    emit RewardClaimed(msg.sender, payout);
  }

  // ---------------------------------------------------------------- views

  function decimals() public pure override returns (uint8) {
    return 6;
  }

  function supportsInterface(bytes4 interfaceId) public view override returns (bool) {
    return
      interfaceId == type(IUdawgV2).interfaceId ||
      interfaceId == type(IUdawgRewards).interfaceId ||
      interfaceId == type(ITRC20).interfaceId ||
      interfaceId == type(ITRC20Metadata).interfaceId ||
      interfaceId == type(ITRC20Permit).interfaceId ||
      interfaceId == type(ITRC5267).interfaceId ||
      super.supportsInterface(interfaceId);
  }

  // ---------------------------------------------------------------- transfer path

  /// @dev Settles both sides at the old index, then moves balances. Only a wallet-to-wallet
  /// transfer is taxed here: a mint, a burn and a claim are the reserve's or the pool's own
  /// moves, and a trade is taxed once inside TronStakeV2.
  function _update(address from, address to, uint256 value) internal override {
    if (to == address(this) && from != address(0)) revert TRC20InvalidReceiver(to);
    if (from != address(0)) _settle(from);
    if (to != address(0)) _settle(to);

    uint256 tax = _isWalletTransfer(from, to) ? (value * taxBps) / BPS : 0;
    if (tax == 0) {
      super._update(from, to, value);
      return;
    }
    super._update(from, address(this), tax);
    super._update(from, to, value - tax);
    _creditReward(tax);
  }

  function _isWalletTransfer(address from, address to) internal view returns (bool) {
    address s = stake;
    return from != address(0) && to != address(0) && from != address(this) && from != s && to != s;
  }

  /// @dev The pool's own balance never earns.
  function _rewardBalance(address account) internal view override returns (uint256) {
    return account == address(this) ? 0 : balanceOf(account);
  }

  function _rewardSupply() internal view override returns (uint256) {
    return totalSupply() - balanceOf(address(this));
  }
}
