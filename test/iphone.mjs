/* ==========================================================================
   test/iphone.mjs — the website and the App Store app on a simulated iPhone.

     node test/iphone.mjs             all of it
     node test/iphone.mjs safari      the website, in the iPhone's own Safari
     node test/iphone.mjs app         the App Store app
     node test/iphone.mjs store       only that it builds for a real iPhone
     node test/iphone.mjs safari shelf     one part of the website's tests

   Needs a Mac with Xcode, so it's skipped anywhere else. GitHub runs it on
   every push (.github/workflows/iphone.yml).

   safari  runs test/harness.js, the same checks browser.mjs runs in Chrome.
   app     builds the app and opens it, then checks that books and pictures are
           really files on the phone, and are still there after the app is
           closed, updated, or stopped halfway through a save.
   store   builds it as the App Store will get it, apart from the signature.

   GitHub does the three on separate Macs: one Mac there is small enough to
   freeze if it has to build and run an iPhone at once.

   It makes an iPhone of its own and removes it afterwards, so any simulator
   you use yourself is left alone. Set SHOTS to a folder to keep pictures of
   the screen.
   ========================================================================== */

import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { serve } from "./cdp.mjs";

const ROOT = join(import.meta.dirname, "..");
const APP_ID = JSON.parse(readFileSync(join(ROOT, "capacitor.config.json"), "utf8")).appId;
const SAFARI_PARTS = ["books", "shelf", "after", "years", "races"];
const MIN = 60000;
const LIMIT = 20 * MIN * (process.env.CI ? 1 : 3);   /* for the whole run; the workflow allows a little more */

const args = process.argv.slice(2);
const unknown = args.filter((a) => !["safari", "app", "store", ...SAFARI_PARTS].includes(a));
if (unknown.length) {
  console.log("no such part: " + unknown.join(", ") + ". There are: safari, app, store, " + SAFARI_PARTS.join(", "));
  process.exit(1);
}
const picked = args.filter((a) => SAFARI_PARTS.includes(a));
const doApp = !args.length || args.includes("app");
const doStore = !args.length || args.includes("store");
const doSafari = !args.length || args.includes("safari") || picked.length > 0;

const TMP = mkdtempSync(join(tmpdir(), "shelf-esteem-iphone-"));

/* ------------------------------------------------------------- results */

const results = [];
function suite(name) {
  const s = { name, passed: 0, failed: 0, lines: [] };
  results.push(s);
  s.check = (what, ok, detail) => {
    if (ok) { s.passed++; return; }
    s.failed++;
    s.lines.push("  ✗ " + what + (detail !== undefined ? "  → " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : ""));
  };
  return s;
}

/* On GitHub, results also show on the run's own page. */
function note(kind, title, text) {
  if (!process.env.GITHUB_ACTIONS) return;
  const esc = (t) => t.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  console.log(`::${kind} title=${esc(title).replace(/:/g, "%3A").replace(/,/g, "%2C")}::${esc(text)}`);
}

/* ------------------------------------------------------------ the phone */

/* Runs a command. One that takes too long is stopped for good, along with
   anything it started: a stuck xcodebuild doesn't go when it's asked nicely. */
const running = new Set();
function stop(child) { try { process.kill(-child.pid, "SIGKILL"); } catch { /* already gone */ } }

function run(cmd, list, ms = MIN, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, list, { stdio: ["ignore", "pipe", "pipe"], detached: true, ...opts });
    const what = [cmd, ...list.slice(0, 2)].join(" ");
    let out = "", err = "", settled = false;
    running.add(child);
    const settle = (problem, slow) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      running.delete(child);
      if (!problem) return resolve(out.trim());
      const said = (out + "\n" + err).trim().split("\n"), errors = said.filter((l) => /\berror:/i.test(l));
      reject(Object.assign(new Error(what + " " + problem + "\n" + (errors.length ? [...new Set(errors)] : said).slice(-25).join("\n")), { slow }));
    };
    const timer = setTimeout(() => { stop(child); settle(`took more than ${ms / MIN} minutes`, true); }, ms);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => settle("couldn't start: " + e.message));
    child.on("close", (code) => settle(code === 0 ? null : "failed"));
    /* Something it left running can keep its output open. */
    child.on("exit", (code) => setTimeout(() => settle(code === 0 ? null : "failed"), 3000));
  });
}

