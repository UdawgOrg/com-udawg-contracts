#!/usr/bin/env node

/** ==============================================================
 * 💸 Fund an address on the local TRON node
 * ---------------------------------------------------------------
 * Sends test TRX from the TRE dev account to an address on the
 * local node (`com-udawg-tre`, started by `npm run tron:node:start`),
 * so a TronLink wallet pointed at http://127.0.0.1:8090 can try the
 * apps with `TRON_NETWORK=local`. This TRX exists only on the local
 * node and is worthless. The script refuses any non-local host.
 *
 * HOW TO RUN:
 *   npm run tron:local:fund -- T... 5000
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `tron:local:fund` — sends local test TRX.
 *
 * @module tron-local-fund
 *
 * @example
 * //   npm run tron:local:fund -- TBLUAJ22D6TagPUXjqi5UmqEYx9RdfkiAX 100
 */

import { loadEnv } from "../../../lib/load-env.mjs";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logOk,
} from "../../../lib/tool-lib.mjs";
import { localTronWeb, parseTrxToSun, sunForTronWeb } from "./lib.mjs";

loadEnv();
boxBanner("💸 tron:local:fund");
const [to, amount = "1000"] = forwardedArgs();
try {
  const tronWeb = await localTronWeb(process.env);
  if (!to || !tronWeb.isAddress(to))
    throw new Error("usage: npm run tron:local:fund -- <T-address> [trx]");
  const sun = parseTrxToSun(amount);
  logGo(`send ${amount} TRX from the TRE dev account to ${to}`);
  const result = await tronWeb.trx.sendTransaction(to, sunForTronWeb(sun));
  if (!result?.result) throw new Error(`the node refused the transfer: ${JSON.stringify(result)}`);
  const balance = BigInt(await tronWeb.trx.getBalance(to));
  logOk(`sent: ${result.txid ?? result.transaction?.txID}; ${to} now holds ${balance} sun`);
  boxDone("tron:local:fund");
} catch (error) {
  logError(error instanceof Error ? error.message : String(error));
  logError("Is the node up? npm run tron:node:start");
  process.exitCode = 1;
}
