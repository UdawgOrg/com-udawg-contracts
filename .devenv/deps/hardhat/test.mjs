#!/usr/bin/env node

/** ==============================================================
 * 🧪 Hardhat test
 * ---------------------------------------------------------------
 * Runs tests/hardhat/*.test.ts against a local TRON node (TRE).
 * The plugin starts tronbox/tre in Docker before the run and
 * removes it after, so Docker must be running. TypeScript test
 * files load through tsx because Hardhat 2 has no ESM TypeScript
 * loader of its own.
 *
 * HOW TO RUN:
 *   npm run hardhat:test
 *   npm run hardhat:test -- tests/hardhat/TronStakeV2.test.ts
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `hardhat:test`.
 *
 * @module hardhat-test
 */

import fs from "node:fs";
import path from "node:path";
import { forwardedArgs, repoRoot, runTool } from "../../lib/tool-lib.mjs";

const dir = path.join(repoRoot, "tests", "hardhat");
const picked = forwardedArgs();
const files =
  picked.length > 0
    ? picked
    : fs
        .readdirSync(dir)
        .filter((name) => name.endsWith(".test.ts"))
        .sort()
        .map((name) => path.join("tests", "hardhat", name));

process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} --import tsx`.trim();
process.exitCode = runTool({
  label: "hardhat:test",
  bin: "hardhat",
  args: ["test", ...files],
});
