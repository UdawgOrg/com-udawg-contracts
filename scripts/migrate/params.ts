/** ==============================================================
 * 🎛️ Network params
 * ---------------------------------------------------------------
 * Reads migrations/params/<network>.json: the accounts (timelock,
 * multisig) and amounts (opening mint, rent rate) a migration
 * needs. Amounts are decimal strings and become bigint here, so
 * they never pass through a JS number. A value that is not decided
 * yet is null, and any migration that reads it stops there: a
 * proposal never carries a guessed timelock or amount.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import type { MigrationNetwork, NetworkParams } from "./types.js";

const DECIMAL = /^(0|[1-9][0-9]*)$/;

/** Loads and validates one network's params. */
export const loadParams = (root: string, network: MigrationNetwork): NetworkParams => {
  const file = path.join(root, "migrations", "params", `${network}.json`);
  if (!fs.existsSync(file)) throw new Error(`migrations/params/${network}.json is missing`);
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<NetworkParams>;
  const accounts = raw.accounts ?? {};
  const amounts = raw.amounts ?? {};
  for (const [key, value] of Object.entries(amounts)) {
    if (value !== null && (typeof value !== "string" || !DECIMAL.test(value))) {
      throw new Error(
        `migrations/params/${network}.json amounts.${key}: use a decimal string or null`,
      );
    }
  }
  for (const [key, value] of Object.entries(accounts)) {
    if (value !== null && typeof value !== "string") {
      throw new Error(`migrations/params/${network}.json accounts.${key}: use a string or null`);
    }
  }
  return { accounts, amounts };
};

/** One amount as bigint. */
export const amountOf = (params: NetworkParams, network: string, name: string): bigint => {
  const value = params.amounts[name];
  if (value === undefined) throw new Error(`migrations/params/${network}.json: no amounts.${name}`);
  if (value === null) {
    throw new Error(`migrations/params/${network}.json amounts.${name} is null: decide it first`);
  }
  return BigInt(value);
};
