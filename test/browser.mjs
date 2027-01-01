/* ==========================================================================
   test/browser.mjs — the real app in a headless Chrome or Edge.

     node test/browser.mjs            everything, its parts side by side
     node test/browser.mjs shelf      one part (see PARTS)

   Serves the repository over http (so IndexedDB and storage behave as they
   will once hosted), injects test/harness.js, which drives the screens
   against a fake Open Library, and reads the results back. The parts don't
   need each other, so each has a browser of its own and they run at once, or
   as many at a time as the machine has room for.
   "native" is the App Store app's storage: see test/native.mjs. Any uncaught
   error in the page fails the run too.

   Skips, with a zero exit, when there's no browser to drive.
   ========================================================================== */

import { availableParallelism } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { launch, findBrowser } from "./cdp.mjs";
import { native } from "./native.mjs";

const PARTS = ["books", "shelf", "after", "years", "races", "native"];
const only = process.argv.slice(2);
const unknown = only.filter((p) => !PARTS.includes(p));
if (unknown.length) {
  console.log("no such part: " + unknown.join(", ") + ". There are: " + PARTS.join(", "));
  process.exit(1);
}

if (!findBrowser()) {
  console.log("browser tests skipped — no Chrome or Edge found. Set CHROME_PATH to run them.");
  process.exit(0);
}

/* Returns { passed, failed, lines }. */
async function harness(part) {
  const b = await launch({ inject: [`<script>window.SV_PART = "${part}";</script>`, "/test/harness.js"] });
  try {
    await b.phone(390, 844, 2);
    await b.goto("");
    const start = Date.now();
    while (Date.now() - start < 120000) {
      const text = await b.evaluate("(document.getElementById('testout') || {}).textContent || ''");
      const m = text && text.match(/@@RESULTS@@([\s\S]*?)browser: (\d+) passed, (\d+) failed\n@@END@@/);
      if (m) {
        const errors = b.logs.filter((l) => l.startsWith("EXCEPTION"));
        return { passed: Number(m[2]), failed: Number(m[3]) + errors.length, lines: [m[1].trimEnd().replace(/^\n/, ""), ...errors.map((e) => "  ✗ page error: " + e)].filter(Boolean) };
      }
      await sleep(250);
    }
    return { passed: 0, failed: 1, lines: ["  ✗ no results after 120s — page said: " + await b.evaluate("document.body.innerText.slice(0, 300)")] };
  } finally {
    await b.close();
  }
}

/* Two cores a browser: GitHub's runners have four. */
const AT_ONCE = Math.max(1, Math.floor(availableParallelism() / 2));
const parts = only.length ? only : PARTS;
const results = [];
let next = 0;
await Promise.all(Array.from({ length: Math.min(AT_ONCE, parts.length) }, async () => {
  while (next < parts.length) {
    const i = next++, part = parts[i];
    const r = await (part === "native" ? native() : harness(part)).catch((e) => ({ passed: 0, failed: 1, lines: ["  ✗ " + (e.stack || e)] }));
    results[i] = { part, ...r };
  }
}));

let passed = 0, failed = 0;
for (const r of results) {
  console.log(`${r.part}: ${r.passed} passed, ${r.failed} failed`);
  r.lines.forEach((l) => console.log(l));
  passed += r.passed;
  failed += r.failed;
}
console.log(`browser: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
