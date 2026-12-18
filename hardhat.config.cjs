/** ==============================================================
 * ⛓️ Hardhat config (TRON)
 * ---------------------------------------------------------------
 * Compiles contracts/ with tron-solc 0.8.26 through
 * @openzeppelin/hardhat-tron and runs the tests on a local TRON
 * node (TRE) that the plugin starts in Docker. The four compiler
 * settings match @openzeppelin/tron-contracts and the Tronscan
 * verification bundle: optimizer 200 runs, Cancun, viaIR.
 *
 * This file is CommonJS because Hardhat 2 loads its config with
 * require() and the package is "type": "module".
 *
 * Sources live in one folder per suite (contracts/<suite>/), and
 * the numbered files in migrations/ deploy them in order. The
 * local node runs as the com-udawg-tre container, so a node started
 * with `npm run tron:node:start` is reused by the tests.
 *
 * It loads `.envs/` first (see `.envs/.env.sample`): TRE_URL,
 * TRE_IMAGE and TRE_PRIVATE_KEY apply to the local node only, and
 * TRE_PRIVATE_KEY stays empty in every sample.
 *
 * HOW TO RUN:
 *   npm run hardhat:compile
 *   npm run hardhat:test
 *   npm run migrate:up -- tre
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

// 📥 Load .envs/ first (Node's built-in process.loadEnvFile, no dotenv).
// A value already set in the shell wins. Empty values fall back below.
require("./.devenv/lib/load-env.mjs").loadEnv();

require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");
require("@openzeppelin/hardhat-tron");
require("@typechain/hardhat");

/** Well-known TRE dev key. Local node only: never fund it on Shasta or mainnet. */
const TRE_DEV_KEY = "0xdd23ca549a97cb330b011aebb674730df8b14acaee42d211ab45692699ab8ba5";

/** @type {import("hardhat/config").HardhatUserConfig} */
module.exports = {
  solidity: {
    version: "0.8.26",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "cancun",
      viaIR: true,
      metadata: { bytecodeHash: "ipfs", useLiteralContent: true },
    },
  },
  tre: {
    autoStart: true,
    image: process.env.TRE_IMAGE || "tronbox/tre:dev",
    containerName: "com-udawg-tre",
    // Host port 8090 (ARCHITECTURE D23); the container always listens on 9090.
    port: 8090,
    compiler: { target: "tron", exclude: ["contracts/udawg-v1/**"] },
  },
  defaultNetwork: "tre",
  networks: {
    tre: {
      url: process.env.TRE_URL || "http://127.0.0.1:8090/jsonrpc",
      tron: true,
      // TRE only. Shasta and mainnet deploy through the timelocked multisig proposal.
      accounts: [process.env.TRE_PRIVATE_KEY || TRE_DEV_KEY],
    },
  },
  paths: {
    sources: "contracts",
    tests: "tests/hardhat",
    artifacts: "artifacts",
    cache: "cache",
  },
  typechain: {
    outDir: "types/typechain",
    target: "ethers-v6",
    node16Modules: true,
  },
  mocha: { timeout: 300_000 },
};
