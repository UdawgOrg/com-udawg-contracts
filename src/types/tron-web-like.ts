/** ==============================================================
 * 🔌 TronWeb surface
 * ---------------------------------------------------------------
 * The part of TronWeb 6 this package calls. A TronWeb instance fits it.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { TronParameter } from "./tron-parameter.js";

/** The part of TronWeb this package uses, so the package never needs a TronWeb import at runtime. */
export interface TronWebLike {
  readonly transactionBuilder: {
    triggerSmartContract(
      contractAddress: string,
      functionSelector: string,
      options: { callValue?: number; feeLimit?: number },
      parameter: TronParameter[],
      issuerAddress: string,
    ): Promise<{ result: { result?: boolean; message?: string }; transaction: unknown }>;
    triggerConstantContract(
      contractAddress: string,
      functionSelector: string,
      options: Record<string, never>,
      parameter: TronParameter[],
      issuerAddress?: string,
    ): Promise<{ result: { result?: boolean; message?: string }; constant_result?: string[] }>;
  };
}
