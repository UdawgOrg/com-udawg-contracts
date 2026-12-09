/** ==============================================================
 * 🔒 Stake position
 * ---------------------------------------------------------------
 * One account's position in TRC20Stakeable.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Amounts are UDAWG base units. */
export interface StakePosition {
  readonly staked: bigint;
  readonly earned: bigint;
  readonly unstakeCount: bigint;
}
