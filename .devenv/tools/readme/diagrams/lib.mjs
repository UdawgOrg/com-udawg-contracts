/** ==============================================================
 * 🖼️ README diagram helpers
 * ---------------------------------------------------------------
 * Finds the Mermaid sources in `.github/readme/*.mmd` and tells
 * which images are missing or older than their source. npmjs.com
 * does not draw Mermaid, so the README shows these images.
 *
 * HOW TO RUN:
 *   import { diagramStatus } from "./lib.mjs";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Folder of the sources, the images and the manifest, from the repo root. */
export const DIAGRAM_DIR = ".github/readme";

/** Records the source hash and the display width of every image. */
export const MANIFEST = "manifest.json";

/**
 * Hashes a Mermaid source, the same for CRLF and LF files.
 *
 * @param {string} source - The Mermaid text.
 * @returns {string} The sha256 in hex.
 */
export const hashSource = (source) =>
  createHash("sha256").update(source.replace(/\r\n/g, "\n").trim()).digest("hex");

/**
 * Compares every source with its image and its manifest entry.
 *
 * @param {string} root - Repository root.
 * @returns {{ name: string, source: string, hash: string, fresh: boolean }[]} One row per source.
 */
export function diagramStatus(root) {
  const dir = path.join(root, DIAGRAM_DIR);
  const manifestPath = path.join(dir, MANIFEST);
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  return readdirSync(dir)
    .filter((file) => file.endsWith(".mmd"))
    .sort()
    .map((file) => {
      const name = file.slice(0, -".mmd".length);
      const source = readFileSync(path.join(dir, file), "utf8");
      const hash = hashSource(source);
      const fresh = manifest[name]?.sha256 === hash && existsSync(path.join(dir, `${name}.png`));
      return { name, source, hash, fresh };
    });
}
