/** ==============================================================
 * 🗂️ Sponsorship config
 * ---------------------------------------------------------------
 * The whole of energy/sponsorship.json, parsed.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { Network } from "./network.js";
import type { NetworkSponsorship } from "./network-sponsorship.js";

/** energy/sponsorship.json with every energy amount as bigint. */
export type SponsorshipConfig = Readonly<Partial<Record<Network, NetworkSponsorship>>>;
