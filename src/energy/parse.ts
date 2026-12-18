/** ==============================================================
 * 🧾 Sponsorship parser
 * ---------------------------------------------------------------
 * Checks energy/sponsorship.json and turns its energy strings into
 * bigint. Anything malformed throws a SponsorshipConfigError that
 * names the exact path, so a bad pull request fails its tests.
 *
 * HOW TO USE:
 *   const config = parseSponsorship(sponsorship);
 *   config.mainnet?.contracts.UdawgV1?.consumeUserResourcePercent;
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { sponsorship } from "../abi/sponsorship.js";
import { SponsorshipConfigError } from "../base/sponsorship-config-error.js";
import type { ContractEnergySetting } from "../types/contract-energy-setting.js";
import type { ContractName } from "../types/contract-name.js";
import type { Network } from "../types/network.js";
import type { NetworkSponsorship } from "../types/network-sponsorship.js";
import type { SponsorshipConfig } from "../types/sponsorship-config.js";

const NETWORKS: readonly Network[] = ["mainnet", "shasta"];
const CONTRACTS: readonly ContractName[] = ["UdawgV1", "UdawgV2", "TronStakeV2", "TRC20Stakeable"];
const BASE58 = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
const DECIMAL = /^(0|[1-9][0-9]*)$/;

const record = (value: unknown, at: string): Record<string, unknown> => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new SponsorshipConfigError(at, "must be an object");
  }
  return value as Record<string, unknown>;
};

const onlyKeys = (value: Record<string, unknown>, keys: readonly string[], at: string): void => {
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new SponsorshipConfigError(`${at}.${key}`, "is not a known key");
  }
};

const addressOrNull = (value: unknown, at: string): string | null => {
  if (value === null) return null;
  if (typeof value !== "string" || !BASE58.test(value)) {
    throw new SponsorshipConfigError(at, "must be a base58 TRON address or null");
  }
  return value;
};

const energy = (value: unknown, at: string): bigint => {
  if (typeof value !== "string" || !DECIMAL.test(value)) {
    throw new SponsorshipConfigError(at, "must be a decimal string of energy");
  }
  return BigInt(value);
};

const setting = (value: unknown, at: string): ContractEnergySetting => {
  const row = record(value, at);
  onlyKeys(row, ["address", "signer", "consumeUserResourcePercent", "originEnergyLimit"], at);
  const { signer, consumeUserResourcePercent: percent } = row;
  if (signer !== "creator" && signer !== "sponsor") {
    throw new SponsorshipConfigError(`${at}.signer`, 'must be "creator" or "sponsor"');
  }
  if (typeof percent !== "number" || !Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new SponsorshipConfigError(
      `${at}.consumeUserResourcePercent`,
      "must be a whole number from 0 to 100",
    );
  }
  const originEnergyLimit = energy(row.originEnergyLimit, `${at}.originEnergyLimit`);
  if (percent < 100 && originEnergyLimit === 0n) {
    throw new SponsorshipConfigError(
      `${at}.originEnergyLimit`,
      "must be set above 0 before the owner pays any energy (TOKEN-AND-CONTRACTS.md §9.3)",
    );
  }
  return {
    address: addressOrNull(row.address, `${at}.address`),
    signer,
    consumeUserResourcePercent: percent,
    originEnergyLimit,
  };
};

const section = (value: unknown, at: string): NetworkSponsorship => {
  const row = record(value, at);
  onlyKeys(row, ["sponsorAccount", "dailyBudgetEnergy", "contracts"], at);
  const contracts: Partial<Record<ContractName, ContractEnergySetting>> = {};
  const listed = record(row.contracts, `${at}.contracts`);
  onlyKeys(listed, CONTRACTS, `${at}.contracts`);
  for (const name of CONTRACTS) {
    if (listed[name] !== undefined)
      contracts[name] = setting(listed[name], `${at}.contracts.${name}`);
  }
  return {
    sponsorAccount: addressOrNull(row.sponsorAccount, `${at}.sponsorAccount`),
    dailyBudgetEnergy: energy(row.dailyBudgetEnergy, `${at}.dailyBudgetEnergy`),
    contracts,
  };
};

/** Checks a sponsorship JSON value and parses it. Defaults to the shipped energy/sponsorship.json. */
export const parseSponsorship = (json: unknown = sponsorship): SponsorshipConfig => {
  const root = record(json, "(root)");
  onlyKeys(root, NETWORKS, "(root)");
  const config: Partial<Record<Network, NetworkSponsorship>> = {};
  for (const network of NETWORKS) {
    if (root[network] !== undefined) config[network] = section(root[network], network);
  }
  return config;
};
