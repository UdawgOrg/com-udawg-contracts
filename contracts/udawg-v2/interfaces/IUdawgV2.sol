// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

import {ITRC20} from "@openzeppelin/tron-contracts/token/TRC20/ITRC20.sol";
import {IUdawgRewards} from "./IUdawgRewards.sol";

/// @title IUdawgV2
/// @notice What TronStakeV2 needs from the token, plus the token's own admin surface.
/// TronStakeV2 never imports the concrete UdawgV2.
interface IUdawgV2 is ITRC20, IUdawgRewards {
  /// @notice The deployer named the only minter, burner and reward creditor.
  event StakeBound(address indexed stake);

  /// @notice The timelock changed the flat tax.
  event TaxBpsSet(uint16 taxBps);

  error NotStake(address caller);
  error NotTimelock(address caller);
  error NotDeployer(address caller);
  error StakeAlreadyBound(address stake);
  error ZeroAddress();
  error TaxTooHigh(uint16 taxBps, uint16 cap);

  /// @notice Flat tax in basis points on a wallet transfer, a buy and a sell.
  function taxBps() external view returns (uint16);

  /// @notice The only address allowed to call mint, burn and creditReward.
  function stake() external view returns (address);

  /// @notice One call, by the deployer only. A second call reverts, so nobody can bind first.
  function bindStake(address stake_) external;

  /// @notice Timelock only. At most TAX_CAP.
  function setTaxBps(uint16 next) external;

  /// @notice TronStakeV2 only. Untaxed.
  function mint(address to, uint256 amount) external;

  /// @notice TronStakeV2 only. Untaxed. Used by sell() on the seller's own tokens.
  function burn(address from, uint256 amount) external;

  /// @notice TronStakeV2 only. The tokens must already sit in the pool (minted to the token).
  function creditReward(uint256 amount) external;
}