/* Slow the first time: a Mac that's just been started has to wake it all up. */
const sim = (...list) => run("xcrun", ["simctl", ...list], 5 * MIN);

/* The slow steps are timed, and the times go with the results. GitHub's Macs
   sometimes get stuck on one, so one that runs out of time is tried again. */
const times = [];
let doing = "starting", since = Date.now();
async function step(name, fn) {
  for (let tries = 1; ; tries++) {
    doing = name;
    since = Date.now();
    const took = () => Math.round((Date.now() - since) / 1000) + "s";
    try {
      const v = await fn();
      times.push(name + " " + took());
      console.log(times.at(-1));
      doing = "after " + name;
      return v;
    } catch (e) {
      times.push(name + " " + took() + (e.slow ? ", stuck" : ", failed"));
      console.log(times.at(-1));
      if (!e.slow || tries === 2) throw e;
    }
  }
}

/* The newest iOS there is, and a plain iPhone if it has one. */
async function makePhone() {
  const all = JSON.parse(await sim("list", "devices", "available", "-j")).devices;
  const version = (k) => k.split("iOS-")[1].split("-").reduce((n, v) => n * 1000 + Number(v), 0);
  const runtime = Object.keys(all).filter((k) => /\.iOS-\d+-\d+$/.test(k) && all[k].some((d) => /^iPhone/.test(d.name))).sort((a, b) => version(b) - version(a))[0];
  if (!runtime) throw new Error("Xcode has no iPhone simulator. Add one in Xcode → Settings → Components.");
  const phones = all[runtime].filter((d) => /^iPhone/.test(d.name));
  const like = phones.find((d) => /^iPhone \d+$/.test(d.name)) || phones[0];
  const id = await sim("create", "Shelf Esteem test", like.deviceTypeIdentifier, runtime);
  console.log(`${like.name}, iOS ${runtime.split("iOS-")[1].replace(/-/g, ".")}`);
  return id;
}

/* From the start each time: one that's stuck is turned off first. */
const boot = (id) => step("starting the iPhone", async () => {
  await sim("shutdown", id).catch(() => { /* wasn't on */ });
  await run("xcrun", ["simctl", "bootstatus", id, "-b"], 7 * MIN);
});

async function picture(id, name) {
  if (!process.env.SHOTS) return;
  mkdirSync(process.env.SHOTS, { recursive: true });
  await sim("io", id, "screenshot", join(process.env.SHOTS, name + ".png")).catch((e) => console.log("no picture: " + e.message));
}

/* -------------------------------------------------- the website in Safari */

/* Runs before the app: sends word of how far it's got, and then the results,
   until they've been heard. A message does go missing now and then, and a run
   whose last one did looks just like one that froze. */
const MESSENGER = `<script>(function () {
  var errors = [], frames = 0, beats = 0, lost = 0, tries = 0;
  function send(path, body, heard) {
    var x = new XMLHttpRequest();
    x.open("POST", path);
    x.timeout = 5000;
    x.onload = heard || null;
    x.onerror = x.ontimeout = function () { lost++; };
    x.send(JSON.stringify(body));
  }
  addEventListener("error", function (e) { if (e.message) errors.push(e.message + " " + (e.filename || "").split("/").pop() + ":" + e.lineno); });
  addEventListener("unhandledrejection", function (e) { errors.push("in a promise: " + (e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
  var t = setInterval(function () {
    var out = document.getElementById("testout"), text = out ? out.textContent : "";
    beats++;
    requestAnimationFrame(function () { frames++; });
    if (/@@END@@/.test(text)) send("/done", { errors: errors, text: text, lost: lost, tries: ++tries }, function () { clearInterval(t); });
    else send("/going", { errors: errors, after: window.SV_AT, seconds: beats, drew: frames, lost: lost, shown: document.visibilityState });
  }, 1000);
})();</script>`;

