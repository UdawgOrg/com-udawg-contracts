// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

/// @title IUdawgRewards
/// @notice The fair per-token reward index on UdawgV2. Tax tokens are the only source of rewards
/// and claim() is the only payout. Equal balances over the same period earn the same amount.
interface IUdawgRewards {
  /// @notice Tax tokens were added to the pool and the index moved.
  event RewardCredited(uint256 amount, uint256 rewardPerToken);

  /// @notice An account claimed its settled reward.
  event RewardClaimed(address indexed account, uint256 amount);

  /// @notice claim() was called with nothing owed.
  error NothingToClaim();

  /// @notice A reward was credited while no holder could receive it.
  error NoRewardSupply();

  /// @notice A reward was credited without the tokens behind it.
  error UnbackedReward(uint256 pool, uint256 amount, uint256 held);

  /// @notice Cumulative reward per token, scaled by 1e36.
  function rewardPerToken() external view returns (uint256);

  /// @notice Reward tokens credited and not yet claimed, held by the token contract.
  function rewardPool() external view returns (uint256);

  /// @notice Settled plus pending reward of an account, in base units.
  function earned(address account) external view returns (uint256);

  /// @notice Pays the caller's whole reward. Reverts with NothingToClaim when it is zero.
  function claim() external returns (uint256 payout);
}
