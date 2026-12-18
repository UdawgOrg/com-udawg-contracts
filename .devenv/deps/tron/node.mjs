#!/usr/bin/env node

/** ==============================================================
 * ⛓️ Local TRON node
 * ---------------------------------------------------------------
 * Starts tronbox/tre in Docker as com-udawg-tre on 127.0.0.1:8090,
 * the same name and settings the Hardhat plugin uses, waits until
 * it answers, and mines one block past genesis (a deploy at block
 * 0 fails). Leave it running to watch migrate:up and
 * hardhat:test in Docker Desktop; the tests reuse it when it is
 * up. The node keeps no state across restarts.
 *
 * HOW TO RUN:
 *   npm run tron:node:start
 *   npm run tron:node:stop
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm scripts `tron:node:start` and `tron:node:stop`.
 *
 * @module tron-node
 */

import { spawnSync } from "node:child_process";
import { loadEnv } from "../../lib/load-env.mjs";
import { boxBanner, boxDone, logError, logOk, sleep } from "../../lib/tool-lib.mjs";

loadEnv();

const IMAGE = process.env.TRE_IMAGE || "tronbox/tre:dev";
const NAME = "com-udawg-tre";
const URL = "http://127.0.0.1:8090";
const action = process.argv[2];

const rpc = async (route, method) => {
  const response = await fetch(`${URL}${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [] }),
    signal: AbortSignal.timeout(2000),
  });
  return response.ok;
};

const docker = (args) => spawnSync("docker", args, { stdio: "inherit" }).status ?? 1;

if (action === "stop") {
  boxBanner(`▶️  tron:node:stop — ${NAME}`);
  docker(["rm", "-f", NAME]);
  boxDone("tron:node:stop");
} else if (action === "start") {
  boxBanner(`▶️  tron:node:start — ${IMAGE} as ${NAME}`);
  if (await rpc("/jsonrpc", "eth_chainId").catch(() => false)) {
    logOk(`a node already answers on ${URL}`);
    boxDone("tron:node:start");
    process.exit(0);
  }
  spawnSync("docker", ["rm", NAME], { stdio: "ignore" });
  const env = {
    accounts: "10",
    defaultBalance: "1000000000",
    mnemonic: "test test test test test test test test test test test junk",
    hdPath: "m/44'/60'/0'/0",
    quiet: "true",
    JAVA_TOOL_OPTIONS:
      "-XX:+UseG1GC -XX:MaxGCPauseMillis=20 -Xmx2g -Xms512m -XX:+AlwaysPreTouch -XX:+TieredCompilation",
  };
  const args = ["run", "-d", "--name", NAME, "-p", "127.0.0.1:8090:9090"];
  for (const [key, value] of Object.entries(env)) args.push("-e", `${key}=${value}`);
  args.push("--restart", "no", IMAGE);
  if (docker(args) !== 0) {
    logError("docker run failed: is Docker Desktop running?");
    process.exit(1);
  }
  const deadline = Date.now() + 120_000;
  while (!(await rpc("/jsonrpc", "eth_chainId").catch(() => false))) {
    if (Date.now() > deadline) {
      logError(`${NAME} did not answer within 120 s: docker logs ${NAME}`);
      process.exit(1);
    }
    await sleep(500);
  }
  await rpc("/tre", "tre_mine").catch(() => false);
  logOk(`${NAME} is up on ${URL}`);
  boxDone("tron:node:start");
} else {
  logError("usage: node .devenv/deps/tron/node.mjs start|stop");
  process.exit(1);
}