/* One part of the website's tests. Returns { passed, failed, lines }. */
async function part(id, name) {
  const r = { passed: 0, failed: 0, lines: [] };
  const fail = (line) => { r.failed++; r.lines.push("  ✗ " + line); };
  let done = null, last = null, heard = 0;
  const server = await serve({
    injectHead: MESSENGER,
    inject: [`<script>window.SV_PART = "${name}";</script>`, "/test/harness.js"],
    onPost(path, body) { const b = JSON.parse(body); heard = Date.now(); if (path !== "/done") last = b; else if (!done) done = b; }
  });
  try {
    doing = "safari " + name;
    since = Date.now();
    /* Safari can take a while to answer the first time. */
    for (let tries = 1; !heard; tries++) {
      const failed = await sim("openurl", id, server.url).then(() => null, (e) => e);
      for (let i = 0; i < 60 && !heard; i++) await sleep(500);
      if (!heard && tries === 4) throw failed || new Error("Safari never opened the page");
    }
    const start = Date.now();
    while (!done && Date.now() - start < 4 * MIN && Date.now() - heard < 45000) await sleep(250);
    times.push(`safari ${name} ${Math.round((Date.now() - start) / 1000)}s` + (done && (done.lost || done.tries > 1) ? ` (${done.lost} messages lost; heard the results on try ${done.tries})` : ""));
    console.log(times.at(-1));
    const m = done && done.text.match(/@@RESULTS@@([\s\S]*?)browser: (\d+) passed, (\d+) failed\n@@END@@/);
    if (m) {
      r.passed = Number(m[2]);
      r.failed = Number(m[3]);
      r.lines.push(...m[1].split("\n").filter(Boolean));
    } else {
      fail(`the run never finished: not a word for ${Math.round((Date.now() - heard) / 1000)}s  → ` + JSON.stringify(last));
    }
    for (const e of new Set((done || last || { errors: [] }).errors)) fail("page error: " + e);
  } catch (e) {
    fail("the run stopped: " + e.message);
  } finally {
    await picture(id, "safari-" + name);
    server.close();
  }
  return r;
}

/* A part that fails gets one more go, because a simulator that's only just
   started can be too slow for it. Something really broken fails both. The
   first go's failures go with the results all the same. */
async function safari(id) {
  for (const name of picked.length ? picked : SAFARI_PARTS) {
    const s = suite("safari " + name);
    let r = await part(id, name);
    if (r.failed) {
      times.push("  that was a second go; the first had: " + r.lines.map((l) => l.replace(/^ *✗ /, "")).join("; "));
      console.log(times.at(-1));
      r = await part(id, name);
    }
    Object.assign(s, r);
  }
}

/* ------------------------------------------------------ the App Store app */

/* Goes into a copy of the built app, never the project: runs what this script
   asks for, passed back and forth as files in the app's own Library. */
const HOOK = `(function () {
  var last = 0, errors = window.__errors = [];
  addEventListener("error", function (e) { if (e.message) errors.push(e.message + " " + (e.filename || "").split("/").pop() + ":" + e.lineno); });
  addEventListener("unhandledrejection", function (e) { errors.push("in a promise: " + (e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
  window.confirm = function () { return true; };
  function file(name, more) { return Object.assign({ path: "test/" + name, directory: "LIBRARY", encoding: "utf8" }, more); }
  function native(method, o) { return window.Capacitor.nativePromise("Filesystem", method, o); }
  (function listen() {
    native("readFile", file("ask.json")).then(function (r) {
      var ask = JSON.parse(r.data);
      if (ask.n === last) return;
      last = ask.n;
      return Promise.resolve().then(function () { return (0, eval)(ask.code); })
        .then(function (v) { return { n: ask.n, value: v === undefined ? null : v }; }, function (e) { return { n: ask.n, error: String(e && (e.stack || e.message) || e) }; })
        .then(function (a) { return native("writeFile", file("answer.json", { data: JSON.stringify(a), recursive: true })); });
    }).catch(function () {}).then(function () { setTimeout(listen, 200); });
  })();
})();`;

const project = ["-project", join(ROOT, "ios/App/App.xcodeproj"), "-scheme", "App", "-derivedDataPath", join(TMP, "build")];

const gather = () => step("gathering the app's files", () => run("npm", ["run", "ios"], 3 * MIN, { cwd: ROOT }));

