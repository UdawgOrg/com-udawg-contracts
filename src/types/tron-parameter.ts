/** ==============================================================
 * 🧩 TronWeb parameter
 * ---------------------------------------------------------------
 * One argument passed to TronWeb's transaction builder.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** One ABI-typed argument, the way TronWeb's transaction builder takes it. */
export interface TronParameter {
  readonly type: string;
  readonly value: string;
}
