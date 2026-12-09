// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {ITRC20} from "@openzeppelin/tron-contracts/token/TRC20/ITRC20.sol";
import {ITRC20Permit} from "@openzeppelin/tron-contracts/token/TRC20/extensions/ITRC20Permit.sol";
import {ReentrancyGuard} from "@openzeppelin/tron-contracts/utils/ReentrancyGuard.sol";
import {ITRC20Stakeable} from "./interfaces/ITRC20Stakeable.sol";

/// @dev The asset's own holder reward, when it has one (UdawgV2 does).
interface IClaimable {
  function claim() external returns (uint256);
}

/// @title TRC20Stakeable
/// @notice Generic locker for one TRC20, set in the constructor. It moves only that TRC20: no
/// payable function, no TRX balance, no freeze or unfreeze call, no call to TronStakeV2, no admin.
/// Rewards are any extra balance of the asset that arrives (TronStakeV2 mints rental UDAWG here;
/// harvest() pulls the token's own holder reward). They are shared per staked unit.
contract TRC20Stakeable is ITRC20Stakeable, ReentrancyGuard {
  struct Unstake {
    uint256 amount;
    uint64 readyAt;
  }

  uint256 public constant UNSTAKE_DELAY = 15 days;
  uint256 internal constant ACC = 1e36;

  ITRC20 public immutable asset;

  mapping(address account => uint256) internal _staked;
  uint256 internal _stakedSupply;
  /// @notice Principal requested for unstake and not yet claimed.
  uint256 public pendingSupply;
  /// @notice Asset balance already assigned: staked + pending principal + rewards owed.
  uint256 public accounted;
  uint256 public rewardPerShare;
  mapping(address account => uint256) public paidRewardPerShare;
  mapping(address account => uint256) public owed;
  mapping(address account => Unstake[]) public unstakes;

  constructor(ITRC20 asset_) {
    if (address(asset_) == address(0)) revert ZeroAddress();
    asset = asset_;
  }

  // ---------------------------------------------------------------- views

  function stakedOf(address account) external view returns (uint256) {
    return _staked[account];
  }

  function stakedSupply() external view returns (uint256) {
    return _stakedSupply;
  }

  function unstakeCount(address account) external view returns (uint256) {
    return unstakes[account].length;
  }

  function earned(address account) external view returns (uint256) {
    uint256 rps = rewardPerShare;
    uint256 balance = asset.balanceOf(address(this));
    if (balance > accounted && _stakedSupply > 0) {
      rps += ((balance - accounted) * ACC) / _stakedSupply;
    }
    return owed[account] + (_staked[account] * (rps - paidRewardPerShare[account])) / ACC;
  }

  // ---------------------------------------------------------------- staking

  function stake(uint256 amount) external nonReentrant returns (uint256 received) {
    return _stake(amount);
  }

  function stakeWithPermit(
    uint256 amount,
    uint256 deadline,
    uint8 v,
    bytes32 r,
    bytes32 s
  ) external nonReentrant returns (uint256 received) {
    // A front-run permit leaves the allowance in place, so a failed permit is not fatal.
    try
      ITRC20Permit(address(asset)).permit(msg.sender, address(this), amount, deadline, v, r, s)
    {} catch {}
    return _stake(amount);
  }

  function requestUnstake(uint256 amount) external nonReentrant returns (uint256 index) {
    if (amount == 0) revert ZeroAmount();
    _sync();
    _settle(msg.sender);
    uint256 staked = _staked[msg.sender];
    if (staked < amount) revert InsufficientStake(staked, amount);
    _staked[msg.sender] = staked - amount;
    _stakedSupply -= amount;
    pendingSupply += amount;
    uint64 readyAt = uint64(_now() + UNSTAKE_DELAY);
    index = unstakes[msg.sender].length;
    unstakes[msg.sender].push(Unstake({amount: amount, readyAt: readyAt}));
    emit UnstakeRequested(msg.sender, index, amount, readyAt);
  }

  function claimUnstake(
    uint256 index
  ) external nonReentrant returns (uint256 amount, uint256 reward) {
    Unstake[] storage list = unstakes[msg.sender];
    if (index >= list.length) revert UnknownUnstake(index);
    Unstake storage request = list[index];
    amount = request.amount;
    if (amount == 0) revert AlreadyClaimed(index);
    if (_now() < request.readyAt) revert NotReady(request.readyAt);
    _sync();
    _settle(msg.sender);
    reward = owed[msg.sender];
    request.amount = 0;
    owed[msg.sender] = 0;
    pendingSupply -= amount;
    accounted -= amount + reward;
    emit UnstakeClaimed(msg.sender, index, amount);
    if (reward > 0) emit RewardClaimed(msg.sender, reward);
    _send(msg.sender, amount + reward);
  }

  function claimRewards() external nonReentrant returns (uint256 reward) {
    _sync();
    _settle(msg.sender);
    reward = owed[msg.sender];
    if (reward == 0) revert NothingToClaim();
    owed[msg.sender] = 0;
    accounted -= reward;
    emit RewardClaimed(msg.sender, reward);
    _send(msg.sender, reward);
  }

  function harvest() external nonReentrant {
    try IClaimable(address(asset)).claim() {} catch {}
    _sync();
  }

  // ---------------------------------------------------------------- internals

  /// @dev Block time. Test harnesses override it; production never does.
  function _now() internal view virtual returns (uint256) {
    return block.timestamp;
  }

  /// @dev Credits what actually arrived, so a transfer tax on the asset is charged to the
  /// staker, not to the other stakers.
  function _stake(uint256 amount) internal returns (uint256 received) {
    if (amount == 0) revert ZeroAmount();
    _sync();
    _settle(msg.sender);
    uint256 before = asset.balanceOf(address(this));
    if (!asset.transferFrom(msg.sender, address(this), amount)) revert TransferFailed();
    received = asset.balanceOf(address(this)) - before;
    if (received == 0) revert ZeroAmount();
    _staked[msg.sender] += received;
    _stakedSupply += received;
    accounted += received;
    emit Staked(msg.sender, received);
  }

  /// @dev Unassigned balance becomes reward for current stakers. With nobody staked it waits
  /// for the next sync that has stakers.
  function _sync() internal {
    uint256 balance = asset.balanceOf(address(this));
    if (balance <= accounted || _stakedSupply == 0) return;
    uint256 incoming = balance - accounted;
    rewardPerShare += (incoming * ACC) / _stakedSupply;
    accounted = balance;
    emit RewardsSynced(incoming);
  }

  function _settle(address account) internal {
    uint256 rps = rewardPerShare;
    if (paidRewardPerShare[account] == rps) return;
    owed[account] += (_staked[account] * (rps - paidRewardPerShare[account])) / ACC;
    paidRewardPerShare[account] = rps;
  }

  function _send(address to, uint256 amount) internal {
    if (!asset.transfer(to, amount)) revert TransferFailed();
  }
}
