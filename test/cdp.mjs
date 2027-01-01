/* ==========================================================================
   test/cdp.mjs — serve the app and drive a headless Chrome or Edge over the
   DevTools protocol. No dependencies: Node 22+ has fetch and WebSocket.

     const b = await launch({ inject: ["/test/harness.js"] });
     await b.evaluate("1 + 1");          // → 2
     await b.screenshot("shot.png");
     await b.close();

   Returns null when there's no browser to drive (CI without Chrome, say),
   so callers can skip instead of failing. Set CHROME_PATH to pick one.
   ========================================================================== */

import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, extname } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = join(import.meta.dirname, "..");

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "/usr/bin/microsoft-edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
].filter(Boolean);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json"
};

export function findBrowser() {
  return CANDIDATES.find((p) => existsSync(p)) || null;
}

/* The repository over http, with scripts added to the page. What the page
   POSTs goes to opts.onPost(path, body). Returns { url, close }. */
export async function serve(opts = {}) {
  const server = createServer((req, res) => {
    let path = decodeURIComponent(req.url.split("?")[0]);
    if (req.method === "POST" && opts.onPost) {
      const got = [];
      req.on("data", (d) => got.push(d));
      req.on("end", () => { res.writeHead(204).end(); opts.onPost(path, Buffer.concat(got).toString("utf8")); });
      return;
    }
    if (path === "/") path = "/index.html";
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end("not found");
      return;
    }
    let body = readFileSync(file);
    if (path === "/index.html" && opts.inject && opts.inject.length) {
      const tags = opts.inject.map((s) => s.startsWith("<") ? s : `<script src="${s}"></script>`).join("");
      const html = body.toString("utf8");
      /* "head:" entries go before the app's scripts, the rest after. */
      body = Buffer.from(opts.injectHead
        ? html.replace('<script src="js/util.js">', opts.injectHead + '<script src="js/util.js">').replace("</body>", tags + "</body>")
        : html.replace("</body>", tags + "</body>"));
    } else if (path === "/index.html" && opts.injectHead) {
      body = Buffer.from(body.toString("utf8").replace('<script src="js/util.js">', opts.injectHead + '<script src="js/util.js">'));
    }
    res.writeHead(200, {
      "content-type": TYPES[extname(file)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(body);
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    close() { server.close(); server.closeAllConnections(); }
  };
}

export async function launch(opts = {}) {
  const browser = findBrowser();
  if (!browser) return null;

  const server = await serve(opts), appUrl = server.url;

  /* ----------------------------------------------------------- browser */

  const profile = mkdtempSync(join(tmpdir(), "shelf-esteem-test-"));
  const child = spawn(browser, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--hide-scrollbars",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank"
  ], { stdio: "ignore" });

  let exited = false;
  child.on("exit", () => { exited = true; });

  async function cleanup() {
    try { child.kill(); } catch { /* gone */ }
    server.close();
    await sleep(600);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* best effort */ }
  }

  let port = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 20000 && !exited) {
    const f = join(profile, "DevToolsActivePort");
    if (existsSync(f)) {
      const line = readFileSync(f, "utf8").split("\n")[0].trim();
      if (line) { port = Number(line); break; }
    }
    await sleep(100);
  }
  if (!port) { await cleanup(); throw new Error("the browser never opened a DevTools port"); }

  let target = null;
  while (Date.now() - t0 < 30000) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === "page");
      if (target) break;
    } catch { /* not yet */ }
    await sleep(150);
  }
  if (!target) { await cleanup(); throw new Error("no page target"); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  let nextId = 1;
  const waiting = new Map();
  const listeners = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) {
      const w = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? w.reject(new Error(msg.error.message)) : w.resolve(msg.result);
    } else if (msg.method) {
      listeners.forEach((fn) => fn(msg));
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
  }

  const logs = [];
  listeners.push((m) => {
    if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      logs.push("EXCEPTION " + (d.exception && d.exception.description || d.text));
    } else if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) {
      logs.push(m.params.type.toUpperCase() + " " + m.params.args.map((a) => a.value ?? a.description).join(" "));
    }
  });

  await send("Runtime.enable");
  await send("Page.enable");

  async function evaluate(expression, awaitPromise = true) {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error((d.exception && d.exception.description) || d.text);
    }
    return r.result && r.result.value;
  }

  async function phone(width = 390, height = 844, scale = 3) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: true });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  }

  async function goto(path = "") {
    const loaded = new Promise((resolve) => {
      const fn = (m) => { if (m.method === "Page.loadEventFired") { listeners.splice(listeners.indexOf(fn), 1); resolve(); } };
      listeners.push(fn);
    });
    await send("Page.navigate", { url: appUrl + path });
    await loaded;
  }

  async function waitFor(expression, ms = 15000) {
    const start = Date.now();
    while (Date.now() - start < ms) {
      if (await evaluate(expression)) return true;
      await sleep(100);
    }
    throw new Error("timed out waiting for: " + expression);
  }

  async function screenshot(file, full = false) {
    const params = { format: "png" };
    if (full) {
      const m = await send("Page.getLayoutMetrics");
      const h = Math.ceil(m.cssContentSize ? m.cssContentSize.height : m.contentSize.height);
      params.captureBeyondViewport = true;
      params.clip = { x: 0, y: 0, width: (m.cssLayoutViewport || m.layoutViewport).clientWidth, height: h, scale: 1 };
    }
    const r = await send("Page.captureScreenshot", params);
    writeFileSync(file, Buffer.from(r.data, "base64"));
  }

  async function close() {
    try { ws.close(); } catch { /* closed */ }
    await cleanup();
  }

  return { url: appUrl, send, evaluate, phone, goto, waitFor, screenshot, close, logs };
}
