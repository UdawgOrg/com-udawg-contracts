// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {TRC20} from "@openzeppelin/tron-contracts/token/TRC20/TRC20.sol";
import {TRC20Permit} from "@openzeppelin/tron-contracts/token/TRC20/extensions/TRC20Permit.sol";

/// @dev Test harness only: a plain untaxed TRC20 with permit, to prove the locker is generic.
contract MockTRC20 is TRC20, TRC20Permit {
  constructor() TRC20("Mock", "MOCK") TRC20Permit("Mock") {}

  function mint(address to, uint256 amount) external {
    _mint(to, amount);
  }
}
