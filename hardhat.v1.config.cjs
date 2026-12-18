/** ==============================================================
 * ⛓️ Hardhat config — UDAWG v1 (TRON, tron-solc 0.5.18)
 * ---------------------------------------------------------------
 * The live UDAWG v1 token (TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k) was
 * compiled with tron-solc 0.5.18 and the optimizer on, as its
 * Tronscan verification records. @openzeppelin/hardhat-tron runs
 * one compiler per Hardhat run, so contracts/udawg-v1/ builds here,
 * in its own artifacts and cache folders, and hardhat.config.cjs
 * leaves that folder out of the 0.8.26 build.
 *
 * Both configs share the com-udawg-tre node, so v1 and v2 tests talk
 * to the same local chain.
 *
 * HOW TO RUN:
 *   npm run hardhat:compile   (builds both profiles)
 *   npm run hardhat:test      (runs both test folders)
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

const base = require("./hardhat.config.cjs");

/** @type {import("hardhat/config").HardhatUserConfig} */
module.exports = {
  ...base,
  solidity: {
    version: "0.5.18",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      metadata: { useLiteralContent: true },
    },
  },
  tre: { ...base.tre, compiler: { target: "tron" } },
  paths: {
    sources: "contracts/udawg-v1",
    tests: "tests/hardhat-v1",
    artifacts: "artifacts-v1",
    cache: "cache-v1",
  },
  typechain: { ...base.typechain, outDir: "types/typechain-v1" },
};
