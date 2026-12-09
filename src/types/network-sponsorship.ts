/** ==============================================================
 * 🏦 Network sponsorship
 * ---------------------------------------------------------------
 * One network's section of energy/sponsorship.json, parsed.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ContractEnergySetting } from "./contract-energy-setting.js";
import type { ContractName } from "./contract-name.js";

/** The sponsor account, its daily budget, and each contract's setting on one network. */
export interface NetworkSponsorship {
  /** Base58 address of the sponsor account, or null until it is decided. */
  readonly sponsorAccount: string | null;
  /** Energy the sponsor expects to spend per day. 0n means no budget yet. */
  readonly dailyBudgetEnergy: bigint;
  readonly contracts: Readonly<Partial<Record<ContractName, ContractEnergySetting>>>;
}
