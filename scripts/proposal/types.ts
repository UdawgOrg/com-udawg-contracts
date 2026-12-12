/** ==============================================================
 * 🧾 Proposal signing types
 * ---------------------------------------------------------------
 * The shapes contracts:proposal:sign and contracts:proposal:broadcast
 * add to a proposal file, and the slice of TronWeb they call. The
 * node only builds and sends: no type here ever holds a key.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** A TRON transaction as TronWeb and TronLink pass it around. */
export interface TronTransaction {
  readonly txID: string;
  readonly raw_data: Record<string, unknown>;
  readonly raw_data_hex: string;
  readonly signature?: readonly string[];
  readonly visible?: boolean;
}

/** One built transaction in a proposal file. */
export interface ProposalTransaction {
  /** Index of the step it executes. */
  readonly step: number;
  /** Addresses that reported a signature from the signing page (informational). */
  readonly signedBy: readonly string[];
  readonly transaction: TronTransaction;
  /** Filled by broadcast. */
  readonly broadcast?: { readonly txid: string; readonly contractAddress?: string };
}

/** What sign adds to a proposal file. */
export interface ProposalSigning {
  readonly from: string;
  readonly permissionId: number;
  readonly builtAt: string;
  readonly expiresAt: string;
  readonly transactions: readonly ProposalTransaction[];
}

/** A step of a migration or energy proposal, as written to the file. */
export interface FileStep {
  readonly kind: "deploy" | "call" | "updateSetting" | "updateEnergyLimit";
  readonly contract?: string;
  readonly artifact?: string;
  readonly bytecodeSha256?: string;
  readonly args?: readonly string[];
  readonly callValueSun?: string;
  readonly address?: string;
  readonly signature?: string;
  readonly contractAddress?: string;
  readonly ownerAddress?: string;
  readonly consumeUserResourcePercent?: number;
  readonly originEnergyLimit?: string;
  readonly energy?: {
    readonly deployer: string | null;
    readonly consumeUserResourcePercent: number;
    readonly originEnergyLimit: string | null;
  };
}

/** A proposal file: migration (has `migration`) or energy (has `ownerAddress`). */
export interface ProposalFile {
  readonly network: string;
  readonly chainId: string;
  readonly migration?: { readonly id: string; readonly name: string };
  readonly ownerAddress?: string;
  readonly steps: readonly FileStep[];
  readonly signing?: ProposalSigning;
  readonly [key: string]: unknown;
}

/** A parameter TronWeb encodes by type. */
export interface TypedParameter {
  readonly type: string;
  readonly value: string | boolean;
}

/** An ABI entry, as far as building a deploy needs it. */
export interface AbiEntry {
  readonly type: string;
  readonly inputs?: readonly { readonly type: string }[];
}

/** The artifact fields a deploy needs. */
export interface BuildArtifact {
  readonly contractName: string;
  readonly abi: readonly AbiEntry[];
  readonly bytecode: string;
}

/** The slice of TronWeb that builds unsigned transactions. */
export interface BuilderNode {
  createSmartContract(
    options: Record<string, unknown>,
    issuerAddress: string,
  ): Promise<TronTransaction>;
  triggerSmartContract(
    contractAddress: string,
    functionSelector: string,
    options: Record<string, unknown>,
    parameter: readonly TypedParameter[],
    issuerAddress: string,
  ): Promise<{
    result: { result?: boolean; message?: string };
    transaction: TronTransaction;
  }>;
  updateSetting(
    contractAddress: string,
    userFeePercentage: number,
    ownerAddress: string,
    options: Record<string, unknown>,
  ): Promise<TronTransaction>;
  updateEnergyLimit(
    contractAddress: string,
    originEnergyLimit: number,
    ownerAddress: string,
    options: Record<string, unknown>,
  ): Promise<TronTransaction>;
  extendExpiration(transaction: TronTransaction, extension: number): Promise<TronTransaction>;
}

/** What getSignWeight answers, as far as broadcast reads it. */
export interface SignWeight {
  readonly result?: { readonly code?: string; readonly message?: string };
  readonly permission?: { readonly threshold?: number };
  readonly current_weight?: number;
  readonly approved_list?: readonly string[];
}
