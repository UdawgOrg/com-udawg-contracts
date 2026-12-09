// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {IStakedSupply} from "./IStakedSupply.sol";

/// @title ITRC20Stakeable
/// @notice Generic locker for one TRC20. No TRX, no Stake 2.0 call, no admin.
interface ITRC20Stakeable is IStakedSupply {
  event Staked(address indexed account, uint256 amount);
  event UnstakeRequested(
    address indexed account,
    uint256 indexed index,
    uint256 amount,
    uint64 readyAt
  );
  event UnstakeClaimed(address indexed account, uint256 indexed index, uint256 amount);
  event RewardClaimed(address indexed account, uint256 amount);
  event RewardsSynced(uint256 amount);

  error ZeroAddress();
  error ZeroAmount();
  error NothingToClaim();
  error InsufficientStake(uint256 staked, uint256 needed);
  error UnknownUnstake(uint256 index);
  error NotReady(uint64 readyAt);
  error AlreadyClaimed(uint256 index);
  error TransferFailed();

  /// @notice Pulls `amount` with transferFrom and credits what actually arrived.
  function stake(uint256 amount) external returns (uint256 received);

  /// @notice permit (TIP-2612) then stake, in one transaction. A permit that was already used
  /// (for example front-run) is ignored, so the stake still goes through on the allowance.
  function stakeWithPermit(
    uint256 amount,
    uint256 deadline,
    uint8 v,
    bytes32 r,
    bytes32 s
  ) external returns (uint256 received);

  /// @notice Stops earning now. Principal and rewards are claimable after UNSTAKE_DELAY.
  function requestUnstake(uint256 amount) external returns (uint256 index);

  /// @notice Returns the principal and every reward owed, together.
  function claimUnstake(uint256 index) external returns (uint256 amount, uint256 reward);

  /// @notice Pays the rewards owed so far, at any time.
  function claimRewards() external returns (uint256 reward);

  /// @notice Anyone: pulls the asset's own holder reward (if it has claim()) into the pool.
  function harvest() external;

  function stakedOf(address account) external view returns (uint256);
  function earned(address account) external view returns (uint256);
  function unstakeCount(address account) external view returns (uint256);
}
