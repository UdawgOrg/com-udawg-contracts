/** ==============================================================
 * 🧪 README diagram tests
 * ---------------------------------------------------------------
 * npmjs.com does not draw Mermaid, so the README may hold images
 * only. Each image must exist and match its Mermaid source.
 *
 * HOW TO RUN:
 *   npm run vitest:run
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DIAGRAM_DIR,
  diagramStatus,
  hashSource,
} from "../../.devenv/tools/readme/diagrams/lib.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const readme = readFileSync(path.join(root, "README.md"), "utf8");
const rows = diagramStatus(root);

describe("README diagrams", () => {
  it("holds no Mermaid block, which npm shows as raw code", () => {
    expect(readme).not.toMatch(/```mermaid/);
  });

  it("has an up-to-date image for every source (npm run readme:diagrams:render)", () => {
    expect(rows.filter((row) => !row.fresh).map((row) => row.name)).toEqual([]);
  });

  it("shows every image once, from main, with alt text", () => {
    const { name } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    const repo = `com-udawg-${name.split("/")[1]}`;
    const base = `https://raw.githubusercontent.com/UdawgOrg/${repo}/main/${DIAGRAM_DIR}/`;
    const images = [...readme.matchAll(/<img\s[^>]*>/g)].map(([tag]) => tag);
    const shown = images.map((tag) => /src="([^"]+)"/.exec(tag)?.[1]).sort();
    expect(shown).toEqual(rows.map((row) => `${base}${row.name}.png`).sort());
    for (const tag of images) expect(tag).toMatch(/alt="[^"]{20,}"/);
  });

  it("hashes CRLF and LF sources the same", () => {
    expect(hashSource("a\r\nb\r\n")).toBe(hashSource("a\nb"));
  });
});
