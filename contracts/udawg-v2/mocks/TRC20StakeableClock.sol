// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {ITRC20} from "@openzeppelin/tron-contracts/token/TRC20/ITRC20.sol";
import {TRC20Stakeable} from "../TRC20Stakeable.sol";

/// @dev Test harness only, never deployed or shipped: lets tests pass the 15-day unstake delay.
contract TRC20StakeableClock is TRC20Stakeable {
  uint256 public skew;

  constructor(ITRC20 asset_) TRC20Stakeable(asset_) {}

  function warp(uint256 seconds_) external {
    skew += seconds_;
  }

  function _now() internal view override returns (uint256) {
    return block.timestamp + skew;
  }
}
