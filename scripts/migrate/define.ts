/** ==============================================================
 * 🧩 defineMigration
 * ---------------------------------------------------------------
 * Typed identity helper for the default export of a numbered
 * migration file, so a typo in a step fails tsc instead of a
 * deploy.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { Migration } from "./types.js";

/** Returns the migration unchanged, typed. */
export const defineMigration = (migration: Migration): Migration => migration;
