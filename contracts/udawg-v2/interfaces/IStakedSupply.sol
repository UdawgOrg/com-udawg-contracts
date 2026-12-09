// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

/// @title IStakedSupply
/// @notice The only link from TronStakeV2 to the locker: a read. The locker never calls TronStakeV2.
interface IStakedSupply {
  /// @notice Tokens currently staked and earning. Pending unstakes are excluded.
  function stakedSupply() external view returns (uint256);
}
