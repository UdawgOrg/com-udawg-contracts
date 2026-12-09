// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {TronStakeV2} from "../TronStakeV2.sol";
import {IUdawgV2} from "../interfaces/IUdawgV2.sol";
import {IStakedSupply} from "../interfaces/IStakedSupply.sol";

/// @dev Test harness only, never deployed or shipped: lets tests move TronStakeV2's clock past
/// the 12-hour batch interval and rental ends without waiting on a stock local node.
contract TronStakeV2Clock is TronStakeV2 {
  uint256 public skew;

  constructor(
    IUdawgV2 token_,
    IStakedSupply locker_,
    address timelock_,
    uint256 rentBpsPerDay_
  ) TronStakeV2(token_, locker_, timelock_, rentBpsPerDay_) {}

  function warp(uint256 seconds_) external {
    skew += seconds_;
  }

  function _now() internal view override returns (uint256) {
    return block.timestamp + skew;
  }
}
