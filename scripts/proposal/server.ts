/** ==============================================================
 * 🔐 Signing server
 * ---------------------------------------------------------------
 * Serves the signing page on 127.0.0.1 behind a random token, and
 * stores each transaction TronLink signs back into the proposal
 * file after mergeSigned has checked it. It stops when the page
 * reports it is done or on Ctrl+C. It only ever receives signed
 * transactions, never a key.
 *
 * HOW TO RUN:
 *   import { serveSigning } from "./server.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { randomBytes } from "node:crypto";
import http from "node:http";
import { readProposal, writeProposal } from "./file.js";
import { signingPage } from "./page.js";
import { mergeSigned } from "./signatures.js";
import type { TronTransaction } from "./types.js";

/** Largest request body the page ever sends. */
const MAX_BODY = 1_000_000;

const readBody = (request: http.IncomingMessage): Promise<string> =>
  new Promise((resolve, reject) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      text += chunk;
      if (text.length > MAX_BODY) reject(new Error("body too large"));
    });
    request.on("end", () => {
      resolve(text);
    });
    request.on("error", reject);
  });

const send = (
  response: http.ServerResponse,
  status: number,
  body: unknown,
  type = "application/json",
): void => {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  response.end(typeof body === "string" ? body : JSON.stringify(body));
};

/** Serves the page until it reports done. Resolves with the number of signatures stored. */
export const serveSigning = (file: string, network: string, port: number): Promise<number> =>
  new Promise((resolve, reject) => {
    const token = randomBytes(16).toString("hex");
    let stored = 0;
    const server = http.createServer((request, response) => {
      void (async () => {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        if (url.searchParams.get("t") !== token) {
          send(response, 403, { error: "wrong token" });
          return;
        }
        const proposal = readProposal(file, network);
        const signing = proposal.signing;
        if (signing === undefined) {
          send(response, 409, { error: "the proposal has no built transactions" });
          return;
        }
        if (request.method === "GET" && url.pathname === "/") {
          send(response, 200, signingPage(`Sign ${file}`), "text/html; charset=utf-8");
          return;
        }
        if (request.method === "GET" && url.pathname === "/proposal") {
          send(response, 200, { ...signing, network, steps: proposal.steps });
          return;
        }
        if (request.method === "POST" && url.pathname === "/signed") {
          const body = JSON.parse(await readBody(request)) as {
            step: number;
            signer: string;
            transaction: TronTransaction;
          };
          const transactions = signing.transactions.map((item) =>
            item.step === body.step ? mergeSigned(item, body.transaction, body.signer) : item,
          );
          writeProposal(file, { ...proposal, signing: { ...signing, transactions } });
          stored += 1;
          console.log(`✅ step ${String(body.step)} signed by ${body.signer}`);
          send(response, 200, { ok: true });
          return;
        }
        if (request.method === "POST" && url.pathname === "/done") {
          send(response, 200, { ok: true });
          server.close();
          resolve(stored);
          return;
        }
        send(response, 404, { error: "not found" });
      })().catch((error: unknown) => {
        send(response, 400, { error: error instanceof Error ? error.message : String(error) });
      });
    });
    server.on("error", reject);
    server.listen(port, "127.0.0.1", () => {
      console.log(
        `🔐 Open http://127.0.0.1:${String(port)}/?t=${token} in the browser that has TronLink.`,
      );
      console.log("   It stops by itself when the page is done, or press Ctrl+C.");
    });
  });
