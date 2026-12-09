// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
pragma solidity ^0.8.26;

/// @title IProofOfReserve
/// @notice Read-only Proof of Reserve for the dapp, the API and third parties. Every TRX amount is
/// in sun. reserve() == liquid() + frozen() + unfreezing(). delegated() is part of frozen().
interface IProofOfReserve {
  /// @notice Liquid plus frozen (delegated included) plus unfreezing TRX.
  function reserve() external view returns (uint256);

  /// @notice TRX held as plain balance. Sells pay from this only.
  function liquid() external view returns (uint256);

  /// @notice TRX frozen for energy through Stake 2.0, delegated included.
  function frozen() external view returns (uint256);

  /// @notice Frozen TRX whose energy is delegated to renters.
  function delegated() external view returns (uint256);

  /// @notice TRX in pending unfreeze slots, waiting for the network's unfreeze period.
  function unfreezing() external view returns (uint256);

  /// @notice Sun per PRICE_UNIT base units (1e18 base units = one trillion tokens at 6 decimals).
  function price() external view returns (uint256);

  /// @notice Tokens out and tax withheld for a buy of trxSun at the current reserve and supply.
  function quoteBuy(uint256 trxSun) external view returns (uint256 tokensOut, uint256 tax);

  /// @notice TRX out and tax withheld for a sell of `amount` base units.
  function quoteSell(uint256 amount) external view returns (uint256 trxOut, uint256 tax);
}
