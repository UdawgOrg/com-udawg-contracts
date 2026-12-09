/** ==============================================================
 * 🧾 UDAWG v1 market state
 * ---------------------------------------------------------------
 * The views of the live v1 token that every buy, sell and reward
 * quote needs, read in one go. Amounts are bigint: TRX in sun,
 * UDAWG in base units (6 decimals). Fees are v1 fee points, where
 * 10000 points is 100%.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** The v1 market views a quote needs. */
export interface UdawgV1State {
  /** TRX held by the token contract, in sun. */
  readonly reserve: bigint;
  /** circulatingSupply + hodlSupply, in UDAWG base units. */
  readonly totalSupply: bigint;
  /** Tokens held by accounts, in UDAWG base units. */
  readonly circulatingSupply: bigint;
  /** The holder reward pool, in UDAWG base units. */
  readonly hodlSupply: bigint;
  /** Current buy fee in points of 10000. */
  readonly buyFee: bigint;
  /** Current sell fee in points of 10000. */
  readonly sellFee: bigint;
  /** Seconds over which a holder earns a full share of the pool. */
  readonly claimPeriod: bigint;
}