async function build(id) {
  await gather();
  await step("building for the simulator", () => run("xcodebuild", [...project, "-configuration", "Debug", "-destination", "id=" + id, "CODE_SIGN_IDENTITY=-", "build"], 9 * MIN));

  const app = join(TMP, "App.app"), page = join(app, "public/index.html"), FIRST = '<script src="js/util.js"></script>';
  cpSync(join(TMP, "build/Build/Products/Debug-iphonesimulator/App.app"), app, { recursive: true, verbatimSymlinks: true });
  const html = readFileSync(page, "utf8");
  if (!html.includes(FIRST)) throw new Error("index.html no longer loads js/util.js first: update test/iphone.mjs");
  writeFileSync(page, html.replace(FIRST, '<script src="test-hook.js"></script>\n' + FIRST));
  writeFileSync(join(app, "public/test-hook.js"), HOOK);
  await run("codesign", ["--force", "--sign", "-", "--preserve-metadata=entitlements", app]);
  return app;
}

/* As it's built for the App Store, except for the signature. */
async function store() {
  const s = suite("store");
  try {
    await gather();
    await step("building for a real iPhone", () =>
      run("xcodebuild", [...project, "-configuration", "Release", "-destination", "generic/platform=iOS", "CODE_SIGNING_ALLOWED=NO", "build"], 9 * MIN));
    s.check("it builds for a real iPhone", true);
  } catch (e) {
    s.check("it builds for a real iPhone", false, e.message);
  }
}

