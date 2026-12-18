/** ==============================================================
 * 🔗 004 — Bind the reserve
 * ---------------------------------------------------------------
 * Binds TronStakeV2 as the only minter and burner of UdawgV2.
 * bindStake works once, from the deployer. §7 step 4.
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
  description: "Call UdawgV2.bindStake(TronStakeV2).",
  async run(ctx) {
    await ctx.call("UdawgV2", "bindStake(address)", [ctx.address("TronStakeV2")]);
  },
});
