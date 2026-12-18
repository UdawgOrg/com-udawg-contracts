/** ==============================================================
 * 📜 Contracts tooling helpers
 * ---------------------------------------------------------------
 * Shared reads for the verification writer: the
 * network argument, the compiler settings, the artifacts and their
 * build-info. Output is stable JSON, so a second run on the same
 * commit writes the same bytes.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Helpers for `.devenv/tools/contracts/*`.
 *
 * @module contracts-lib
 */

import fs from "node:fs";
import path from "node:path";
import { logError, repoRoot } from "../../lib/tool-lib.mjs";

/**
 * Every deployable contract under contracts/<suite>/: concrete
 * contracts only, so interfaces, abstract bases and the test-only
 * mocks/ folders are left out. A new suite is picked up without
 * editing this list.
 *
 * @returns {{ name: string, source: string }[]} Sorted by source, then name.
 */
export function deployableContracts() {
  const root = path.join(repoRoot, "artifacts", "contracts");
  if (!fs.existsSync(root)) {
    logError(`${root} is missing: run npm run hardhat:compile`);
    process.exit(1);
  }
  /** @type {{ name: string, source: string }[]} */
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (!entry.isDirectory()) continue;
      if (entry.name === "mocks" || entry.name === "interfaces") continue;
      if (!entry.name.endsWith(".sol")) {
        walk(full);
        continue;
      }
      for (const file of fs.readdirSync(full)) {
        if (!file.endsWith(".json") || file.endsWith(".dbg.json")) continue;
        const artifact = JSON.parse(fs.readFileSync(path.join(full, file), "utf8"));
        if (artifact.bytecode === "0x") continue;
        found.push({ name: artifact.contractName, source: artifact.sourceName });
      }
    }
  };
  walk(root);
  return found.sort((a, b) =>
    a.source === b.source ? a.name.localeCompare(b.name) : a.source.localeCompare(b.source),
  );
}

export const NETWORKS = ["shasta", "mainnet"];

/** The four locked compiler settings (D17). */
export const COMPILER = {
  compiler: "tron-solc 0.8.26",
  optimizer: { enabled: true, runs: 200 },
  evmVersion: "cancun",
  viaIR: true,
};

/**
 * Reads and validates the network argument.
 *
 * @returns {string} `shasta` or `mainnet`.
 */
export function networkArg() {
  const network = process.argv[2];
  if (!NETWORKS.includes(network ?? "")) {
    logError(`usage: npm run <script> -- ${NETWORKS.join("|")}`);
    process.exit(1);
  }
  return /** @type {string} */ (network);
}

/**
 * Loads the build-info that produced an artifact.
 *
 * @param {{ name: string, source: string }} contract - Contract entry.
 * @returns {{ solcVersion: string, input: { settings: Record<string, unknown> } }} The build-info.
 */
export function buildInfoOf(contract) {
  const dbg = path.join(repoRoot, "artifacts", contract.source, `${contract.name}.dbg.json`);
  const { buildInfo } = JSON.parse(fs.readFileSync(dbg, "utf8"));
  return JSON.parse(fs.readFileSync(path.resolve(path.dirname(dbg), buildInfo), "utf8"));
}

/**
 * Writes JSON with sorted object keys and a trailing newline.
 *
 * @param {string} file - Repo-relative path.
 * @param {unknown} value - Data.
 * @returns {void}
 */
export function writeStableJson(file, value) {
  const sort = (v) =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, sort(v[k])]),
          )
        : v;
  const full = path.join(repoRoot, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `${JSON.stringify(sort(value), null, 2)}\n`);
}
