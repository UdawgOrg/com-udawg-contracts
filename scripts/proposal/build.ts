/** ==============================================================
 * 🧱 Build proposal transactions
 * ---------------------------------------------------------------
 * Turns the steps of a proposal file into unsigned TRON
 * transactions from one account and permission. `<Contract>`
 * placeholders are resolved from deployments/<network>.json, a
 * deploy is refused when its artifact's bytecode sha256 differs
 * from the one in the proposal, and every transaction gets the
 * same expiration so the signers have time to sign.
 *
 * HOW TO RUN:
 *   import { buildTransactions } from "./build.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { bytecodeSha256 } from "../migrate/bytecode.js";
import { toCallValue } from "../../src/units.js";
import type {
  BuildArtifact,
  BuilderNode,
  FileStep,
  ProposalTransaction,
  TronTransaction,
  TypedParameter,
} from "./types.js";

/** Fee limits in sun when the caller gives none: deploys cost more than calls. */
export const DEFAULT_FEE_LIMIT_SUN = { deploy: 2_000_000_000n, call: 300_000_000n } as const;

/** Inputs for one build. */
export interface BuildOptions {
  readonly from: string;
  readonly permissionId: number;
  /** Addresses recorded in the deployments book, by contract name. */
  readonly book: Readonly<Record<string, string | null>>;
  /** Loads an artifact named like `contracts/udawg-v2/UdawgV2.sol:UdawgV2`. */
  readonly artifact: (name: string) => BuildArtifact;
  /** Seconds added to each transaction's expiration. */
  readonly extendSeconds: number;
  readonly feeLimitSun?: { readonly deploy: bigint; readonly call: bigint };
}

const PLACEHOLDER = /^<([A-Za-z0-9_]+)>$/;

/** Replaces a `<Contract>` placeholder with its recorded address. */
export const resolveAddress = (
  value: string,
  book: Readonly<Record<string, string | null>>,
): string => {
  const match = PLACEHOLDER.exec(value);
  if (match === null) return value;
  const name = match[1] ?? "";
  const address = book[name];
  if (address === null || address === undefined || address === "") {
    throw new Error(`${value} is not deployed yet: broadcast and record its migration first`);
  }
  return address;
};

/** The parameter types in a signature such as `bindStake(address)`. */
export const signatureTypes = (signature: string): string[] => {
  const open = signature.indexOf("(");
  if (open < 1 || !signature.endsWith(")")) throw new Error(`bad signature "${signature}"`);
  const inner = signature.slice(open + 1, -1).trim();
  return inner === "" ? [] : inner.split(",").map((type) => type.trim());
};

/** One argument as TronWeb takes it for a Solidity type. */
export const typedValue = (
  type: string,
  raw: string,
  book: Readonly<Record<string, string | null>>,
): string | boolean => {
  const value = resolveAddress(raw, book);
  if (type === "bool") {
    if (value !== "true" && value !== "false") throw new Error(`"${raw}" is not a bool`);
    return value === "true";
  }
  if (/^u?int\d*$/.test(type) && !/^-?\d+$/.test(value)) {
    throw new Error(`"${raw}" is not a whole number for ${type}`);
  }
  return value;
};

/** A decimal string that TronWeb must take as a number, refused if it cannot be exact. */
const safeNumber = (decimal: string, what: string): number => {
  if (!/^\d+$/.test(decimal)) throw new Error(`${what} "${decimal}" is not a whole number`);
  return toCallValue(BigInt(decimal));
};

const constructorTypes = (artifact: BuildArtifact): string[] =>
  (artifact.abi.find((entry) => entry.type === "constructor")?.inputs ?? []).map(
    (input) => input.type,
  );

const buildOne = async (
  node: BuilderNode,
  step: FileStep,
  options: BuildOptions,
): Promise<TronTransaction> => {
  const fees = options.feeLimitSun ?? DEFAULT_FEE_LIMIT_SUN;
  const permission = { permissionId: options.permissionId };
  const args = step.args ?? [];
  if (step.kind === "deploy") {
    const artifact = options.artifact(step.artifact ?? "");
    const sha = bytecodeSha256(artifact.bytecode);
    if (sha !== step.bytecodeSha256) {
      throw new Error(
        `${artifact.contractName}: this build's bytecode sha256 ${sha} differs from the proposal's ${String(step.bytecodeSha256)}`,
      );
    }
    const types = constructorTypes(artifact);
    if (types.length !== args.length) {
      throw new Error(
        `${artifact.contractName}: ${String(args.length)} args for ${String(types.length)} inputs`,
      );
    }
    return node.createSmartContract(
      {
        abi: artifact.abi,
        bytecode: artifact.bytecode,
        parameters: types.map((type, index) => typedValue(type, args[index] ?? "", options.book)),
        callValue: toCallValue(BigInt(step.callValueSun ?? "0")),
        feeLimit: toCallValue(fees.deploy),
        userFeePercentage: step.energy?.consumeUserResourcePercent ?? 100,
        originEnergyLimit: safeNumber(step.energy?.originEnergyLimit ?? "0", "originEnergyLimit"),
        name: artifact.contractName,
        ...permission,
      },
      options.from,
    );
  }
  if (step.kind === "call") {
    const signature = step.signature ?? "";
    const types = signatureTypes(signature);
    if (types.length !== args.length) {
      throw new Error(
        `${signature}: ${String(args.length)} args for ${String(types.length)} inputs`,
      );
    }
    const parameter: TypedParameter[] = types.map((type, index) => ({
      type,
      value: typedValue(type, args[index] ?? "", options.book),
    }));
    const answer = await node.triggerSmartContract(
      resolveAddress(step.address ?? "", options.book),
      signature,
      {
        feeLimit: toCallValue(fees.call),
        callValue: toCallValue(BigInt(step.callValueSun ?? "0")),
        ...permission,
      },
      parameter,
      options.from,
    );
    if (answer.result.result !== true) {
      throw new Error(`${signature}: ${answer.result.message ?? "the node refused to build it"}`);
    }
    return answer.transaction;
  }
  const contractAddress = resolveAddress(step.contractAddress ?? "", options.book);
  if (step.kind === "updateSetting") {
    return node.updateSetting(
      contractAddress,
      step.consumeUserResourcePercent ?? 100,
      options.from,
      permission,
    );
  }
  return node.updateEnergyLimit(
    contractAddress,
    safeNumber(step.originEnergyLimit ?? "", "originEnergyLimit"),
    options.from,
    permission,
  );
};

/** Builds every step, in order, as an unsigned transaction. */
export const buildTransactions = async (
  node: BuilderNode,
  steps: readonly FileStep[],
  options: BuildOptions,
): Promise<ProposalTransaction[]> => {
  const built: ProposalTransaction[] = [];
  for (const [index, step] of steps.entries()) {
    const unsigned = await buildOne(node, step, options);
    const transaction =
      options.extendSeconds > 0
        ? await node.extendExpiration(unsigned, options.extendSeconds)
        : unsigned;
    built.push({ step: index, signedBy: [], transaction });
  }
  return built;
};
