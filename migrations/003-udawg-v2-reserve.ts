/** ==============================================================
 * 🏦 003 — TronStakeV2 reserve
 * ---------------------------------------------------------------
 * Deploys the TRX reserve that buys, sells, freezes and rents.
 * §7 step 3.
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
  description: "Deploy TronStakeV2(UdawgV2, TRC20Stakeable, timelock, rentBpsPerDay).",
  async run(ctx) {
    await ctx.deploy("TronStakeV2", [
      ctx.address("UdawgV2"),
      ctx.address("TRC20Stakeable"),
      await ctx.account("timelock"),
      ctx.amount("rentBpsPerDay"),
    ]);
  },
});
