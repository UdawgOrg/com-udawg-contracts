#!/usr/bin/env node

/** ==============================================================
 * 🔏 Contracts proposal sign and broadcast
 * ---------------------------------------------------------------
 * `sign` compiles, builds the proposal's transactions once and
 * serves a page on 127.0.0.1 where the TronLink extension signs
 * them; each signature lands in the proposal file. `broadcast`
 * sends the signed transactions once they reach the permission
 * threshold and records a migration's addresses. No key ever
 * passes through this script. Runs scripts/proposal/main.ts.
 *
 * HOW TO RUN:
 *   npm run contracts:proposal:sign -- shasta proposals/shasta/001-udawg-v2-token.json --from T...
 *   npm run contracts:proposal:sign -- mainnet <file> --permission-id 2
 *   npm run contracts:proposal:broadcast -- shasta proposals/shasta/001-udawg-v2-token.json
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm scripts `contracts:proposal:sign`, `contracts:proposal:broadcast`.
 *
 * @module contracts-proposal
 */

import { loadEnv } from "../../lib/load-env.mjs";
import { forwardedArgs, logError, runTool } from "../../lib/tool-lib.mjs";

loadEnv();

const command = process.argv[2] ?? "";
if (command !== "sign" && command !== "broadcast") {
  logError("usage: node .devenv/tools/contracts/proposal.mjs sign|broadcast <network> <file> ...");
  process.exit(1);
}
const rest = forwardedArgs().filter((arg, index) => !(index === 0 && arg === command));

if (command === "sign") {
  const compiled = runTool({
    label: "hardhat:compile",
    bin: "hardhat",
    args: ["compile", "--quiet"],
  });
  if (compiled !== 0) process.exit(compiled);
}

process.env.PROPOSAL_ARGS = JSON.stringify([command, ...rest]);
process.env.HARDHAT_NETWORK = "tre";
process.exitCode = runTool({
  label: `contracts:proposal:${command} ${rest.join(" ")}`.trim(),
  bin: "tsx",
  args: ["scripts/proposal/main.ts"],
});
