/** ==============================================================
 * 🌐 Network energy totals
 * ---------------------------------------------------------------
 * The network-wide ratio that turns staked TRX into daily energy.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** TotalEnergyLimit and TotalEnergyWeight from getAccountResources. */
export interface EnergyTotals {
  /** Energy the whole network hands out per day. */
  readonly totalEnergyLimit: bigint;
  /** TRX staked for energy across the network, in whole TRX. */
  readonly totalEnergyWeight: bigint;
}
