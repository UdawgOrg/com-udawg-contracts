/** ==============================================================
 * 📄 Proposal files
 * ---------------------------------------------------------------
 * Reads and writes a proposal file, keeping its keys sorted and a
 * trailing newline, so the diff of every signature is small and
 * reviewable in a pull request.
 *
 * HOW TO RUN:
 *   import { readProposal, writeProposal } from "./file.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import type { ProposalFile } from "./types.js";

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
};

/** Reads a proposal and checks it has steps for `network`. */
export const readProposal = (file: string, network: string): ProposalFile => {
  const proposal = JSON.parse(fs.readFileSync(file, "utf8")) as ProposalFile;
  if (proposal.network !== network) {
    throw new Error(`${file} is for ${proposal.network}, not ${network}`);
  }
  if (!Array.isArray(proposal.steps) || proposal.steps.length === 0) {
    throw new Error(`${file} has no steps`);
  }
  return proposal;
};

/** Writes a proposal with sorted keys. */
export const writeProposal = (file: string, proposal: ProposalFile): void => {
  fs.writeFileSync(file, `${JSON.stringify(sortKeys(proposal), null, 2)}\n`);
};
