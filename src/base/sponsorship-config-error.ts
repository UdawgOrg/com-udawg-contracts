/** ==============================================================
 * 🧯 Sponsorship config error
 * ---------------------------------------------------------------
 * Thrown when energy/sponsorship.json is malformed, or when it
 * cannot answer a question yet (no sponsor account, no cap).
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** energy/sponsorship.json is wrong or not decided for what was asked. */
export class SponsorshipConfigError extends Error {
  /** Dotted path of the offending value, such as `mainnet.contracts.UdawgV1`. */
  readonly path: string;

  constructor(path: string, message: string) {
    super(`energy/sponsorship.json ${path}: ${message}`);
    this.name = "SponsorshipConfigError";
    this.path = path;
  }
}
