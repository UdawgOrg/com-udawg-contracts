#!/usr/bin/env node

/** ==============================================================
 * ⛓️ Hardhat compile
 * ---------------------------------------------------------------
 * Compiles both compiler profiles through @openzeppelin/hardhat-tron,
 * which runs one tron-solc version per Hardhat run:
 *   1. contracts/ (all suites but udawg-v1) with tron-solc 0.8.26,
 *      optimizer 200, Cancun, viaIR -> artifacts/, types/typechain/
 *   2. contracts/udawg-v1/ with tron-solc 0.5.18, optimizer on (the
 *      live v1 settings) -> artifacts-v1/, types/typechain-v1/
 * Extra arguments such as --force go to both runs.
 *
 * HOW TO RUN:
 *   npm run hardhat:compile
 *   node .devenv/deps/hardhat/compile.mjs
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `hardhat:compile`.
 *
 * @module hardhat-compile
 */

import { forwardedArgs, runTool } from "../../lib/tool-lib.mjs";

const PROFILES = [
  ["hardhat:compile (tron-solc 0.8.26)", "hardhat.config.cjs"],
  ["hardhat:compile udawg-v1 (tron-solc 0.5.18)", "hardhat.v1.config.cjs"],
];

let code = 0;
for (const [label, config] of PROFILES) {
  code = runTool({
    label,
    bin: "hardhat",
    args: ["--config", config, "compile"].concat(forwardedArgs()),
  });
  if (code !== 0) break;
}
process.exitCode = code;
