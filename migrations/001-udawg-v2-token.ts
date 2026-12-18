/** ==============================================================
 * 🪙 001 — UdawgV2 token
 * ---------------------------------------------------------------
 * Deploys UdawgV2 (UpDawg, UDAWG) with the timelock that may
 * change its tax. TOKEN-AND-CONTRACTS.md §7 step 1.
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
  description: "Deploy UdawgV2(timelock).",
  async run(ctx) {
    await ctx.deploy("UdawgV2", [await ctx.account("timelock")]);
  },
});
