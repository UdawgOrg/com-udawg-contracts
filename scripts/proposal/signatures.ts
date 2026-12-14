/** ==============================================================
 * ✍️ Proposal signatures
 * ---------------------------------------------------------------
 * Merges a transaction that came back from TronLink into the one
 * stored in the proposal, and checks a signature weight before a
 * broadcast. A returned transaction must be the same transaction
 * (txID and raw data) and keep every signature already collected,
 * so one signer can never drop another's.
 *
 * HOW TO RUN:
 *   import { mergeSigned, assertEnoughWeight } from "./signatures.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { ProposalTransaction, SignWeight, TronTransaction } from "./types.js";

/** Adds the signatures of `signed` to `stored`, or throws when they are not the same transaction. */
export const mergeSigned = (
  stored: ProposalTransaction,
  signed: TronTransaction,
  signer: string,
): ProposalTransaction => {
  const before = stored.transaction;
  if (signed.txID !== before.txID || signed.raw_data_hex !== before.raw_data_hex) {
    throw new Error(`step ${String(stored.step)}: the signed transaction is not the proposed one`);
  }
  const had = before.signature ?? [];
  const now = signed.signature ?? [];
  if (!had.every((signature) => now.includes(signature))) {
    throw new Error(`step ${String(stored.step)}: the signed transaction drops a signature`);
  }
  if (now.length <= had.length) {
    throw new Error(`step ${String(stored.step)}: no new signature`);
  }
  return {
    ...stored,
    signedBy: stored.signedBy.includes(signer) ? stored.signedBy : [...stored.signedBy, signer],
    transaction: { ...before, signature: [...now] },
  };
};

/** Throws unless the collected signatures reach the permission's threshold. */
export const assertEnoughWeight = (step: number, weight: SignWeight): void => {
  const code = weight.result?.code;
  if (code === "ENOUGH_PERMISSION") return;
  const threshold = weight.permission?.threshold;
  const current = weight.current_weight ?? 0;
  if (code === undefined && threshold !== undefined && current >= threshold) return;
  throw new Error(
    `step ${String(step)}: signature weight ${String(current)} of ${String(threshold ?? "?")} (${code ?? "no code"}${weight.result?.message === undefined ? "" : `: ${weight.result.message}`})`,
  );
};
