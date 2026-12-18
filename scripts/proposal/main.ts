/** ==============================================================
 * 🔏 Proposal sign and broadcast
 * ---------------------------------------------------------------
 * `sign`: builds the proposal's transactions once (from --from or
 * the account the proposal names, with --permission-id), stores
 * them in the file, then serves the signing page where TronLink
 * signs. `broadcast`: sends the signed transactions in order and,
 * for a migration proposal, records the deployed addresses with
 * the same logic as migrate:record. Arguments travel in
 * PROPOSAL_ARGS from .devenv/tools/contracts/proposal.mjs.
 *
 * HOW TO RUN:
 *   npm run contracts:proposal:sign -- shasta proposals/shasta/001-udawg-v2-token.json --from T...
 *   npm run contracts:proposal:broadcast -- shasta proposals/shasta/001-udawg-v2-token.json
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

// Hardhat first: the migration catalog that broadcast records against needs its context.
import "hardhat";
import fs from "node:fs";
import path from "node:path";
import { TronWeb } from "tronweb";
import { asNetwork, bookPath, readBook } from "../migrate/book.js";
import { recordMigration } from "../migrate/runner.js";
import { isBase58, toBase58 } from "../migrate/tron-address.js";
import { broadcastProposal, type BroadcastNode } from "./broadcast.js";
import { buildTransactions } from "./build.js";
import { readProposal, writeProposal } from "./file.js";
import { serveSigning } from "./server.js";
import type { BuildArtifact, BuilderNode, ProposalFile } from "./types.js";

const ROOT = process.cwd();
const HOSTS = {
  mainnet: process.env.TRON_MAINNET_URL ?? "https://api.trongrid.io",
  shasta: process.env.TRON_SHASTA_URL ?? "https://api.shasta.trongrid.io",
} as const;

const [command = "", networkArg = "", fileArg = "", ...flags] = JSON.parse(
  process.env.PROPOSAL_ARGS ?? "[]",
) as string[];
const flag = (name: string): string | undefined => {
  const index = flags.indexOf(name);
  return index === -1 ? undefined : flags[index + 1];
};

const tronWebFor = (network: "shasta" | "mainnet"): TronWeb => {
  const apiKey = process.env.TRON_PRO_API_KEY;
  return new TronWeb({
    fullHost: HOSTS[network],
    ...(apiKey === undefined || apiKey === "" ? {} : { headers: { "TRON-PRO-API-KEY": apiKey } }),
  });
};

/** `contracts/udawg-v2/UdawgV2.sol:UdawgV2` → its Hardhat artifact. */
const loadArtifact = (name: string): BuildArtifact => {
  const [source = "", contract = ""] = name.split(":");
  const file = path.join(ROOT, "artifacts", source, `${contract}.json`);
  if (!fs.existsSync(file)) throw new Error(`no artifact ${file}: run npm run hardhat:compile`);
  return JSON.parse(fs.readFileSync(file, "utf8")) as BuildArtifact;
};

/** The account that sends the transactions. */
const signerOf = (proposal: ProposalFile): string => {
  const from =
    flag("--from") ??
    proposal.ownerAddress ??
    proposal.steps.find((step) => step.energy?.deployer)?.energy?.deployer ??
    undefined;
  if (from === undefined || !isBase58(from)) {
    throw new Error(
      "give the sending account with --from <T...> (the multisig or your TronLink account)",
    );
  }
  return from;
};

const sign = async (network: "shasta" | "mainnet", file: string): Promise<void> => {
  let proposal = readProposal(file, network);
  if (proposal.signing === undefined || flags.includes("--rebuild")) {
    const tronWeb = tronWebFor(network);
    const from = signerOf(proposal);
    const permissionId = Number(flag("--permission-id") ?? "0");
    if (!Number.isInteger(permissionId) || permissionId < 0)
      throw new Error("--permission-id must be 0 or more");
    const hours = Number(flag("--expire-hours") ?? "12");
    if (!(hours > 0 && hours <= 23)) throw new Error("--expire-hours must be between 1 and 23");
    const book = readBook(bookPath(ROOT, network), network).contracts;
    const transactions = await buildTransactions(
      tronWeb.transactionBuilder as unknown as BuilderNode,
      proposal.steps,
      { from, permissionId, book, artifact: loadArtifact, extendSeconds: hours * 3600 },
    );
    const builtAt = new Date();
    proposal = {
      ...proposal,
      signing: {
        from,
        permissionId,
        builtAt: builtAt.toISOString(),
        expiresAt: new Date(builtAt.getTime() + hours * 3_600_000).toISOString(),
        transactions,
      },
    };
    writeProposal(file, proposal);
    console.log(
      `🧱 built ${String(transactions.length)} transaction(s) from ${from}, permission ${String(permissionId)}`,
    );
  }
  const expires = Date.parse(proposal.signing?.expiresAt ?? "");
  if (Number.isFinite(expires) && expires < Date.now()) {
    throw new Error(
      `the transactions expired at ${String(proposal.signing?.expiresAt)}: run again with --rebuild`,
    );
  }
  const stored = await serveSigning(file, network, Number(flag("--port") ?? "8787"));
  console.log(`✅ ${String(stored)} signature(s) stored in ${file}`);
};

const broadcast = async (network: "shasta" | "mainnet", file: string): Promise<void> => {
  const proposal = readProposal(file, network);
  const tronWeb = tronWebFor(network);
  // The methods are called on the object itself, so `this` stays tronWeb.trx.
  const node = tronWeb.trx as unknown as BroadcastNode;
  const deployed = await broadcastProposal(node, proposal, {
    attempts: 30,
    delayMs: 3000,
    toBase58,
    save: (next) => {
      writeProposal(file, next);
    },
  });
  if (proposal.migration !== undefined) {
    await recordMigration({ network, id: proposal.migration.id, addresses: deployed, root: ROOT });
    console.log(`📒 recorded ${proposal.migration.id} in deployments/${network}.json`);
  }
};

const main = async (): Promise<void> => {
  const network = asNetwork(networkArg);
  if (network === "tre") throw new Error("tre runs live: npm run migrate:up -- tre");
  if (fileArg === "" || !fs.existsSync(fileArg)) throw new Error(`no proposal file "${fileArg}"`);
  if (command === "sign") return sign(network, fileArg);
  if (command === "broadcast") return broadcast(network, fileArg);
  throw new Error(`unknown command "${command}": use sign or broadcast`);
};

await main();
