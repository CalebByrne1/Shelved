/* ==========================================================================
   util.js — small helpers every other file leans on: dates, hashing,
   escaping, and color arithmetic. No DOM, so the Node tests load it too.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  /* ------------------------------------------------------------ hashing */

  /* FNV-1a. Stable across sessions, so a book keeps its look forever. */
  function hash(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* -------------------------------------------------------------- dates */

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* Dates are plain "YYYY-MM-DD" strings in local time. Never Date objects in
     the save, never UTC: a book finished at 11pm stays on the day you read it. */
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(new Date()); }

  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
  }

  function isDate(s) { return !!parse(s); }
  function yearOf(s) { return +String(s).slice(0, 4); }
  function monthOf(s) { return +String(s).slice(5, 7) - 1; }

  function fmtDate(s, style) {
    var d = parse(s);
    if (!d) return "";
    var m = MONTHS[d.getMonth()];
    if (style === "short") return m.slice(0, 3) + " " + d.getDate();
    if (style === "stamp") return pad(d.getDate()) + " " + m.slice(0, 3).toUpperCase() + " " + d.getFullYear();
    return m + " " + d.getDate() + ", " + d.getFullYear();
  }

  function daysInYear(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365; }

  function dayOfYear(s) {
    var d = parse(s);
    var start = new Date(d.getFullYear(), 0, 1);
    return Math.round((d - start) / 864e5) + 1;
  }

  /* ---------------------------------------------------------- text bits */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function num(n) { return Math.round(n).toLocaleString("en-US"); }

  function plural(n, one, many) { return num(n) + " " + (n === 1 ? one : (many || one + "s")); }

  /* A listening time, short: 2480 → "41h 20m", 45 → "45m", 120 → "2h". */
  function hm(minutes) {
    var t = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(t / 60), m = t % 60;
    if (!h) return m + "m";
    return num(h) + "h" + (m ? " " + m + "m" : "");
  }

  /* The same, spelled out for screen readers: "41 hours 20 minutes". */
  function hmLong(minutes) {
    var t = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(t / 60), m = t % 60;
    return [h ? plural(h, "hour") : "", m || !h ? plural(m, "minute") : ""].filter(Boolean).join(" ");
  }

  /* Small line icons, as SVG markup, drawn in currentColor. */
  var ICONS = {
    book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5c-.8 0-1.5.5-1.5 1.2zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5.5 1.5 1.2z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
    audio: '<path d="M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="3" y="13.5" width="5" height="7.5" rx="2" fill="currentColor"/><rect x="16" y="13.5" width="5" height="7.5" rx="2" fill="currentColor"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>',
    unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="currentColor"/>',
    shelf: '<path d="M4 4h16v16H4zM4 12h16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M7 7v5M9.5 6v6M14 8v4M7 15v5M10 15.5v4.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 14v3.5M8 20.5h8M9.5 17.5h5v3h-5z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/>',
    coin: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 10.2c1.4-.6 2.8-.4 4 .5 1.2-.9 2.6-1.1 4-.5v4.6c-1.4-.6-2.8-.4-4 .5-1.2-.9-2.6-1.1-4-.5z" fill="currentColor"/>',
    target: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
    pages: '<path d="M6 3.5h8l4 4v13H6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 11h6M9 14h6M9 17h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M8 13.5h2v2H8zM11 13.5h2v2h-2zM14 13.5h2v2h-2z" fill="currentColor"/>',
    brick: '<rect x="7" y="3" width="10" height="18" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M10 6.5v11M7 8h3M7 16h3" stroke="currentColor" stroke-width="1.6"/>',
    people: '<circle cx="9" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3.5 19.5c.5-3.4 2.7-5.2 5.5-5.2s5 1.8 5.5 5.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="16.5" cy="9" r="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16 14.4c2.6 0 4.2 1.7 4.6 4.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    both: '<path d="M3 6.5C3 5.7 3.7 5 4.5 5H9v11H4.5c-.8 0-1.5.4-1.5 1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 15v-2a4.25 4.25 0 0 1 8.5 0v2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><rect x="12.6" y="13.6" width="2.8" height="4.6" rx="1.2" fill="currentColor"/><rect x="20.1" y="13.6" width="2.8" height="4.6" rx="1.2" fill="currentColor"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    bolt: '<path d="M13.5 2.5L5 13.5h6l-1.5 8 8.5-11h-6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
    news: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor"/>',
    stack: '<rect x="3.5" y="15.5" width="17" height="4.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="5" y="10" width="14" height="4.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="4.5" width="15" height="4.5" rx="1.2" fill="currentColor"/>',
    tap: '<path d="M9.5 11V5.8a1.6 1.6 0 0 1 3.2 0V11l3.6.6c1.4.3 2.3 1.5 2.1 2.9l-.6 3.6c-.3 1.6-1.6 2.9-3.3 2.9h-2.6c-1 0-2-.5-2.6-1.3L6 16.4a1.5 1.5 0 0 1 2.2-2l1.3 1.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M6.5 5.5 5 4.6M15.5 5.5 17 4.6M11 2V.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    flame: '<path d="M12 2.5c1 3.2 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.2-4.2 2.6-5.6.3 1.6 1 2.6 2 3-.4-3 .1-5.8.9-8.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
  };

  function icon(name, size) {
    var s = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">' + (ICONS[name] || "") + "</svg>";
  }

  /* "Andy Weir" → "Weir"; "Ursula K. Le Guin" → "Le Guin"; "Plato" → "Plato".
     The first of several authors is the one a spine carries. */
  var PARTICLES = /^(van|von|de|del|della|di|da|le|la|du|des|st\.?|bin|al|el|ten|ter)$/i;
  var SUFFIX = /^(jr\.?|sr\.?|ii|iii|iv|phd|md)$/i;

  function surname(author) {
    var first = String(author || "").split(/\s*(?:&|,| and )\s*/)[0].trim();
    var parts = first.split(/\s+/).filter(Boolean);
    while (parts.length > 1 && SUFFIX.test(parts[parts.length - 1])) parts.pop();
    if (parts.length < 2) return parts[0] || "";
    var i = parts.length - 1;
    while (i > 1 && PARTICLES.test(parts[i - 1])) i--;
    return parts.slice(i).join(" ");
  }

  /* A title without its "(The Expanse, #1)". */
  function bareTitle(title) { return String(title || "").replace(/\s*\([^)]*#\s*\d+(?:\.\d+)?\)\s*$/, ""); }

  /* What goes on the spine: no subtitle either. */
  function spineTitle(title) {
    var t = bareTitle(title);
    var colon = t.indexOf(": ");
    if (colon > 2) t = t.slice(0, colon);
    return t.trim() || String(title || "").trim();
  }

  /* Words as they compare: no case, accents or punctuation, in any
     alphabet. */
  function plain(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  }

  /* A title, ready to compare with others (sameTitle): all of it, and
     without its subtitle. */
  function titleKey(title) {
    var full = plain(bareTitle(title)) || String(title || "").trim();
    return { full: full, short: plain(spineTitle(title)) || full };
  }

  /* "The Women: A Novel" is "The Women", but two books in a series that
     start alike ("Skyfall: Embers", "Skyfall: Ashes") are two books. */
  function sameTitle(a, b) {
    return a.full === b.full || (a.short === b.short && (a.full === a.short || b.full === b.short));
  }

  /* ------------------------------------------------------------- color */

  function hexToRgb(hex) {
    var h = String(hex).replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(c) {
    function x(v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? "0" : "") + v.toString(16); }
    return "#" + x(c.r) + x(c.g) + x(c.b);
  }

  function isHex(s) { return /^#[0-9a-f]{6}$/i.test(String(s)); }

  function rgbToHsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: s, l: l };
  }

  function hslToRgb(hsl) {
    var h = ((hsl.h % 360) + 360) % 360 / 360, s = hsl.s, l = hsl.l;
    if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
    function f(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return { r: f(p, q, h + 1 / 3) * 255, g: f(p, q, h) * 255, b: f(p, q, h - 1 / 3) * 255 };
  }

  /* WCAG relative luminance and contrast ratio. */
  function lum(hex) {
    var c = hexToRgb(hex);
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  function contrast(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  function mix(a, b, t) {
    var x = hexToRgb(a), y = hexToRgb(b);
    return rgbToHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
  }

  /* Euclidean distance in RGB — crude, but enough to tell "same color" from
     "different color" when picking an accent off a cover. */
  function dist(a, b) {
    var x = hexToRgb(a), y = hexToRgb(b);
    var dr = x.r - y.r, dg = x.g - y.g, db = x.b - y.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function debounce(fn, ms) {
    var t = null;
    function run() {
      var self = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    }
    run.cancel = function () { clearTimeout(t); };
    return run;
  }

  SV.util = {
    hash: hash, uid: uid,
    MONTHS: MONTHS, iso: iso, today: today, parse: parse, isDate: isDate,
    yearOf: yearOf, monthOf: monthOf, fmtDate: fmtDate,
    daysInYear: daysInYear, dayOfYear: dayOfYear,
    esc: esc, clamp: clamp, num: num, plural: plural, hm: hm, hmLong: hmLong, icon: icon,
    surname: surname, spineTitle: spineTitle, plain: plain, titleKey: titleKey, sameTitle: sameTitle,
    hexToRgb: hexToRgb, rgbToHex: rgbToHex, isHex: isHex, rgbToHsl: rgbToHsl, hslToRgb: hslToRgb,
    lum: lum, contrast: contrast, mix: mix, dist: dist,
    debounce: debounce
  };
})(typeof window !== "undefined" ? window : globalThis);
