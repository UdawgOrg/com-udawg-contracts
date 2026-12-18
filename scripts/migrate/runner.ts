/** ==============================================================
 * 🚚 Migration runner
 * ---------------------------------------------------------------
 * Runs the numbered files in migrations/ in order, tronbox-style:
 * it reads deployments/<network>.json, refuses to go on if any
 * applied migration was edited, then runs only the pending ones.
 *
 *   live (tre):            sends each step, then records the
 *                          migration before starting the next one,
 *                          so a failed run resumes where it stopped.
 *   propose (shasta/mainnet): writes proposals/<network>/NNN-name.json
 *                          with the unsigned steps. Nothing is
 *                          recorded until migrate:record runs after
 *                          the multisig has executed them.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import type { HardhatRuntimeEnvironment } from "hardhat/types";
import { NETWORKS, assertHistory, bookPath, emptyBook, readBook, writeBook } from "./book.js";
import { loadCatalog } from "./catalog.js";
import { liveExecutor } from "./live-executor.js";
import { amountOf, loadParams } from "./params.js";
import { proposeExecutor } from "./propose-executor.js";
import { isBase58 } from "./tron-address.js";
import { parseSponsorship } from "../../src/energy/parse.js";
import type { ContractName } from "../../src/types/contract-name.js";
import type {
  Book,
  DeployEnergy,
  Executor,
  LoadedMigration,
  MigrationContext,
  MigrationMode,
  MigrationNetwork,
  NetworkParams,
  ProposalStep,
} from "./types.js";

export interface RunOptions {
  readonly network: MigrationNetwork;
  /** Defaults to the network's mode: live on tre, propose elsewhere. */
  readonly mode?: MigrationMode;
  /** Hardhat runtime: needed for live runs and for bytecode hashes. */
  readonly hre?: HardhatRuntimeEnvironment;
  /** Stop after this id (inclusive). */
  readonly to?: string | undefined;
  /** Swap a contract for another artifact in live runs (tests use clock harnesses). */
  readonly substitutes?: Readonly<Record<string, string>>;
  /** Book file; null keeps the book in memory only. Default deployments/<network>.json. */
  readonly bookFile?: string | null;
  /** Where proposals go. Default proposals/<network>. */
  readonly proposalsDir?: string;
  /** Repo root. Default the current directory. */
  readonly root?: string;
  /** Params to use instead of migrations/params/<network>.json (tests). */
  readonly params?: NetworkParams;
  /** JSON to use instead of energy/sponsorship.json (tests). */
  readonly sponsorship?: unknown;
  readonly log?: (line: string) => void;
}

export interface RunResult {
  readonly book: Book;
  /** Ids run in this call. */
  readonly ran: readonly string[];
  /** Proposal files written in this call (propose mode). */
  readonly proposals: readonly string[];
}

/** The compiler settings every proposal states, read from the build. */
const compilerOf = async (
  hre: HardhatRuntimeEnvironment | undefined,
  steps: readonly ProposalStep[],
): Promise<Record<string, unknown> | null> => {
  const deploy = steps.find((step) => step.kind === "deploy");
  if (hre === undefined || deploy === undefined) return null;
  const info = await hre.artifacts.getBuildInfo(deploy.artifact);
  if (info === undefined) return null;
  const settings = info.input.settings as {
    optimizer?: unknown;
    evmVersion?: unknown;
    viaIR?: unknown;
  };
  return {
    solcVersion: info.solcVersion,
    optimizer: settings.optimizer,
    evmVersion: settings.evmVersion,
    viaIR: settings.viaIR,
  };
};

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
};

/**
 * Builds the context one migration runs with. namesOnly is for
 * migrate:record, which only needs to know what a migration
 * deploys, so undecided params read as placeholders there.
 */
