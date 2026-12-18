/** ==============================================================
 * 🚀 005 — Open the reserve
 * ---------------------------------------------------------------
 * Opens TronStakeV2 with the opening TRX and the opening mint.
 * The 0.1% tax applies to the opening mint too (D17). §7 step 5.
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
  description: "Call TronStakeV2.open(openingMint) with openingTrxSun.",
  async run(ctx) {
    await ctx.call("TronStakeV2", "open(uint256)", [ctx.amount("openingMint")], {
      valueSun: ctx.amount("openingTrxSun"),
    });
  },
});
