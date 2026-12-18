/** ==============================================================
 * 📥 Load env files
 * ---------------------------------------------------------------
 * Loads `./.envs/` into `process.env` with Node's built-in
 * `process.loadEnvFile`, with no dotenv dependency. `NODE_ENV`
 * picks the file (default `development`). Files load in this order,
 * and the first value set wins:
 *   1. variables already set (shell, Docker, Swarm secrets);
 *   2. `.envs/.env.<NODE_ENV>.local`;
 *   3. `.envs/.env.local`;
 *   4. `.envs/.env`.
 * A missing file is skipped, so production (Swarm env and secrets,
 * no `.envs/` in the image) loads nothing.
 *
 * HOW TO RUN:
 *   import { loadEnv } from "../lib/load-env.mjs";
 *   loadEnv();
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Loads `.envs/` files for the current `NODE_ENV`.
 *
 * @module load-env
 */

import { existsSync } from "node:fs";
import path from "node:path";
import { repoRoot } from "./tool-lib.mjs";

/**
 * Lists the env files for a mode, highest priority first.
 *
 * @param {string} mode - The `NODE_ENV` value.
 * @returns {string[]} File names inside `.envs/`.
 */
export function envFilesFor(mode) {
  return [`.env.${mode}.local`, ".env.local", ".env"];
}

/**
 * Loads the env files that exist. A value already in `process.env` is never replaced.
 *
 * @param {string} [root] - The repository root.
 * @returns {string[]} The files that were loaded.
 */
export function loadEnv(root = repoRoot) {
  const mode = process.env.NODE_ENV?.trim() || "development";
  const loaded = [];
  for (const name of envFilesFor(mode)) {
    const file = path.join(root, ".envs", name);
    if (existsSync(file)) {
      process.loadEnvFile(file);
      loaded.push(name);
    }
  }
  return loaded;
}
