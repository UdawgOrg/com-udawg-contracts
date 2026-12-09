/** ==============================================================
 * 🏦 Reserve snapshot
 * ---------------------------------------------------------------
 * TronStakeV2 Proof of Reserve views, read in one call.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Every TRX amount is in sun. `price` is sun per 1e18 UDAWG base units. */
export interface ReserveSnapshot {
  readonly reserve: bigint;
  readonly liquid: bigint;
  readonly frozen: bigint;
  readonly delegated: bigint;
  readonly unfreezing: bigint;
  readonly price: bigint;
  readonly freezeTarget: bigint;
}
