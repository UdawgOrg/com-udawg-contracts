/** ==============================================================
 * 📒 Deployment book
 * ---------------------------------------------------------------
 * deployments/<network>.json holds the address of each contract
 * and, like tronbox's Migrations contract, the list of migrations
 * already applied there, in order, with the sha256 each file had
 * when it ran. shasta.json and mainnet.json are committed and ship
 * in the package; tre.json is local and git-ignored, because the
 * local node starts empty every time.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import type { Book, LoadedMigration, MigrationMode, MigrationNetwork } from "./types.js";

/** Each network's chain id and how migrations run there. */
export const NETWORKS: Readonly<
  Record<MigrationNetwork, { readonly chainId: string; readonly mode: MigrationMode }>
> = {
  tre: { chainId: "local", mode: "live" },
  shasta: { chainId: "0x94a9059e", mode: "propose" },
  mainnet: { chainId: "0x2b6653dc", mode: "propose" },
};

/** Validates a network argument. */
export const asNetwork = (value: string | undefined): MigrationNetwork => {
  if (value === "tre" || value === "shasta" || value === "mainnet") return value;
  throw new Error(`unknown network "${value ?? ""}": use tre, shasta or mainnet`);
};

/** The book path of a network. */
export const bookPath = (root: string, network: MigrationNetwork): string =>
  path.join(root, "deployments", `${network}.json`);

/** An empty book. */
export const emptyBook = (network: MigrationNetwork): Book => ({
  network,
  chainId: NETWORKS[network].chainId,
  contracts: {},
  migrations: [],
});

/** Reads a book, or an empty one when the file does not exist. */
export const readBook = (file: string, network: MigrationNetwork): Book => {
  if (!fs.existsSync(file)) return emptyBook(network);
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Book>;
  return {
    network: raw.network ?? network,
    chainId: raw.chainId ?? NETWORKS[network].chainId,
    contracts: { ...(raw.contracts ?? {}) },
    migrations: [...(raw.migrations ?? [])],
  };
};

/** Writes a book with a fixed key order and a trailing newline. */
export const writeBook = (file: string, book: Book): void => {
  const ordered = {
    network: book.network,
    chainId: book.chainId,
    contracts: book.contracts,
    migrations: book.migrations.map(({ id, name, sha256 }) => ({ id, name, sha256 })),
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(ordered, null, 2)}\n`);
};

/**
 * Checks the applied list against the catalog: same ids and names
 * in the same order, and no applied file edited since it ran. An
 * applied migration is history: change behaviour with a new one.
 */
export const assertHistory = (book: Book, catalog: readonly LoadedMigration[]): void => {
  book.migrations.forEach((record, index) => {
    const current = catalog[index];
    if (current === undefined) {
      throw new Error(
        `${book.network}: migration ${record.id}-${record.name} was applied but its file is gone`,
      );
    }
    if (current.id !== record.id || current.name !== record.name) {
      throw new Error(
        `${book.network}: applied ${record.id}-${record.name}, but migrations/ now has ${current.id}-${current.name} there`,
      );
    }
    if (current.sha256 !== record.sha256) {
      throw new Error(
        `${book.network}: ${current.file} changed after it was applied. Revert it and add a new migration instead.`,
      );
    }
  });
};
