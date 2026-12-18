#!/usr/bin/env node

/** ==============================================================
 * ⚡ Energy sponsorship (D15)
 * ---------------------------------------------------------------
 * propose: writes proposals/<network>/energy-<Contract>.json, the
 * unsigned UpdateSettingContract and UpdateEnergyLimitContract
 * that the contract's origin account signs, from
 * energy/sponsorship.json. estimate: measures energy_used per
 * public method with triggerconstantcontract and writes that
 * network's section of energy/estimate.json, with the per-call cap
 * and the TRX to stake for the daily budget. Nothing is signed or
 * sent, and no key is read.
 *
 * HOW TO RUN:
 *   npm run contracts:energy -- TronStakeV2 mainnet
 *   npm run contracts:energy:udawg-v1
 *   npm run contracts:energy:estimate -- mainnet
 *   npm run contracts:energy:estimate -- shasta --from T...
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm scripts `contracts:energy`, `contracts:energy:udawg-v1`, `contracts:energy:estimate`.
 * @module contracts-energy
 */

import { loadEnv } from "../../lib/load-env.mjs";
import { forwardedArgs, logError, runTool } from "../../lib/tool-lib.mjs";

loadEnv();

const [command = "", ...rest] = forwardedArgs();
if (command !== "propose" && command !== "estimate") {
  logError("usage: node .devenv/tools/contracts/energy.mjs propose|estimate ...");
  process.exit(1);
}

process.env.ENERGY_ARGS = JSON.stringify([command, ...rest]);
process.exitCode = runTool({
  label: `contracts:energy ${command} ${rest.join(" ")}`.trim(),
  bin: "tsx",
  args: ["scripts/energy/main.ts"],
});
