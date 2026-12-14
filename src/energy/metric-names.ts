/** ==============================================================
 * 🏷️ Energy metric names
 * ---------------------------------------------------------------
 * The Prometheus names in TOKEN-AND-CONTRACTS.md section 8.2. The
 * energy exporter in com-udawg-infra (INFRA-04) serves them, and
 * the EnergyBudgetWarning, EnergyBudgetCritical and EnergyTrxBurn
 * alerts read them.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Metric names, keyed by what they measure. */
export const ENERGY_METRICS = {
  /** gauge {account}: daily energy the account gets from staked TRX. */
  sponsorLimit: "udawg_energy_sponsor_limit",
  /** gauge {account}: energy used in the current 24-hour window. */
  sponsorUsed: "udawg_energy_sponsor_used",
  /** gauge {account}: used / dailyBudgetEnergy. Alerts at 0.7 and 0.9. */
  budgetUsedRatio: "udawg_energy_budget_used_ratio",
  /** counter {account}: TRX burned for energy, in sun. The exporter sums it from receipts. */
  trxBurnedSunTotal: "udawg_energy_trx_burned_sun_total",
  /** gauge {contract, address}: on-chain consume_user_resource_percent. */
  consumeUserResourcePercent: "udawg_contract_consume_user_resource_percent",
  /** gauge {contract, address}: on-chain origin_energy_limit. */
  originEnergyLimit: "udawg_contract_origin_energy_limit",
} as const;

/** The creator of UDAWG v1, which signs its energy settings (TOKEN-AND-CONTRACTS.md §1.1). */
export const UDAWG_V1_CREATOR = "TWKUfeAWJTsXjhoQx4p3spP3ySSsR2oZhd";

/** Share of the daily budget the sponsor keeps spare when it stakes (§9.3): 30%. */
export const ENERGY_HEADROOM_PERCENT = 30n;
