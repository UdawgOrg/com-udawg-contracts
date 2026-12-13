#!/usr/bin/env node

/** ==============================================================
 * 🧪 Hardhat test
 * ---------------------------------------------------------------
 * Runs tests/hardhat/*.test.ts (hardhat.config.cjs, tron-solc
 * 0.8.26) and then tests/hardhat-v1/*.test.ts (hardhat.v1.config.cjs,
 * tron-solc 0.5.18) against a local TRON node (TRE). A file passed
 * as an argument runs under the profile of its folder.
 * The plugin starts tronbox/tre in Docker before the run and
 * removes it after, so Docker must be running. TypeScript test
 * files load through tsx because Hardhat 2 has no ESM TypeScript
 * loader of its own.
 *
 * HOW TO RUN:
 *   npm run hardhat:test
 *   npm run hardhat:test -- tests/hardhat/TronStakeV2.test.ts
 *   npm run hardhat:test -- tests/hardhat-v1/UdawgV1.test.ts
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

const PROFILES = [
  ["hardhat", "hardhat.config.cjs", "tron-solc 0.8.26"],
  ["hardhat-v1", "hardhat.v1.config.cjs", "udawg-v1, tron-solc 0.5.18"],
];

const listed = (folder) =>
  fs
    .readdirSync(path.join(repoRoot, "tests", folder))
    .filter((name) => name.endsWith(".test.ts"))
    .sort()
    .map((name) => path.join("tests", folder, name));

const folderOf = (file) => path.normalize(file).split(path.sep)[1];
const picked = forwardedArgs();

process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} --import tsx`.trim();
process.env.NO_PROXY = [process.env.NO_PROXY, "127.0.0.1", "localhost"].filter(Boolean).join(",");

let code = 0;
for (const [folder, config, what] of PROFILES) {
  const files =
    picked.length > 0 ? picked.filter((file) => folderOf(file) === folder) : listed(folder);
  if (files.length === 0) continue;
  code = runTool({
    label: `hardhat:test (${what})`,
    bin: "hardhat",
    args: ["--config", config, "test", ...files],
  });
  if (code !== 0) break;
}
process.exitCode = code;
