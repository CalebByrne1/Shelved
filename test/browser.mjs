/* ==========================================================================
   test/browser.mjs — the real app in a headless Chrome or Edge.

     node test/browser.mjs

   Serves the repository over http (so IndexedDB and storage behave as they
   will once hosted), injects test/harness.js, which drives the screens
   against a fake Open Library, and reads the results back. Any uncaught
   error in the page fails the run too.

   Skips, with a zero exit, when there's no browser to drive.
   ========================================================================== */

import { setTimeout as sleep } from "node:timers/promises";
import { launch } from "./cdp.mjs";

const b = await launch({ inject: ["/test/harness.js"] });
if (!b) {
  console.log("browser tests skipped — no Chrome or Edge found. Set CHROME_PATH to run them.");
  process.exit(0);
}

let report = "";
try {
  await b.phone(390, 844, 2);
  await b.goto("");
  const start = Date.now();
  while (Date.now() - start < 120000) {
    const text = await b.evaluate("(document.getElementById('testout') || {}).textContent || ''");
    const m = text && text.match(/@@RESULTS@@([\s\S]*?)@@END@@/);
    if (m) { report = m[1].trim(); break; }
    await sleep(250);
  }
  if (!report) {
    report = "browser: 0 passed, 1 failed\n  ✗ no results after 120s — page said: " +
      await b.evaluate("document.body.innerText.slice(0, 300)");
  }
} catch (e) {
  report = "browser: 0 passed, 1 failed\n  ✗ " + e.message;
} finally {
  await b.close();
}

const errors = b.logs.filter((l) => l.startsWith("EXCEPTION"));
console.log(report);
if (errors.length) console.log("page errors:\n  " + errors.join("\n  "));

const tally = report.match(/(\d+) passed, (\d+) failed/);
process.exit(tally && Number(tally[2]) === 0 && !errors.length ? 0 : 1);
