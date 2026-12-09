/** ==============================================================
 * 📈 Energy metric
 * ---------------------------------------------------------------
 * One Prometheus sample that readEnergyMetrics returns.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { EnergyMetricName } from "./energy-metric-name.js";

/** One sample for the infra energy exporter. */
export interface EnergyMetric {
  readonly name: EnergyMetricName;
  readonly labels: Readonly<Record<string, string>>;
  /** The value as a decimal string, so energy never passes through a JS number. */
  readonly value: string;
}
