/** ==============================================================
 * 🖥️ Signing page
 * ---------------------------------------------------------------
 * The page contracts:proposal:sign serves on 127.0.0.1. It shows
 * every step of the proposal, and on "Sign in TronLink" asks the
 * TronLink extension to multiSign each transaction with the
 * proposal's permission. Signed transactions go back to the local
 * script, which checks and stores them. The key never leaves
 * TronLink (or the Ledger behind it).
 *
 * HOW TO RUN:
 *   import { signingPage } from "./page.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/** Escapes text for HTML. */
export const escapeHtml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** The whole page; the steps are fetched from /proposal with the same token. */
export const signingPage = (title: string): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 60rem; margin: 2rem auto; padding: 0 1rem; }
  pre { background: #f4f4f5; padding: .75rem; overflow-x: auto; font-size: .8rem; }
  button { font-size: 1rem; padding: .5rem 1rem; }
  .ok { color: #15803d; } .bad { color: #b91c1c; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p>Check every step against your own build before you sign. TronLink signs in your browser; this page never sees a key.</p>
<div id="info">Loading…</div>
<p><button id="sign" disabled>Sign in TronLink</button></p>
<ol id="log"></ol>
<script>
const token = new URLSearchParams(location.search).get("t");
const info = document.getElementById("info");
const log = document.getElementById("log");
const button = document.getElementById("sign");
const say = (text, kind) => { const li = document.createElement("li"); li.textContent = text; if (kind) li.className = kind; log.append(li); };
let proposal;
fetch("/proposal?t=" + token).then((r) => r.json()).then((p) => {
  proposal = p;
  info.innerHTML = "";
  const head = document.createElement("p");
  head.textContent = "Network " + p.network + " · from " + p.from + " · permission " + p.permissionId + " · expires " + p.expiresAt;
  info.append(head);
  p.transactions.forEach((item) => {
    const pre = document.createElement("pre");
    pre.textContent = "Step " + item.step + " · txID " + item.transaction.txID + "\\nsigned by: " + (item.signedBy.join(", ") || "nobody yet") + "\\n" + JSON.stringify(p.steps[item.step], null, 2);
    info.append(pre);
  });
  button.disabled = false;
}).catch((e) => { info.textContent = "Could not load the proposal: " + e; });
button.addEventListener("click", async () => {
  button.disabled = true;
  try {
    if (!window.tronLink) { say("TronLink is not installed.", "bad"); return; }
    await window.tronLink.request({ method: "tron_requestAccounts" });
    const tronWeb = window.tronLink.tronWeb || window.tronWeb;
    const me = tronWeb && tronWeb.defaultAddress && tronWeb.defaultAddress.base58;
    if (!me) { say("Unlock TronLink and try again.", "bad"); button.disabled = false; return; }
    say("Signing as " + me);
    for (const item of proposal.transactions) {
      if (item.signedBy.includes(me)) { say("Step " + item.step + ": already signed by " + me); continue; }
      const signed = await tronWeb.trx.multiSign(item.transaction, undefined, proposal.permissionId);
      const answer = await fetch("/signed?t=" + token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step: item.step, signer: me, transaction: signed }) });
      const body = await answer.json();
      say("Step " + item.step + ": " + (answer.ok ? "signature stored" : body.error), answer.ok ? "ok" : "bad");
      if (!answer.ok) return;
    }
    await fetch("/done?t=" + token, { method: "POST" });
    say("Done. You can close this tab.", "ok");
  } catch (e) {
    say("Stopped: " + (e && e.message ? e.message : e), "bad");
    button.disabled = false;
  }
});
</script>
</body>
</html>
`;