async function app(id) {
  const s = suite("app"), check = s.check;
  let n = 0, library = null, log = "", opened = 0;

  const inLibrary = (p) => join(library, p);
  const ask = (code) => {
    writeFileSync(inLibrary("test/ask.new"), JSON.stringify({ n: ++n, code }));
    renameSync(inLibrary("test/ask.new"), inLibrary("test/ask.json"));
    return n;
  };
  const evaluate = async (code, ms = 2 * MIN) => {
    const mine = ask(code), start = Date.now();
    while (Date.now() - start < ms) {
      let a = null;
      try { a = JSON.parse(readFileSync(inLibrary("test/answer.json"), "utf8")); } catch { /* not yet, or half written */ }
      if (a && a.n === mine) { if (a.error) throw new Error(a.error); return a.value; }
      await sleep(50);
    }
    throw new Error("the app didn't answer: " + code.slice(0, 120));
  };
  const inApp = (fn, ...list) => evaluate(`(${fn})(...${JSON.stringify(list)})`);
  const until = async (test, ms = MIN) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      const v = await test();
      if (v) return v;
      await sleep(200);
    }
    return null;
  };
  const close = async () => {
    const errors = await evaluate("window.__errors", 10000).catch(() => []);
    errors.forEach((e) => check("page error: " + e, false));
    await sim("terminate", id, APP_ID);
  };
  const open = async () => {
    library = join(await sim("get_app_container", id, APP_ID, "data"), "Library");
    mkdirSync(inLibrary("test"), { recursive: true });
    ask("0");
    log = "";
    opened = Date.now();
    const child = spawn("xcrun", ["simctl", "launch", "--console-pty", id, APP_ID], { stdio: ["ignore", "pipe", "pipe"] });
    for (const out of [child.stdout, child.stderr]) out.on("data", (d) => { if (log.length < 4e6) log += d; });
    child.on("error", (e) => { log += e.message; });
    child.on("exit", (code) => { log += `\n(the app closed: ${code})`; });
    /* Seconds on your own Mac. GitHub's can take minutes the first time. */
    if (!await until(() => evaluate("document.body.classList.contains('ready')", 5 * MIN), 5 * MIN)) throw new Error("the app never finished opening. " + (await evaluate("window.__errors")).join("; "));
    times.push(`opening the app ${Math.round((Date.now() - opened) / 1000)}s`);
    console.log(times.at(-1));
  };
  /* What there is to go on when it stops: the app's log without the test's own
     chatter, its files, and a crash report if there is one. */
  const clues = () => {
    const said = log.split(/\r?\n/).map((l) => l.slice(0, 300)).filter((l) => l.trim() && !/To Native|TO JS/.test(l));
    const files = library && existsSync(library) ? readdirSync(library, { recursive: true }).filter((f) => /^(test|shelf)/.test(f)) : [];
    const reports = join(homedir(), "Library/Logs/DiagnosticReports");
    const crash = existsSync(reports) ? readdirSync(reports).filter((f) => /^App.*\.ips$/.test(f) && statSync(join(reports, f)).mtimeMs > opened).slice(-1).map((f) => readFileSync(join(reports, f), "utf8").slice(0, 6000)) : [];
    return [`open for ${Math.round((Date.now() - opened) / 1000)}s; ${log.split("To Native").length - 1} calls to the phone, ${log.split("TO JS").length - 1} answers`,
      "files: " + files.join(", "), "log:", ...said.slice(0, 50), ...(said.length > 80 ? ["…"] : []), ...said.slice(50).slice(-30), ...crash].join("\n");
  };
  /* The save files on the phone, newest first. */
  const saves = () => ["a", "b"].map((x) => inLibrary(`shelf/save-${x}.json`)).filter(existsSync).map((path) => {
    try { return { path, ...JSON.parse(readFileSync(path, "utf8")) }; } catch { return { path, n: 0, save: null }; }
  }).sort((a, b) => b.n - a.n);
  const saved = (test) => until(() => { const top = saves()[0]; return !!top && !!top.save && test(top.save); });

  try {
    const built = await build(id);
    check("it builds for the simulator", true);
    await boot(id);
    await step("installing the app", () => sim("install", id, built));
    await open();

    check("it knows it's the app", await inApp(() => !!SV.native && Capacitor.getPlatform() === "ios" && Capacitor.isNativePlatform()));
    check("the page fits the screen", await inApp(() => document.documentElement.scrollWidth <= innerWidth));
    const top = await inApp(() => {
      const p = document.createElement("div");
      p.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top)";
      document.body.appendChild(p);
      const inset = p.offsetHeight;
      p.remove();
      scrollTo(0, 0);
      return { inset, year: Math.round(document.getElementById("yearLabel").getBoundingClientRect().top), screen: [innerWidth, innerHeight] };
    });
    check("the top of the page isn't under the clock", top.year >= top.inset, top);

    /* A book, its pictures, and a dressed shelf. */
    await inApp(async () => {
      const c = document.createElement("canvas");
      c.width = 40; c.height = 60;
      c.getContext("2d").fillRect(0, 0, 40, 60);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg"));
      await SV.images.put(SV.images.coverKey("dune"), blob);
      await SV.images.put(SV.images.spineKey("dune"), blob);
      SV.store.add({ id: "dune", title: "Dune", author: "Frank Herbert", notes: "Worms 🐛", finished: SV.util.today(), cover: true, coverTried: true, spinePhoto: true, photoAspect: 0.2 });
      SV.store.setLook(SV.app.year, "navy");
      SV.app.refresh();
    });
    check("the save is a file on the phone", await saved((v) => v.books.length === 1 && v.books[0].notes === "Worms 🐛" && Object.values(v.shelves).some((c) => c.look === "navy")), saves());
    const pictures = ["cover_003adune", "spine_003adune"].map((f) => inLibrary("shelf/images/" + f));
    check("so are the pictures", pictures.every((f) => existsSync(f) && statSync(f).size > 100 && readFileSync(f).subarray(0, 2).toString("hex") === "ffd8"));
    check("and nothing is left to the web view", await inApp(async () => localStorage.getItem("shelved.v1") === null && !(await indexedDB.databases()).some((d) => d.name === "shelved")));
    await picture(id, "app-shelf");

    const intact = () => inApp(async () => {
      const k = SV.store.get("dune"), b = await SV.images.get("cover:dune");
      return !!k && k.notes === "Worms 🐛" && SV.store.bookcase(SV.app.year).look === "navy" && !!b && b.type === "image/jpeg" && (await createImageBitmap(b)).width === 40;
    });

    await close();
    await open();
    check("closed and opened again, it's all there", await intact());
    check("every picture can be listed", JSON.stringify((await inApp(() => SV.images.keys())).sort()) === '["cover:dune","spine:dune"]');
    check("one that isn't there is nothing, not an error", await inApp(async () => (await SV.images.get("cover:nope")) === null && (await SV.images.del("cover:nope")) === undefined));

    /* An update from the App Store goes over the top of the old one. */
    await close();
    await sim("install", id, built);
    await open();
    check("after an update, it's all there", await intact());

    /* Stopped halfway through a save. */
    await inApp(() => { SV.store.add({ id: "two", title: "Two", finished: SV.util.today(), coverTried: true }); });
    check("the next book is saved too", await saved((v) => v.books.length === 2));
    await close();
    const newest = saves()[0].path;
    writeFileSync(newest, readFileSync(newest, "utf8").slice(0, 200));
    await open();
    check("a save cut off halfway falls back to the one before", await intact());
    await inApp(() => { SV.store.add({ id: "three", title: "Three", finished: SV.util.today(), coverTried: true }); });
    check("and saving carries on from there", await saved((v) => ["dune", "three"].every((want) => v.books.some((k) => k.id === want))));

    /* The share sheet stays open until someone closes it, so the backup is
       still there to look at. */
    await inApp(() => {
      window.__shared = "open";
      const share = SV.native.share;
      SV.native.share = (name, body) => share(name, body).then((v) => { window.__shared = v; return v; }, (e) => { window.__shared = "failed: " + (e && e.message); throw e; });
      SV.app.saveBackup(true);
    });
    const backup = await until(() => {
      const f = readdirSync(inLibrary("Caches")).find((x) => /^shelf-esteem-backup-.*\.json$/.test(x));
      try { return f && JSON.parse(readFileSync(inLibrary("Caches/" + f), "utf8")); } catch { return null; }
    });
    check("a backup is made, pictures and all", !!backup && backup.app === "shelved" && Object.keys(backup.images).length === 2, backup && Object.keys(backup));
    await sleep(4000);
    check("and handed to the share sheet", await evaluate("window.__shared") === "open", await evaluate("window.__shared"));
    await picture(id, "app-share-sheet");
    await close();
  } catch (e) {
    check("the run stopped: " + e.message + "\n" + (opened ? clues() : ""), false);
    await picture(id, "app-stopped");
    await sim("terminate", id, APP_ID).catch(() => { /* already closed */ });
  }
}

