/** ==============================================================
 * 👤 UDAWG v1 account
 * ---------------------------------------------------------------
 * One holder's balance and the time of their last reward claim,
 * which together decide their pending holder reward.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** One holder's v1 balance and last claim time. */
export interface UdawgV1Account {
  /** Balance in UDAWG base units. */
  readonly balance: bigint;
  /** Unix seconds of the last claim; 0 means never touched. */
  readonly prevClaim: bigint;
}
