/** ==============================================================
 * 🧮 UDAWG v1 math
 * ---------------------------------------------------------------
 * Pure bigint mirrors of the live v1 token's integer arithmetic
 * (contracts/udawg-v1/POR.sol and Token.sol). Each function
 * divides in the same order as the Solidity code, so a quote is
 * exact to the base unit, not an estimate. The hardhat-v1 tests
 * compare every function with the deployed bytecode on TRE.
 *
 * HOW TO USE:
 *   const fees = udawgV1FeeTier(reserve);
 *   const quote = udawgV1QuoteBuy({ reserve, totalSupply, buyFee }, trxSun);
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { Quote } from "../types/quote.js";
import type { UdawgV1Account } from "../types/udawg-v1-account.js";
import type { UdawgV1Fees } from "../types/udawg-v1-fees.js";
import type { UdawgV1Reward } from "../types/udawg-v1-reward.js";
import type { UdawgV1State } from "../types/udawg-v1-state.js";

/** v1 fee points per 100% (BASIS_POINT = 4, so 10 ** 4). */
export const UDAWG_V1_FEE_BASIS = 10_000n;

/** airDropClaim mints 21,000,000 UDAWG (6 decimals) per call before launch. */
export const UDAWG_V1_AIRDROP = 21_000_000_000_000n;

/** A buy of an exact multiple of 108 TRX gets a 1% bonus. */
export const UDAWG_V1_BONUS_STEP_SUN = 108_000_000n;

/** Holder rewards add 1/10000 on top as inflation. */
export const UDAWG_V1_INFLATION_DIVISOR = 10_000n;

const TRX = 1_000_000n;

/** [lower bound in sun, buy fee, sell fee], highest first, as _calibrateFees. */
const TIERS: readonly (readonly [bigint, bigint, bigint])[] = [
  [1_000_000_000n * TRX, 9n, 90n],
  [100_000_000n * TRX, 10n, 100n],
  [10_000_000n * TRX, 20n, 200n],
  [1_000_000n * TRX, 30n, 300n],
  [100_000n * TRX, 40n, 400n],
  [10_000n * TRX, 50n, 500n],
  [1_000n * TRX, 60n, 600n],
  [100n * TRX, 70n, 700n],
  [10n * TRX, 80n, 800n],
  [1n * TRX, 90n, 900n],
  [0n, 100n, 1000n],
];

const need = (ok: boolean, message: string): void => {
  if (!ok) throw new RangeError(message);
};

/**
 * Returns the fee points _calibrateFees sets for a reserve, in sun.
 * The contract recalibrates after every buy and sell, so this is the
 * fee the next trade pays.
 */
export const udawgV1FeeTier = (reserveSun: bigint): UdawgV1Fees => {
  need(reserveSun >= 0n, "reserve must not be negative");
  const tier = TIERS.find(([floor]) => reserveSun >= floor) ?? TIERS[TIERS.length - 1];
  if (tier === undefined) throw new RangeError("no fee tier");
  return { buyFee: tier[1], sellFee: tier[2] };
};

/**
 * Returns what _claimReward mints for one holder at `now` (unix
 * seconds). A holder that was never touched (prevClaim 0) gets
 * nothing; the claim only starts their clock.
 */
export const udawgV1PendingReward = (
  state: Pick<UdawgV1State, "hodlSupply" | "totalSupply" | "claimPeriod">,
  account: UdawgV1Account,
  now: bigint,
): UdawgV1Reward => {
  if (account.prevClaim === 0n) return { fromPool: 0n, inflation: 0n, minted: 0n };
  need(now >= account.prevClaim, "now is before the last claim");
  need(state.claimPeriod > 0n && state.totalSupply > 0n, "claimPeriod and totalSupply must be > 0");
  const duration = now - account.prevClaim;
  const reward =
    (duration * account.balance * state.hodlSupply) / state.claimPeriod / state.totalSupply;
  const inflation = reward / UDAWG_V1_INFLATION_DIVISOR;
  const fromPool = reward >= state.hodlSupply ? state.hodlSupply : reward;
  return { fromPool, inflation, minted: fromPool + inflation };
};

/**
 * Returns totalSupply after `account` claims at `now`. A claim moves
 * pool tokens to the holder and adds only the inflation, so buy and
 * sell, which claim for the caller first, price against this value.
 */
export const udawgV1SupplyAfterClaim = (
  state: Pick<UdawgV1State, "hodlSupply" | "totalSupply" | "claimPeriod">,
  account: UdawgV1Account,
  now: bigint,
): bigint => state.totalSupply + udawgV1PendingReward(state, account, now).inflation;

/**
 * Quotes buy() for `trxSun`. `reserve` is the reserve before the buy,
 * `totalSupply` is taken after the buyer's claim (see
 * udawgV1SupplyAfterClaim) and `buyFee` is the current buyFees().
 * `out` is what the buyer receives; `tax` is the fee, of which 3/5
 * goes to the owner and 1/5 to the holder pool.
 */
export const udawgV1QuoteBuy = (
  state: Pick<UdawgV1State, "reserve" | "totalSupply" | "buyFee">,
  trxSun: bigint,
): Quote => {
  need(trxSun >= 0n, "trxSun must not be negative");
  need(state.reserve > 0n, "an empty reserve cannot price a buy");
  const finalSupply = (state.totalSupply * (state.reserve + trxSun)) / state.reserve;
  const weight = finalSupply - state.totalSupply;
  const tax = (weight * state.buyFee) / UDAWG_V1_FEE_BASIS;
  let out = weight - tax;
  if (trxSun % UDAWG_V1_BONUS_STEP_SUN === 0n) out = (out * 101n) / 100n;
  return { out, tax };
};

/**
 * Quotes sell() for `amount` UDAWG base units. `out` is the TRX paid,
 * in sun; `tax` is the fee in UDAWG, of which 3/5 goes to the owner,
 * 2/5 is burnt and 1/5 is added to the holder pool.
 */
export const udawgV1QuoteSell = (
  state: Pick<UdawgV1State, "reserve" | "totalSupply" | "sellFee">,
  amount: bigint,
): Quote => {
  need(amount >= 0n, "amount must not be negative");
  need(state.totalSupply > 0n, "an empty supply cannot price a sell");
  const tax = (amount * state.sellFee) / UDAWG_V1_FEE_BASIS;
  const processed = amount - tax;
  need(processed <= state.totalSupply, "amount exceeds the supply");
  const finalSupply = state.totalSupply - processed;
  const finalReserve = (finalSupply * state.reserve) / state.totalSupply;
  return { out: state.reserve - finalReserve, tax };
};

/** Mirrors exchangeValue(TRXamount): totalSupply * trxSun / reserve. */
export const udawgV1ExchangeValue = (
  state: Pick<UdawgV1State, "reserve" | "totalSupply">,
  trxSun: bigint,
): bigint => {
  need(state.reserve > 0n, "an empty reserve has no exchange value");
  return (state.totalSupply * trxSun) / state.reserve;
};
