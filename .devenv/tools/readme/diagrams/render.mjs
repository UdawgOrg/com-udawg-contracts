#!/usr/bin/env node

/** ==============================================================
 * 🖼️ Render the README diagrams
 * ---------------------------------------------------------------
 * Draws each `.github/readme/<name>.mmd` to `<name>.png` (2x, white
 * background) with the installed `mermaid` in a headless Edge,
 * Chrome, Brave or Chromium. It uses a throwaway profile, never the
 * user's own. `BROWSER_BIN` names another browser.
 *
 * HOW TO RUN:
 *   npm run readme:diagrams:render
 *   npm run readme:diagrams:render -- --all
 *
 * Without `--all` it draws only missing or changed diagrams.
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { boxBanner, boxDone, logError, logOk, logSkip, repoRoot } from "../../../lib/tool-lib.mjs";
import { DIAGRAM_DIR, diagramStatus, MANIFEST } from "./lib.mjs";

const PADDING = 16;
const BROWSERS = [
  process.env.BROWSER_BIN,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

/** Waits for the browser to write its DevTools port, up to 20 seconds. */
async function devtoolsPort(profile) {
  const file = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200; i += 1) {
    if (existsSync(file)) {
      const port = readFileSync(file, "utf8").split("\n")[0].trim();
      if (port) return port;
    }
    await delay(100);
  }
  throw new Error("the browser did not open its DevTools port in 20 seconds");
}

/** Opens a page over the DevTools protocol and returns `send(method, params)`. */
async function openPage(port) {
  const response = await globalThis.fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: "PUT",
  });
  const { webSocketDebuggerUrl } = await response.json();
  const socket = new globalThis.WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("DevTools refused")), { once: true });
  });
  const waiting = new Map();
  let id = 0;
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    const entry = waiting.get(message.id);
    if (!entry) return;
    waiting.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message));
    else entry.resolve(message.result);
  });
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      id += 1;
      waiting.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
}

/** Runs an expression in the page and throws its error, if any. */
async function evaluate(send, expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  }
  return result.value;
}

/** Draws one diagram and returns its PNG and display width. */
async function draw(send, source) {
  const size = await evaluate(
    send,
    `(async () => {
      document.body.style.cssText = "margin:0;background:#fff";
      const { svg } = await mermaid.render("diagram", ${JSON.stringify(source)});
      document.body.innerHTML = '<div style="display:inline-block;padding:${String(PADDING)}px">' + svg + "</div>";
      const element = document.querySelector("svg");
      const box = element.viewBox.baseVal;
      element.style.maxWidth = "none";
      element.setAttribute("width", box.width);
      element.setAttribute("height", box.height);
      await document.fonts.ready;
      return { width: Math.ceil(box.width) + ${String(2 * PADDING)}, height: Math.ceil(box.height) + ${String(2 * PADDING)} };
    })()`,
  );
  const { data } = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, ...size, scale: 2 },
  });
  return { png: Buffer.from(data, "base64"), width: size.width };
}

async function main() {
  boxBanner("🖼️  readme:diagrams:render");
  const rows = diagramStatus(repoRoot);
  const todo = process.argv.includes("--all") ? rows : rows.filter((row) => !row.fresh);
  const dir = path.join(repoRoot, DIAGRAM_DIR);
  const manifestPath = path.join(dir, MANIFEST);
  const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  if (todo.length > 0) {
    const bin = BROWSERS.find((candidate) => candidate && existsSync(candidate));
    if (!bin) throw new Error("no Chromium browser found; set BROWSER_BIN to one");
    const profile = mkdtempSync(path.join(tmpdir(), "readme-diagrams-"));
    const browser = spawn(
      bin,
      [
        "--headless=new",
        "--remote-debugging-port=0",
        `--user-data-dir=${profile}`,
        "--no-first-run",
      ],
      { stdio: "ignore" },
    );
    const closed = new Promise((resolve) => browser.once("exit", resolve));
    let send;
    try {
      send = await openPage(await devtoolsPort(profile));
      await evaluate(
        send,
        readFileSync(path.join(repoRoot, "node_modules/mermaid/dist/mermaid.min.js"), "utf8") +
          ";0",
      );
      await evaluate(send, "mermaid.initialize({ startOnLoad: false }); 0");
      for (const row of todo) {
        const { png, width } = await draw(send, row.source).catch((error) => {
          throw new Error(`${row.name}.mmd: ${error.message}`);
        });
        writeFileSync(path.join(dir, `${row.name}.png`), png);
        old[row.name] = { sha256: row.hash, width };
        logOk(
          `${row.name}.png (${String(width)} px wide, ${String(Math.round(png.length / 1024))} KB)`,
        );
      }
    } finally {
      // Close over DevTools: on Windows a kill stops only the launcher process.
      if (send) await Promise.race([send("Browser.close").catch(() => undefined), delay(5000)]);
      await Promise.race([closed, delay(5000)]);
      browser.kill();
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        logSkip(`left the temporary profile ${profile}`);
      }
    }
  }
  const manifest = Object.fromEntries(rows.map(({ name }) => [name, old[name]]));
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  logOk(`${String(rows.length)} diagrams, ${String(todo.length)} drawn`);
  boxDone("readme:diagrams:render");
}

try {
  await main();
} catch (error) {
  logError(error.message);
  process.exit(1);
}
