/* ==========================================================================
   scripts/build-www.mjs — gather the app's files into www/ for the App Store
   app. npm run ios runs this, then hands www/ to the Xcode project.

   www/ is made afresh each time and isn't kept in git: change the files in
   the repository, never the copies. The only difference from the website is
   Capacitor's own script, loaded first, which is how js/native.js knows it's
   in the app. sw.js stays behind: the app already has every file with it.
   ========================================================================== */

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, ".."), WWW = join(ROOT, "www");
const FIRST = '<script src="js/util.js"></script>';

rmSync(WWW, { recursive: true, force: true });
mkdirSync(WWW);
for (const f of ["style.css", "js", "fonts", "icon.svg", "apple-touch-icon.png", "manifest.webmanifest"]) {
  cpSync(join(ROOT, f), join(WWW, f), { recursive: true });
}
cpSync(join(ROOT, "node_modules/@capacitor/core/dist/capacitor.js"), join(WWW, "capacitor.js"));

const html = readFileSync(join(ROOT, "index.html"), "utf8");
if (!html.includes(FIRST)) throw new Error("index.html no longer loads js/util.js first: update scripts/build-www.mjs");
writeFileSync(join(WWW, "index.html"), html.replace(FIRST, '<script src="capacitor.js"></script>\n' + FIRST));
console.log("www/ is ready");
