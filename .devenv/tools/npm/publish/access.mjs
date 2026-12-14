/** ==============================================================
 * 🔐 Publish access
 * ---------------------------------------------------------------
 * Reads `publishConfig.access` from a parsed `package.json`
 * ("public" or "restricted", default "restricted" for a scoped
 * name, as npm does) so every publish script passes the same
 * `--access`. Provenance is only possible for a public package
 * from a public repository.
 *
 * HOW TO RUN:
 *   import { publishAccess } from "./access.mjs";
 *   const access = publishAccess(manifest);
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Resolves the npm access level for a package manifest.
 *
 * @param {{ name?: string, publishConfig?: { access?: string } }} manifest - Parsed package.json.
 * @returns {"public" | "restricted"} The access level.
 *
 * @example
 * publishAccess({ name: "@udawgorg/contracts", publishConfig: { access: "restricted" } });
 */
export function publishAccess(manifest) {
  const declared = manifest.publishConfig?.access;
  if (declared === "public" || declared === "restricted") {
    return declared;
  }
  if (declared !== undefined) {
    throw new Error(
      `publishConfig.access must be "public" or "restricted", got ${JSON.stringify(declared)}.`,
    );
  }
  return String(manifest.name ?? "").startsWith("@") ? "restricted" : "public";
}
