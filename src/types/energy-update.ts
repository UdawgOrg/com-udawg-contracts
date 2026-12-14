/** ==============================================================
 * 🛠️ Energy update
 * ---------------------------------------------------------------
 * The two settings one contract owner signs to change sponsorship.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ContractName } from "./contract-name.js";
import type { EnergySigner } from "./energy-signer.js";
import type { Network } from "./network.js";

/** What planEnergyUpdate resolved from the config: who signs what for which contract. */
export interface EnergyUpdate {
  readonly network: Network;
  readonly contract: ContractName;
  readonly contractAddress: string;
  readonly signer: EnergySigner;
  /** The account that owns the contract and must sign. */
  readonly ownerAddress: string;
  readonly consumeUserResourcePercent: number;
  /** null when the config has no cap yet, which only 100% allows. */
  readonly originEnergyLimit: bigint | null;
}
