#!/usr/bin/env node

/** ==============================================================
 * ✅ Tronscan verification check
 * ---------------------------------------------------------------
 * Reads every deployed address in deployments/<network>.json from
 * Tronscan's contract API and fails unless each one shows as
 * verified. Writes verification/<network>/<Contract>/result.json
 * with the answer. Contracts that are not deployed (null) are
 * listed and skipped. Read-only: nothing is signed or sent.
 *
 * HOW TO RUN:
 *   npm run contracts:verify:check -- mainnet
 *   npm run contracts:verify:check -- shasta
 *   TRON_PRO_API_KEY=... npm run contracts:verify:check -- mainnet
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `contracts:verify:check`.
 *
 * @module contracts-verify-check
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  boxBanner,
  boxDone,
  logError,
  logGo,
  logOk,
  logSkip,
  repoRoot,
  sleep,
} from "../../lib/tool-lib.mjs";
import { loadEnv } from "../../lib/load-env.mjs";
import { networkArg, writeStableJson } from "./lib.mjs";

/** Tronscan's contract API per network. */
export const TRONSCAN_API = {
  mainnet: "https://apilist.tronscanapi.com/api/contract",
  shasta: "https://shastapi.tronscan.org/api/contract",
};

/** Tronscan's `verify_status` for a contract whose source is verified. */
export const VERIFIED_STATUS = 2;

/**
 * The Tronscan contract API URL for an address.
 *
 * @param {string} network - `shasta` or `mainnet`.
 * @param {string} address - Base58 contract address.
 * @returns {string} The request URL.
 */
export function tronscanUrl(network, address) {
  const base = TRONSCAN_API[/** @type {keyof typeof TRONSCAN_API} */ (network)];
  if (!base) {
    throw new Error(`no Tronscan API for ${network}`);
  }
  return `${base}?contract=${encodeURIComponent(address)}`;
}

/**
 * Turns a Tronscan contract API body into a result record.
 *
 * @param {string} address - The address that was asked for.
 * @param {unknown} body - Parsed JSON body.
 * @returns {{ address: string, found: boolean, verified: boolean, verifyStatus: number | null, tronscanName: string | null }} The record.
 */
export function parseTronscanContract(address, body) {
  const data =
    body && typeof body === "object" && Array.isArray(/** @type {any} */ (body).data)
      ? /** @type {any[]} */ (/** @type {any} */ (body).data)
      : [];
  const row = data.find((entry) => entry && entry.address === address) ?? null;
  const status = row && typeof row.verify_status === "number" ? row.verify_status : null;
  return {
    address,
    found: row !== null,
    verified: status === VERIFIED_STATUS,
    verifyStatus: status,
    tronscanName: row && typeof row.name === "string" && row.name !== "" ? row.name : null,
  };
}

/**
 * Fetches one address, backing off on HTTP 429.
 *
 * @param {string} url - Request URL.
 * @returns {Promise<unknown>} Parsed body.
 */
async function fetchWithBackoff(url) {
  /** @type {Record<string, string>} */
  const headers = { accept: "application/json" };
  if (process.env.TRON_PRO_API_KEY) {
    headers["TRON-PRO-API-KEY"] = process.env.TRON_PRO_API_KEY;
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(url, { headers });
    if (response.status === 429) {
      const wait = 2000 * 2 ** attempt;
      logSkip(`HTTP 429 from Tronscan, retrying in ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }
    if (!response.ok) {
      throw new Error(`Tronscan answered HTTP ${response.status} for ${url}`);
    }
    return response.json();
  }
  throw new Error(`Tronscan kept answering HTTP 429 for ${url}: set TRON_PRO_API_KEY`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  loadEnv();
  const network = networkArg();
  boxBanner(`✅ contracts:verify:check — ${network}`);
  const book = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "deployments", `${network}.json`), "utf8"),
  );
  let failed = 0;
  let checked = 0;
  for (const [name, address] of Object.entries(book.contracts ?? {})) {
    if (typeof address !== "string" || address === "") {
      logSkip(`${name}: not deployed on ${network}`);
      continue;
    }
    checked += 1;
    const url = tronscanUrl(network, address);
    logGo(`GET ${url}`);
    let result;
    try {
      result = parseTronscanContract(address, await fetchWithBackoff(url));
    } catch (error) {
      logError(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      failed += 1;
      continue;
    }
    writeStableJson(`verification/${network}/${name}/result.json`, {
      contract: name,
      network,
      ...result,
    });
    if (result.verified) {
      logOk(`${name} ${address}: verified on Tronscan`);
    } else {
      logError(
        `${name} ${address}: not verified (verify_status ${result.verifyStatus ?? "missing"}${result.found ? "" : ", not found"})`,
      );
      failed += 1;
    }
  }
  if (checked === 0) {
    logSkip(`Nothing is deployed on ${network} yet.`);
  }
  if (failed > 0) {
    logError(`${failed} of ${checked} deployed contract(s) are not verified on ${network}.`);
    process.exit(1);
  }
  boxDone("contracts:verify:check");
}
