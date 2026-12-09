/** ==============================================================
 * ⚡ Contract energy setting
 * ---------------------------------------------------------------
 * One contract's row in energy/sponsorship.json, parsed.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { EnergySigner } from "./energy-signer.js";

/** What energy/sponsorship.json says one contract should have on chain. */
export interface ContractEnergySetting {
  /** Base58 address, or null while not deployed. */
  readonly address: string | null;
  readonly signer: EnergySigner;
  /** Share of energy the caller pays, 0 to 100. 100 means no sponsorship. */
  readonly consumeUserResourcePercent: number;
  /** Most energy the owner pays per call. 0n means not set yet. */
  readonly originEnergyLimit: bigint;
}
