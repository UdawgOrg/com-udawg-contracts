/** ==============================================================
 * 🔒 002 — TRC20Stakeable locker
 * ---------------------------------------------------------------
 * Deploys the UDAWG staking locker over UdawgV2. §7 step 2.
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
  description: "Deploy TRC20Stakeable(UdawgV2).",
  async run(ctx) {
    await ctx.deploy("TRC20Stakeable", [ctx.address("UdawgV2")]);
  },
});
