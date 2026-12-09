/** ==============================================================
 * 🏷️ Energy metric name
 * ---------------------------------------------------------------
 * The metric names in TOKEN-AND-CONTRACTS.md section 8.2.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ENERGY_METRICS } from "../energy/metric-names.js";

/** One of the metric names the infra exporter serves. */
export type EnergyMetricName = (typeof ENERGY_METRICS)[keyof typeof ENERGY_METRICS];
