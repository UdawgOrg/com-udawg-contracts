// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {IUdawgRewards} from "./interfaces/IUdawgRewards.sol";

/// @title UdawgRewards
/// @notice Fair lazy per-token reward index. A balance change settles the account first, then
/// claim() pays it:
///   unclaimed += balance * (rewardPerToken - paidRewardPerToken) / ACC
///   paidRewardPerToken = rewardPerToken
/// The inheriting token decides which balances earn (_rewardBalance) and the total that earns
/// (_rewardSupply), so the pool's own balance never earns from itself.
abstract contract UdawgRewards is IUdawgRewards {
  /// @dev 1e36 keeps rounding dust negligible for 6-decimal supplies up to ~1e30 base units.
  uint256 internal constant ACC = 1e36;

  uint256 public rewardPerToken;
  uint256 public rewardPool;
  mapping(address account => uint256) public paidRewardPerToken;
  mapping(address account => uint256) public unclaimed;

  function earned(address account) public view returns (uint256) {
    return unclaimed[account] + _pending(account);
  }

  function _settle(address account) internal {
    uint256 index = rewardPerToken;
    if (paidRewardPerToken[account] == index) return;
    unclaimed[account] += _pending(account);
    paidRewardPerToken[account] = index;
  }

  /// @dev The tokens must already be held by the pool before this runs.
  function _creditReward(uint256 amount) internal {
    if (amount == 0) return;
    uint256 supply = _rewardSupply();
    if (supply == 0) revert NoRewardSupply();
    rewardPerToken += (amount * ACC) / supply;
    rewardPool += amount;
    emit RewardCredited(amount, rewardPerToken);
  }

  function _pending(address account) internal view returns (uint256) {
    return (_rewardBalance(account) * (rewardPerToken - paidRewardPerToken[account])) / ACC;
  }

  function _rewardBalance(address account) internal view virtual returns (uint256);

  function _rewardSupply() internal view virtual returns (uint256);
}
