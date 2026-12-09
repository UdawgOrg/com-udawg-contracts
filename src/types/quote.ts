/** ==============================================================
 * 💱 Quote
 * ---------------------------------------------------------------
 * A buy or sell quote from TronStakeV2.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** `out` is UDAWG base units for a buy and sun for a sell. `tax` is UDAWG base units. */
export interface Quote {
  readonly out: bigint;
  readonly tax: bigint;
}
