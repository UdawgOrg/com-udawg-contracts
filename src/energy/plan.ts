/** ==============================================================
 * 🛠️ Energy update plan and builders
 * ---------------------------------------------------------------
 * Resolves, from energy/sponsorship.json and the address book, who
 * must sign which energy settings for one contract, then builds
 * the unsigned UpdateSettingContract and UpdateEnergyLimitContract
 * transactions. Only the contract's origin account can sign them:
 * the sponsor account for new contracts, the creator for UDAWG v1.
 *
 * HOW TO USE:
 *   const update = planEnergyUpdate("mainnet", "UdawgV1");
 *   const unsigned = await buildEnergyUpdate(tronWeb, update);
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { addressOf } from "../addresses.js";
import { SponsorshipConfigError } from "../base/sponsorship-config-error.js";
import type { ContractName } from "../types/contract-name.js";
import type { EnergyUpdate } from "../types/energy-update.js";
import type { Network } from "../types/network.js";
import type { SponsorshipConfig } from "../types/sponsorship-config.js";
import type { TronWebEnergyLike } from "../types/tron-web-energy-like.js";
import { UDAWG_V1_CREATOR } from "./metric-names.js";
import { parseSponsorship } from "./parse.js";

/** Resolves one contract's energy update. Throws instead of guessing an owner, address or cap. */
export const planEnergyUpdate = (
  network: Network,
  contract: ContractName,
  config: SponsorshipConfig = parseSponsorship(),
): EnergyUpdate => {
  const at = `${network}.contracts.${contract}`;
  const section = config[network];
  if (section === undefined) throw new SponsorshipConfigError(network, "has no section");
  const setting = section.contracts[contract];
  if (setting === undefined) throw new SponsorshipConfigError(at, "is missing");
  if (setting.address === null) {
    throw new SponsorshipConfigError(`${at}.address`, "is null: the contract is not deployed");
  }
  const booked = addressOf(network, contract);
  if (booked !== setting.address) {
    throw new SponsorshipConfigError(
      `${at}.address`,
      `is ${setting.address} but deployments/${network}.json has ${booked}`,
    );
  }
  let ownerAddress: string;
  if (setting.signer === "creator") {
    if (contract !== "UdawgV1") {
      throw new SponsorshipConfigError(`${at}.signer`, "only UdawgV1 is signed by its creator");
    }
    ownerAddress = UDAWG_V1_CREATOR;
  } else {
    if (section.sponsorAccount === null) {
      throw new SponsorshipConfigError(`${network}.sponsorAccount`, "is null: decide it first");
    }
    ownerAddress = section.sponsorAccount;
  }
  return {
    network,
    contract,
    contractAddress: setting.address,
    signer: setting.signer,
    ownerAddress,
    consumeUserResourcePercent: setting.consumeUserResourcePercent,
    originEnergyLimit: setting.originEnergyLimit === 0n ? null : setting.originEnergyLimit,
  };
};

const toEnergyArgument = (energy: bigint): number => {
  if (energy <= 0n || energy > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`originEnergyLimit ${energy.toString()} is outside 1..2^53-1`);
  }
  return Number(energy);
};

/**
 * Builds the unsigned transactions for an update: UpdateSettingContract, then
 * UpdateEnergyLimitContract when a cap is set. The owner signs them; this signs nothing.
 */
export const buildEnergyUpdate = async (
  tronWeb: TronWebEnergyLike,
  update: EnergyUpdate,
): Promise<unknown[]> => {
  const builder = tronWeb.transactionBuilder;
  const unsigned: unknown[] = [
    await builder.updateSetting(
      update.contractAddress,
      update.consumeUserResourcePercent,
      update.ownerAddress,
    ),
  ];
  if (update.originEnergyLimit !== null) {
    unsigned.push(
      await builder.updateEnergyLimit(
        update.contractAddress,
        toEnergyArgument(update.originEnergyLimit),
        update.ownerAddress,
      ),
    );
  }
  return unsigned;
};
