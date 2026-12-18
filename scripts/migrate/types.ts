/** ==============================================================
 * 🧾 Migration types
 * ---------------------------------------------------------------
 * The shapes the numbered files in migrations/ and the runner
 * share: a migration, the context it runs with, the per-network
 * book in deployments/<network>.json and the unsigned proposal
 * steps written for the multisig.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Where a migration runs. tre is the local node in Docker. */
export type MigrationNetwork = "tre" | "shasta" | "mainnet";

/**
 * live sends transactions from a local key (tre only).
 * propose writes unsigned steps for the timelocked multisig.
 */
export type MigrationMode = "live" | "propose";

/** A constructor or function argument. Amounts are always bigint. */
export type StepArg = string | bigint | boolean;

/** Options for one deploy or call. */
export interface StepOptions {
  /** TRX sent with the transaction, in sun. */
  readonly valueSun?: bigint;
}

/** What a migration can do. Nothing else touches the chain. */
export interface MigrationContext {
  readonly network: MigrationNetwork;
  readonly mode: MigrationMode;
  /** Address of a contract an earlier step deployed. Throws when unknown. */
  address(contract: string): string;
  /** An account from migrations/params/<network>.json. Throws while it is null. */
  account(name: string): Promise<string>;
  /** An amount from migrations/params/<network>.json, as bigint. Throws while it is null. */
  amount(name: string): bigint;
  /** Deploys a contract and returns its address. */
  deploy(contract: string, args: readonly StepArg[], options?: StepOptions): Promise<string>;
  /** Calls `signature` (for example `bindStake(address)`) on a deployed contract. */
  call(
    contract: string,
    signature: string,
    args: readonly StepArg[],
    options?: StepOptions,
  ): Promise<void>;
}

/** The default export of a migrations/NNN-name.ts file. */
export interface Migration {
  /** One sentence on what this migration does. */
  readonly description: string;
  readonly run: (ctx: MigrationContext) => Promise<void>;
}

/** A migration file as the catalog found it. */
export interface LoadedMigration {
  /** Three digits, from the file name: 001, 002, ... */
  readonly id: string;
  /** The kebab-case rest of the file name. */
  readonly name: string;
  /** Repo-relative path. */
  readonly file: string;
  /** sha256 of the file with LF line endings. */
  readonly sha256: string;
  readonly migration: Migration;
}

/** One applied migration in deployments/<network>.json. */
export interface MigrationRecord {
  readonly id: string;
  readonly name: string;
  readonly sha256: string;
}

/** deployments/<network>.json. */
export interface Book {
  readonly network: string;
  readonly chainId: string;
  readonly contracts: Record<string, string | null>;
  readonly migrations: MigrationRecord[];
}

/** migrations/params/<network>.json. */
export interface NetworkParams {
  /** Base58 address, `signer:N` (tre only), or null while unknown. */
  readonly accounts: Readonly<Record<string, string | null>>;
  /** Decimal strings, so amounts never pass through a JS number. null while undecided. */
  readonly amounts: Readonly<Record<string, string | null>>;
}

/** One unsigned deploy in a proposal. */
export interface DeployStep {
  readonly kind: "deploy";
  readonly contract: string;
  /** Fully qualified artifact name, `source.sol:Name`. */
  readonly artifact: string;
  readonly bytecodeSha256: string;
  readonly args: readonly string[];
  readonly callValueSun: string;
  /** Energy settings the CreateSmartContract carries, from energy/sponsorship.json (D15). */
  readonly energy: DeployEnergy;
}

/** Who deploys a contract and what share of energy its callers pay. */
export interface DeployEnergy {
  /** The sponsor account that deploys and owns the energy settings, or null until decided. */
  readonly deployer: string | null;
  readonly consumeUserResourcePercent: number;
  /** Decimal string, or null while no cap is set (only 100% allows that). */
  readonly originEnergyLimit: string | null;
}

/** One unsigned call in a proposal. */
export interface CallStep {
  readonly kind: "call";
  readonly contract: string;
  readonly address: string;
  readonly signature: string;
  readonly args: readonly string[];
  readonly callValueSun: string;
}

export type ProposalStep = DeployStep | CallStep;

/** Turns a migration's deploys and calls into chain actions or proposal steps. */
export interface Executor {
  deploy(contract: string, args: readonly StepArg[], valueSun: bigint): Promise<string>;
  call(
    contract: string,
    address: string,
    signature: string,
    args: readonly StepArg[],
    valueSun: bigint,
  ): Promise<void>;
  /** Resolves a params account: base58, or `signer:N` on tre. */
  account(name: string, spec: string): Promise<string>;
  /** Whether an address still has code (live only, to spot a reset local node). */
  hasCode(address: string): Promise<boolean>;
}
