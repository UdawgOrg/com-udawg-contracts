/** ==============================================================
 * 🧬 Bytecode hash
 * ---------------------------------------------------------------
 * The sha256 that proposals carry for each deploy, so every signer
 * can compare it with their own build. Kept apart from the propose
 * executor so code without Hardhat can use it.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";

/** sha256 of a 0x hex bytecode. */
export const bytecodeSha256 = (hex: string): string =>
  `0x${createHash("sha256")
    .update(Buffer.from(hex.replace(/^0x/, ""), "hex"))
    .digest("hex")}`;
