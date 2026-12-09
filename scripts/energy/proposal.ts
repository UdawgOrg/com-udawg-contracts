/** ==============================================================
 * 📜 Energy proposal
 * ---------------------------------------------------------------
 * Turns one planned energy update into the unsigned proposal file
 * proposals/<network>/energy-<Contract>.json: one
 * UpdateSettingContract step and, when a cap is set, one
 * UpdateEnergyLimitContract step, both for the contract's origin
 * account to sign. The same config always writes the same bytes.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import type { EnergyUpdate } from "../../src/types/energy-update.js";
import { NETWORKS } from "../migrate/book.js";

/** One unsigned energy setting in a proposal. */
export interface EnergyStep {
  readonly kind: "updateSetting" | "updateEnergyLimit";
  readonly transaction: "UpdateSettingContract" | "UpdateEnergyLimitContract";
  readonly contractAddress: string;
  readonly ownerAddress: string;
  readonly consumeUserResourcePercent?: number;
  /** Decimal string of energy. */
  readonly originEnergyLimit?: string;
}

/** The proposal for one update, keys in a fixed order. */
export const energyProposal = (update: EnergyUpdate): Record<string, unknown> => {
  const steps: EnergyStep[] = [
    {
      kind: "updateSetting",
      transaction: "UpdateSettingContract",
      contractAddress: update.contractAddress,
      ownerAddress: update.ownerAddress,
      consumeUserResourcePercent: update.consumeUserResourcePercent,
    },
  ];
  if (update.originEnergyLimit !== null) {
    steps.push({
      kind: "updateEnergyLimit",
      transaction: "UpdateEnergyLimitContract",
      contractAddress: update.contractAddress,
      ownerAddress: update.ownerAddress,
      originEnergyLimit: update.originEnergyLimit.toString(),
    });
  }
  return {
    network: update.network,
    chainId: NETWORKS[update.network].chainId,
    contract: update.contract,
    contractAddress: update.contractAddress,
    signer: update.signer === "creator" ? "UDAWG v1 creator key" : "sponsor account",
    ownerAddress: update.ownerAddress,
    source: `energy/sponsorship.json ${update.network}.contracts.${update.contract}`,
    steps,
    note: "Unsigned. Only the owner account signs, on its own hardware wallet. With no originEnergyLimit step the cap stays as it is on chain, which only 100% (no sponsorship) allows.",
  };
};

/** Writes the proposal under `dir` and returns the file path. */
export const writeEnergyProposal = (dir: string, update: EnergyUpdate): string => {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `energy-${update.contract}.json`);
  fs.writeFileSync(file, `${JSON.stringify(energyProposal(update), null, 2)}\n`);
  return file;
};
