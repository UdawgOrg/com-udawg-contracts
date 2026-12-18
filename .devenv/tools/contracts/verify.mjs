#!/usr/bin/env node

/** ==============================================================
 * 🔍 Tronscan verification bundle
 * ---------------------------------------------------------------
 * Writes verification/<network>/<Contract>/ for every deployable
 * contract under contracts/<suite>/:
 * standard-input.json (the exact solc standard JSON input, sources
 * included) and settings.json (compiler 0.8.26, optimizer 200,
 * Cancun, viaIR, license Apache-2.0). Upload them on Tronscan's
 * contract verification page with the ABI-encoded constructor
 * arguments from the executed migration proposal.
 *
 * HOW TO RUN:
 *   npm run contracts:verify -- shasta
 *   npm run contracts:verify -- mainnet
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `contracts:verify`.
 *
 * @module contracts-verify
 */

import { boxBanner, boxDone, logOk } from "../../lib/tool-lib.mjs";
import { COMPILER, buildInfoOf, deployableContracts, networkArg, writeStableJson } from "./lib.mjs";

const network = networkArg();
boxBanner(`▶️  contracts:verify — ${network}`);

for (const contract of deployableContracts()) {
  const info = buildInfoOf(contract);
  const dir = `verification/${network}/${contract.name}`;
  writeStableJson(`${dir}/standard-input.json`, info.input);
  writeStableJson(`${dir}/settings.json`, {
    contract: `${contract.source}:${contract.name}`,
    solcVersion: info.solcVersion,
    license: "Apache-2.0",
    ...COMPILER,
  });
  logOk(dir);
}
boxDone("contracts:verify");
