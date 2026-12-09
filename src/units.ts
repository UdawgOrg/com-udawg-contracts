/** ==============================================================
 * 💰 Units
 * ---------------------------------------------------------------
 * TRX (sun) and UDAWG base units stay separate. Every amount is a bigint.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Sun per TRX. */
export const SUN_PER_TRX = 1_000_000n;

/** UDAWG base units per UDAWG (6 decimals). Not the same unit as sun. */
export const UDAWG_BASE_PER_UDAWG = 1_000_000n;

/** Base units behind TronStakeV2.price(): 1e18 base units = one trillion UDAWG. */
export const PRICE_UNIT = 1_000_000_000_000_000_000n;

/** Basis points denominator. */
export const BPS = 10_000n;

/**
 * TronWeb takes `callValue` as a JavaScript number. This refuses any amount it cannot hold
 * exactly instead of rounding it (D14).
 */
export const toCallValue = (sun: bigint): number => {
  if (sun < 0n || sun > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`callValue ${sun.toString()} sun is outside the safe integer range`);
  }
  return Number(sun);
};

/** A uint256 argument for TronWeb, as a decimal string. Rejects negatives and overflow. */
export const toUint256 = (value: bigint): string => {
  if (value < 0n || value >= 1n << 256n) {
    throw new RangeError(`${value.toString()} is not a uint256`);
  }
  return value.toString();
};