const contextFor = (
  network: MigrationNetwork,
  mode: MigrationMode,
  params: NetworkParams,
  executor: Executor,
  addresses: Record<string, string | null>,
  namesOnly = false,
): MigrationContext => ({
  network,
  mode,
  address(contract) {
    const value = addresses[contract];
    if (value === undefined || value === null) {
      throw new Error(`${network}: ${contract} is not deployed by an earlier migration`);
    }
    return value;
  },
  async account(name) {
    if (!(name in params.accounts)) {
      throw new Error(`migrations/params/${network}.json: no accounts.${name}`);
    }
    const spec = params.accounts[name] ?? null;
    if (namesOnly) return `<${name}>`;
    if (spec === null) {
      throw new Error(
        `migrations/params/${network}.json accounts.${name} is null: decide it first`,
      );
    }
    return await executor.account(name, spec);
  },
  amount(name) {
    if (namesOnly) return 0n;
    return amountOf(params, network, name);
  },
  async deploy(contract, args, options) {
    const address = await executor.deploy(contract, args, options?.valueSun ?? 0n);
    addresses[contract] = address;
    return address;
  },
  async call(contract, signature, args, options) {
    const address = addresses[contract];
    if (address === undefined || address === null) {
      throw new Error(`${network}: call ${contract}.${signature} before ${contract} is deployed`);
    }
    await executor.call(contract, address, signature, args, options?.valueSun ?? 0n);
  },
});

/** On tre the node starts empty: forget a book whose contracts are gone. */
const dropStaleLocalBook = async (
  book: Book,
  executor: Executor,
  network: MigrationNetwork,
  log: (line: string) => void,
): Promise<Book> => {
  for (const address of Object.values(book.contracts)) {
    if (address !== null && !(await executor.hasCode(address))) {
      log(`${network}: ${address} has no code (the node was reset). Starting from 001.`);
      return emptyBook(network);
    }
  }
  return book;
};

/** Ids after the applied ones, up to `to`. */
export const pendingOf = (
  catalog: readonly LoadedMigration[],
  book: Book,
  to?: string,
): LoadedMigration[] =>
  catalog.slice(book.migrations.length).filter((entry) => to === undefined || entry.id <= to);

/** The deploy energy settings energy/sponsorship.json gives each contract on a network (D15). */
const deployEnergyOf = (
  root: string,
  network: MigrationNetwork,
  override: unknown,
): ((contract: string) => DeployEnergy) => {
  if (network === "tre") {
    return () => ({ deployer: null, consumeUserResourcePercent: 100, originEnergyLimit: null });
  }
  const json =
    override ??
    (JSON.parse(fs.readFileSync(path.join(root, "energy", "sponsorship.json"), "utf8")) as unknown);
  const section = parseSponsorship(json)[network];
  return (contract) => {
    const setting = section?.contracts[contract as ContractName];
    return {
      deployer: section?.sponsorAccount ?? null,
      consumeUserResourcePercent: setting?.consumeUserResourcePercent ?? 100,
      originEnergyLimit:
        setting === undefined || setting.originEnergyLimit === 0n
          ? null
          : setting.originEnergyLimit.toString(),
    };
  };
};

/** Runs every pending migration in order. */
export const runMigrations = async (options: RunOptions): Promise<RunResult> => {
  const { network, hre } = options;
  const root = options.root ?? process.cwd();
  const mode = options.mode ?? NETWORKS[network].mode;
  const log =
    options.log ??
    ((line: string) => {
      console.log(line);
    });
  if (mode === "live" && network !== "tre") {
    throw new Error(`${network}: live runs are tre only. Use migrate:propose for the multisig.`);
  }
  if (mode === "live" && hre === undefined) throw new Error("live runs need the Hardhat runtime");
  if (options.to !== undefined && !/^\d{3}$/.test(options.to)) {
    throw new Error(`--to ${options.to}: use a three-digit id`);
  }

  const catalog = await loadCatalog(root);
  const params = options.params ?? loadParams(root, network);
  const file = options.bookFile === undefined ? bookPath(root, network) : options.bookFile;
  let book = file === null ? emptyBook(network) : readBook(file, network);
  const steps: ProposalStep[] = [];
  const executor =
    mode === "live" && hre !== undefined
      ? liveExecutor(hre, options.substitutes)
      : proposeExecutor(hre ?? null, steps, deployEnergyOf(root, network, options.sponsorship));
  if (mode === "live") book = await dropStaleLocalBook(book, executor, network, log);
  assertHistory(book, catalog);

  const pending = pendingOf(catalog, book, options.to);
  if (pending.length === 0)
    log(`${network}: nothing to run, ${String(book.migrations.length)} applied`);

  const addresses: Record<string, string | null> = { ...book.contracts };
  const ran: string[] = [];
  const proposals: string[] = [];
  for (const entry of pending) {
    log(`${network}: ${mode === "live" ? "running" : "proposing"} ${entry.id}-${entry.name}`);
    steps.length = 0;
    await entry.migration.run(contextFor(network, mode, params, executor, addresses));
    ran.push(entry.id);

    if (mode === "live") {
      book = {
        ...book,
        contracts: { ...addresses },
        migrations: [...book.migrations, { id: entry.id, name: entry.name, sha256: entry.sha256 }],
      };
      if (file !== null) writeBook(file, book);
      continue;
    }

    const dir = options.proposalsDir ?? path.join(root, "proposals", network);
    const out = path.join(dir, `${entry.id}-${entry.name}.json`);
    const proposal = {
      network,
      chainId: NETWORKS[network].chainId,
      migration: {
        id: entry.id,
        name: entry.name,
        file: entry.file,
        sha256: entry.sha256,
        description: entry.migration.description,
      },
      compiler: await compilerOf(hre, steps),
      signer: "timelocked multisig",
      steps: [...steps],
      note: "Unsigned. Each signer checks the bytecode sha256 against their own build and signs on their own hardware wallet. Never broadcast from a single key. Afterwards run npm run migrate:record.",
    };
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(out, `${JSON.stringify(sortKeys(proposal), null, 2)}\n`);
    proposals.push(out);
  }
  return { book, ran, proposals };
};

