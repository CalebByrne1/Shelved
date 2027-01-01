/* ==========================================================================
   test/native.mjs — the App Store app's storage, backups and settings, in a
   browser with a pretend iPhone behind it (fake-ios.js).

     node test/browser.mjs native

   Needs Capacitor's script, so run npm ci first; without it, it's skipped.
   ========================================================================== */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { launch } from "./cdp.mjs";

const CORE = "node_modules/@capacitor/core/dist/capacitor.js";

export async function native() {
  if (!existsSync(join(import.meta.dirname, "..", CORE))) {
    return { passed: 0, failed: 0, lines: ["  skipped — run npm ci to test the App Store app's storage"] };
  }
  const out = { passed: 0, failed: 0, lines: [] };
  const check = (name, ok, detail) => {
    if (ok) { out.passed++; return; }
    out.failed++;
    out.lines.push("  ✗ " + name + (detail !== undefined ? "  → " + JSON.stringify(detail) : ""));
  };

  const b = await launch({ injectHead: `<script src="/test/fake-ios.js"></script><script src="/${CORE}"></script>` });
  const run = (fn, ...args) => b.evaluate(`(${fn})(...${JSON.stringify(args)})`);
  const ready = () => b.waitFor("document.body.classList.contains('ready')", 40000);
  const open = async () => { await b.goto(""); await ready(); };
  /* What the newest save file on the "phone" holds. */
  const SAVED = `(() => Object.keys(FAKE.disk).filter((k) => /save-[ab]\\.json$/.test(k)).map((k) => { try { return JSON.parse(FAKE.disk[k].t); } catch { return { n: 0 }; } }).sort((a, b) => b.n - a.n)[0])()`;
  const saved = (test) => b.waitFor(`(() => { const s = (${SAVED} || {}).save; return !!s && (${test}); })()`);

  try {
    await b.phone(390, 844, 2);
    await open();

    check("it knows it's in the app", await run(() => !!SV.native && Capacitor.getPlatform() === "ios"));
    check("Apple Books isn't asked, or credited", await run(() => { SV.ui.settings(SV.app.year); return !SV.lookup.USE_APPLE && !/Apple Books/.test(document.querySelector(".credit").textContent); }));
    check("settings offer the share sheet, not a download", await run(() => !!document.querySelector("[data-act=backup]") && !document.querySelector("[data-act=download]")));
    await b.waitFor("/Kept safely in the app/.test(document.getElementById('persistNote').textContent)");

    /* A book, its cover, and a dressed shelf. */
    await run(async () => {
      SV.ui.closeSheet();
      const c = document.createElement("canvas");
      c.width = 40; c.height = 60; c.getContext("2d").fillRect(0, 0, 40, 60);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg"));
      await SV.images.put(SV.images.coverKey("dune"), blob);
      await SV.images.put(SV.images.spineKey("dune"), blob);
      SV.store.add({ id: "dune", title: "Dune", author: "Frank Herbert", notes: "Worms 🐛", finished: SV.util.today(), cover: true, coverTried: true, spinePhoto: true, photoAspect: 0.2 });
      SV.store.setLook(SV.app.year, "navy");
    });
    await saved(`s.books.length === 1 && s.shelves[SV.app.year].look === "navy"`);
    check("the save is a file on the phone", true);
    check("so are the pictures", await run(() => !!FAKE.disk["LIBRARY/shelf/images/cover_003adune"].b && !!FAKE.disk["LIBRARY/shelf/images/spine_003adune"].b));
    check("and nothing is left to the web view", await run(async () => localStorage.getItem("shelved.v1") === null && !(await indexedDB.databases()).some((d) => d.name === "shelved")));

    await open();
    check("closed and opened again, it's all there", await run(async () => {
      const k = SV.store.get("dune"), blob = await SV.images.get("cover:dune");
      return k && k.notes === "Worms 🐛" && SV.store.bookcase(SV.app.year).look === "navy" && blob.type === "image/jpeg" && blob.size > 100 && (await createImageBitmap(blob)).width === 40;
    }));
    eqSet(check, "every picture can be listed", await run(() => SV.images.keys()), ["cover:dune", "spine:dune"]);
    check("one that isn't there is nothing, not an error", await run(async () => (await SV.images.get("cover:nope")) === null && (await SV.images.del("cover:nope")) === undefined));
    check("a strange id can't leave the folder", await run(async () => {
      await SV.images.put("cover:../../x", new Blob(["hello"]));
      const ok = Object.keys(FAKE.disk).every((k) => !k.includes("..")) && (await SV.images.keys()).includes("cover:../../x");
      await SV.images.del("cover:../../x");
      return ok;
    }));

    /* Backups. */
    await run(() => SV.app.saveBackup(true));
    await b.waitFor("FAKE.shared.length === 1");
    check("a backup goes to the share sheet, whole", await run(() => {
      const s = FAKE.shared[0], got = SV.importer.readBackup(s.text);
      return /^shelf-esteem-backup-.*\.json$/.test(s.name) && got.state.books[0].notes === "Worms 🐛" && Object.keys(got.images).length === 2;
    }));
    check("and isn't left lying about", await b.waitFor("!Object.keys(FAKE.disk).some((k) => k.startsWith('CACHE/'))"));
    check("a big one goes in pieces, emoji and all", await run(async () => {
      const text = "a".repeat((1 << 20) - 1) + "🐉".repeat(700000);
      const ok = await SV.native.share("big.json", text);
      return ok === true && FAKE.shared[1].text === text && FAKE.calls.includes("Filesystem.appendFile");
    }));
    check("closing the share sheet isn't a failure", await run(async () => { FAKE.cancel = true; const r = await SV.native.share("x.json", "{}"); FAKE.cancel = false; return r === false; }));

    /* A full phone. */
    await run(() => { FAKE.full = true; SV.store.add({ id: "two", title: "Two", finished: SV.util.today(), coverTried: true }); });
    await b.waitFor("/couldn’t be saved/.test(document.getElementById('toast').textContent)");
    check("a full phone is owned up to", await run(() => SV.store.get("two") !== null));
    await run(() => { FAKE.full = false; });
    await saved("s.books.length === 2");
    check("and the save goes through once there's room", true);

    /* A write cut off halfway. */
    await run(() => {
      const two = ["a", "b"].map((x) => "LIBRARY/shelf/save-" + x + ".json");
      const newest = two.sort((x, y) => JSON.parse(FAKE.disk[y].t).n - JSON.parse(FAKE.disk[x].t).n)[0];
      FAKE.disk[newest].t = FAKE.disk[newest].t.slice(0, 200);
      FAKE.keep();
    });
    await open();
    check("a save cut off halfway falls back to the one before", await run(() => SV.store.state.books.length >= 1 && !!SV.store.get("dune") && SV.store.bookcase(SV.app.year).look === "navy"));
    await run(() => SV.store.add({ id: "three", title: "Three", finished: SV.util.today(), coverTried: true }));
    await saved("s.books.some((x) => x.id === 'three')");
    await open();
    check("and saving carries on from there", await run(() => !!SV.store.get("dune") && !!SV.store.get("three")));

    /* Both unreadable: never silently replaced. */
    await run(() => { ["a", "b"].forEach((x) => { FAKE.disk["LIBRARY/shelf/save-" + x + ".json"].t = "{oops" + x; }); FAKE.keep(); });
    await b.send("Page.addScriptToEvaluateOnNewDocument", { source: "window.ASKED = 0; window.confirm = () => ++window.ASKED < 3;" });
    await open();
    check("a save that can't be read is asked about, as often as you like", await run(() => window.ASKED) === 3);
    check("starting afresh keeps the old files", await run(() => SV.store.state.books.length === 0 && Object.keys(FAKE.disk).filter((k) => /unreadable-.*save-[ab]\.json$/.test(k)).map((k) => FAKE.disk[k].t).sort().join() === "{oopsa,{oopsb"));
    check("and the pictures", await run(async () => (await SV.images.keys()).length === 2));
    await run(() => SV.images.clear());
    check("erasing clears the pictures", await run(async () => (await SV.images.keys()).length === 0));

    b.logs.filter((l) => l.startsWith("EXCEPTION")).forEach((l) => check("page error: " + l, false));
  } catch (e) {
    check("the run stopped: " + e.message, false, b.logs);
  } finally {
    await b.close();
  }
  return out;
}

function eqSet(check, name, got, want) { check(name, JSON.stringify([...got].sort()) === JSON.stringify([...want].sort()), got); }
