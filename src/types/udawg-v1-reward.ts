/** ==============================================================
 * 🎁 UDAWG v1 holder reward
 * ---------------------------------------------------------------
 * What _claimReward mints for one holder: the share of the pool
 * it burns and the 0.01% inflation it adds on top.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** The result of a v1 holder reward claim. */
export interface UdawgV1Reward {
  /** Taken out of hodlSupply. */
  readonly fromPool: bigint;
  /** Newly added on top: fromPool / 10000 before the pool cap. */
  readonly inflation: bigint;
  /** Credited to the holder: fromPool + inflation. */
  readonly minted: bigint;
}
