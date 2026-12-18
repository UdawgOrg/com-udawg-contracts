/** ==============================================================
 * 🔐 Env file library
 * ---------------------------------------------------------------
 * Shared helpers for the `./.envs/` layout that every workspace
 * repository uses. Committed samples end in `.sample`
 * (`.env.sample`, `.env.local.sample`,
 * `.env.development.local.sample`, `.env.test.local.sample`,
 * `.env.production.local.sample`). The real files have the same
 * names without `.sample` and are gitignored. Every variable in a
 * sample sits under a boxed doc block:
 *
 *   # ╭──────────────────────────────────────────────────────╮
 *   # │ 🔌 PORT                                              │
 *   # ╰──────────────────────────────────────────────────────╯
 *   # 📝 What:        The port the HTTP server listens on.
 *   # ❗ Required:    yes
 *   # 🎛️ Values:      any free TCP port, 1–65535
 *   # 🧷 Default:     4001
 *   # ⭐ Recommended: 4001 (the production port)
 *   # 📘 Usage:       Keep it equal to the Dockerfile EXPOSE.
 *   PORT=4001
 *
 * Placeholders: `{{NAME}}` is filled by `npm run env:init` from
 * `com-udawg-infra/.env.local-data`, and `<text>` marks a value
 * the developer types in. Neither counts as a secret.
 *
 * HOW TO RUN:
 *   import { parseEnvFile, checkSample } from "../lib/env-lib.mjs";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * Env file parsing and checking for `env:init` and `env:check`.
 *
 * @module env-lib
 */

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

/** Folder that holds the env files, relative to the repository root. */
export const ENV_DIR = ".envs";

/** Suffix of a committed sample file. */
export const SAMPLE_SUFFIX = ".sample";

/** The master sample: every key a repository reads is listed here. */
export const MASTER_SAMPLE = ".env.sample";

/** The samples every repository must have. */
export const REQUIRED_SAMPLES = [
  ".env.sample",
  ".env.local.sample",
  ".env.development.local.sample",
  ".env.test.local.sample",
  ".env.production.local.sample",
];

/** Labels every doc block carries, in order. */
export const DOC_LABELS = ["What", "Required", "Values", "Default", "Recommended", "Usage"];

/** Key names whose value is a secret. */
const SECRET_KEY = /(SECRET|PASSWORD|PASSWD|TOKEN|PRIVATE|API_KEY|_KEY$|CREDENTIAL|AUTHKEY)/;

/** Values that look like a real secret, whatever the key name. */
const SECRET_VALUE = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/, // Telegram bot token
  /\b(ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}/, // GitHub token
  /\bsk-[A-Za-z0-9_-]{20,}/, // API secret keys
  /\bdop_v1_[a-f0-9]{40,}/, // DigitalOcean token
  /\b[a-fA-F0-9]{64}\b/, // 32-byte hex, such as a TRON private key
];

/**
 * Whether a value is a placeholder rather than a real value.
 *
 * @param {string} value - The raw value.
 * @returns {boolean} `true` for empty, `{{NAME}}`, `<text>` or `change-me…` values.
 */
export function isPlaceholder(value) {
  const v = value.trim();
  return (
    v === "" ||
    /^\{\{[A-Z0-9_]+\}\}$/.test(v) ||
    /^<[^<>]+>$/.test(v) ||
    /^change-me/i.test(v) ||
    /^local-dev-only/i.test(v)
  );
}

/**
 * Strips matching quotes from a value.
 *
 * @param {string} raw - The text after `=`.
 * @returns {string} The unquoted value.
 */
function unquote(raw) {
  const v = raw.trim();
  if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v.at(-1) === v[0]) {
    return v.slice(1, -1);
  }
  return v;
}

/**
 * Parses an env file into entries, each with the comment lines above it.
 *
 * @param {string} text - File contents.
 * @returns {{ key: string, value: string, line: number, doc: string[] }[]} Entries in file order.
 */
export function parseEnvFile(text) {
  const entries = [];
  let doc = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (line.startsWith("#")) {
      doc.push(line);
      return;
    }
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (match) {
      entries.push({ key: match[1], value: unquote(match[2]), line: index + 1, doc });
      doc = [];
      return;
    }
    if (line === "") {
      // A blank line keeps the block: doc blocks may be spaced from their key.
      return;
    }
    doc = [];
  });
  return entries;
}

