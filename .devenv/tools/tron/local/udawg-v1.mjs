#!/usr/bin/env node

/** ==============================================================
 * 🐶 Deploy a UDAWG v1 copy on the local TRON node
 * ---------------------------------------------------------------
 * Deploys the unchanged UDAWG v1 bytecode (`artifacts-v1/`, the
 * live `UpDawg` contract) on the local node, so the apps and
 * services run against a real v1 with `TRON_NETWORK=local`
 * (ARCHITECTURE D25). Trading opens at once (`LaunchTime` is now),
 * and `--reserve-trx` seeds the TRX reserve. It prints the address
 * to put in `UDAWG_V1_ADDRESS`. The node keeps no state across a
 * restart, so run it again after `tron:node:start`. It refuses any
 * non-local host, and it never touches Shasta or mainnet.
 *
 * HOW TO RUN:
 *   npm run tron:local:udawg-v1
 *   npm run tron:local:udawg-v1 -- --supply 1000000 --reserve-trx 1000
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `tron:local:udawg-v1` — local UDAWG v1 copy.
 *
 * @module tron-local-udawg-v1
 *
 * @example
 * //   npm run tron:local:udawg-v1 -- --reserve-trx 500
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { loadEnv } from "../../../lib/load-env.mjs";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logInfo,
  logOk,
  repoRoot,
} from "../../../lib/tool-lib.mjs";
import { localTronWeb, parseTrxToSun, sunForTronWeb } from "./lib.mjs";

loadEnv();
boxBanner("🐶 tron:local:udawg-v1");
const args = forwardedArgs();
const flag = (name, fallback) => {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback;
};
try {
  const supply = flag("--supply", "1000000");
  if (!/^\d+$/.test(supply)) throw new Error(`--supply must be whole UDAWG: "${supply}"`);
  const reserveSun = parseTrxToSun(flag("--reserve-trx", "1000"));
  const artifact = JSON.parse(
    readFileSync(
      path.join(repoRoot, "artifacts-v1/contracts/udawg-v1/Token.sol/UpDawg.json"),
      "utf8",
    ),
  );
  const tronWeb = await localTronWeb(process.env);
  const launchTime = BigInt(Math.floor(Date.now() / 1000) - 60);
  logGo(`deploy UpDawg (UDAWG, 6 decimals, ${supply} initial) with ${reserveSun} sun reserve`);
  const contract = await tronWeb.contract().new({
    abi: artifact.abi,
    bytecode: artifact.bytecode,
    parameters: ["UpDawg", "UDAWG", 6, supply, "86400", launchTime.toString()],
    callValue: sunForTronWeb(reserveSun),
    feeLimit: 1_000_000_000,
  });
  const address = tronWeb.address.fromHex(contract.address);
  logOk(`UDAWG v1 copy: ${address}`);
  logInfo(`Set UDAWG_V1_ADDRESS=${address} with TRON_NETWORK=local in each service's .envs file.`);
  boxDone("tron:local:udawg-v1");
} catch (error) {
  logError(error instanceof Error ? error.message : JSON.stringify(error));
  logError("Is the node up? npm run tron:node:start");
  process.exitCode = 1;
}
