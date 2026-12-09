/** ==============================================================
 * 🚫 Not deployed
 * ---------------------------------------------------------------
 * Thrown instead of guessing an address.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ContractName } from "../types/contract-name.js";
import type { Network } from "../types/network.js";

/** A contract has no address on that network yet. */
export class NotDeployedError extends Error {
  readonly network: Network;
  readonly contract: ContractName;

  constructor(network: Network, contract: ContractName) {
    super(`${contract} is not deployed on ${network}`);
    this.name = "NotDeployedError";
    this.network = network;
    this.contract = contract;
  }
}
