/** ==============================================================
 * 📡 Broadcast a signed proposal
 * ---------------------------------------------------------------
 * Sends each transaction of a signed proposal in order, after its
 * signature weight reaches the permission threshold, and waits for
 * its receipt. A deploy's contract address is collected so the
 * caller can record the migration. A transaction already sent is
 * skipped, so a stopped run resumes where it left off.
 *
 * HOW TO RUN:
 *   import { broadcastProposal } from "./broadcast.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { assertEnoughWeight } from "./signatures.js";
import type { ProposalFile, ProposalTransaction, SignWeight, TronTransaction } from "./types.js";

/** The slice of TronWeb that broadcasts. */
export interface BroadcastNode {
  getSignWeight(transaction: TronTransaction): Promise<SignWeight>;
  sendRawTransaction(
    transaction: TronTransaction,
  ): Promise<{ result?: boolean; txid?: string; code?: string; message?: string }>;
  getTransactionInfo(txid: string): Promise<{
    id?: string;
    result?: string;
    resMessage?: string;
    contract_address?: string;
    receipt?: { result?: string };
  }>;
}

/** How long and how often to wait for a receipt. */
export interface WaitOptions {
  readonly attempts: number;
  readonly delayMs: number;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly toBase58: (hex: string) => string;
  /** Called after each transaction, to save progress. */
  readonly save: (proposal: ProposalFile) => void;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Broadcasts every unsent transaction; returns deployed addresses by contract name. */
export const broadcastProposal = async (
  node: BroadcastNode,
  proposal: ProposalFile,
  wait: WaitOptions,
): Promise<Record<string, string>> => {
  const signing = proposal.signing;
  if (signing === undefined) throw new Error("the proposal is not built or signed yet");
  const sleep = wait.sleep ?? defaultSleep;
  const deployed: Record<string, string> = {};
  let current: ProposalFile = proposal;
  for (const item of signing.transactions) {
    const step = proposal.steps[item.step];
    if (item.broadcast !== undefined) {
      if (step?.kind === "deploy" && item.broadcast.contractAddress !== undefined) {
        deployed[step.contract ?? ""] = item.broadcast.contractAddress;
      }
      continue;
    }
    assertEnoughWeight(item.step, await node.getSignWeight(item.transaction));
    const sent = await node.sendRawTransaction(item.transaction);
    if (sent.result !== true) {
      throw new Error(
        `step ${String(item.step)}: the node refused it (${sent.code ?? "?"} ${sent.message ?? ""})`,
      );
    }
    const txid = sent.txid ?? item.transaction.txID;
    let info: Awaited<ReturnType<BroadcastNode["getTransactionInfo"]>> = {};
    for (let attempt = 0; attempt < wait.attempts && info.id === undefined; attempt += 1) {
      await sleep(wait.delayMs);
      info = await node.getTransactionInfo(txid);
    }
    if (info.id === undefined)
      throw new Error(`step ${String(item.step)}: no receipt for ${txid} yet; run broadcast again`);
    if (
      info.result === "FAILED" ||
      (info.receipt?.result !== undefined && info.receipt.result !== "SUCCESS")
    ) {
      throw new Error(
        `step ${String(item.step)}: ${txid} failed (${info.receipt?.result ?? info.resMessage ?? "FAILED"})`,
      );
    }
    const contractAddress =
      step?.kind === "deploy" && info.contract_address !== undefined
        ? wait.toBase58(info.contract_address)
        : undefined;
    if (step?.kind === "deploy" && contractAddress !== undefined)
      deployed[step.contract ?? ""] = contractAddress;
    const done: ProposalTransaction = {
      ...item,
      broadcast: contractAddress === undefined ? { txid } : { txid, contractAddress },
    };
    const latest = current.signing ?? signing;
    current = {
      ...current,
      signing: {
        ...latest,
        transactions: latest.transactions.map((other) => (other.step === item.step ? done : other)),
      },
    };
    wait.save(current);
    console.log(
      `✅ step ${String(item.step)}: ${txid}${contractAddress === undefined ? "" : ` → ${contractAddress}`}`,
    );
  }
  return deployed;
};
