/** ==============================================================
 * ⛓️ Local TRON node helpers
 * ---------------------------------------------------------------
 * Shared pieces for the scripts that act on the local TRE node
 * (`com-udawg-tre`, host port 8090, ARCHITECTURE D23 and D25):
 * the node URL, the node's first funded account as the signer, and a TRX amount parser that keeps
 * amounts as `bigint` sun. They refuse any host that is not the
 * local machine, so a mainnet or Shasta key can never be used.
 *
 * HOW TO RUN:
 *   import { localTronWeb, parseTrxToSun } from "./lib.mjs";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Default local node, host port 8090 (D23). */
export const LOCAL_FULL_HOST = "http://127.0.0.1:8090";

/** Sun per TRX. */
const SUN_PER_TRX = 1_000_000n;

/**
 * Returns the local full host, refusing anything that is not loopback.
 * @param {string | undefined} value - `TRE_FULL_HOST` or `undefined`.
 * @returns {string} The URL.
 */
export function localFullHost(value) {
  const url = new URL(value?.trim() || LOCAL_FULL_HOST);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    throw new Error(`refusing ${url.origin}: these scripts act on the local TRE node only`);
  }
  return url.origin;
}

/**
 * Parses a whole or decimal TRX amount into sun.
 * @param {string} text - Such as `5000` or `0.5`.
 * @returns {bigint} Sun.
 * @example
 *   parseTrxToSun("1.5"); // 1500000n
 */
export function parseTrxToSun(text) {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec((text ?? "").trim());
  if (!match) throw new Error(`not a TRX amount with at most 6 decimals: "${text}"`);
  const sun = BigInt(match[1]) * SUN_PER_TRX + BigInt((match[2] ?? "").padEnd(6, "0") || "0");
  if (sun <= 0n) throw new Error("the amount must be above 0");
  return sun;
}

/**
 * Converts sun to the number TronWeb takes, refusing what it cannot hold exactly.
 * @param {bigint} sun - Amount in sun.
 * @returns {number} The same amount as a safe integer.
 */
export function sunForTronWeb(sun) {
  if (sun < 0n || sun > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error(`${sun} sun is outside what TronWeb can send exactly`);
  }
  return Number(sun);
}

/**
 * Creates a TronWeb client for the local node with the dev signer.
 * @param {Record<string, string | undefined>} env - Variables, such as `process.env`.
 * @returns {Promise<import("tronweb").TronWeb>} The client.
 */
export async function localTronWeb(env) {
  const { TronWeb } = await import("tronweb");
  const fullHost = localFullHost(env.TRE_FULL_HOST);
  let key = env.TRE_PRIVATE_KEY?.trim();
  if (!key) {
    // TRE funds the accounts of its mnemonic and lists them here (local node only).
    const response = await fetch(`${fullHost}/admin/accounts-json`, {
      signal: AbortSignal.timeout(5000),
    });
    const accounts = await response.json();
    key = accounts.privateKeys?.[0];
    if (!key) throw new Error("the local node lists no funded account");
  }
  return new TronWeb({ fullHost, privateKey: key.replace(/^0x/, "") });
}
