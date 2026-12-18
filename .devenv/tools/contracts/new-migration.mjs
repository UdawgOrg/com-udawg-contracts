#!/usr/bin/env node

/** ==============================================================
 * 🆕 New migration
 * ---------------------------------------------------------------
 * Writes the next numbered file in migrations/, so the numbers
 * stay in order with no gap: migrations/NNN-<name>.ts with the
 * license header and an empty run(). Name it after the suite and
 * the step, for example `udawg-v3-token`.
 *
 * HOW TO RUN:
 *   npm run migrate:new -- udawg-v3-token
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `migrate:new`.
 *
 * @module contracts-new-migration
 */

import fs from "node:fs";
import path from "node:path";
import { boxBanner, boxDone, logError, logOk, repoRoot } from "../../lib/tool-lib.mjs";

const name = process.argv[2] ?? "";
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
  logError("usage: npm run migrate:new -- <kebab-name>");
  process.exit(1);
}

const dir = path.join(repoRoot, "migrations");
const taken = fs
  .readdirSync(dir)
  .filter((file) => /^\d{3}-.+\.ts$/.test(file))
  .sort();
const id = String(taken.length + 1).padStart(3, "0");
const file = path.join(dir, `${id}-${name}.ts`);

boxBanner(`▶️  migrate:new — ${id}-${name}`);
fs.writeFileSync(
  file,
  `/** ==============================================================
 * 🧱 ${id} — ${name}
 * ---------------------------------------------------------------
 * TODO: one paragraph on what this migration deploys or calls.
 *
 * Applied migrations are history: never edit this file after it
 * ran on shasta or mainnet. Add a new numbered migration instead.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { defineMigration } from "../scripts/migrate/define.js";

export default defineMigration({
  description: "TODO",
  async run(ctx) {
    // await ctx.deploy("Contract", [ctx.address("Earlier"), await ctx.account("timelock")]);
    await Promise.resolve(ctx);
  },
});
`,
);
logOk(path.relative(repoRoot, file));
boxDone("migrate:new");
