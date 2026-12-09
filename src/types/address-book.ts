/** ==============================================================
 * 📒 Address book
 * ---------------------------------------------------------------
 * Shape of deployments/<network>.json.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ContractName } from "./contract-name.js";
import type { MigrationRecord } from "./migration-record.js";
import type { Network } from "./network.js";

/** One network's addresses. `null` means not deployed there. */
export interface AddressBook {
  readonly network: Network;
  readonly chainId: string;
  readonly contracts: Readonly<Record<ContractName, string | null>>;
  /** Migrations applied on this network, in order. */
  readonly migrations: readonly MigrationRecord[];
}
