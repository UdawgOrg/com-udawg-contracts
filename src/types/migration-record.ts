/** ==============================================================
 * 🧾 Migration record
 * ---------------------------------------------------------------
 * One applied migration in deployments/<network>.json.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** A migration that ran on a network, with the sha256 its file had then. */
export interface MigrationRecord {
  /** Three digits: 001, 002, ... */
  readonly id: string;
  /** The kebab-case name from migrations/NNN-name.ts. */
  readonly name: string;
  readonly sha256: string;
}
