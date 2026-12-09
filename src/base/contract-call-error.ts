/** ==============================================================
 * ⚠️ Contract call error
 * ---------------------------------------------------------------
 * A constant call or a transaction build that the node refused.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** The node refused a call, or answered with fewer words than the method returns. */
export class ContractCallError extends Error {
  readonly method: string;

  constructor(method: string, reason: string) {
    super(`${method}: ${reason}`);
    this.name = "ContractCallError";
    this.method = method;
  }
}
