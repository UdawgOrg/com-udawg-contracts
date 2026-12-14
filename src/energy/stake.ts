/** ==============================================================
 * 🧮 Energy budget math
 * ---------------------------------------------------------------
 * The sums of TOKEN-AND-CONTRACTS.md section 9.3, in bigint: the
 * daily energy a contract costs its owner, the TRX to stake for it
 * with 30% headroom, and the per-call cap.
 *
 * HOW TO USE:
 *   const daily = sponsoredDailyEnergy([{ callsPerDay: 500n, energyPerCall: 30_000n }], 20);
 *   const sun = stakeSunFor(daily, totals);
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { EnergyTotals } from "../types/energy-totals.js";
import { SUN_PER_TRX } from "../units.js";
import { ENERGY_HEADROOM_PERCENT } from "./metric-names.js";

const ceilDiv = (a: bigint, b: bigint): bigint => (a + b - 1n) / b;

/**
 * Daily energy the owner pays: Σ(calls × energy per call) × (100 − percent) / 100, rounded up.
 *
 * @param calls - Expected calls per day and measured energy per call, per method.
 * @param consumeUserResourcePercent - Share the caller pays, 0 to 100.
 */
export const sponsoredDailyEnergy = (
  calls: readonly { readonly callsPerDay: bigint; readonly energyPerCall: bigint }[],
  consumeUserResourcePercent: number,
): bigint => {
  if (!Number.isInteger(consumeUserResourcePercent) || consumeUserResourcePercent < 0) {
    throw new RangeError("consumeUserResourcePercent must be a whole number from 0 to 100");
  }
  if (consumeUserResourcePercent > 100) {
    throw new RangeError("consumeUserResourcePercent must be a whole number from 0 to 100");
  }
  const total = calls.reduce((sum, c) => sum + c.callsPerDay * c.energyPerCall, 0n);
  return ceilDiv(total * BigInt(100 - consumeUserResourcePercent), 100n);
};

/**
 * Sun to stake so the daily energy limit covers `dailyEnergy` plus 30% headroom,
 * at the live ratio TotalEnergyLimit / TotalEnergyWeight. Rounded up to whole TRX.
 */
export const stakeSunFor = (dailyEnergy: bigint, totals: EnergyTotals): bigint => {
  if (totals.totalEnergyLimit <= 0n || totals.totalEnergyWeight <= 0n) {
    throw new RangeError("network energy totals must be above 0");
  }
  if (dailyEnergy <= 0n) return 0n;
  const withHeadroom = ceilDiv(dailyEnergy * (100n + ENERGY_HEADROOM_PERCENT), 100n);
  return ceilDiv(withHeadroom * totals.totalEnergyWeight, totals.totalEnergyLimit) * SUN_PER_TRX;
};

/** Daily energy that `stakedSun` buys at the live ratio, rounded down. */
export const energyForStake = (stakedSun: bigint, totals: EnergyTotals): bigint => {
  if (totals.totalEnergyWeight <= 0n) throw new RangeError("TotalEnergyWeight must be above 0");
  return ((stakedSun / SUN_PER_TRX) * totals.totalEnergyLimit) / totals.totalEnergyWeight;
};

/** The per-call cap of §9.3: twice the most energy any single method used. */
export const originEnergyLimitFor = (energyPerMethod: readonly bigint[]): bigint => {
  const most = energyPerMethod.reduce((max, e) => (e > max ? e : max), 0n);
  return most * 2n;
};
