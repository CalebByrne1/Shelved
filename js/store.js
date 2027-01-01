/* ==========================================================================
   store.js — the save, and every rule about books that isn't drawing.

   The whole save is one JSON object in localStorage under KEY:

     {
       v: 1,
       books: [ Book, ... ],
       goals: { "2026": 30 },          reading goal per year
       sort:  "date",                  how the shelf is arranged
       shelves: { "2026": Case, ... }  each year's own bookcase
       look, decor                     a copy of this year's Case, written but
                                       not read back: it's what a version
                                       from before years had their own needs
       coins: 0,                       Reading Pass coins to spend in the shop
       owned: { "black-dragon": 1 },   shop and reward items you have
       claimed: { "2026:t:3": 1 },     rewards already given (rewards.js keys)
       seen:  "2026-12-pass",          the newest What's New you've seen
       tbr:   [ Tbr, ... ]             To Be Read: books you mean to read,
                                       next one first — never on the shelf
     }

   A Case (one year's bookcase; dressing one never touches another):

     look        what it's made of (LOOKS), "walnut"
     decor       [ Decor, ... ], the ornaments on it

   A save from before years had their own has one look and one decor for
   all of them. Loading it gives every year a copy, so each starts out just
   as it was. A new year starts as a copy of the year before.

   A Tbr (a book on your To Be Read list):

     id          random, stable — kept when it moves to the shelf, so a cover
                 it found ("cover:<id>") comes along with it
     title, author, pages, olKey, coverId, isbn   as for a Book
     coverSrc    a cover's web address from search (https only)
     cover       true when a cover image is stored
     coverTried  as for a Book
     added       ms timestamp

   A Decor:

     id          random, stable
     kind        which one, from the catalogue in decor.js ("fern")
     locked      true: stays at row/x, and books fill in around it
                 false: sits in the space after the last book, moving along
                 as books are added (how the plant always behaved)
     row         which shelf, counted from the top (locked only)
     x           0 = flush left … 1 = flush right, so a spot survives the
                 screen getting wider or narrower (locked only)

   A Book:

     id          random, stable
     title       full title as entered ("Dune Messiah: Book Two")
     author      "Frank Herbert"
     pages       number or null (unknown → drawn as DEFAULT_PAGES thick).
                 For an audiobook, the print edition's, if known.
     format      "hardcover" | "paperback" | "pocket"   — sets the height
     audio       true when you listened to it rather than read it
     minutes     an audiobook's length, or null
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
     spine       { bg, ink, accent, style, src, lay }  the drawn spine
                   style  which design (spine.js DESIGNS); 5 is made from
                          the cover (spineart.js)
                   lay    how the cover sits on it: "full", "head", "foot",
                          "" if it has no picture to use or you chose a
                          design before it came, or missing if the cover
                          hasn't been tried
                   src: "cover"  colors read off the cover
                        "auto"   no cover; picked from CLOTH by the title
                        "custom" chosen by hand — never overwritten
     faceOut     true: stands with its front cover facing out, the way a
                 favorite goes on display, instead of spine out
     added       ms timestamp; breaks ties between books finished the same day

   Images are NOT in here: they live in IndexedDB (images.js) so this stays
   small enough for localStorage.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util;

  /* The app's first name was Shelved. Everyone's books are saved under this,
     so it never changes (nor does DB_NAME in images.js). */
  var KEY = "shelved.v1";

  /* Physical sizes, in inches. Heights are real trim sizes; thickness is
     pages × paper caliper + the cover (boards, for a hardcover). */
  var FORMATS = {
    hardcover: { label: "Hardcover", h: 9.4, board: 0.24, page: 0.0025 },
    paperback: { label: "Paperback", h: 8.0, board: 0.05, page: 0.0024 },
    pocket:    { label: "Pocket",    h: 6.9, board: 0.04, page: 0.0026 }
  };
  var FORMAT_KEYS = ["hardcover", "paperback", "pocket"];

  /* An audiobook has no physical size, but it still stands on the shelf:
     a little taller than a paperback, as thick as its print edition, or as
     the print edition its length would be. */
  var AUDIO = { label: "Audiobook", h: 8.5, board: 0.1, page: 0.0024 };

  /* For comparing reading with listening. Silent reading runs about 240
     words a minute and a page holds about 280, so ~50 pages an hour; a
     narrator reads about 155 words a minute, so an hour of audio covers
     ~33 pages. Only ever shown marked as an estimate. */
  var READ_PPH = 50, LISTEN_PPH = 33;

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
  var STYLES = 5;      /* drawn designs a title can be given by itself */
  var COVER_ART = 5;   /* and one more, made from the cover (spineart.js) */
  var LAYS = ["full", "head", "foot"];

  var SORTS = ["date", "color", "author", "size"];

  /* What the bookcase can be made of. The look of each is in style.css
     ([data-look=…]); this is the list, its order, and its groups.

     Most are free. One with a `cost` is bought with coins in the Reading
     Pass shop; one marked `excl` is only ever earned (rewards.js says
     where). A theme dresses the whole bookcase for a kind of story: a
     topper over the crown (themes.js) and, with `fx`, something drifting
     across the back — embers, motes, sparks, stars, snow, petals or cards (themes.js).

     The ids are what saves are written with, so they never change, even
     when a theme does: "lion" is Fox Hollow. */
  var LOOKS = [
    { id: "walnut",    name: "Walnut",        group: "Wood" },
    { id: "oak",       name: "Oak",           group: "Wood" },
    { id: "cherry",    name: "Cherry",        group: "Wood" },
    { id: "mahogany",  name: "Mahogany",      group: "Wood" },
    { id: "espresso",  name: "Espresso",      group: "Wood" },
    { id: "birch",     name: "Birch",         group: "Wood" },
    { id: "pine",      name: "Pine",          group: "Wood" },
    { id: "driftwood", name: "Driftwood",     group: "Wood" },
    { id: "white",     name: "Chalk white",   group: "Painted" },
    { id: "black",     name: "Matte black",   group: "Painted" },
    { id: "sage",      name: "Sage",          group: "Painted" },
    { id: "navy",      name: "Navy",          group: "Painted" },
    { id: "blush",     name: "Blush",         group: "Painted" },
    { id: "mustard",   name: "Mustard",       group: "Painted" },
    { id: "teal",      name: "Teal",          group: "Painted" },
    { id: "steel",     name: "Steel",         group: "Metal & stone" },
    { id: "brass",     name: "Brass",         group: "Metal & stone" },
    { id: "copper",    name: "Copper",        group: "Metal & stone" },
    { id: "marble",    name: "Marble",        group: "Metal & stone" },
    { id: "concrete",  name: "Concrete",      group: "Metal & stone" },
    { id: "glass",     name: "Glass",         group: "Metal & stone" },
    { id: "loft",      name: "Brick & iron",  group: "Something different" },
    { id: "bamboo",    name: "Bamboo",        group: "Something different" },
    { id: "lacquer",   name: "Red lacquer",   group: "Something different" },

    { id: "dragonkeep", name: "Dragon Keep",     group: "Themes", theme: true, excl: true, fx: "embers",
      tag: "Dragons, embers and a fortress on the cliffs." },
    { id: "starlit",    name: "Starlit Court",   group: "Themes", theme: true, excl: true, fx: "stars",
      tag: "Moonlit rooftops under a sky full of stars." },
    { id: "wizard",     name: "Wizard School",   group: "Themes", theme: true, excl: true, fx: "motes",
      tag: "Tall towers, candlelight and a lot of homework." },
    { id: "rosethorn",  name: "Rose & Thorn",    group: "Themes", theme: true, cost: 1200, fx: "petals",
      tag: "Roses, thorns and a garden that grows at night." },
    { id: "wardrobe",   name: "Lamplit Wood", group: "Themes", theme: true, cost: 1200, fx: "snow",
      tag: "Fresh snow, tall pines and one warm light." },
    { id: "wonderland", name: "Wonderland",      group: "Themes", theme: true, cost: 900, fx: "cards",
      tag: "Teacups, playing cards and a very late rabbit." },
    { id: "lion",       name: "Fox Hollow",      group: "Themes", theme: true, cost: 700, fx: "sparks",
      tag: "Russet leaves and a fox in its den." },
    { id: "serpent",    name: "Stag’s Glade",    group: "Themes", theme: true, cost: 700, fx: "sparks",
      tag: "Moss, birch and antlers in the mist." },
    { id: "eagle",      name: "Heron’s Lake",    group: "Themes", theme: true, cost: 700, fx: "sparks",
      tag: "Still teal water at sunrise." },
    { id: "badger",     name: "Honeybear Lodge", group: "Themes", theme: true, cost: 700, fx: "sparks",
      tag: "Plum dusk, honey and a long winter’s nap." },

    { id: "rosegold",  name: "Rose gold",      group: "Special finishes", cost: 450 },
    { id: "pearl",     name: "Pearl",          group: "Special finishes", cost: 450 },
    { id: "velvet",    name: "Emerald velvet", group: "Special finishes", cost: 500 },
    { id: "sunset",    name: "Sunset ombré",   group: "Special finishes", cost: 500 },
    { id: "stained",   name: "Stained glass",  group: "Special finishes", cost: 600 },
    { id: "neon",      name: "Neon",           group: "Special finishes", cost: 600 },
    { id: "ebony",     name: "Gilded ebony",   group: "Special finishes", excl: true },
    { id: "opal",      name: "Opal",           group: "Special finishes", excl: true },
    { id: "aurora",    name: "Aurora",         group: "Special finishes", excl: true }
  ];
  var LOOK_IDS = LOOKS.map(function (l) { return l.id; });
  var LOOK_GROUPS = ["Themes", "Wood", "Painted", "Metal & stone", "Something different", "Special finishes"];

  var MAX_DECOR = 80;
  var MAX_TBR = 500;

  /* A front cover's width ÷ height, for a book standing face out. */
  var COVER_RATIO = { hardcover: 0.67, paperback: 0.65, pocket: 0.6, audio: 0.9 };

  /* Just asking for it throws when the browser is set to block it. */
  var storage = null;
  try { storage = root.localStorage || null; } catch (e) { /* nothing is kept */ }
  var state = blank();

  /* A first visit — or a save from before decorations — gets the plant the
     shelf has always had, unlocked, so it sits where it always sat. */
  function seedDecor() { return [{ id: "plant", kind: "fern", locked: false, row: 0, x: 1 }]; }

  function blank() {
    return { v: 1, books: [], goals: {}, sort: "date", shelves: {}, coins: 0, owned: {}, claimed: {}, seen: "", tbr: [] };
  }

  /* true when load() found a save — someone who used the app before. */
  var existed = false;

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
      style: s.style === COVER_ART ? COVER_ART : Number.isInteger(s.style) ? ((s.style % STYLES) + STYLES) % STYLES : base.style,
      src: s.src === "cover" || s.src === "custom" ? s.src : "auto"
    };
    if (LAYS.indexOf(s.lay) >= 0 || (s.lay === "" && out.style !== COVER_ART)) out.lay = s.lay;
    else if (out.style === COVER_ART) out.lay = "head";
    return out;
  }

  /* --------------------------------------------------------- the books */

  function str(v, max) { return String(v == null ? "" : v).trim().slice(0, max || 500); }

  function normBook(b) {
    if (!b || typeof b !== "object") return null;
    var title = str(b.title, 300);
    if (!title) return null;
    var pages = Math.round(Number(b.pages));
    var minutes = Math.round(Number(b.minutes));
    var out = {
      id: str(b.id, 40) || U.uid(),
      title: title,
      author: str(b.author, 200),
      pages: pages > 0 && pages < 20000 ? pages : null,
      format: FORMATS[b.format] ? b.format : "paperback",
      audio: b.audio === true,
      minutes: minutes > 0 && minutes < 60000 ? minutes : null,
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
      faceOut: b.faceOut === true,
      added: Number(b.added) > 0 ? Number(b.added) : Date.now()
    };
    out.spine = normSpine(b.spine, out.title);
    if (!out.photoAspect) out.spinePhoto = false;
    return out;
  }

  /* todayISO decides which years there are to give a bookcase to. */
  function normalize(raw, todayISO) {
    var s = blank();
    if (!raw || typeof raw !== "object") { settle(s, todayISO); return s; }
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
    var coins = Math.round(Number(raw.coins));
    s.coins = coins > 0 && coins < 1e7 ? coins : 0;
    s.owned = keySet(raw.owned, /^[a-z0-9-]{1,30}$/, 600);
    s.claimed = keySet(raw.claimed, /^[a-z0-9:-]{1,40}$/, 4000);
    s.seen = typeof raw.seen === "string" && /^[a-z0-9-]{1,40}$/.test(raw.seen) ? raw.seen : "";
    if (raw.shelves && typeof raw.shelves === "object") {
      Object.keys(raw.shelves).forEach(function (y) {
        if (/^\d{4}$/.test(y) && Number(y) >= MIN_YEAR) s.shelves[y] = normCase(raw.shelves[y], s.owned);
      });
    }
    /* From before years had their own: the one bookcase they all shared. */
    settle(s, todayISO, normCase(raw, s.owned));
    if (Array.isArray(raw.tbr)) {
      var tids = {};
      raw.tbr.forEach(function (t) {
        var n = normTbr(t);
        if (!n || s.tbr.length >= MAX_TBR) return;
        while (tids[n.id]) n.id = U.uid();
        tids[n.id] = true;
        s.tbr.push(n);
      });
    }
    return s;
  }

  function normCase(raw, owned) {
    var c = { look: "walnut", decor: seedDecor() };
    if (!raw || typeof raw !== "object") return c;
    if (LOOK_IDS.indexOf(raw.look) >= 0 && usable(raw.look, owned)) c.look = raw.look;
    if (Array.isArray(raw.decor)) {
      var ids = {};
      c.decor = [];
      raw.decor.forEach(function (d) {
        var n = normDecor(d);
        if (!n || c.decor.length >= MAX_DECOR || !usable(n.kind, owned)) return;
        while (ids[n.id]) n.id = U.uid();
        ids[n.id] = true;
        c.decor.push(n);
      });
    }
    return c;
  }

  function normTbr(t) {
    if (!t || typeof t !== "object") return null;
    var title = str(t.title, 300);
    if (!title) return null;
    var pages = Math.round(Number(t.pages));
    var src = str(t.coverSrc, 600);
    return {
      id: str(t.id, 40) || U.uid(),
      title: title,
      author: str(t.author, 200),
      pages: pages > 0 && pages < 20000 ? pages : null,
      olKey: str(t.olKey, 80),
      coverId: Number(t.coverId) > 0 ? Number(t.coverId) : null,
      isbn: str(t.isbn, 20).replace(/[^0-9Xx]/g, ""),
      coverSrc: /^https:\/\//.test(src) ? src : "",
      cover: !!t.cover,
      coverTried: !!t.coverTried,
      added: Number(t.added) > 0 ? Number(t.added) : Date.now()
    };
  }

  /* { key: 1, … } with only well-formed keys, at most max of them. */
  function keySet(raw, re, max) {
    var out = {}, n = 0;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (k) {
        if (raw[k] && re.test(k) && n < max) { out[k] = 1; n++; }
      });
    }
    return out;
  }

  function normDecor(d) {
    if (!d || typeof d !== "object") return null;
    var kind = str(d.kind, 30);
    if (!/^[a-z0-9-]+$/.test(kind)) return null;
    var row = Math.round(Number(d.row));
    var x = Number(d.x);
    return {
      id: str(d.id, 40) || U.uid(),
      kind: kind,
      locked: d.locked === true,
      row: row >= 0 && row <= 60 ? row : 0,
      x: x >= 0 && x <= 1 ? x : 1
    };
  }

  /* ------------------------------------------------------- persistence */

  function setStorage(st) { storage = st; }

  function load() {
    var raw = null;
    try { raw = JSON.parse(storage && storage.getItem(KEY)); } catch (e) { raw = null; }
    existed = !!(raw && typeof raw === "object");
    state = normalize(raw);
    return state;
  }

  /* Returns false when the browser refuses to write (storage full, private
     mode), and tells whoever asked to know (onSaveFail), so the app can say
     so instead of pretending it saved. */
  var held = 0, onFail = null;
  function save() {
    if (held) return true;
    try {
      if (!storage) throw new Error("no storage");
      storage.setItem(KEY, JSON.stringify(snapshot()));
      return true;
    } catch (e) {
      if (onFail) onFail();
      return false;
    }
  }
  function onSaveFail(fn) { onFail = fn; }

  /* Many changes, saved once at the end: adding a thousand books one save
     at a time freezes a phone. */
  function batch(fn) {
    held++;
    try { fn(); } finally { held--; }
    return save();
  }

  /* What's written to the save and to a backup: everything, plus this
     year's bookcase where older versions of the app look for it. */
  function snapshot() {
    var now = bookcase(U.yearOf(U.today()));
    return Object.assign({}, state, { look: now.look, decor: now.decor });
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

  /* ------------------------------------------------ a year's bookcase */

  /* A copy of the bookcase a year with none of its own starts from: the
     year before's, or the next one along for a year before them all. */
  function startFrom(shelves, year) {
    var ys = Object.keys(shelves).map(Number).sort(function (a, b) { return a - b; });
    var from = ys.filter(function (y) { return y < year; }).pop() || ys[0];
    var c = from ? shelves[from] : { look: "walnut", decor: seedDecor() };
    return { look: c.look, decor: c.decor.map(function (d) { return Object.assign({}, d); }) };
  }

  /* Give every year you can page to a bookcase of its own. This runs before
     any change to one, so a year you haven't opened yet is never a copy of
     something you did to another year since. shared: what they all had, in
     a save from before they had their own. */
  function settle(s, todayISO, shared) {
    var none = !Object.keys(s.shelves).length;
    var books = s.books.filter(function (b) { return U.yearOf(b.finished) >= MIN_YEAR; });
    yearsOf(books, todayISO).forEach(function (y) {
      if (!s.shelves[y]) s.shelves[y] = startFrom(none && shared ? { 1: shared } : s.shelves, y);
    });
  }

  /* Earlier than this is a slip of the finger (a book finished in 0202),
     and isn't worth two thousand bookcases. */
  var MIN_YEAR = 1900;

  /* One year's bookcase, { look, decor }. */
  function bookcase(year) {
    return state.shelves[year] || (state.shelves[year] = startFrom(state.shelves, Number(year)));
  }

  function setLook(year, id) {
    if (LOOK_IDS.indexOf(id) < 0 || !usable(id)) return false;
    settle(state);
    bookcase(year).look = id;
    save();
    return true;
  }

  function look(id) { return findLook(id) || LOOKS[0]; }

  function findLook(id) {
    for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i];
    return null;
  }

  /* ------------------------------------------------ coins & collection */

  /* A shelf style or decoration you can use: a free one, or one you own.
     (A decoration kind the catalogue doesn't know is let through, so a
     save from a newer version keeps it rather than losing it.) */
  function usable(id, owned) {
    owned = owned || state.owned;
    var it = findLook(id) || (SV.decor && SV.decor.get(id));
    if (!it) return true;
    return !(it.cost || it.excl) || has(owned, id);
  }

  /* Own keys only, so "constructor" is never something you have. */
  function has(set, key) { return Object.prototype.hasOwnProperty.call(set, key) && !!set[key]; }
  function owns(id) { return has(state.owned, id); }

  /* These change the save but leave saving to the caller, which may make
     several changes at once (rewards.js). */
  function own(id) { state.owned[id] = 1; }
  function addCoins(n) { state.coins = Math.max(0, Math.min(9999999, state.coins + Math.round(n))); }
  function isClaimed(key) { return has(state.claimed, key); }
  function claim(key) { state.claimed[key] = 1; }

  /* Buy a shop item. Returns "ok", "owned", "short" (not enough coins) or
     "no" (not for sale). */
  function buy(id) {
    var it = findLook(id) || (SV.decor && SV.decor.get(id));
    if (!it || !it.cost || it.excl) return "no";
    if (owns(id)) return "owned";
    if (state.coins < it.cost) return "short";
    state.coins -= it.cost;
    state.owned[id] = 1;
    save();
    return "ok";
  }

  function setSeen(v) { state.seen = v; save(); }

  function getDecor(year, id) {
    return bookcase(year).decor.filter(function (d) { return d.id === id; })[0] || null;
  }

  /* Returns null once that year's shelf holds MAX_DECOR. */
  function addDecor(year, d) {
    settle(state);
    var list = bookcase(year).decor;
    if (list.length >= MAX_DECOR) return null;
    var n = normDecor(Object.assign({ id: U.uid() }, d));
    if (!n || !usable(n.kind)) return null;
    while (getDecor(year, n.id)) n.id = U.uid();
    list.push(n);
    save();
    return n;
  }

  function updateDecor(year, id, patch) {
    settle(state);
    var list = bookcase(year).decor, d = getDecor(year, id);
    if (!d) return null;
    var n = normDecor(Object.assign({}, d, patch, { id: d.id, kind: d.kind }));
    list[list.indexOf(d)] = n;
    save();
    return n;
  }

  /* Returns what was removed, and from where, for undo — which may come
     after you've turned to another year. */
  function removeDecor(year, id) {
    settle(state);
    var list = bookcase(year).decor, d = getDecor(year, id);
    if (!d) return null;
    var at = list.indexOf(d);
    list.splice(at, 1);
    save();
    return { year: year, decor: d, at: at };
  }

  function restoreDecor(gone) {
    if (!gone || !gone.decor || getDecor(gone.year, gone.decor.id)) return null;
    var list = bookcase(gone.year).decor, n = normDecor(gone.decor);
    list.splice(Math.min(gone.at, list.length), 0, n);
    save();
    return n;
  }

  /* ------------------------------------------------------ to be read */

  function getTbr(id) {
    for (var i = 0; i < state.tbr.length; i++) if (state.tbr[i].id === id) return state.tbr[i];
    return null;
  }

  /* Added to the end — the bottom of the pile. Returns null when the list
     is full or the book has no title. An id already used by a book on the
     shelf is changed too, so the two can never share a cover. */
  function addTbr(t) {
    if (state.tbr.length >= MAX_TBR) return null;
    var n = normTbr(t);
    if (!n) return null;
    while (getTbr(n.id) || get(n.id)) n.id = U.uid();
    state.tbr.push(n);
    save();
    return n;
  }

  function updateTbr(id, patch) {
    var t = getTbr(id);
    if (!t) return null;
    var n = normTbr(Object.assign({}, t, patch, { id: t.id, added: t.added }));
    state.tbr[state.tbr.indexOf(t)] = n;
    save();
    return n;
  }

  /* Returns what was removed and where it was, for undo. */
  function removeTbr(id) {
    var t = getTbr(id);
    if (!t) return null;
    var at = state.tbr.indexOf(t);
    state.tbr.splice(at, 1);
    save();
    return { item: t, at: at };
  }

  function restoreTbr(gone) {
    if (!gone || !gone.item || getTbr(gone.item.id)) return null;
    var n = normTbr(gone.item);
    state.tbr.splice(Math.min(gone.at, state.tbr.length), 0, n);
    save();
    return n;
  }

  /* Move to position `to` (0 = up next). */
  function moveTbr(id, to) {
    var t = getTbr(id);
    if (!t) return false;
    state.tbr.splice(state.tbr.indexOf(t), 1);
    state.tbr.splice(U.clamp(Math.round(to) || 0, 0, state.tbr.length), 0, t);
    save();
    return true;
  }

  /* Whether two books are the same one, by title and author. To check one
     against many, make each one's key once (bookKey) and compare those. */
  function bookKey(b) {
    var k = U.titleKey(b.title);
    k.author = U.plain(b.author).replace(/ /g, "") || String(b.author || "").trim();
    return k;
  }
  function sameKey(a, b) { return U.sameTitle(a, b) && (!a.author || !b.author || a.author === b.author); }
  function sameBook(a, b) { return sameKey(bookKey(a), bookKey(b)); }

  /* The TBR entry with this title and author, if there is one — so the
     same book isn't added twice. */
  function findTbr(title, author) {
    var want = { title: title, author: author };
    for (var i = 0; i < state.tbr.length; i++) if (sameBook(state.tbr[i], want)) return state.tbr[i];
    return null;
  }

  /* -------------------------------------------------------- the years */

  function inYear(year) {
    return state.books.filter(function (b) { return U.yearOf(b.finished) === year; }).sort(byDate);
  }

  /* The app's first year. It and the year before it can always be paged
     back to, however late it gets and whether or not they have books. */
  var FIRST_YEAR = 2026;

  /* The years you can page through: every year with a book, the current
     year, and one before the earliest — so there's always somewhere to put
     a book you finished last year. */
  function years(todayISO) { return yearsOf(state.books, todayISO); }

  function yearsOf(books, todayISO) {
    var now = U.yearOf(todayISO || U.today());
    var min = Math.min(now, FIRST_YEAR);
    books.forEach(function (b) { min = Math.min(min, U.yearOf(b.finished)); });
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
    var f = b.audio ? AUDIO : FORMATS[b.format] || FORMATS.paperback;
    var jitter = 1 + ((U.hash(b.id + "h") % 1000) / 1000 - 0.5) * 0.05;
    var h = Math.round(f.h * jitter * SCALE);
    var w;
    if (b.spinePhoto && b.photoAspect) w = h * b.photoAspect;
    else w = (pagesEq(b) * f.page + f.board) * SCALE;
    return { w: Math.round(U.clamp(w, MIN_W, MAX_W)), h: h };
  }

  /* How many pages thick a book is: its page count; for an audiobook with
     none, what its length would come to in print; otherwise the default. */
  function pagesEq(b) {
    if (b.pages) return b.pages;
    if (b.audio && b.minutes) return Math.round(b.minutes / 60 * LISTEN_PPH);
    return DEFAULT_PAGES;
  }

  /* The space a book takes on the shelf: its spine, or — standing face
     out — its front cover, as tall as the spine and as wide as the cover's
     proportions make it. */
  function shelfDims(b) {
    var d = dims(b);
    if (!b.faceOut) return d;
    var ratio = b.audio ? COVER_RATIO.audio : COVER_RATIO[b.format] || COVER_RATIO.paperback;
    return { w: Math.round(d.h * ratio), h: d.h, face: true };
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

  /* Clear space kept on each side of a decoration, in px. */
  var DECOR_PAD = 4;

  /* The first x at or after `from` on a row where `w` fits between the
     blocks (sorted [a, b) spans) and inside `avail`; -1 if there isn't one. */
  function fitFrom(blocks, from, w, avail) {
    var x = from;
    for (var i = 0; i < blocks.length; i++) {
      var bl = blocks[i];
      if (bl.b <= x) continue;
      if (x + w <= bl.a) break;
      x = bl.b;
    }
    return x + w <= avail ? x : -1;
  }

  /* The last x at or before `to - w`, not left of `lo`; -1 if none. */
  function fitBack(blocks, lo, to, w) {
    var x = to - w;
    for (var i = blocks.length - 1; i >= 0; i--) {
      var bl = blocks[i];
      if (bl.a >= x + w || bl.b <= x) continue;
      x = bl.a - w;
    }
    return x >= lo ? x : -1;
  }

  function addBlock(list, a, b) {
    list.push({ a: a, b: b });
    list.sort(function (p, q) { return p.a - q.a; });
  }

  /* Lay out one year's shelf: books (and the add slot) left to right, row
     after row, stepping around locked decorations; then each unlocked
     decoration in the space after the last book, at the right-hand end of
     a row, the way the plant always sat.

       widths    item widths in shelf order
       avail     a row's inner width
       opts.gap        px between neighbouring items
       opts.locked     [{ key, row, x, w }]  x in px from the row's left
       opts.floating   [{ key, w }]
       opts.minRows

     Returns { rows, items: [{ row, x }], decor: { key: { row, x } } }. */
  function layout(widths, avail, opts) {
    opts = opts || {};
    var gap = opts.gap || 0, P = DECOR_PAD;
    var blocks = [];
    function on(r) { return blocks[r] || (blocks[r] = []); }
    var out = { rows: 0, items: [], decor: {} };
    var maxRow = -1;

    (opts.locked || []).forEach(function (d) {
      var x = U.clamp(Math.round(d.x), 0, Math.max(0, avail - d.w));
      addBlock(on(d.row), x - P, x + d.w + P);
      out.decor[d.key] = { row: d.row, x: x };
      maxRow = Math.max(maxRow, d.row);
    });

    var r = 0, cur = 0, filled = false;
    widths.forEach(function (w) {
      for (var guard = 0; guard < 2000; guard++) {
        var x = fitFrom(on(r), cur, w, avail);
        /* Something wider than a whole empty row still has to go somewhere. */
        if (x < 0 && !filled && !on(r).length) x = 0;
        if (x >= 0) {
          out.items.push({ row: r, x: x });
          cur = x + w + gap;
          filled = true;
          maxRow = Math.max(maxRow, r);
          return;
        }
        r++; cur = 0; filled = false;
      }
      out.items.push({ row: r, x: 0 });
    });

    /* Unlocked decorations: after the last book, right-aligned. */
    var fr = widths.length ? r : 0;
    var lo = widths.length ? cur + 14 : 0;
    (opts.floating || []).forEach(function (d) {
      for (var guard = 0; guard < 2000; guard++) {
        var x = fitBack(on(fr), lo, avail - 6, d.w);
        if (x < 0 && !on(fr).length && lo === 0) x = Math.max(0, avail - 6 - d.w);
        if (x >= 0) {
          addBlock(on(fr), x - P, x + d.w + P);
          out.decor[d.key] = { row: fr, x: x };
          maxRow = Math.max(maxRow, fr);
          return;
        }
        fr++; lo = 0;
      }
    });

    out.rows = Math.max(opts.minRows || 0, maxRow + 1);
    return out;
  }

  /* Where a decoration of width w can go on a row nearest to `want`,
     without overlapping the others there (blocks: [{ x, w }]); -1 if the
     row has no room for it. */
  function freeSpot(others, avail, w, want) {
    var P = DECOR_PAD;
    var max = Math.max(0, avail - w);
    want = U.clamp(want, 0, max);
    var spans = others.map(function (o) { return { a: o.x - P, b: o.x + o.w + P }; })
      .sort(function (p, q) { return p.a - q.a; });
    function clear(x) {
      return spans.every(function (s) { return x + w <= s.a || x >= s.b; });
    }
    if (clear(want)) return want;
    var tries = [0, max];
    spans.forEach(function (s) { tries.push(s.a - w, s.b); });
    var best = -1;
    tries.forEach(function (x) {
      if (x < 0 || x > max || !clear(x)) return;
      if (best < 0 || Math.abs(x - want) < Math.abs(best - want)) best = x;
    });
    return best;
  }

  /* ------------------------------------------------------------ stats */

  /* The numbers for any set of books: all of a year's, or just the ones
     read, or just the ones listened to. */
  function part(list) {
    var months = [];
    for (var m = 0; m < 12; m++) months.push([]);
    var pages = 0, known = 0, rated = 0, ratingSum = 0, longest = null, shortest = null;
    var minutes = 0, timed = 0, longestListen = null;

    list.forEach(function (b) {
      months[U.monthOf(b.finished)].push(b);
      if (b.pages) {
        pages += b.pages;
        known++;
        if (!longest || b.pages > longest.pages) longest = b;
        if (!shortest || b.pages < shortest.pages) shortest = b;
      }
      if (b.audio && b.minutes) {
        minutes += b.minutes;
        timed++;
        if (!longestListen || b.minutes > longestListen.minutes) longestListen = b;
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
      books: list,
      count: list.length,
      pages: pages,
      known: known,
      avgPages: known ? Math.round(pages / known) : 0,
      minutes: minutes,
      timed: timed,
      avgMinutes: timed ? Math.round(minutes / timed) : 0,
      longestListen: longestListen,
      avgRating: rated ? ratingSum / rated : 0,
      rated: rated,
      longest: longest,
      shortest: shortest,
      favorite: favorite,
      months: months,
      busiest: busiest
    };
  }

  /* The year as a whole, and split into books read and books listened to.
     "Pages read" and the longest book only count books you read: an
     audiobook's print page count isn't pages you read. */
  function stats(year, todayISO) {
    todayISO = todayISO || U.today();
    var list = inYear(year);
    var out = part(list);
    out.read = part(list.filter(function (b) { return !b.audio; }));
    out.listened = part(list.filter(function (b) { return b.audio; }));
    out.pages = out.read.pages;
    out.known = out.read.known;
    out.avgPages = out.read.avgPages;
    out.longest = out.read.longest;
    out.shortest = out.read.shortest;
    out.year = year;
    out.goal = goal(year);
    out.pace = pace(year, list.length, out.goal, todayISO);
    return out;
  }

  /* Reading against listening, in the same units where that takes an
     estimate (flagged est). An audiobook's pages are its print edition's
     when known, else what its length comes to; reading time comes from
     the pages read. Months hold the same, one entry per month. */
  function compare(s) {
    function pagesHeard(list) {
      var n = 0, est = false;
      list.forEach(function (b) {
        if (b.pages) n += b.pages;
        else if (b.minutes) { n += b.minutes / 60 * LISTEN_PPH; est = true; }
      });
      return { n: Math.round(n), est: est };
    }
    function readMinutes(pages) { return Math.round(pages / READ_PPH * 60); }

    var heard = pagesHeard(s.listened.books);
    var months = s.read.months.map(function (readList, m) {
      var heardList = s.listened.months[m];
      var rp = readList.reduce(function (a, b) { return a + (b.pages || 0); }, 0);
      return {
        books: [readList.length, heardList.length],
        pages: [rp, pagesHeard(heardList).n],
        minutes: [readMinutes(rp), heardList.reduce(function (a, b) { return a + (b.minutes || 0); }, 0)]
      };
    });

    return {
      books: [s.read.count, s.listened.count],
      pages: [s.read.pages, heard.n],
      pagesEst: [false, heard.est],
      minutes: [readMinutes(s.read.pages), s.listened.minutes],
      minutesEst: [s.read.pages > 0, false],
      missing: {
        pages: s.read.count - s.read.known,
        minutes: s.listened.count - s.listened.timed
      },
      months: months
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
    KEY: KEY, MIN_YEAR: MIN_YEAR, FORMATS: FORMATS, FORMAT_KEYS: FORMAT_KEYS, SCALE: SCALE, MAX_H: MAX_H,
    DEFAULT_PAGES: DEFAULT_PAGES, CLOTH: CLOTH, STYLES: STYLES, SORTS: SORTS,
    AUDIO: AUDIO, READ_PPH: READ_PPH, LISTEN_PPH: LISTEN_PPH,
    LOOKS: LOOKS, LOOK_GROUPS: LOOK_GROUPS, MAX_DECOR: MAX_DECOR, DECOR_PAD: DECOR_PAD,
    MAX_TBR: MAX_TBR, COVER_RATIO: COVER_RATIO,
    get state() { return state; },
    get existed() { return existed; },
    findLook: findLook, usable: usable, owns: owns, own: own, addCoins: addCoins,
    isClaimed: isClaimed, claim: claim, buy: buy, setSeen: setSeen,
    setStorage: setStorage, load: load, save: save, onSaveFail: onSaveFail, batch: batch, replace: replace, normalize: normalize,
    normBook: normBook, autoSpine: autoSpine, inkFor: inkFor,
    get: get, add: add, update: update, remove: remove, restore: restore,
    setGoal: setGoal, goal: goal, setSort: setSort,
    bookcase: bookcase, snapshot: snapshot, setLook: setLook, look: look,
    getDecor: getDecor, addDecor: addDecor, updateDecor: updateDecor,
    removeDecor: removeDecor, restoreDecor: restoreDecor,
    normTbr: normTbr, getTbr: getTbr, addTbr: addTbr, updateTbr: updateTbr,
    removeTbr: removeTbr, restoreTbr: restoreTbr, moveTbr: moveTbr, findTbr: findTbr, sameBook: sameBook, bookKey: bookKey, sameKey: sameKey,
    inYear: inYear, years: years, arrange: arrange, colorOf: colorOf,
    dims: dims, shelfDims: shelfDims, pagesEq: pagesEq, pack: pack, layout: layout, freeSpot: freeSpot,
    stats: stats, part: part, compare: compare, pace: pace
  };
})(typeof window !== "undefined" ? window : globalThis);
