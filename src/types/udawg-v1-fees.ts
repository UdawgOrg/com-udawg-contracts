/** ==============================================================
 * 💸 UDAWG v1 fee tier
 * ---------------------------------------------------------------
 * The buy and sell fee points that _calibrateFees sets for a
 * reserve size.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** v1 buy and sell fee points (of 10000) for one reserve size. */
export interface UdawgV1Fees {
  readonly buyFee: bigint;
  readonly sellFee: bigint;
}
