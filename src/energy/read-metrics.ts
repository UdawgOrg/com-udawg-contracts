/** ==============================================================
 * 📈 Energy metrics reader
 * ---------------------------------------------------------------
 * Reads what the energy exporter in com-udawg-infra serves: each
 * paying account's daily energy limit and use, its share of the
 * daily budget, and each deployed contract's on-chain sponsorship
 * settings. Every value is a decimal string. TRX burned for energy
 * is a counter the exporter sums from receipts, so it is not read
 * here.
 *
 * HOW TO USE:
 *   const samples = await readEnergyMetrics(tronWeb, "mainnet");
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { EnergyMetric } from "../types/energy-metric.js";
import type { EnergyTotals } from "../types/energy-totals.js";
import type { Network } from "../types/network.js";
import type { SponsorshipConfig } from "../types/sponsorship-config.js";
import type { TronWebEnergyLike } from "../types/tron-web-energy-like.js";
import { ENERGY_METRICS } from "./metric-names.js";
import { parseSponsorship } from "./parse.js";

/** A node answer as bigint. TRON leaves out fields that are 0. */
const big = (value: number | undefined): bigint => {
  if (value === undefined) return 0n;
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`unexpected energy value ${String(value)}`);
  }
  return BigInt(value);
};

/** used / budget with six decimals, from bigint, as a string. */
const ratio = (used: bigint, budget: bigint): string => {
  const scaled = (used * 1_000_000n) / budget;
  const whole = scaled / 1_000_000n;
  const fraction = (scaled % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction === "" ? whole.toString() : `${whole.toString()}.${fraction}`;
};

/** TotalEnergyLimit and TotalEnergyWeight as the node reports them for any account. */
export const readEnergyTotals = async (
  tronWeb: TronWebEnergyLike,
  account: string,
): Promise<EnergyTotals> => {
  const resources = await tronWeb.trx.getAccountResources(account);
  return {
    totalEnergyLimit: big(resources.TotalEnergyLimit),
    totalEnergyWeight: big(resources.TotalEnergyWeight),
  };
};

/**
 * Reads every energy gauge for one network. Paying accounts are each deployed
 * contract's origin account plus the sponsor account. dailyBudgetEnergy applies
 * to each paying account; the ratio is left out while it is 0.
 */
export const readEnergyMetrics = async (
  tronWeb: TronWebEnergyLike,
  network: Network,
  config: SponsorshipConfig = parseSponsorship(),
): Promise<EnergyMetric[]> => {
  const section = config[network];
  if (section === undefined) return [];
  const samples: EnergyMetric[] = [];
  const accounts = new Set<string>();
  if (section.sponsorAccount !== null) accounts.add(section.sponsorAccount);

  for (const [contract, setting] of Object.entries(section.contracts)) {
    if (setting.address === null) continue;
    const info = await tronWeb.trx.getContract(setting.address);
    const labels = { contract, address: setting.address };
    samples.push(
      {
        name: ENERGY_METRICS.consumeUserResourcePercent,
        labels,
        value: big(info.consume_user_resource_percent).toString(),
      },
      {
        name: ENERGY_METRICS.originEnergyLimit,
        labels,
        value: big(info.origin_energy_limit).toString(),
      },
    );
    if (info.origin_address !== undefined)
      accounts.add(tronWeb.address.fromHex(info.origin_address));
  }

  for (const account of [...accounts].sort()) {
    const resources = await tronWeb.trx.getAccountResources(account);
    const limit = big(resources.EnergyLimit);
    const used = big(resources.EnergyUsed);
    const labels = { account };
    samples.push(
      { name: ENERGY_METRICS.sponsorLimit, labels, value: limit.toString() },
      { name: ENERGY_METRICS.sponsorUsed, labels, value: used.toString() },
    );
    if (section.dailyBudgetEnergy > 0n) {
      samples.push({
        name: ENERGY_METRICS.budgetUsedRatio,
        labels,
        value: ratio(used, section.dailyBudgetEnergy),
      });
    }
  }
  return samples;
};
