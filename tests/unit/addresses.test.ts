/** ==============================================================
 * 🧪 Addresses
 * ---------------------------------------------------------------
 * The address book comes from deployments/*.json and never guesses
 * an address that is not deployed.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NotDeployedError, addressBook, addressOf } from "../../src/index.js";

const json = (network: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../deployments/${network}.json`, import.meta.url), "utf8"));

describe("addresses", () => {
  it("mirrors deployments/*.json exactly", () => {
    expect(addressBook("mainnet")).toEqual(json("mainnet"));
    expect(addressBook("shasta")).toEqual(json("shasta"));
  });

  it("returns the live UDAWG v1 address on mainnet", () => {
    expect(addressOf("mainnet", "UdawgV1")).toBe("TFLBD1LgA9aqeJqiiUnHAd9q3CUpqvop3k");
  });

  it("throws NotDeployedError for a contract with no address", () => {
    expect(() => addressOf("mainnet", "TronStakeV2")).toThrow(NotDeployedError);
    expect(() => addressOf("shasta", "UdawgV2")).toThrow("UdawgV2 is not deployed on shasta");
  });
});
