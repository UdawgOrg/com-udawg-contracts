/** ==============================================================
 * 📚 Migration catalog
 * ---------------------------------------------------------------
 * Reads migrations/ in order. Every file there must be named
 * NNN-kebab-name.ts, the numbers must run 001, 002, ... with no
 * gap or repeat, and each file must default-export a migration.
 * The sha256 of each file (with LF line endings, so a Windows
 * checkout hashes the same) is how the runner spots a migration
 * that was edited after it ran.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import type { LoadedMigration, Migration } from "./types.js";

/** NNN-kebab-name.ts */
export const MIGRATION_FILE = /^(\d{3})-([a-z0-9]+(?:-[a-z0-9]+)*)\.ts$/;

/** sha256 of a migration file, CRLF folded to LF. */
export const hashMigrationFile = (full: string): string =>
  createHash("sha256").update(fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n")).digest("hex");

const isMigration = (value: unknown): value is Migration =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Migration).description === "string" &&
  typeof (value as Migration).run === "function";

/** Lists and validates the file names, without importing them. */
export const listMigrationFiles = (dir: string): { id: string; name: string; file: string }[] => {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => entry.name)
    .sort();
  return entries.map((file, index) => {
    const match = MIGRATION_FILE.exec(file);
    if (match === null) {
      throw new Error(`migrations/${file}: name it NNN-kebab-name.ts`);
    }
    const [, id = "", name = ""] = match;
    const expected = String(index + 1).padStart(3, "0");
    if (id !== expected) {
      throw new Error(`migrations/${file}: expected number ${expected}, found ${id}`);
    }
    return { id, name, file };
  });
};

/** Imports every migration in order. */
export const loadCatalog = async (root: string): Promise<LoadedMigration[]> => {
  const dir = path.join(root, "migrations");
  const loaded: LoadedMigration[] = [];
  for (const { id, name, file } of listMigrationFiles(dir)) {
    const full = path.join(dir, file);
    const module = (await import(pathToFileURL(full).href)) as { default?: unknown };
    if (!isMigration(module.default)) {
      throw new Error(`migrations/${file}: default-export defineMigration({ description, run })`);
    }
    loaded.push({
      id,
      name,
      file: `migrations/${file}`,
      sha256: hashMigrationFile(full),
      migration: module.default,
    });
  }
  return loaded;
};
