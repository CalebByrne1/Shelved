/* ==========================================================================
   store.js — the save, and every rule about books that isn't drawing.

   The whole save is one JSON object in localStorage under KEY:

     {
       v: 1,
       books: [ Book, ... ],
       goals: { "2026": 30 },          reading goal per year
       sort:  "date"                   how the shelf is arranged
     }

   A Book:

     id          random, stable
     title       full title as entered ("Dune Messiah: Book Two")
     author      "Frank Herbert"
     pages       number or null (unknown → drawn as DEFAULT_PAGES thick)
     format      "hardcover" | "paperback" | "pocket"   — sets the height
     finished    "YYYY-MM-DD", the day you finished it; decides its year
     rating      0 (none) to 5
     notes       free text
     olKey       Open Library work key, "/works/OL…W", if it came from search
     coverId     Open Library cover id, if known
     isbn        if known
     cover       true when a cover image is stored (IndexedDB "cover:<id>")
     coverTried  true once the app has looked for a cover and settled it —
                 found or not — so an imported book isn't searched forever
     spinePhoto  true when a photo of the real spine is stored ("spine:<id>")
     photoAspect width ÷ height of that photo
     photoColor  its average color, for sorting the shelf by color
     spine       { bg, ink, accent, style, src }  the drawn spine
                   src: "cover"  colors read off the cover
                        "auto"   no cover; picked from CLOTH by the title
                        "custom" chosen by hand — never overwritten
     added       ms timestamp; breaks ties between books finished the same day

   Images are NOT in here: they live in IndexedDB (images.js) so this stays
   small enough for localStorage.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util;

  var KEY = "shelved.v1";

  /* Physical sizes, in inches. Heights are real trim sizes; thickness is
     pages × paper caliper + the cover (boards, for a hardcover). */
  var FORMATS = {
    hardcover: { label: "Hardcover", h: 9.4, board: 0.24, page: 0.0025 },
    paperback: { label: "Paperback", h: 8.0, board: 0.05, page: 0.0024 },
    pocket:    { label: "Pocket",    h: 6.9, board: 0.04, page: 0.0026 }
  };
  var FORMAT_KEYS = ["hardcover", "paperback", "pocket"];

  /* Pixels per inch on the shelf. Real proportions: a 350-page paperback is
     about an inch thick and eight tall, and that's how it's drawn. */
  var SCALE = 22;
  var DEFAULT_PAGES = 320;
  var MIN_W = 11, MAX_W = 96;

  /* The tallest a book can be drawn — the shelf is built to fit it. */
  var MAX_H = Math.round(FORMATS.hardcover.h * 1.025 * SCALE);

  /* Book-cloth colors for a book with no cover to read colors from. */
  var CLOTH = [
    { name: "Oxblood",    bg: "#6b1f24", ink: "#f1e4c8", accent: "#d4a85a" },
    { name: "Navy",       bg: "#1f2e4a", ink: "#ede3cf", accent: "#c9a45c" },
    { name: "Forest",     bg: "#24402f", ink: "#efe6d0", accent: "#d6b36a" },
    { name: "Mustard",    bg: "#c9952b", ink: "#2a1e10", accent: "#6b1f24" },
    { name: "Bone",       bg: "#ebe1cc", ink: "#2b2520", accent: "#9c3b2e" },
    { name: "Teal",       bg: "#1e5a5e", ink: "#f3ebd8", accent: "#e2b867" },
    { name: "Charcoal",   bg: "#2a2826", ink: "#ede6d8", accent: "#c4553b" },
    { name: "Terracotta", bg: "#b5553a", ink: "#f7eedf", accent: "#2b2b33" },
    { name: "Rose",       bg: "#c98f8a", ink: "#2c1f22", accent: "#f5ede4" },
    { name: "Sage",       bg: "#8fa58a", ink: "#1f2a1e", accent: "#f4efe2" },
    { name: "Sky",        bg: "#6e9bc2", ink: "#10223a", accent: "#f4efe2" },
    { name: "Plum",       bg: "#4a2843", ink: "#f1e3d3", accent: "#d9a25e" }
  ];
  var STYLES = 5;

  var SORTS = ["date", "color", "author", "size"];

  var storage = root.localStorage || null;
  var state = blank();

  function blank() { return { v: 1, books: [], goals: {}, sort: "date" }; }

  /* --------------------------------------------------------- the spine */

  function autoSpine(seedText) {
    var h = U.hash(seedText || "");
    var c = CLOTH[h % CLOTH.length];
    return { bg: c.bg, ink: c.ink, accent: c.accent, style: (h >>> 8) % STYLES, src: "auto" };
  }

  /* The most legible ink for a background: whichever of cream, near-black
     and the accent reads best, preferring the neutrals. */
  var LIGHT_INK = "#f6efe2", DARK_INK = "#1e1a16";
  function inkFor(bg, accent) {
    var light = U.contrast(bg, LIGHT_INK), dark = U.contrast(bg, DARK_INK);
    var best = light >= dark ? LIGHT_INK : DARK_INK;
    if (accent && U.contrast(bg, accent) >= 5.5 && U.contrast(bg, accent) > Math.max(light, dark) * 0.8) {
      return accent;
    }
    return best;
  }

  function normSpine(s, seedText) {
    var base = autoSpine(seedText);
    if (!s || typeof s !== "object" || !U.isHex(s.bg)) return base;
    var out = {
      bg: s.bg.toLowerCase(),
      ink: U.isHex(s.ink) ? s.ink.toLowerCase() : inkFor(s.bg),
      accent: U.isHex(s.accent) ? s.accent.toLowerCase() : base.accent,
      style: Number.isInteger(s.style) ? ((s.style % STYLES) + STYLES) % STYLES : base.style,
      src: s.src === "cover" || s.src === "custom" ? s.src : "auto"
    };
    return out;
  }

  /* --------------------------------------------------------- the books */

  function str(v, max) { return String(v == null ? "" : v).trim().slice(0, max || 500); }

  function normBook(b) {
    if (!b || typeof b !== "object") return null;
    var title = str(b.title, 300);
    if (!title) return null;
    var pages = Math.round(Number(b.pages));
    var out = {
      id: str(b.id, 40) || U.uid(),
      title: title,
      author: str(b.author, 200),
      pages: pages > 0 && pages < 20000 ? pages : null,
      format: FORMATS[b.format] ? b.format : "paperback",
      finished: U.isDate(b.finished) ? b.finished : U.today(),
      rating: U.clamp(Math.round(Number(b.rating)) || 0, 0, 5),
      notes: str(b.notes, 5000),
      olKey: str(b.olKey, 80),
      coverId: Number(b.coverId) > 0 ? Number(b.coverId) : null,
      isbn: str(b.isbn, 20).replace(/[^0-9Xx]/g, ""),
      cover: !!b.cover,
      coverTried: !!b.coverTried,
      spinePhoto: !!b.spinePhoto,
      photoAspect: Number(b.photoAspect) > 0 ? Number(b.photoAspect) : null,
      photoColor: U.isHex(b.photoColor) ? b.photoColor : null,
      spine: null,
      added: Number(b.added) > 0 ? Number(b.added) : Date.now()
    };
    out.spine = normSpine(b.spine, out.title);
    if (!out.photoAspect) out.spinePhoto = false;
    return out;
  }

  function normalize(raw) {
    var s = blank();
    if (!raw || typeof raw !== "object") return s;
    var seen = {};
    (Array.isArray(raw.books) ? raw.books : []).forEach(function (b) {
      var n = normBook(b);
      if (!n) return;
      while (seen[n.id]) n.id = U.uid();
      seen[n.id] = true;
      s.books.push(n);
    });
    if (raw.goals && typeof raw.goals === "object") {
      Object.keys(raw.goals).forEach(function (y) {
        var g = Math.round(Number(raw.goals[y]));
        if (/^\d{4}$/.test(y) && g > 0 && g <= 1000) s.goals[y] = g;
      });
    }
    if (SORTS.indexOf(raw.sort) >= 0) s.sort = raw.sort;
    return s;
  }

  /* ------------------------------------------------------- persistence */

  function setStorage(st) { storage = st; }

  function load() {
    var raw = null;
    try { raw = JSON.parse(storage && storage.getItem(KEY)); } catch (e) { raw = null; }
    state = normalize(raw);
    return state;
  }

  /* Returns false when the browser refuses to write (storage full, private
     mode), so the app can say so instead of pretending it saved. */
  function save() {
    if (!storage) return false;
    try { storage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }

  function replace(raw) { state = normalize(raw); return save(); }

  function get(id) {
    for (var i = 0; i < state.books.length; i++) if (state.books[i].id === id) return state.books[i];
    return null;
  }

  function add(book) {
    var b = normBook(book);
    if (!b) return null;
    while (get(b.id)) b.id = U.uid();
    state.books.push(b);
    save();
    return b;
  }

  function update(id, patch) {
    var b = get(id);
    if (!b) return null;
    var merged = normBook(Object.assign({}, b, patch, { id: b.id, added: b.added }));
    var i = state.books.indexOf(b);
    state.books[i] = merged;
    save();
    return merged;
  }

  function remove(id) {
    var b = get(id);
    if (!b) return null;
    state.books.splice(state.books.indexOf(b), 1);
    save();
    return b;
  }

  /* Put a removed book back (undo), keeping its id and its images. */
  function restore(book) {
    if (!book || get(book.id)) return null;
    var b = normBook(book);
    state.books.push(b);
    save();
    return b;
  }

  function setGoal(year, n) {
    n = Math.round(Number(n));
    if (n > 0 && n <= 1000) state.goals[String(year)] = n;
    else delete state.goals[String(year)];
    save();
  }

  function goal(year) { return state.goals[String(year)] || 0; }

  function setSort(s) {
    if (SORTS.indexOf(s) < 0) return;
    state.sort = s;
    save();
  }

  /* -------------------------------------------------------- the years */

  function inYear(year) {
    return state.books.filter(function (b) { return U.yearOf(b.finished) === year; }).sort(byDate);
  }

  /* The years you can page through: every year with a book, the current
     year, and one before the earliest — so there's always somewhere to put
     a book you finished last year. */
  function years(todayISO) {
    var now = U.yearOf(todayISO || U.today());
    var min = now;
    state.books.forEach(function (b) { min = Math.min(min, U.yearOf(b.finished)); });
    var out = [];
    for (var y = min - 1; y <= now; y++) out.push(y);
    return out;
  }

  /* --------------------------------------------------------- arranging */

  function byDate(a, b) {
    if (a.finished !== b.finished) return a.finished < b.finished ? -1 : 1;
    return a.added - b.added;
  }

  function colorOf(b) { return b.spinePhoto && b.photoColor ? b.photoColor : b.spine.bg; }

  /* Rainbow order, with the near-neutrals (cream, grey, black) gathered at
     the end from light to dark, the way people arrange a color shelf. */
  function hueKey(b) {
    var rgb = U.hexToRgb(colorOf(b));
    var hsl = U.rgbToHsl(rgb);
    /* Chroma, not HSL saturation, decides "neutral": cream (#eeebd7) is
       technically a saturated yellow but sits with the whites on a shelf. */
    var chroma = (Math.max(rgb.r, rgb.g, rgb.b) - Math.min(rgb.r, rgb.g, rgb.b)) / 255;
    if (chroma < 0.11 || hsl.l < 0.1) return 1000 + (1 - hsl.l) * 100;
    /* Start the wheel at deep red-violet so reds sit together at the front. */
    return (hsl.h + 20) % 360;
  }

  function arrange(books, mode) {
    var list = books.slice();
    if (mode === "color") {
      list.sort(function (a, b) { return hueKey(a) - hueKey(b) || byDate(a, b); });
    } else if (mode === "author") {
      list.sort(function (a, b) {
        var x = U.surname(a.author).toLowerCase(), y = U.surname(b.author).toLowerCase();
        if (x !== y) return x < y ? -1 : 1;
        return byDate(a, b);
      });
    } else if (mode === "size") {
      list.sort(function (a, b) {
        var x = dims(a), y = dims(b);
        return (y.h - x.h) || (y.w - x.w) || byDate(a, b);
      });
    } else {
      list.sort(byDate);
    }
    return list;
  }

  /* ------------------------------------------------------ on the shelf */

  /* Drawn size in px. Height jitters a couple of percent per book — real
     paperbacks aren't all trimmed to the same height. A spine photo sets its
     own width from the photo's proportions. */
  function dims(b) {
    var f = FORMATS[b.format] || FORMATS.paperback;
    var jitter = 1 + ((U.hash(b.id + "h") % 1000) / 1000 - 0.5) * 0.05;
    var h = Math.round(f.h * jitter * SCALE);
    var w;
    if (b.spinePhoto && b.photoAspect) w = h * b.photoAspect;
    else w = ((b.pages || DEFAULT_PAGES) * f.page + f.board) * SCALE;
    return { w: Math.round(U.clamp(w, MIN_W, MAX_W)), h: h };
  }

  /* Fill shelves left to right. Returns rows of indexes into widths. */
  function pack(widths, avail, gap) {
    var rows = [], row = [], used = 0;
    gap = gap || 0;
    widths.forEach(function (w, i) {
      if (row.length && used + w > avail) {
        rows.push(row);
        row = [];
        used = 0;
      }
      row.push(i);
      used += w + gap;
    });
    if (row.length) rows.push(row);
    return rows;
  }

  /* ------------------------------------------------------------ stats */

  function stats(year, todayISO) {
    todayISO = todayISO || U.today();
    var list = inYear(year);
    var months = [];
    for (var m = 0; m < 12; m++) months.push([]);
    var pages = 0, known = 0, rated = 0, ratingSum = 0, longest = null, shortest = null;

    list.forEach(function (b) {
      months[U.monthOf(b.finished)].push(b);
      if (b.pages) {
        pages += b.pages;
        known++;
        if (!longest || b.pages > longest.pages) longest = b;
        if (!shortest || b.pages < shortest.pages) shortest = b;
      }
      if (b.rating) { rated++; ratingSum += b.rating; }
    });

    var favorite = null;
    list.forEach(function (b) {
      if (b.rating && (!favorite || b.rating >= favorite.rating)) favorite = b;
    });

    var busiest = -1;
    months.forEach(function (arr, i) {
      if (arr.length && (busiest < 0 || arr.length > months[busiest].length)) busiest = i;
    });

    return {
      year: year,
      books: list,
      count: list.length,
      pages: pages,
      avgPages: known ? Math.round(pages / known) : 0,
      avgRating: rated ? ratingSum / rated : 0,
      rated: rated,
      longest: longest,
      shortest: shortest,
      favorite: favorite,
      months: months,
      busiest: busiest,
      goal: goal(year),
      pace: pace(year, list.length, goal(year), todayISO)
    };
  }

  /* Where the year stands against its goal.
       past    the year is over
       future  hasn't started
       now     expected = where you'd be today reading evenly toward the goal;
               projected = the count the current pace reaches by Dec 31 */
  function pace(year, count, goalN, todayISO) {
    var thisYear = U.yearOf(todayISO);
    if (year < thisYear) return { state: "past", met: goalN ? count >= goalN : null };
    if (year > thisYear) return { state: "future" };
    var doy = U.dayOfYear(todayISO), diy = U.daysInYear(year);
    var out = { state: "now", projected: count ? Math.round(count / doy * diy) : 0 };
    if (goalN) {
      out.expected = goalN * doy / diy;
      out.diff = count - out.expected;
      out.left = Math.max(0, goalN - count);
      out.daysLeft = diy - doy;
    }
    return out;
  }

  SV.store = {
    KEY: KEY, FORMATS: FORMATS, FORMAT_KEYS: FORMAT_KEYS, SCALE: SCALE, MAX_H: MAX_H,
    DEFAULT_PAGES: DEFAULT_PAGES, CLOTH: CLOTH, STYLES: STYLES, SORTS: SORTS,
    get state() { return state; },
    setStorage: setStorage, load: load, save: save, replace: replace, normalize: normalize,
    normBook: normBook, autoSpine: autoSpine, inkFor: inkFor,
    get: get, add: add, update: update, remove: remove, restore: restore,
    setGoal: setGoal, goal: goal, setSort: setSort,
    inYear: inYear, years: years, arrange: arrange, colorOf: colorOf,
    dims: dims, pack: pack, stats: stats, pace: pace
  };
})(typeof window !== "undefined" ? window : globalThis);
