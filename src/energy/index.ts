/** ==============================================================
 * ⚡ Energy sponsorship (D15)
 * ---------------------------------------------------------------
 * The parsed energy/sponsorship.json, the unsigned settings an
 * owner signs, the budget math of TOKEN-AND-CONTRACTS.md §9.3, and
 * the metrics the infra energy exporter serves (§8.2).
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

export { ENERGY_HEADROOM_PERCENT, ENERGY_METRICS, UDAWG_V1_CREATOR } from "./metric-names.js";
export { parseSponsorship } from "./parse.js";
export { buildEnergyUpdate, planEnergyUpdate } from "./plan.js";
export { readEnergyMetrics, readEnergyTotals } from "./read-metrics.js";
export {
  energyForStake,
  originEnergyLimitFor,
  sponsoredDailyEnergy,
  stakeSunFor,
} from "./stake.js";