/**
 * Finds the problems in one doc block.
 *
 * @param {{ key: string, doc: string[] }} entry - A parsed entry.
 * @returns {string[]} Missing parts, empty when the block is complete.
 */
export function docProblems(entry) {
  const problems = [];
  const block = entry.doc.join("\n");
  if (!/╭/.test(block) || !/╰/.test(block)) {
    problems.push("no ╭…╰ box header");
  }
  const title = entry.doc.find((line) => line.includes("│") && line.includes(entry.key));
  if (!title) {
    problems.push(`box header does not name ${entry.key}`);
  }
  for (const label of DOC_LABELS) {
    if (!new RegExp(`^#\\s*\\S+\\s+${label}:\\s*\\S`, "mu").test(block)) {
      problems.push(`missing "${label}:"`);
    }
  }
  return problems;
}

/**
 * Finds a secret-looking value.
 *
 * @param {{ key: string, value: string }} entry - A parsed entry.
 * @returns {string | null} Why the value looks secret, or `null`.
 */
export function secretProblem(entry) {
  if (isPlaceholder(entry.value)) {
    return null;
  }
  if (SECRET_KEY.test(entry.key)) {
    return `${entry.key} holds a value; use a {{TOKEN}} or <placeholder> in a sample`;
  }
  for (const pattern of SECRET_VALUE) {
    if (pattern.test(entry.value)) {
      return `${entry.key} looks like a real secret`;
    }
  }
  const userinfo = /^[a-z][a-z0-9+.-]*:\/\/[^/:@\s]*:([^@\s]+)@/i.exec(entry.value);
  if (userinfo && !/^(\{\{[A-Z0-9_]+\}\}|<[^<>]+>)$/.test(userinfo[1])) {
    return `${entry.key} has a password inside its URL; use {{TOKEN}} or <placeholder>`;
  }
  return null;
}

/**
 * Whether a `.env.<mode>` real value is still a placeholder that must be filled.
 *
 * @param {{ value: string, doc: string[] }} entry - A parsed entry from a real file.
 * @returns {boolean} `true` when the entry is required and still empty or a placeholder.
 */
export function isUnfilledRequired(entry) {
  const required = entry.doc.some((line) => /Required:\s*yes/i.test(line));
  return required && (entry.value.trim() === "" || /\{\{[A-Z0-9_]+\}\}|<[^<>]+>/.test(entry.value));
}

/**
 * Lists the files in `.envs/`.
 *
 * @param {string} root - The repository root.
 * @returns {{ samples: string[], real: string[] }} File names, sorted.
 */
export function listEnvFiles(root) {
  const dir = path.join(root, ENV_DIR);
  if (!existsSync(dir)) {
    return { samples: [], real: [] };
  }
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.startsWith(".env"))
    .map((entry) => entry.name)
    .sort();
  return {
    samples: names.filter((name) => name.endsWith(SAMPLE_SUFFIX)),
    real: names.filter((name) => !name.endsWith(SAMPLE_SUFFIX)),
  };
}

/**
 * Replaces `{{NAME}}` tokens with values, URL-encoded so they fit inside URLs.
 *
 * @param {string} text - Sample text.
 * @param {Record<string, string>} values - Known values.
 * @returns {{ text: string, missing: string[] }} The filled text and the tokens left unfilled.
 */
export function fillTokens(text, values) {
  const missing = new Set();
  const filled = text.replace(/\{\{([A-Z0-9_]+)\}\}/g, (token, name) => {
    if (Object.hasOwn(values, name)) {
      return encodeURIComponent(values[name]);
    }
    missing.add(name);
    return token;
  });
  return { text: filled, missing: [...missing].sort() };
}

/**
 * Reads `KEY=value` pairs from a plain env file.
 *
 * @param {string} text - File contents.
 * @returns {Record<string, string>} The pairs.
 */
export function readPairs(text) {
  return Object.fromEntries(parseEnvFile(text).map((entry) => [entry.key, entry.value]));
}