/* --------------------------------------------------------------- the run */

let id = null;

async function tidy() {
  running.forEach(stop);
  if (id) {
    await sim("shutdown", id).catch(() => { /* wasn't on */ });
    await sim("delete", id).catch((e) => console.log("the test iPhone is still there: " + e.message));
  }
  rmSync(TMP, { recursive: true, force: true, maxRetries: 3 });
}

try {
  await run("xcrun", ["--find", "simctl"], 3 * MIN);
} catch (e) {
  console.log("iPhone tests skipped — they need a Mac with Xcode.");
  if (process.env.CI) note("error", "iPhone", e.message);
  rmSync(TMP, { recursive: true, force: true });
  process.exit(process.env.CI ? 1 : 0);
}

setTimeout(() => {
  suite("iphone").check(`it's been ${LIMIT / MIN} minutes, and it's still on: ${doing}, for ${Math.round((Date.now() - since) / 1000)}s`, false);
  Promise.race([tidy(), sleep(MIN)]).then(finish, finish);
}, LIMIT).unref();
process.on("SIGINT", () => tidy().then(() => process.exit(130)));

try {
  if (doStore) await store();
  if (doApp || doSafari) id = await step("making an iPhone", makePhone);
  if (doApp) await app(id);
  if (doSafari) { if (!doApp) await boot(id); await safari(id); }
} catch (e) {
  suite("iphone").check("the run stopped: " + e.message, false);
}
await tidy();
finish();

function finish() {
  let passed = 0, failed = 0;
  for (const r of results) {
    console.log(`${r.name}: ${r.passed} passed, ${r.failed} failed`);
    r.lines.forEach((l) => console.log(l));
    if (r.failed) note("error", r.name, r.lines.join("\n"));
    passed += r.passed;
    failed += r.failed;
  }
  console.log(`iphone: ${passed} passed, ${failed} failed`);
  note("notice", "iPhone", [...results.map((r) => `${r.name}: ${r.passed} passed, ${r.failed} failed`), "", ...times].join("\n"));
  process.exit(failed ? 1 : 0);
}
