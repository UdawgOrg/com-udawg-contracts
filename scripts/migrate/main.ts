/** ==============================================================
 * ▶️ Migration entry point
 * ---------------------------------------------------------------
 * Run with tsx by .devenv/deps/hardhat/migrate.mjs, which sets
 * HARDHAT_NETWORK and passes the command and its arguments in
 * MIGRATE_* env vars. It compiles before up and propose, the way
 * `hardhat run` would.
 *
 * HOW TO RUN:
 *   npm run migrate:status  -- tre|shasta|mainnet
 *   npm run migrate:up      -- tre [--to 004]
 *   npm run migrate:propose -- shasta|mainnet [--to 003]
 *   npm run migrate:record  -- shasta|mainnet 001 UdawgV2=T...
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import hre from "hardhat";
import { NETWORKS, asNetwork } from "./book.js";
import { migrationStatus, recordMigration, runMigrations } from "./runner.js";

const command = process.env.MIGRATE_COMMAND ?? "";
const network = asNetwork(process.env.MIGRATE_NETWORK);
const to = process.env.MIGRATE_TO === "" ? undefined : process.env.MIGRATE_TO;
const extra = JSON.parse(process.env.MIGRATE_EXTRA ?? "[]") as string[];
const root = hre.config.paths.root;

const main = async (): Promise<void> => {
  if (command === "status") {
    for (const line of await migrationStatus(network, root)) {
      console.log(
        `${line.state === "applied" ? "✅" : "⏳"} ${line.id}-${line.name}  ${line.state}`,
      );
    }
    return;
  }
  if (command === "up" || command === "propose") {
    await hre.run("compile", { quiet: true });
  }
  if (command === "up") {
    if (NETWORKS[network].mode !== "live") {
      throw new Error(
        `${network} deploys through the multisig: npm run migrate:propose -- ${network}`,
      );
    }
    const result = await runMigrations({ network, hre, to, root });
    console.log(`${network}: ran [${result.ran.join(", ")}]`);
    for (const [name, address] of Object.entries(result.book.contracts)) {
      console.log(`  ${name.padEnd(16)} ${address ?? "-"}`);
    }
    return;
  }
  if (command === "propose") {
    if (NETWORKS[network].mode !== "propose") {
      throw new Error(`${network} runs live: npm run migrate:up -- ${network}`);
    }
    const result = await runMigrations({ network, hre, to, root });
    for (const file of result.proposals) console.log(`  wrote ${file}`);
    return;
  }
  if (command === "record") {
    const [id = "", ...pairs] = extra;
    const addresses = Object.fromEntries(
      pairs.map((pair) => {
        const [name = "", address = ""] = pair.split("=");
        return [name, address];
      }),
    );
    await recordMigration({ network, id, addresses, root });
    console.log(`${network}: recorded ${id}`);
    return;
  }
  throw new Error(`unknown migrate command "${command}"`);
};

await main();
