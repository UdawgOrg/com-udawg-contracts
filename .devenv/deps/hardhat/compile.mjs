#!/usr/bin/env node

/** ==============================================================
 * ⛓️ Hardhat compile
 * ---------------------------------------------------------------
 * Compiles contracts/ with tron-solc 0.8.26 through
 * @openzeppelin/hardhat-tron (optimizer 200, Cancun, viaIR) and
 * regenerates the typechain typings in types/typechain/.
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

process.exitCode = runTool({
  label: "hardhat:compile",
  bin: "hardhat",
  args: ["compile"].concat(forwardedArgs()),
});