export interface RecordOptions {
  readonly network: MigrationNetwork;
  readonly id: string;
  /** Contract name to base58 address, one per contract the migration deploys. */
  readonly addresses: Readonly<Record<string, string>>;
  readonly bookFile?: string;
  readonly root?: string;
  readonly params?: NetworkParams;
}

/**
 * Marks the next pending migration as applied on shasta or mainnet,
 * after the multisig executed its proposal. The addresses must be
 * exactly the contracts that migration deploys.
 */
export const recordMigration = async (options: RecordOptions): Promise<Book> => {
  const { network, id } = options;
  if (NETWORKS[network].mode !== "propose") {
    throw new Error(`${network}: live runs record themselves`);
  }
  const root = options.root ?? process.cwd();
  const file = options.bookFile ?? bookPath(root, network);
  const catalog = await loadCatalog(root);
  const book = readBook(file, network);
  assertHistory(book, catalog);
  const next = pendingOf(catalog, book)[0];
  if (next === undefined) throw new Error(`${network}: every migration is already applied`);
  if (next.id !== id)
    throw new Error(`${network}: the next migration to record is ${next.id}, not ${id}`);

  const steps: ProposalStep[] = [];
  const addresses: Record<string, string | null> = { ...book.contracts };
  const params = options.params ?? loadParams(root, network);
  await next.migration.run(
    contextFor(network, "propose", params, proposeExecutor(null, steps), addresses, true),
  );
  const deployed = steps.filter((step) => step.kind === "deploy").map((step) => step.contract);
  const given = Object.keys(options.addresses);
  const missing = deployed.filter((name) => !given.includes(name));
  const extra = given.filter((name) => !deployed.includes(name));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `${next.id}-${next.name} deploys [${deployed.join(", ")}]: missing [${missing.join(", ")}], unexpected [${extra.join(", ")}]`,
    );
  }
  for (const [name, address] of Object.entries(options.addresses)) {
    if (!isBase58(address)) throw new Error(`${name}=${address}: not a base58 TRON address`);
  }
  const updated: Book = {
    ...book,
    contracts: { ...book.contracts, ...options.addresses },
    migrations: [...book.migrations, { id: next.id, name: next.name, sha256: next.sha256 }],
  };
  writeBook(file, updated);
  return updated;
};

export interface StatusLine {
  readonly id: string;
  readonly name: string;
  readonly state: "applied" | "pending";
}

/** Applied and pending migrations of one network. */
export const migrationStatus = async (
  network: MigrationNetwork,
  root: string = process.cwd(),
  bookFile?: string,
): Promise<StatusLine[]> => {
  const catalog = await loadCatalog(root);
  const book = readBook(bookFile ?? bookPath(root, network), network);
  assertHistory(book, catalog);
  return catalog.map((entry, index) => ({
    id: entry.id,
    name: entry.name,
    state: index < book.migrations.length ? "applied" : "pending",
  }));
};
