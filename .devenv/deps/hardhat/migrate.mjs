#!/usr/bin/env node

/** ==============================================================
 * 🚚 Hardhat migrate
 * ---------------------------------------------------------------
 * Runs scripts/migrate/main.ts with tsx against the Hardhat
 * runtime (HARDHAT_NETWORK=tre). I do not use `hardhat run`,
 * because it forks .ts scripts through ts-node, which this repo
 * does not install. main.ts compiles before up and propose. The
 * command and its arguments travel in MIGRATE_* env vars.
 *
 * migrate:up on tre needs the local node: start it with
 * `npm run tron:node:start` and watch it in Docker Desktop as
 * com-udawg-tre.
 *
 * HOW TO RUN:
 *   npm run migrate:status  -- tre|shasta|mainnet
 *   npm run migrate:up      -- tre [--to 004]
 *   npm run migrate:propose -- shasta|mainnet [--to 003]
 *   npm run migrate:record  -- shasta|mainnet 001 UdawgV2=T...
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm scripts `migrate:status`, `migrate:up`, `migrate:propose`, `migrate:record`.
 *
 * @module hardhat-migrate
 */

import { loadEnv } from "../../lib/load-env.mjs";
import { logError, runTool } from "../../lib/tool-lib.mjs";

loadEnv();

const COMMANDS = ["status", "up", "propose", "record"];
const command = process.argv[2] ?? "";
if (!COMMANDS.includes(command)) {
  logError(`usage: node .devenv/deps/hardhat/migrate.mjs ${COMMANDS.join("|")} <network> ...`);
  process.exit(1);
}

const [network = "", ...rest] = process.argv.slice(3);
let to = "";
const extra = [];
for (let index = 0; index < rest.length; index += 1) {
  if (rest[index] === "--to") {
    to = rest[index + 1] ?? "";
    index += 1;
  } else {
    extra.push(rest[index]);
  }
}

if (command === "up" && network === "tre") {
  const url = process.env.TRE_URL || "http://127.0.0.1:8090/jsonrpc";
  const reachable = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
    signal: AbortSignal.timeout(3000),
  })
    .then((response) => response.ok)
    .catch(() => false);
  if (!reachable) {
    logError(`no TRON node at ${url}: run npm run tron:node:start first`);
    process.exit(1);
  }
}

process.env.MIGRATE_COMMAND = command;
process.env.MIGRATE_NETWORK = network;
process.env.MIGRATE_TO = to;
process.env.MIGRATE_EXTRA = JSON.stringify(extra);
process.env.HARDHAT_NETWORK = "tre";
process.exitCode = runTool({
  label: `migrate:${command} ${network}`.trim(),
  bin: "tsx",
  args: ["scripts/migrate/main.ts"],
});
