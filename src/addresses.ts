/** ==============================================================
 * 📒 Addresses
 * ---------------------------------------------------------------
 * Reads the address book generated from deployments/*.json.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { deployments } from "./abi/deployments.js";
import { NotDeployedError } from "./base/not-deployed-error.js";
import type { AddressBook } from "./types/address-book.js";
import type { ContractName } from "./types/contract-name.js";
import type { Network } from "./types/network.js";

/** The whole address book of one network. */
export const addressBook = (network: Network): AddressBook => deployments[network];

/** The address of one contract, or a NotDeployedError. Never a guess. */
export const addressOf = (network: Network, contract: ContractName): string => {
  const address = deployments[network].contracts[contract];
  if (address === null) throw new NotDeployedError(network, contract);
  return address;
};
