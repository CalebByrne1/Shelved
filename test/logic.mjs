/* ==========================================================================
   test/logic.mjs — the rules, in Node, no browser.

     node test/logic.mjs

   Loads util, store, the decorations, themes, rewards, palette, lookup and
   importer into a bare context (they are plain scripts that hang off a
   global SV) and checks names, dates, sizes, packing, arranging, stats and
   pace, the save, decorations and laying books out around them, shelf
   styles, audiobooks and reading against listening, reading colors off
   pixels, CSV and Goodreads parsing, the Reading Pass — XP, tiers,
   challenges, coins, the shop, what's given and never given twice — and
   What's new.
   ========================================================================== */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const ROOT = join(import.meta.dirname, "..");

function fresh(globals = {}) {
  const ctx = vm.createContext({ console, ...globals });
  for (const f of ["util", "store", "rig", "decor", "decor-worlds", "decor-rare", "decor-enchanted", "decor-dragons", "spectacle", "react", "themes", "rewards", "palette", "spineart", "lookup", "importer"]) {
    vm.runInContext(readFileSync(join(ROOT, "js", f + ".js"), "utf8"), ctx, { filename: f + ".js" });
  }
  const mem = {};
  const storage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; }
  };
  ctx.SV.store.setStorage(storage);
  ctx.SV.store.load();
  return { SV: ctx.SV, mem, storage };
}

let passed = 0, failed = 0;
const fails = [];
function check(name, cond, detail) {
  if (cond) passed++;
  else { failed++; fails.push(name + (detail !== undefined ? "  → " + JSON.stringify(detail) : "")); }
}
/* This year: the one whose bookcase the tests dress, unless they say. */
const Y = new Date().getFullYear();

function eq(name, got, want) { check(name, JSON.stringify(got) === JSON.stringify(want), { got, want }); }

/* ------------------------------------------------------------------ util */
{
  const { SV } = fresh();
  const U = SV.util;
  eq("surname: plain", U.surname("Andy Weir"), "Weir");
  eq("surname: particle", U.surname("Ursula K. Le Guin"), "Le Guin");
  eq("surname: van", U.surname("Vincent van Gogh"), "van Gogh");
  eq("surname: suffix", U.surname("Martin Luther King Jr."), "King");
  eq("surname: one name", U.surname("Plato"), "Plato");
  eq("surname: first of several", U.surname("Neil Gaiman & Terry Pratchett"), "Gaiman");
  eq("surname: empty", U.surname(""), "");

  eq("spineTitle: drops subtitle", U.spineTitle("Sapiens: A Brief History of Humankind"), "Sapiens");
  eq("spineTitle: drops series", U.spineTitle("Leviathan Wakes (The Expanse, #1)"), "Leviathan Wakes");
  eq("spineTitle: keeps short colon titles", U.spineTitle("It: A Novel"), "It: A Novel");
  eq("spineTitle: plain", U.spineTitle("Dune"), "Dune");

  check("isDate rejects Feb 30", !U.isDate("2026-02-30"));
  check("isDate accepts leap day", U.isDate("2024-02-29"));
  check("isDate rejects junk", !U.isDate("yesterday"));
  eq("fmtDate long", U.fmtDate("2026-03-14"), "March 14, 2026");
  eq("fmtDate stamp", U.fmtDate("2026-03-04", "stamp"), "04 MAR 2026");
  eq("dayOfYear Jan 1", U.dayOfYear("2026-01-01"), 1);
  eq("dayOfYear Dec 31 leap", U.dayOfYear("2024-12-31"), 366);
  eq("daysInYear", [U.daysInYear(2024), U.daysInYear(2026), U.daysInYear(1900), U.daysInYear(2000)], [366, 365, 365, 366]);

  check("hash is stable", U.hash("Dune") === U.hash("Dune") && U.hash("Dune") !== U.hash("Dune "));
  check("contrast black/white is 21", Math.abs(U.contrast("#000000", "#ffffff") - 21) < 0.01);
  eq("hex round trip", U.rgbToHex(U.hexToRgb("#1f2e4a")), "#1f2e4a");
  eq("hsl round trip", U.rgbToHex(U.hslToRgb(U.rgbToHsl(U.hexToRgb("#b5553a")))), "#b5553a");
  eq("esc", U.esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  eq("plural", [U.plural(1, "book"), U.plural(2, "book"), U.plural(1200, "page")], ["1 book", "2 books", "1,200 pages"]);
}

/* ------------------------------------------------------- books and save */
{
  const { SV, mem, storage } = fresh();
  const S = SV.store;

  check("starts empty", S.state.books.length === 0 && S.state.sort === "date");
  check("rejects a book with no title", S.add({ title: "  " }) === null);

  const a = S.add({ title: "Dune", author: "Frank Herbert", pages: "412", format: "pocket", finished: "2026-02-21", rating: 9 });
  eq("pages parsed", a.pages, 412);
  eq("rating clamped", a.rating, 5);
  eq("format kept", a.format, "pocket");
  check("spine filled in", /^#[0-9a-f]{6}$/.test(a.spine.bg) && a.spine.src === "auto");
  check("saved to storage", JSON.parse(mem[S.KEY]).books.length === 1);

  const b = S.add({ title: "Circe", author: "Madeline Miller", finished: "2026-03-15", format: "nonsense", pages: -4 });
  eq("bad format → paperback", b.format, "paperback");
  eq("bad pages → null", b.pages, null);

  const c = S.add({ title: "Old one", finished: "2024-07-01" });
  const d = S.add({ title: "Same day, later", finished: "2026-02-21" });

  eq("inYear sorted by date then added", S.inYear(2026).map((x) => x.title), ["Dune", "Same day, later", "Circe"]);
  eq("years run from the year before the earliest to now", S.years("2026-12-06"), [2023, 2024, 2025, 2026]);
  eq("years with no books", fresh().SV.store.years("2026-05-01"), [2025, 2026]);
  eq("2025 and 2026 stay once it's 2027, books or not", fresh().SV.store.years("2027-01-01"), [2025, 2026, 2027]);
  eq("and for good", fresh().SV.store.years("2029-06-01"), [2025, 2026, 2027, 2028, 2029]);
  {
    const T = fresh().SV.store;
    T.add({ title: "Old", finished: "2025-12-31" });
    T.add({ title: "Last", finished: "2026-12-31" });
    T.setGoal(2026, 20);
    eq("January 1: last year's books, goal and result are kept",
      [T.inYear(2025).length, T.inYear(2026).length, T.goal(2026), T.stats(2026, "2027-01-01").pace], [1, 1, 20, { state: "past", met: false }]);
    eq("and the new year starts empty, with no goal", [T.stats(2027, "2027-01-01").count, T.goal(2027)], [0, 0]);
  }

  const u = S.update(a.id, { rating: 3, id: "hijack", added: 1 });
  check("update keeps id and added", u.id === a.id && u.added === a.added && u.rating === 3);

  const gone = S.remove(b.id);
  check("remove", gone && !S.get(b.id));
  S.restore(gone);
  check("restore keeps id", !!S.get(b.id));
  check("restore twice is refused", S.restore(gone) === null);

  S.setGoal(2026, 30);
  eq("goal set", S.goal(2026), 30);
  S.setGoal(2026, 0);
  eq("goal cleared", S.goal(2026), 0);
  S.setGoal(2026, 24);

  S.setSort("color");
  S.setSort("bogus");
  eq("sort", S.state.sort, "color");

  /* Round trip through storage. */
  const again = fresh();
  again.storage.setItem(S.KEY, mem[S.KEY]);
  again.SV.store.load();
  eq("reload: books", again.SV.store.state.books.map((x) => x.title).sort(), ["Circe", "Dune", "Old one", "Same day, later"]);
  eq("reload: goal", again.SV.store.goal(2026), 24);
  eq("reload: sort", again.SV.store.state.sort, "color");

  /* A corrupt or hostile save. */
  const junk = fresh();
  junk.storage.setItem(S.KEY, "{not json");
  junk.SV.store.load();
  check("corrupt save → empty, not a crash", junk.SV.store.state.books.length === 0);
  const odd = junk.SV.store.normalize({
    books: [{ title: "A", id: "x" }, { title: "B", id: "x" }, null, { nope: 1 }, { title: "C", finished: "2026-13-45", spine: { bg: "red" } }],
    goals: { "2026": "12", "abc": 4, "2027": -3 },
    sort: "weird"
  });
  check("duplicate ids made unique", odd.books.length === 3 && new Set(odd.books.map((x) => x.id)).size === 3);
  check("bad date → today", junk.SV.util.isDate(odd.books[2].finished));
  check("bad spine color → auto", odd.books[2].spine.src === "auto");
  eq("goals filtered", odd.goals, { "2026": 12 });
  eq("bad sort → date", odd.sort, "date");

  /* A full or refusing storage says so. */
  S.setStorage({ getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } });
  check("save reports failure", S.save() === false);
  S.setStorage(storage);
}

/* --------------------------------------------------------- on the shelf */
{
  const { SV } = fresh();
  const S = SV.store;
  const mk = (o) => S.normBook(Object.assign({ title: "T", id: "fixed" }, o));

  const hc = S.dims(mk({ format: "hardcover", pages: 300 }));
  const pb = S.dims(mk({ format: "paperback", pages: 300 }));
  const pk = S.dims(mk({ format: "pocket", pages: 300 }));
  check("hardcover > paperback > pocket in height", hc.h > pb.h && pb.h > pk.h, [hc, pb, pk]);
  check("hardcover boards make it thicker", hc.w > pb.w);
  check("more pages, thicker", S.dims(mk({ pages: 700 })).w > S.dims(mk({ pages: 200 })).w);
  check("unknown pages drawn as the default", S.dims(mk({ pages: null })).w === S.dims(mk({ pages: S.DEFAULT_PAGES })).w);
  check("a 350-page paperback is about an inch thick", Math.abs(S.dims(mk({ pages: 350 })).w - S.SCALE) <= 3);
  check("thin books have a floor", S.dims(mk({ pages: 20 })).w >= 11);
  check("huge books have a ceiling", S.dims(mk({ pages: 9000 })).w <= 96);
  check("never taller than the shelf allows", S.dims(mk({ format: "hardcover" })).h <= S.MAX_H);
  const photo = S.dims(mk({ spinePhoto: true, photoAspect: 0.15, pages: 900 }));
  check("a spine photo sets its own width", photo.w === Math.round(photo.h * 0.15), photo);
  check("photo flag without an aspect is dropped", mk({ spinePhoto: true }).spinePhoto === false);

  eq("pack fills rows left to right", S.pack([30, 30, 30, 30], 95, 1), [[0, 1, 2], [3]]);
  eq("pack: an item wider than a row gets its own", S.pack([10, 200, 10], 100, 0), [[0], [1], [2]]);
  eq("pack: nothing", S.pack([], 100, 1), []);

  const add = (title, author, finished, extra) => S.add(Object.assign({ title, author, finished }, extra));
  add("Zebra", "Ann Young", "2026-01-05", { spine: { bg: "#1f2e4a" }, format: "pocket" });
  add("Apple", "Bob Adams", "2026-02-05", { spine: { bg: "#c0392b" }, format: "hardcover" });
  add("Mango", "Cy Le Guin", "2026-03-05", { spine: { bg: "#eeebd7" } });
  add("Lime", "Di Zed", "2026-04-05", { spine: { bg: "#2e7d32" } });
  add("Coal", "Ed Moss", "2026-05-05", { spine: { bg: "#151312" } });
  add("Snap", "Ann Young", "2026-06-05", { spine: { bg: "#ece4d0" }, spinePhoto: true, photoAspect: 0.1, photoColor: "#c0392b" });

  const list = S.inYear(2026);
  eq("arrange: date", S.arrange(list, "date").map((b) => b.title), ["Zebra", "Apple", "Mango", "Lime", "Coal", "Snap"]);
  eq("arrange: author by surname", S.arrange(list, "author").map((b) => b.title), ["Apple", "Mango", "Coal", "Zebra", "Snap", "Lime"]);
  const byColor = S.arrange(list, "color").map((b) => b.title);
  eq("arrange: color — reds, green, blue, then cream to black", byColor, ["Apple", "Snap", "Lime", "Zebra", "Mango", "Coal"]);
  eq("arrange: height — tallest first", S.arrange(list, "size")[0].title, "Apple");
  eq("arrange: height — pocket last", S.arrange(list, "size").slice(-1)[0].title, "Zebra");
}

/* --------------------------------------------------------- stats & pace */
{
  const { SV } = fresh();
  const S = SV.store;
  S.add({ title: "A", finished: "2026-01-10", pages: 300, rating: 4 });
  S.add({ title: "B", finished: "2026-01-20", pages: 500, rating: 5 });
  S.add({ title: "C", finished: "2026-03-02", pages: null, rating: 0 });
  S.add({ title: "D", finished: "2026-03-30", pages: 120, rating: 5 });
  S.add({ title: "E", finished: "2026-03-31", pages: 200 });
  S.add({ title: "Elsewhere", finished: "2025-06-01", pages: 999 });
  S.setGoal(2026, 12);

  const s = S.stats(2026, "2026-07-02");
  eq("count", s.count, 5);
  eq("pages: unknowns skipped", s.pages, 1120);
  eq("average pages over known", s.avgPages, 280);
  check("average rating over rated only", Math.abs(s.avgRating - 14 / 3) < 1e-9 && s.rated === 3);
  eq("longest", s.longest.title, "B");
  eq("shortest", s.shortest.title, "D");
  eq("favorite: highest, latest on a tie", s.favorite.title, "D");
  eq("months", s.months.map((m) => m.length), [2, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  eq("busiest month", s.busiest, 2);

  /* July 2: day 183 of 365. Expect 12 × 183/365 ≈ 6.02; 5 read → 1 behind. */
  eq("pace: now", s.pace.state, "now");
  check("pace: behind by about one", Math.round(s.pace.diff) === -1, s.pace);
  eq("pace: projection", s.pace.projected, Math.round(5 / 183 * 365));
  eq("pace: left", s.pace.left, 7);

  eq("pace: past year", S.stats(2025, "2026-07-02").pace, { state: "past", met: null });
  eq("pace: future year", S.stats(2027, "2026-07-02").pace.state, "future");
  S.setGoal(2025, 1);
  eq("pace: past, goal met", S.stats(2025, "2026-07-02").pace.met, true);

  const empty = S.stats(2024, "2026-07-02");
  check("an empty year", empty.count === 0 && empty.busiest === -1 && !empty.longest && !empty.favorite);

  const jan1 = S.pace(2026, 0, 12, "2026-01-01");
  check("pace on Jan 1 doesn't divide by zero", jan1.projected === 0 && Number.isFinite(jan1.diff));
}

/* ------------------------------------------------------- reading colors */
{
  const { SV } = fresh();
  const P = SV.palette, U = SV.util;

  /* A 40×60 "cover": an even navy left edge, a cream field, a gold band. */
  function cover(fn) {
    const w = 40, h = 60, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const i = (y * w + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
    return P.fromPixels(data, w, h);
  }

  const p1 = cover((x, y) => x < 4 ? [31, 46, 74] : (y > 20 && y < 30 ? [212, 168, 90] : [240, 232, 210]));
  eq("even left edge becomes the spine", p1.bg, "#1f2e4a");
  check("accent is something else on the cover", U.dist(p1.accent, p1.bg) > 90, p1);
  check("ink reads on the spine", U.contrast(p1.bg, p1.ink) >= 4.5, p1);

  const band = cover((x, y) => y > 24 && y < 32 ? [212, 168, 90] : x < 4 ? [46, 107, 58] : [240, 232, 210]);
  eq("a band across the edge doesn't spoil it", band.bg, "#2e6b3a");

  const p2 = cover((x, y) => (x + y) % 2 ? [200, 30, 30] : [30, 200, 30]);
  check("a busy edge falls back to the commonest color", p2.bg === p2.dominant || U.dist(p2.bg, p2.dominant) < 2, p2);

  const p3 = cover(() => [3, 3, 3]);
  check("dead black is lifted a little", U.rgbToHsl(U.hexToRgb(p3.bg)).l >= 0.08, p3);
  check("one-color cover still gets an accent", !!p3.accent && p3.accent !== p3.bg);
  const p4 = cover(() => [255, 255, 255]);
  check("blank white is toned down", U.rgbToHsl(U.hexToRgb(p4.bg)).l <= 0.931, p4);

  check("transparent pixels ignored", P.fromPixels(new Uint8ClampedArray(4 * 4 * 4), 4, 4) === null);
}

/* -------------------------------------------------- spines from covers */
{
  const { SV } = fresh();
  const A = SV.spineart, S = SV.store, W = 150, H = 230;

  /* A picture (soft color all over), with rows of blocky letters on it. */
  function cover(rows, plain) {
    const data = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const inRow = rows.some(([top, tall]) => y >= top && y < top + tall && x > 5 && x < 145 && x % 14 < 9);
      const c = inRow ? [250, 245, 230] : plain ? [40, 60, 110] : [30 + 70 * Math.sin(x / 22) ** 2, 60 + y / 3, 120 - y / 4];
      data.set([...c, 255], (y * W + x) * 4);
    }
    return A.pick(data, W, H);
  }
  const top = cover([[14, 16], [36, 16]]);
  check("spine art: a title at the top leaves a strip below it", top.lay === "full" && top.y >= 52 && top.y + top.h <= H, top);
  const half = cover([[8, 16], [32, 16], [56, 16], [80, 16], [104, 16]]);
  check("spine art: a title over half the cover leaves a piece at the foot", half.lay === "foot" && half.y >= 120, half);
  const low = cover([[110, 16], [134, 16], [158, 16], [182, 16], [206, 16]]);
  check("spine art: or at the head", low.lay === "head" && low.y + low.h <= 110, low);
  eq("spine art: a cover that's all lettering has none", cover([8, 32, 56, 80, 104, 128, 152, 176, 200].map((y) => [y, 18])).lay, "");
  eq("spine art: nor has a plain one", cover([[14, 16]], true).lay, "");

  const pal = { bg: "#112233", ink: "#ffffff", accent: "#ddaa33" }, was = S.autoSpine("Circe");
  const made = A.spine(was, pal, { lay: "full", bg: "#334455", ink: "#eeeeee" });
  check("spine art: the title is read against the strip's own color", made.style === A.STYLE && made.lay === "full" && made.bg === "#334455" && made.src === "cover", made);
  const drawn = A.spine(was, pal, { lay: "" });
  check("spine art: with none, the design stays and wears the cover's colors", drawn.style === was.style && drawn.bg === pal.bg && drawn.lay === "", drawn);
  check("spine art: a cover changed for one that's all type gets a drawn design", A.spine(made, pal, { lay: "" }).style !== A.STYLE);

  const add = (o) => S.add(Object.assign({ title: "T", finished: "2026-01-01", cover: true }, o));
  const old = add({ spine: { bg: "#112233", style: 2, src: "cover" } });
  add({ spine: made });
  add({ spine: drawn });
  add({ spine: { bg: "#112233", style: 2, src: "custom" } });
  add({ spine: { bg: "#112233", style: 2, src: "cover" }, cover: false });
  add({ spine: { bg: "#112233", style: 2, src: "cover" }, spinePhoto: true, photoAspect: 0.15 });
  eq("spine art: only untouched spines from before are offered it", A.waiting().map((b) => b.id), [old.id]);
  S.load();
  eq("spine art: and that's remembered", A.waiting().map((b) => b.id), [old.id]);
  eq("spine art: so is how each cover sits", S.state.books.filter((b) => b.spine.lay !== undefined).map((b) => [b.spine.style === A.STYLE, b.spine.lay]).sort(), [[false, ""], [true, "full"]]);
  check("spine art: a mangled one still has a layout", S.normalize({ books: [{ title: "x", finished: "2026-01-01", spine: { bg: "#112233", style: 5, lay: "sideways" } }] }).books[0].spine.lay === "head");
}

/* ------------------------------------------------------------- lookups */
{
  const { SV } = fresh();
  const L = SV.lookup;
  check("isIsbn 13", L.isIsbn("978-0-593-13520-4"));
  check("isIsbn 10 with X", L.isIsbn("080442957X"));
  check("isIsbn: a title isn't", !L.isIsbn("project hail mary"));
  const r = L.toResult({ title: "Educated", author_name: ["Tara Westover", "Orah Danḳner"], cover_i: 9, isbn: ["123", "9780399590504", "9788499988"] });
  eq("first author only", r.author, "Tara Westover");
  eq("prefers an English 978 ISBN", r.isbn, "9780399590504");
  eq("cover url", L.coverUrl(9, "L"), "https://covers.openlibrary.org/b/id/9-L.jpg");
  eq("an Open Library result's thumbnail", r.thumb, "https://covers.openlibrary.org/b/id/9-M.jpg");

  const art = "https://is1-ssl.mzstatic.com/image/thumb/Publication116/v4/fd/82/x.d.jpg/100x100bb.jpg";
  const a = L.appleResult({ kind: "ebook", trackName: "Deep End", artistName: "Ali Hazelwood, Joëlle Touati & lilithsaur",
    releaseDate: "2025-02-04T08:00:00Z", artworkUrl100: art });
  eq("apple: first author only", a.author, "Ali Hazelwood");
  eq("apple: year", a.year, 2025);
  eq("apple: no page count", a.pages, null);
  eq("apple: a large cover to read colors off", a.coverSrc, art.replace("100x100bb", "1000x1000bb"));
  eq("apple: a small one for the results", a.thumb, art.replace("100x100bb", "200x200bb"));
  eq("apple: no artwork, no cover", L.appleResult({ trackName: "X", artworkUrl100: "javascript:alert(1)" }).coverSrc, "");
}

/* ------------------------------------------------ merging two catalogues */
{
  const { SV } = fresh();
  const L = SV.lookup;
  const ol = (title, author, extra = {}) => ({ title, subtitle: "", author, pages: 300, coverId: 5, coverSrc: "", thumb: "t", ...extra });
  const ap = (title, author) => ({ title, subtitle: "", author, pages: null, coverId: null, coverSrc: "big:" + title, thumb: "small:" + title });

  const m = L.merge("the overstory", [ol("The Overstory", "Richard Powers", { coverId: null, thumb: "" })],
    [ap("The Overstory: A Novel", "Richard Powers"), ap("Lakeside Letters", "June Indie")]);
  eq("merge: one book from both catalogues is listed once", m.map((r) => r.title), ["The Overstory", "Lakeside Letters"]);
  eq("merge: Open Library's entry is kept, with its page count", m[0].pages, 300);
  eq("merge: and borrows Apple's cover when it has none", [m[0].coverSrc, m[0].thumb], ["big:The Overstory: A Novel", "small:The Overstory: A Novel"]);

  const kept = L.merge("dune", [ol("Dune", "Frank Herbert")], [ap("Dune", "Frank Herbert")]);
  eq("merge: an Open Library cover isn't replaced", [kept[0].coverId, kept[0].coverSrc], [5, ""]);

  /* Open Library's misspelling answer is junk; Apple's is right. */
  const typo = L.merge("kristin hanah the women", [ol("Aging in America", "H.W. Wilson Company.")],
    [ap("The Women: A Novel by Kristin Hannah Summary", "Turbo-Learning"), ap("The Women", "Kristin Hannah"), ap("The Nightingale", "Kristin Hannah")]);
  eq("rank: the closest match first, cribs at the very bottom", typo.map((r) => r.title),
    ["The Women", "The Nightingale", "Aging in America", "The Women: A Novel by Kristin Hannah Summary"]);

  eq("merge: a copy with no author is dropped once the title's listed",
    L.merge("haunting adeline", [ol("Haunting Adeline", "H. D. Carlton"), ol("Haunting Adeline", "")], []).length, 1);
  eq("merge: but a book with no author still shows on its own",
    L.merge("anon", [ol("Beowulf", "")], []).map((r) => r.title), ["Beowulf"]);

  const order = L.merge("dune", [ol("Dune", "Frank Herbert"), ol("Dune Messiah", "Frank Herbert")], [ap("Dune Road", "Someone")]);
  eq("rank: ties keep the catalogues' order, Open Library first", order.map((r) => r.title), ["Dune", "Dune Messiah", "Dune Road"]);
  eq("rank: a half-typed last word counts", L.merge("hail mary we", [ol("Mary Shelley", "Fiona Sampson"), ol("Project Hail Mary", "Andy Weir")], [])[0].title, "Project Hail Mary");

  const many = Array.from({ length: 30 }, (_, i) => ol("Book " + i, "Author " + i));
  eq("merge: at most twenty results", L.merge("book", many, []).length, 20);
}

/* ------------------------------------------- searching both, one failing */
{
  const urls = [];
  let olDown = false, appleDown = false;
  const json = (body) => ({ ok: true, status: 200, json: () => Promise.resolve(body) });
  const fakeFetch = (url) => {
    urls.push(url);
    if (/openlibrary/.test(url)) {
      return olDown ? Promise.reject(new TypeError("offline")) :
        Promise.resolve(json({ docs: [{ key: "/works/OL1W", title: "Bride", author_name: ["Ali Hazelwood"], cover_i: 7, number_of_pages_median: 416 }] }));
    }
    if (/itunes\.apple\.com/.test(url)) {
      return appleDown ? Promise.resolve({ ok: false, status: 403, json: () => Promise.resolve({}) }) :
        Promise.resolve(json({ results: [
          { kind: "ebook", trackName: "Bride", artistName: "Ali Hazelwood", artworkUrl100: "https://a.example/x.jpg/100x100bb.jpg" },
          { kind: "ebook", trackName: "Mate", artistName: "Ali Hazelwood", artworkUrl100: "https://a.example/y.jpg/100x100bb.jpg" },
          { kind: "software", trackName: "Bride App", artistName: "Nobody" }
        ] }));
    }
    return Promise.reject(new Error("unexpected " + url));
  };
  const { SV } = fresh({ fetch: fakeFetch, AbortController, setTimeout, clearTimeout });
  const L = SV.lookup;

  let r = await L.search("bride hazelwood");
  eq("search: both catalogues, each book once, ebooks only", r.map((x) => x.title + "/" + (x.pages || "-")), ["Bride/416", "Mate/-"]);
  check("search: asks Apple for ebooks", urls.some((u) => /itunes\.apple\.com\/search\?media=ebook.*term=bride%20hazelwood/.test(u)), urls);

  appleDown = true;
  r = await L.search("bride hazelwood");
  eq("search: Apple refusing leaves Open Library's results", r.map((x) => x.title), ["Bride"]);

  appleDown = false; olDown = true;
  r = await L.search("bride hazelwood");
  eq("search: Open Library down leaves Apple's", r.map((x) => x.title), ["Bride", "Mate"]);

  appleDown = true;
  let failed = null;
  try { await L.search("bride hazelwood"); } catch (e) { failed = e; }
  check("search: fails only when neither answers", !!failed);

  olDown = false; appleDown = false; urls.length = 0;
  await L.search("978-0-593-55041-0");
  check("search: an ISBN goes to Open Library alone", urls.length === 1 && /isbn=9780593550410/.test(urls[0]), urls);
  urls.length = 0;
  await L.search("du");
  check("search: two letters don't trouble Apple", urls.length === 1 && /openlibrary/.test(urls[0]), urls);
}

/* ---------------------------------------------------- CSV and Goodreads */
{
  const { SV } = fresh();
  const I = SV.importer;

  eq("csv: quotes, commas, doubled quotes, newlines, CRLF, BOM",
    I.parseCSV('﻿a,b,c\r\n"x, y","say ""hi""","two\nlines"\r\n1,,3\n'),
    [["a", "b", "c"], ["x, y", 'say "hi"', "two\nlines"], ["1", "", "3"]]);
  eq("csv: no trailing newline", I.parseCSV("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
  eq("csv: blank lines skipped", I.parseCSV("a\n\n\nb\n"), [["a"], ["b"]]);

  eq("grDate", [I.grDate("2026/03/14"), I.grDate("2026/3/4"), I.grDate(""), I.grDate("2026/02/31")],
    ["2026-03-14", "2026-03-04", null, null]);

  const head = "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies";
  const row = (t, a, isbn13, rating, binding, pages, read, shelf, notes = "") =>
    `1,"${t}",${a},,,"=""""","=""${isbn13}""",${rating},4.1,Pub,${binding},${pages},2020,2020,${read},2026/01/01,,,${shelf},,,"${notes}",1,0`;
  const csv = [head,
    row("Leviathan Wakes (The Expanse, #1)", "James S.A. Corey", "9780316129084", 5, "Mass Market Paperback", 561, "2026/02/10", "read", "loved it"),
    row("Piranesi", "Susanna Clarke", "9781635575637", 4, "Hardcover", 272, "2025/11/30", "read"),
    row("No Date", "Someone", "", 3, "Paperback", 100, "", "read"),
    row("Still Going", "Someone", "", 0, "Kindle Edition", 300, "", "currently-reading"),
    row("Dune", "Frank Herbert", "9780441013593", 0, "Kindle Edition", "", "2026/05/05", "read")
  ].join("\n");

  const existing = [{ title: "Dune", finished: "2026-05-05" }];
  const r = I.goodreads(csv, existing);
  eq("goodreads: read + dated only, minus what's already here", r.books.map((b) => b.title), ["Leviathan Wakes (The Expanse, #1)", "Piranesi"]);
  eq("goodreads: counts", [r.undated, r.dupes, r.unread], [1, 1, 1]);
  const lw = r.books[0];
  eq("goodreads: fields", [lw.author, lw.pages, lw.format, lw.finished, lw.rating, lw.isbn, lw.notes],
    ["James S.A. Corey", 561, "pocket", "2026-02-10", 5, "9780316129084", "loved it"]);
  eq("goodreads: hardcover", r.books[1].format, "hardcover");

  let threw = null;
  try { I.goodreads("name,email\nx,y"); } catch (e) { threw = e.message; }
  check("goodreads: other CSVs are refused with a reason", /Goodreads/.test(threw || ""), threw);

  let bad = null;
  try { I.readBackup('{"app":"other"}'); } catch (e) { bad = e.message; }
  check("backup: someone else's JSON is refused", /isn't a Shelf Esteem backup/.test(bad || ""));
  const ok = I.readBackup(JSON.stringify({ app: "shelved", state: { books: [{ title: "X" }], goals: { "2026": 5 } }, images: { "evil:1": "data:,x" } }));
  check("backup: parsed and normalized", ok.state.books[0].title === "X" && ok.state.goals["2026"] === 5);
  check("backup: unknown image keys ignored", Object.keys(ok.images).length === 0);
}

/* ---------------------------------------------------------- decorations */
{
  const { SV, mem } = fresh();
  const S = SV.store, D = SV.decor;

  check("decor: at least 50 to choose from", D.ITEMS.length >= 50, D.ITEMS.length);
  check("decor: ids are unique", new Set(D.ITEMS.map((d) => d.id)).size === D.ITEMS.length);
  const odd = D.ITEMS.filter((d) => !(D.GROUPS.includes(d.group) && d.name && d.w >= 10 && d.w <= 140 && d.h >= 10 && d.h <= 200));
  eq("decor: each has a group, a name, and a size that stands on a shelf", odd.map((d) => d.id), []);
  const badSvg = D.ITEMS.filter((d) => { const s = D.svg(d.id); return !/^<svg[\s\S]*<\/svg>$/.test(s) || /\sid=/.test(s); });
  eq("decor: each draws, with no ids to clash on the page", badSvg.map((d) => d.id), []);
  eq("decor: each kind is one the save accepts", D.ITEMS.filter((d) => !/^[a-z0-9-]+$/.test(d.id) || d.id.length > 30).map((d) => d.id), []);
  check("decor: every group has some", D.GROUPS.every((g) => D.ITEMS.some((d) => d.group === g)));
  check("decor: an unknown kind is nothing", !D.get("plaid-sofa"));
  const glows = D.ITEMS.filter((d) => d.glow);
  check("decor: lights glow from inside their own box", glows.length >= 3 && glows.every((d) => d.glow[0] >= 0 && d.glow[0] <= d.w && d.glow[1] >= 0 && d.glow[1] <= d.h));

  eq("a new shelf has the fern, not locked", S.bookcase(Y).decor.map((d) => [d.kind, d.locked]), [["fern", false]]);
  eq("a new shelf is walnut", S.bookcase(Y).look, "walnut");

  check("shelf style: set one", S.setLook(Y, "marble") && S.bookcase(Y).look === "marble");
  check("shelf style: change it again, and again", S.setLook(Y, "steel") && S.setLook(Y, "loft") && S.bookcase(Y).look === "loft");
  check("shelf style: unknown ones are refused", !S.setLook(Y, "plaid") && S.bookcase(Y).look === "loft");
  eq("shelf style: saved", JSON.parse(mem["shelved.v1"]).look, "loft");
  eq("shelf style: look() names it", S.look(S.bookcase(Y).look).name, "Brick & iron");
  check("shelf styles: plenty, and most aren't wood", S.LOOKS.length >= 20 && S.LOOKS.filter((l) => l.group !== "Wood").length >= 12);
  check("shelf styles: unique ids", new Set(S.LOOKS.map((l) => l.id)).size === S.LOOKS.length);

  const a = S.addDecor(Y, { kind: "lamp", locked: true, row: 1, x: 0.5 });
  check("addDecor", a && S.getDecor(Y, a.id).kind === "lamp" && S.getDecor(Y, a.id).locked);
  S.updateDecor(Y, a.id, { x: 0.2, row: 2, kind: "cactus", id: "hijack" });
  eq("updateDecor moves it but keeps its id and kind", [S.getDecor(Y, a.id).kind, S.getDecor(Y, a.id).row, S.getDecor(Y, a.id).x], ["lamp", 2, 0.2]);
  const before = S.bookcase(Y).decor.map((d) => d.id);
  const gone = S.removeDecor(Y, a.id);
  check("removeDecor", !S.getDecor(Y, a.id) && gone.decor.kind === "lamp");
  S.restoreDecor(gone);
  eq("restoreDecor puts it back where it was", S.bookcase(Y).decor.map((d) => d.id), before);
  check("restoreDecor twice doesn't double it", S.restoreDecor(gone) === null && S.bookcase(Y).decor.length === before.length);
  check("addDecor: a kind the save wouldn't accept", S.addDecor(Y, { kind: "Bad Kind!" }) === null);
  for (let i = 0; i < S.MAX_DECOR + 5; i++) S.addDecor(Y, { kind: "candle" });
  eq("decorations are capped", S.bookcase(Y).decor.length, S.MAX_DECOR);
  check("addDecor at the cap says no", S.addDecor(Y, { kind: "candle" }) === null);

  const n = S.normalize({ books: [], look: "plaid", decor: [
    { id: "a", kind: "lamp", locked: true, row: 2, x: 0.3 }, { id: "a", kind: "owl" }, { kind: "NOT OK" }, null,
    { kind: "globe", row: -3, x: 7, locked: "yes" }
  ] });
  eq("normalize: an unknown look falls back to walnut", n.shelves[Y].look, "walnut");
  eq("normalize: decorations kept, bad ones dropped", n.shelves[Y].decor.map((d) => d.kind), ["lamp", "owl", "globe"]);
  check("normalize: duplicate ids made unique", new Set(n.shelves[Y].decor.map((d) => d.id)).size === 3 && n.shelves[Y].decor[0].id === "a");
  eq("normalize: nonsense place and lock fixed", [n.shelves[Y].decor[2].row, n.shelves[Y].decor[2].x, n.shelves[Y].decor[2].locked], [0, 1, false]);
  eq("an older save, from before decorations, gets the fern", S.normalize({ books: [] }).shelves[Y].decor.map((d) => d.kind), ["fern"]);
  eq("a shelf you cleared of decorations stays clear", S.normalize({ books: [], decor: [] }).shelves[Y].decor, []);
}

/* ------------------------------------------ every year its own bookcase */
{
  const { SV, mem, storage } = fresh();
  const S = SV.store, NOW = Y + "-03-01", kinds = (y) => S.bookcase(y).decor.map((d) => d.kind), copy = (v) => JSON.parse(JSON.stringify(v));

  /* A save just as the version before this one wrote it. */
  const old = {
    v: 1, books: [{ id: "a", title: "Old Book", finished: (Y - 3) + "-05-05" }, { id: "b", title: "New Book", finished: Y + "-01-01", cover: true }],
    goals: { [Y]: 30 }, sort: "color", look: "marble",
    decor: [{ id: "plant", kind: "fern", locked: false, row: 0, x: 1 }, { id: "l1", kind: "lamp", locked: true, row: 1, x: 0.25 }, { id: "d1", kind: "black-dragon", locked: true, row: 2, x: 0.5 }],
    coins: 420, owned: { "black-dragon": 1 }, claimed: { [Y + ":t:1"]: 1 }, seen: "2026-12-reading-pass", tbr: [{ id: "t", title: "Next" }]
  };
  mem["shelved.v1"] = JSON.stringify(old);
  S.load();
  eq("upgrade: every year has the bookcase they all shared", S.years().map((y) => [S.bookcase(y).look, copy(S.bookcase(y).decor)]), S.years().map(() => ["marble", old.decor]));
  eq("upgrade: books, goals, order, coins, rewards and TBR are untouched", [S.state.books.map((b) => b.id), S.state.goals, S.state.sort, S.state.coins, S.state.owned, S.state.claimed, S.state.seen, S.state.tbr.map((t) => t.title)],
    [["a", "b"], old.goals, "color", 420, old.owned, old.claimed, old.seen, ["Next"]]);

  const last = copy(S.bookcase(Y - 1)), far = copy(S.bookcase(Y - 3));
  for (const d of S.bookcase(Y).decor.slice()) S.removeDecor(Y, d.id);
  S.setLook(Y, "navy");
  eq("years: clearing this year's leaves the others alone", [S.bookcase(Y), S.bookcase(Y - 1), S.bookcase(Y - 3)], [{ look: "navy", decor: [] }, last, far]);
  S.updateDecor(Y - 1, "l1", { row: 4 });
  S.addDecor(Y - 1, { kind: "owl" });
  eq("years: nor does changing last year's reach this one", [kinds(Y), S.getDecor(Y - 3, "l1").row, S.getDecor(Y - 1, "l1").row, kinds(Y - 1)], [[], 1, 4, ["fern", "lamp", "black-dragon", "owl"]]);

  const gone = S.removeDecor(Y - 1, "l1");
  S.restoreDecor(gone);
  eq("years: undo puts it back on the year it came from", [kinds(Y), kinds(Y - 1)], [[], ["fern", "lamp", "black-dragon", "owl"]]);

  const before = copy(S.state.shelves);
  S.load();
  eq("years: saved and loaded as they were", copy(S.state.shelves), before);
  eq("years: the version before this one would find this year's", [JSON.parse(mem["shelved.v1"]).look, JSON.parse(mem["shelved.v1"]).decor], ["navy", []]);
  check("years: dress one you've not opened, and the rest keep what they had", (() => {
    mem["shelved.v1"] = JSON.stringify(old); S.load();
    S.setLook(Y, "navy");
    return S.years().filter((y) => y !== Y).every((y) => S.bookcase(y).look === "marble");
  })());

  const next = S.normalize(copy(S.snapshot()), (Y + 1) + "-01-01");
  eq("years: a new year starts as the last one was left", next.shelves[Y + 1], S.bookcase(Y));
  check("years: as a copy, not the same one", next.shelves[Y + 1] !== next.shelves[Y] && next.shelves[Y + 1].decor !== next.shelves[Y].decor);
  S.add({ title: "Found in the attic", finished: (Y - 9) + "-02-02" });
  eq("years: a year before all the others gets one too", S.bookcase(Y - 9).look, "marble");
  S.setStorage(storage);
  eq("years: nonsense is ignored", Object.keys(S.normalize({ books: [], shelves: { soon: {}, [Y]: "x", [Y - 1]: { look: "plaid", decor: 7 } } }, NOW).shelves).map(Number).filter((y) => !(y > 2000)), []);
}

/* ------------------------------------------------- books around decor */
{
  const { SV } = fresh();
  const S = SV.store;
  const W = (n, w = 20) => Array.from({ length: n }, () => w);
  const span = (L, i, w) => [L.items[i].x, L.items[i].x + w];
  const clear = (L, widths, key, row, x, w) => L.items.every((it, i) => it.row !== row || it.x + widths[i] <= x - S.DECOR_PAD || it.x >= x + w + S.DECOR_PAD);

  const plain = S.layout(W(10), 200, { gap: 1 });
  eq("layout: no decorations, books fill left to right", plain.items.map((i) => i.row), [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);

  const locked = [{ key: "lamp", row: 0, x: 60, w: 40 }];
  const L = S.layout(W(10), 200, { gap: 1, locked });
  eq("layout: a locked decoration stays put", L.decor.lamp, { row: 0, x: 60 });
  check("layout: books step around it", clear(L, W(10), "lamp", 0, 60, 40), L.items);
  check("layout: and carry on past it", L.items.some((it) => it.row === 0 && it.x > 100));
  const more = S.layout(W(30), 200, { gap: 1, locked });
  eq("layout: adding books doesn't move a locked decoration", more.decor.lamp, { row: 0, x: 60 });
  check("layout: …they fill in around it", clear(more, W(30), "lamp", 0, 60, 40));

  const deep = S.layout(W(3), 200, { gap: 1, locked: [{ key: "owl", row: 4, x: 10, w: 30 }], minRows: 3 });
  eq("layout: a decoration on a lower shelf keeps that shelf", [deep.rows, deep.decor.owl.row], [5, 4]);

  const fl = S.layout(W(4), 200, { gap: 1, floating: [{ key: "fern", w: 50 }] });
  eq("layout: an unlocked decoration sits at the end of the last row of books", fl.decor.fern.row, 0);
  check("layout: …at the right-hand end", fl.decor.fern.x + 50 <= 200 && fl.decor.fern.x > 120, fl.decor.fern);
  const full = S.layout(W(9), 200, { gap: 1, floating: [{ key: "fern", w: 50 }] });
  check("layout: …or on the next shelf when there's no room", full.decor.fern.row === 1 || full.items.filter((i) => i.row === 0).length * 21 + 14 + 50 <= 200);
  const flMore = S.layout(W(12), 200, { gap: 1, floating: [{ key: "fern", w: 50 }] });
  check("layout: an unlocked one moves along as books are added", flMore.decor.fern.row > fl.decor.fern.row || flMore.decor.fern.x !== fl.decor.fern.x);

  const wide = S.layout([300], 200, {});
  eq("layout: a book wider than the shelf still goes somewhere", wide.items, [{ row: 0, x: 0 }]);
  const blocked = S.layout(W(2), 200, { locked: [{ key: "a", row: 0, x: 0, w: 196 }] });
  check("layout: a full shelf of decoration sends books to the next", blocked.items.every((i) => i.row === 1));

  eq("freeSpot: the spot you asked for, if it's clear", S.freeSpot([{ x: 100, w: 40 }], 300, 30, 20), 20);
  const fs = S.freeSpot([{ x: 100, w: 40 }], 300, 30, 110);
  check("freeSpot: otherwise the nearest clear spot", fs === 100 - 30 - S.DECOR_PAD || fs === 140 + S.DECOR_PAD, fs);
  eq("freeSpot: kept on the shelf", S.freeSpot([], 300, 30, 900), 270);
  eq("freeSpot: no room at all", S.freeSpot([{ x: 0, w: 290 }], 300, 30, 10), -1);
}

/* ------------------------------------------------------------ audiobooks */
{
  const { SV } = fresh();
  const S = SV.store, U = SV.util;
  const mk = (o) => S.normBook(Object.assign({ title: "T", id: "fixed" }, o));

  const ab = mk({ audio: true, minutes: 600 });
  eq("audiobook: kept", [ab.audio, ab.minutes], [true, 600]);
  eq("audiobook: only a real true", mk({ audio: "yes" }).audio, false);
  eq("audiobook: silly lengths dropped", [mk({ minutes: -5 }).minutes, mk({ minutes: 1e9 }).minutes, mk({ minutes: "x" }).minutes], [null, null, null]);
  eq("pagesEq: pages when known", S.pagesEq(mk({ audio: true, minutes: 600, pages: 300 })), 300);
  eq("pagesEq: else what the length comes to", S.pagesEq(ab), Math.round(10 * S.LISTEN_PPH));
  eq("pagesEq: else the default", S.pagesEq(mk({ audio: true })), S.DEFAULT_PAGES);
  check("audiobook: a longer listen is a thicker case", S.dims(mk({ audio: true, minutes: 1200 })).w > S.dims(mk({ audio: true, minutes: 200 })).w);
  check("audiobook: its own height, give or take the usual few percent", Math.abs(S.dims(ab).h - S.AUDIO.h * S.SCALE) <= S.AUDIO.h * S.SCALE * 0.026, S.dims(ab).h);

  eq("hm", [U.hm(2480), U.hm(45), U.hm(120), U.hm(0)], ["41h 20m", "45m", "2h", "0m"]);
  eq("hmLong", [U.hmLong(2480), U.hmLong(60), U.hmLong(1)], ["41 hours 20 minutes", "1 hour", "1 minute"]);

  [
    { title: "Read A", pages: 300, finished: "2026-01-05", rating: 4 },
    { title: "Read B", pages: 500, finished: "2026-03-05", rating: 5 },
    { title: "Read C", finished: "2026-03-20" },
    { title: "Heard A", audio: true, minutes: 600, pages: 350, finished: "2026-01-20", rating: 3 },
    { title: "Heard B", audio: true, minutes: 900, finished: "2026-03-10" },
    { title: "Heard C", audio: true, finished: "2026-04-10" }
  ].forEach((b) => S.add(b));
  const s = S.stats(2026, "2026-07-02");
  eq("stats: everything finished counts toward the year", s.count, 6);
  eq("stats: read and listened split", [s.read.count, s.listened.count], [3, 3]);
  eq("stats: pages read leave out audiobooks", s.pages, 800);
  eq("stats: the longest read isn't an audiobook", s.longest.title, "Read B");
  eq("stats: time listened", [s.listened.minutes, s.listened.timed, s.listened.avgMinutes], [1500, 2, 750]);
  eq("stats: longest listen", s.listened.longestListen.title, "Heard B");
  eq("stats: per-month split", [s.read.months[2].length, s.listened.months[2].length], [2, 1]);

  const c = S.compare(s);
  eq("compare: books", c.books, [3, 3]);
  eq("compare: pages — a print count, else an estimate from the length", c.pages, [800, 350 + Math.round(15 * S.LISTEN_PPH)]);
  eq("compare: which are estimates", [c.pagesEst, c.minutesEst], [[false, true], [true, false]]);
  eq("compare: minutes — reading time from pages", c.minutes, [Math.round(800 / S.READ_PPH * 60), 1500]);
  eq("compare: what's missing", c.missing, { pages: 1, minutes: 1 });
  eq("compare: month by month", c.months[2], { books: [2, 1], pages: [500, Math.round(15 * S.LISTEN_PPH)], minutes: [Math.round(500 / S.READ_PPH * 60), 900] });

  const onlyRead = S.compare(S.stats(2025, "2026-07-02"));
  eq("compare: an empty year is zeros", [onlyRead.books, onlyRead.pages, onlyRead.minutes], [[0, 0], [0, 0], [0, 0]]);
}

/* --------------------------------------------------- Goodreads audiobooks */
{
  const { SV } = fresh();
  const I = SV.importer;
  eq("isAudio", ["Audible Audio", "Audio CD", "MP3 CD", "Audiobook", "Hardcover", "Kindle Edition", "", undefined].map(I.isAudio),
    [true, true, true, true, false, false, false, false]);
  const head = "Title,Author,Binding,Number of Pages,Date Read,Exclusive Shelf,My Rating";
  const r = I.goodreads([head, '"Project Hail Mary",Andy Weir,Audible Audio,,2026/02/02,read,5', '"Dune",Frank Herbert,Paperback,600,2026/02/03,read,4'].join("\n"), []);
  eq("goodreads: an audiobook comes in as one", r.books.map((b) => [b.title, !!b.audio]), [["Project Hail Mary", true], ["Dune", false]]);
}

/* ------------------------------------------- the Reading Pass: what's in it */
{
  const { SV } = fresh();
  const S = SV.store, R = SV.rewards, D = SV.decor, T = SV.themes;

  eq("pass: a reward for every tier", R.PASS.length, R.TIERS);
  check("pass: every tier pays coins or an item", R.PASS.every((p) => (p.coins > 0) !== !!p.item));
  const passItems = R.PASS.filter((p) => p.item).map((p) => p.item);
  const chItems = R.CHALLENGES.map((c) => c.item);
  eq("pass: every prize exists, and can't be bought", passItems.concat(chItems).filter((id) => { const it = R.item(id); return !it || !it.excl || it.cost; }), []);
  check("pass: no prize is given twice", new Set(passItems.concat(chItems)).size === passItems.length + chItems.length);
  check("pass: the big tiers are themes", ["starlit", "wizard", "dragonkeep"].every((id) => passItems.includes(id) && R.item(id).theme));
  const earned = S.LOOKS.filter((l) => l.excl).map((l) => l.id).concat(D.ITEMS.filter((d) => d.excl).map((d) => d.id));
  eq("pass: everything earned-only has a way to earn it", earned.filter((id) => !R.where(id)), []);
  eq("rare decorations are all earned-only", D.ITEMS.filter((d) => d.group === "Rare" && !d.excl).map((d) => d.id), []);
  eq("where: a tier, or a challenge's level IV", [R.where("dragonkeep"), R.where("gramophone").challenge.id, R.where("walnut")], [{ tier: 30 }, "hours", null]);

  check("challenges: nine, with unique ids", R.CHALLENGES.length === 9 && new Set(R.CHALLENGES.map((c) => c.id)).size === 9);
  eq("challenges: four goals each, each harder", R.CHALLENGES.filter((c) => !(c.goals.length === 4 && c.goals.every((g, i) => i === 0 || g > c.goals[i - 1]))).map((c) => c.id), []);
  check("challenges: each says its goal in words", R.CHALLENGES.every((c) => c.goals.every((g) => typeof c.say(g) === "string" && c.say(g).length > 5)));
  eq("challenges: level rewards", [R.levelReward(R.challenge("books"), 1), R.levelReward(R.challenge("books"), 3), R.levelReward(R.challenge("books"), 4)],
    [{ coins: 50 }, { coins: 200 }, { item: "flying-books" }]);
  eq("label", [R.label({ tier: 4 }), R.label({ challenge: R.challenge("binge"), level: 2 })], ["Tier 4", "Binge Reader II"]);
  eq("past tier 30, every tier is coins", R.tierReward(31), { coins: R.BONUS_COINS });

  const shop = R.shop();
  check("shop: themes, finishes and decorations", shop.themes.length >= 5 && shop.finishes.length >= 5 && shop.decor.length >= 10, shop);
  eq("shop: everything has a price, and nothing earned-only is in it", shop.themes.concat(shop.finishes, shop.decor).filter((id) => { const it = R.item(id); return !(it.cost > 0) || it.excl; }), []);
  check("shop: something for every budget", shop.decor.some((id) => R.item(id).cost <= 150) && shop.themes.some((id) => R.item(id).cost >= 1000));

  const themes = S.LOOKS.filter((l) => l.theme);
  check("themes: at least ten", themes.length >= 10, themes.length);
  eq("themes: each has a topper, a tagline and something in the air", themes.filter((l) => !(T.has(l.id) && l.tag && T.fx(l.fx, 0).includes("<b"))).map((l) => l.id), []);
  eq("themes: toppers draw, with no ids to clash on the page", themes.filter((l) => { const s = T.topper(l.id); return !/^<svg[\s\S]*<\/svg>$/.test(s) || /\sid=/.test(s); }).map((l) => l.id), []);
  check("themes: a plain style has no topper, and nonsense is nothing", T.topper("walnut") === "" && T.topper("constructor") === "" && !T.has("constructor") && T.fx("constructor", 0) === "");
  check("themes: the same row's particles land in the same places", T.fx("snow", 2) === T.fx("snow", 2) && T.fx("snow", 2) !== T.fx("snow", 3));
  check("every style is in a listed group", S.LOOKS.every((l) => S.LOOK_GROUPS.includes(l.group)));
  check("every decoration is in a listed group, including the new ones", D.ITEMS.every((d) => D.GROUPS.includes(d.group)) && ["Dragons", "Wizardry", "Faerie", "Legends", "Rare"].every((g) => D.ITEMS.filter((d) => d.group === g).length >= 6));
  check("dragons: at least six", D.ITEMS.filter((d) => /dragon/.test(d.id)).length >= 6);
}

/* ---------------------------------------- the Reading Pass: coins & items */
{
  const { SV, mem, storage } = fresh();
  const S = SV.store, R = SV.rewards;
  const saved = () => JSON.parse(mem["shelved.v1"]);

  check("free things are yours from the start", S.usable("walnut") && S.usable("fern") && S.usable("red-dragon") && S.usable("owl-letter"));
  check("shop and earned things aren't, until you own them", !S.usable("rosethorn") && !S.usable("black-dragon") && !S.usable("dragonkeep") && !S.usable("phoenix"));
  check("built-in names are nothing you own or were given", !S.owns("constructor") && !SV.decor.get("constructor") && !S.isClaimed("constructor") && !S.isClaimed("__proto__"));
  check("setLook: a style you don't have is refused", !S.setLook(Y, "rosethorn") && S.bookcase(Y).look === "walnut");
  check("addDecor: a decoration you don't have is refused", S.addDecor(Y, { kind: "phoenix" }) === null);
  check("a brand-new user didn't exist before", !S.existed);

  eq("a season starts with tier 1's coins", R.sync("2026-03-01").map((g) => [g.key, g.coins]), [["2026:t:1", 100]]);
  eq("coins are saved", saved().coins, 100);
  eq("nothing is given twice", R.sync("2026-03-01"), []);

  eq("bookXP: 200, plus a point a page", R.bookXP({ pages: 300 }), 500);
  eq("bookXP: pages count up to 1,200", R.bookXP({ pages: 5000 }), 1400);
  eq("bookXP: an audiobook's length counts as pages", R.bookXP({ audio: true, minutes: 600 }), 200 + Math.round(10 * S.LISTEN_PPH));

  S.add({ title: "A", author: "One Author", pages: 300, finished: "2026-01-10", rating: 4 });
  S.add({ title: "B", author: "Two Author", audio: true, minutes: 600, finished: "2026-02-03", rating: 5 });
  const c = S.add({ title: "C", author: "Three Author", pages: 450, finished: "2026-02-20" });
  const s = R.season(2026);
  const lv = {};
  s.challenges.forEach((x) => { lv[x.c.id] = [x.value, x.level]; });
  eq("challenges: measured from the year's books", lv, {
    books: [3, 1], pages: [750, 0], hours: [10, 1], months: [2, 0], long: [450, 1], authors: [3, 1], both: [1, 1], rated: [2, 0], binge: [2, 1]
  });
  const xp = 500 + (200 + Math.round(10 * S.LISTEN_PPH)) + 650 + 6 * 150;
  eq("season: XP from books and challenge levels", [s.xp, s.tier, s.into], [xp, Math.floor(xp / 1000) + 1, xp % 1000]);
  eq("season: the next goal", s.challenges.find((x) => x.c.id === "books").goal, 12);

  const got = R.sync("2026-03-01");
  eq("sync: tiers then challenge levels", got.map((g) => g.key), ["2026:t:2", "2026:t:3", "2026:c:books:1", "2026:c:hours:1", "2026:c:long:1", "2026:c:authors:1", "2026:c:both:1", "2026:c:binge:1"]);
  eq("sync: tier 3 is an item", got[1].item, "emerald-dragon");
  check("sync: the item is yours, and saved", S.owns("emerald-dragon") && S.usable("emerald-dragon") && saved().owned["emerald-dragon"] === 1);
  eq("sync: coins add up", S.state.coins, 100 + 50 + 6 * 50);
  check("sync: what was given is remembered", saved().claimed["2026:c:binge:1"] === 1 && S.isClaimed("2026:t:3"));
  check("an earned decoration can go on the shelf", S.addDecor(Y, { kind: "emerald-dragon" }) !== null);

  S.remove(c.id);
  eq("deleting a book takes nothing back", [R.sync("2026-03-01"), S.state.coins, S.owns("emerald-dragon")], [[], 450, true]);

  /* Another season: a prize you already have comes as coins. */
  for (let i = 0; i < 3; i++) S.add({ title: "Long " + i, author: "Same Person", pages: 1200, finished: "2025-05-0" + (i + 1) });
  const old = R.sync("2025-06-01");
  const t3 = old.find((g) => g.key === "2025:t:3");
  eq("a prize you already own pays coins instead", [t3.item, t3.dupe, t3.coins], [null, "emerald-dragon", R.dupeCoins("emerald-dragon")]);
  eq("dupe coins: decoration, finish, theme", [R.dupeCoins("phoenix"), R.dupeCoins("opal"), R.dupeCoins("starlit")], [250, 400, 600]);
  const long4 = old.find((g) => g.key === "2025:c:long:4");
  check("level IV pays its rare decoration", long4 && long4.item === "treasure-hoard" && S.owns("treasure-hoard"));
  check("seasons are kept apart", old.every((g) => g.key.startsWith("2025:")) && R.season(2025).books === 3);

  /* The shop. */
  const before = S.state.coins;
  eq("buy: not enough coins", S.buy("rosethorn"), before >= 1200 ? "ok" : "short");
  const coins0 = S.state.coins;
  eq("buy: a decoration", S.buy("black-dragon"), "ok");
  eq("buy: it costs what it says", coins0 - S.state.coins, SV.decor.get("black-dragon").cost);
  check("buy: it's yours, and saved", S.usable("black-dragon") && saved().owned["black-dragon"] === 1 && saved().coins === S.state.coins);
  eq("buy: twice", S.buy("black-dragon"), "owned");
  eq("buy: earned-only, free, or unknown things aren't for sale", [S.buy("phoenix"), S.buy("dragonkeep"), S.buy("walnut"), S.buy("fern"), S.buy("nope"), S.buy("constructor")], ["no", "no", "no", "no", "no", "no"]);
  S.addCoins(-1e9);
  eq("coins never go below zero", S.state.coins, 0);
  eq("buy: with no coins", S.buy("pearl"), "short");
  S.addCoins(1e9);
  eq("coins are capped", S.state.coins, 9999999);

  /* Loading a save. */
  const n = S.normalize({ books: [], coins: "12.6", owned: { rosethorn: 1, "Bad Key!": 1, phoenix: 0 }, claimed: { "2026:t:1": 1, ["x".repeat(41)]: 1 }, seen: "2026-12-reading-pass",
    look: "rosethorn", decor: [{ kind: "phoenix" }, { kind: "rosethorn" }, { kind: "fern" }] });
  eq("normalize: coins, owned, claimed, seen", [n.coins, n.owned, n.claimed, n.seen], [13, { rosethorn: 1 }, { "2026:t:1": 1 }, "2026-12-reading-pass"]);
  eq("normalize: a style you own is kept", n.shelves[Y].look, "rosethorn");
  eq("normalize: a decoration you don't own is dropped", n.shelves[Y].decor.map((d) => d.kind), ["rosethorn", "fern"]);
  eq("normalize: nonsense", ["coins", "owned", "claimed", "seen"].map((k) => S.normalize({ books: [], coins: -4, owned: ["a"], claimed: "x", seen: "<b>" })[k]), [0, {}, {}, ""]);
  eq("normalize: a style you don't own falls back to walnut", S.normalize({ books: [], look: "dragonkeep" }).shelves[Y].look, "walnut");
  eq("normalize: an older save has none of it", ["coins", "owned", "claimed", "seen"].map((k) => S.normalize({ books: [] })[k]), [0, {}, {}, ""]);

  const I = SV.importer;
  const oldBackup = I.readBackup(JSON.stringify({ app: "shelved", state: { books: [] } }));
  const newBackup = I.readBackup(JSON.stringify({ app: "shelved", state: { books: [], coins: 40, owned: { opal: 1 } } }));
  eq("a backup from before the Reading Pass says so, so restoring it keeps your coins", [oldBackup.hasRewards, newBackup.hasRewards, newBackup.state.coins, newBackup.state.owned], [false, true, 40, { opal: 1 }]);

  storage.setItem("shelved.v1", JSON.stringify({ v: 1, books: [] }));
  S.load();
  check("a save from before the update existed", S.existed);
  S.setSeen("2026-12-reading-pass");
  eq("setSeen is saved", saved().seen, "2026-12-reading-pass");
}

/* ------------------------------------------------------------------- TBR */
{
  const { SV, storage } = fresh();
  const S = SV.store;
  const saved = () => JSON.parse(storage.getItem(S.KEY));

  eq("tbr: a new save has an empty TBR", S.state.tbr, []);
  const a = S.addTbr({ title: "Piranesi", author: "Susanna Clarke", pages: 272, coverId: 101, coverSrc: "https://example.com/c.jpg" });
  const b = S.addTbr({ title: "The Hobbit", author: "J.R.R. Tolkien" });
  const c = S.addTbr({ title: "Dune", author: "Frank Herbert", coverSrc: "http://insecure.example/c.jpg", pages: -3 });
  eq("tbr: added to the bottom, in order", S.state.tbr.map((t) => t.title), ["Piranesi", "The Hobbit", "Dune"]);
  eq("tbr: fields kept, junk dropped", [a.pages, a.coverId, a.coverSrc, c.coverSrc, c.pages, a.cover], [272, 101, "https://example.com/c.jpg", "", null, false]);
  eq("tbr: it's saved", saved().tbr.map((t) => t.title), ["Piranesi", "The Hobbit", "Dune"]);
  check("tbr: a book needs a title", S.addTbr({ title: "  " }) === null);
  check("tbr: the books on it aren't on the shelf", S.state.books.length === 0);

  S.moveTbr(c.id, 0);
  eq("tbr: move one to up next", S.state.tbr.map((t) => t.title), ["Dune", "Piranesi", "The Hobbit"]);
  const gone = S.removeTbr(a.id);
  eq("tbr: remove says what and where", [gone.item.title, gone.at, S.state.tbr.length], ["Piranesi", 1, 2]);
  S.restoreTbr(gone);
  eq("tbr: undo puts it back where it was", S.state.tbr.map((t) => t.title), ["Dune", "Piranesi", "The Hobbit"]);
  check("tbr: restoring twice doesn't duplicate", S.restoreTbr(gone) === null && S.state.tbr.length === 3);
  S.updateTbr(b.id, { cover: true, coverTried: true, id: "hijack", added: 1 });
  const nb = S.getTbr(b.id);
  check("tbr: update keeps its id and when it was added", nb && nb.cover && nb.coverTried && nb.added === b.added && !S.getTbr("hijack"));

  check("tbr: find by title and author, ignoring case and subtitles", S.findTbr("piranesi: a novel", "SUSANNA CLARKE") && S.findTbr("Piranesi", "")
    && !S.findTbr("Piranesi", "Someone Else") && !S.findTbr("Pira", "Susanna Clarke"));

  const book = S.add({ title: "On the shelf", finished: "2026-03-01" });
  const clash = S.addTbr({ id: book.id, title: "Same id" });
  check("tbr: never shares an id with a shelf book (they'd share a cover)", clash.id !== book.id);

  const n = S.normalize({ books: [], tbr: [{ title: "Ok", id: "x" }, { title: "" }, "junk", null, { title: "Dup", id: "x" }] });
  eq("tbr: normalize keeps good entries and makes ids unique", [n.tbr.length, n.tbr[0].id === n.tbr[1].id], [2, false]);
  eq("tbr: an older save has none", S.normalize({ books: [] }).tbr, []);
  const many = S.normalize({ books: [], tbr: Array.from({ length: S.MAX_TBR + 20 }, (_, i) => ({ title: "B" + i })) });
  eq("tbr: at most MAX_TBR", many.tbr.length, S.MAX_TBR);

  const I = SV.importer;
  eq("tbr: a backup says whether it has a TBR", [
    I.readBackup(JSON.stringify({ app: "shelved", state: { books: [] } })).hasTbr,
    I.readBackup(JSON.stringify({ app: "shelved", state: { books: [], tbr: [{ title: "X" }] } })).hasTbr
  ], [false, true]);

  const head = "Title,Author,ISBN13,Number of Pages,Date Read,Date Added,Exclusive Shelf,My Rating,Binding";
  const r = I.goodreads([head,
    '"Wanted Later",Author B,,320,,2025/06/01,to-read,0,Paperback',
    '"Wanted First",Author A,"=""9780000000001""",,,2024/01/15,to-read,0,Hardcover',
    '"Piranesi",Susanna Clarke,,,,2025/01/01,to-read,0,Hardcover',
    '"Read One",Someone,,200,2026/02/02,2026/01/01,read,4,Paperback',
    '"Reading Now",Someone,,200,,2026/01/01,currently-reading,0,Paperback'
  ].join("\n"), [], S.state.tbr);
  eq("goodreads: want-to-read goes on the TBR, oldest first, minus what's on it", r.tbr.map((t) => t.title), ["Wanted First", "Wanted Later"]);
  eq("goodreads: TBR counts and fields", [r.tbrDupes, r.unread, r.books.length, r.tbr[0].isbn, r.tbr[1].pages], [1, 1, 1, "9780000000001", 320]);
}

/* ---------------------------------------------------------- the same book */
{
  const { SV } = fresh();
  const S = SV.store, I = SV.importer, L = SV.lookup;
  const same = (a, b) => S.sameBook({ title: a[0], author: a[1] }, { title: b[0], author: b[1] });
  check("same book: with or without its subtitle, series, accents or case", same(["The Women: A Novel", "Kristin Hannah"], ["the women", "KRISTIN HANNAH"]) &&
    same(["Dune (Dune, #1)", "Frank Herbert"], ["Dune", "Frank Herbert"]) && same(["Les Misérables", "Victor Hugo"], ["Les Miserables", ""]));
  check("same book: not two in a series that start alike", !same(["Skyfall: Embers", "Ann Other"], ["Skyfall: Ashes", "Ann Other"]));
  check("same book: in any alphabet", !same(["Мастер и Маргарита", "Михаил Булгаков"], ["Идиот", "Фёдор Достоевский"]) && !same(["雪国", "川端康成"], ["こころ", "夏目漱石"]) &&
    same(["Идиот", "Фёдор Достоевский"], ["ИДИОТ", "Федор Достоевский"]) && !same(["!!!", ""], ["???", ""]));

  const r = (title, author, id) => ({ title, subtitle: "", author, coverId: id, pages: null, coverSrc: "" });
  eq("search: every book of a series is listed", L.merge("skyfall", [r("Skyfall: Embers", "Ann Other", 1), r("Skyfall: Ashes", "Ann Other", 2), r("Skyfall", "Ann Other", 3)], []).length >= 2, true);
  eq("search: and every book in another alphabet", L.merge("Булгаков", [r("Мастер и Маргарита", "Булгаков", 1), r("Белая гвардия", "Булгаков", 2)], []).length, 2);
  eq("search: a book both catalogues have is listed once", L.merge("the women", [r("The Women", "Kristin Hannah", null)], [Object.assign(r("The Women: A Novel", "Kristin Hannah", null), { coverSrc: "https://x/y.jpg", thumb: "t" })]).map((x) => x.coverSrc), ["https://x/y.jpg"]);

  const Y = SV.util.yearOf(SV.util.today()), head = "Title,Author,Date Read,Exclusive Shelf";
  const g = I.goodreads([head, "Skyfall: Embers,Ann Other,2020/01/01,read", "Skyfall: Ashes,Ann Other,2020/01/01,read", "Skyfall: Embers (Skyfall #1),Ann Other,2020/01/01,read",
    "Typo,X,0202/03/04,read", "Not yet,X," + (Y + 30) + "/03/04,read"].join("\n"), []);
  eq("goodreads: a series logged on one day all comes in, each once", [g.books.map((b) => b.title), g.dupes], [["Skyfall: Embers", "Skyfall: Ashes"], 1]);
  eq("goodreads: a year there's no shelf for is left out, and counted", g.undated, 2);
}

/* ------------------------------------------------- saving, and not saving */
{
  const { SV, storage } = fresh();
  const S = SV.store, Y = SV.util.yearOf(SV.util.today());
  let told = 0, writes = 0;
  const real = storage.setItem;
  S.onSaveFail(() => told++);
  storage.setItem = () => { throw new Error("full"); };
  check("save: says when it couldn't", S.save() === false && told === 1);
  storage.setItem = (k, v) => { writes++; real(k, v); };
  S.batch(() => { for (let i = 0; i < 50; i++) S.add({ title: "B" + i, finished: Y + "-01-01" }); });
  eq("save: many changes at once are one write, with all of them in it", [writes, JSON.parse(storage.getItem(S.KEY)).books.length], [1, 50]);
  try { S.batch(() => { throw new Error("x"); }); } catch { /* expected */ }
  writes = 0;
  S.setGoal(Y, 5);
  check("save: and goes back to normal, even after one goes wrong", writes === 1);

  for (let i = 0; i < 20; i++) S.addDecor(Y, { kind: "fern", locked: true, row: i % 4, x: i / 20 });
  S.add({ title: "Typo", finished: "0202-03-04" });
  S.setLook(Y, "navy");
  check("years: a book finished in 0202 doesn't make 1,800 bookcases", Object.keys(S.state.shelves).length < 10, Object.keys(S.state.shelves).length);
  eq("years: nor does a save that has them keep them", Object.keys(S.normalize({ books: [], shelves: { "0300": { look: "navy" }, [Y]: { look: "navy" } } }).shelves).includes("0300"), false);

  /* Two locked decorations that overlap (a narrower screen than they were
     placed on) mustn't hide one from the unlocked ones. */
  const L = S.layout([], 346, { locked: [{ key: "a", row: 0, x: 169, w: 109 }, { key: "b", row: 0, x: 175, w: 20 }], floating: [{ key: "f", w: 113 }] });
  check("layout: an unlocked decoration keeps clear of both", L.decor.f.row !== 0 || L.decor.f.x + 113 <= 169 || L.decor.f.x >= 278, L.decor);
}

/* -------------------------------------------------------------- cover out */
{
  const { SV } = fresh();
  const S = SV.store;
  const pb = S.add({ title: "Spine", format: "paperback", pages: 300, finished: "2026-02-01" });
  const fo = S.add({ title: "Face", format: "hardcover", pages: 300, finished: "2026-02-01", faceOut: true });
  const au = S.add({ title: "Heard", audio: true, minutes: 600, finished: "2026-02-01", faceOut: true });
  eq("face out: only true means true", [pb.faceOut, fo.faceOut, S.normBook({ title: "x", faceOut: "yes" }).faceOut], [false, true, false]);
  eq("face out: a spine-out book takes its spine's width", S.shelfDims(pb), S.dims(pb));
  const d = S.shelfDims(fo);
  eq("face out: as tall as the book, as wide as its cover", [d.h, d.w, !!d.face], [S.dims(fo).h, Math.round(S.dims(fo).h * S.COVER_RATIO.hardcover), true]);
  eq("face out: an audiobook's cover is nearly square", S.shelfDims(au).w, Math.round(S.dims(au).h * S.COVER_RATIO.audio));
  check("face out: wider than its spine, so it takes more of the shelf", d.w > S.dims(fo).w);
  S.update(fo.id, { faceOut: false });
  check("face out: turned back", S.get(fo.id).faceOut === false);
}

/* -------------------------------------------- enchanted decorations, taps */
{
  const { SV } = fresh();
  const D = SV.decor, R = SV.react;
  const ench = D.ITEMS.filter((d) => d.group === "Enchanted");
  check("enchanted: a dozen or more", ench.length >= 12, ench.length);
  check("enchanted: listed first in the catalogue", D.GROUPS[0] === "Enchanted");
  eq("enchanted: each one moves", ench.filter((d) => !/class="(m |e-|a-|flame|mm-|hw-|rk-)/.test(d.art)).map((d) => d.id), []);
  /* Every creature is a puppet: several joints, not one piece that bobs. */
  const joints = (d) => (d.art.match(/class="m m-/g) || []).length;
  const alive = D.ITEMS.filter((d) => d.group === "Dragons" && d.id !== "dragon-egg" || d.group === "Animals" || ["bunny", "pegasus", "owl-letter", "phoenix", "winged-ball", "storm-dragon", "golden-hatchling", "star-whale", "ghost"].includes(d.id));
  check("creatures: dragons, animals and the rest", alive.length > 40, alive.length);
  eq("creatures: each has several moving parts", alive.filter((d) => joints(d) < 4).map((d) => d.id + " " + joints(d)), []);
  eq("creatures: each of them blinks, unless it's asleep or has no eyelids", alive.filter((d) => !/m-(blink|doze)"/.test(d.art)).map((d) => d.id).sort(), ["aquarium", "bone-dragon", "fishbowl", "sleeping-cat", "sleeping-dragon"]);
  const css = readFileSync(join(ROOT, "style.css"), "utf8");
  const kindsUsed = new Set(D.ITEMS.flatMap((d) => [...d.art.matchAll(/class="m (m-[a-z]+)/g)].map((m) => m[1])));
  eq("creatures: every kind of movement is in style.css", [...kindsUsed].filter((k) => !css.includes("." + k + " {") || !css.includes("@keyframes " + k + " {")), []);
  eq("creatures: every joint says how far, how long and where from", D.ITEMS.filter((d) => [...d.art.matchAll(/class="m m-[^"]*" style="([^"]*)"/g)].some((m) => !/^transform-origin:-?[\d.]+px -?[\d.]+px;--a:-?[\d.]+(deg|px)?;--t:[\d.]+s;--d:-?[\d.]+s(;|$)/.test(m[1]))).map((d) => d.id), []);
  eq("creatures: nothing in a drawing has an id", D.ITEMS.filter((d) => /\sid="/.test(d.art)).map((d) => d.id), []);
  eq("creatures: drawn the same every time", fresh().SV.decor.ITEMS.filter((d, i) => d.art !== D.ITEMS[i].art).map((d) => d.id), []);
  check("creatures: the three hatchlings in one move together", (() => {
    const times = [...D.get("golden-hatchling").art.matchAll(/--t:([\d.]+)s;--d:(-?[\d.]+)s/g)].map((m) => m[0]), n = times.length / 3;
    return n > 5 && times.every((t, i) => t === times[i % n]);
  })());
  check("enchanted: some free, so everyone gets a few", ench.filter((d) => !d.cost && !d.excl).length >= 3);
  for (const id of ["puppy", "hamster", "aquarium", "baby-dragon"]) check("new decoration: " + id, !!D.get(id));
  eq("enchanted: balanced tags", D.ITEMS.filter((d) => (d.art.match(/<g[\s>]/g) || []).length !== (d.art.match(/<\/g>/g) || []).length).map((d) => d.id), []);

  const kinds = Object.keys(R.TABLE);
  eq("react: only decorations that exist", kinds.filter((k) => !D.get(k)), []);
  eq("react: each says what it does", kinds.filter((k) => !(R.does(k) && R.does(k).length < 40)), []);
  eq("react: each does something", kinds.filter((k) => { const r = R.TABLE[k]; return !(r.big || r.fx || r.move || r.say); }), []);
  eq("react: every effect exists", kinds.filter((k) => R.TABLE[k].fx && !R.FX[R.TABLE[k].fx]), []);
  eq("react: every full-screen effect exists", kinds.filter((k) => R.TABLE[k].big && !SV.spectacle.has(R.TABLE[k].big)), []);
  eq("react: and none goes unused", Object.keys(SV.spectacle.EFFECTS).filter((e) => !kinds.some((k) => R.TABLE[k].big === e)), []);
  eq("react: full-screen effects last a few seconds, no more", Object.entries(SV.spectacle.EFFECTS).filter(([, e]) => !(e.dur >= 2000 && e.dur <= 5000 && typeof e.make === "function")).map(([n]) => n), []);
  eq("react: a part that flies off is there in the drawing", kinds.filter((k) => R.TABLE[k].part && !D.get(k).art.includes('class="' + R.TABLE[k].part + '"')), []);
  eq("react: effects start on the drawing", kinds.filter((k) => {
    const r = R.TABLE[k], d = D.get(k);
    return (r.fx || r.big) && !(r.at && r.at[0] >= -10 && r.at[0] <= d.w + 10 && r.at[1] >= -10 && r.at[1] <= d.h + 10);
  }), []);
  eq("react: effects draw, with no ids", Object.keys(R.FX).filter((f) => { const s = R.FX[f]({ colors: null }); return typeof s !== "string" || !s || /\sid=/.test(s); }), []);
  check("react: dragons breathe fire, cats meow", R.TABLE["red-dragon"].big === "inferno" && R.TABLE["black-cat"].say === "Meow!");

  /* Dragons: a lot of them, each its own. */
  const dragons = D.ITEMS.filter((d) => /-dragon$/.test(d.id));
  const all = D.ITEMS.filter((d) => d.group === "Dragons" || dragons.includes(d));
  check("dragons: two dozen or more", dragons.length >= 24, dragons.length);
  eq("dragons: each one reacts", dragons.filter((d) => !R.has(d.id)).map((d) => d.id), []);
  check("dragons: names of their own", new Set(all.map((d) => d.name)).size === all.length);
  check("dragons: each says it does something different", new Set(dragons.map((d) => R.does(d.id))).size === dragons.length);
  const same = {};
  dragons.forEach((d) => { const r = R.TABLE[d.id], k = [r.big, r.fx, r.front].join(); (same[k] = same[k] || []).push(d.id); });
  eq("dragons: no two react the same way", Object.values(same).filter((l) => l.length > 1), []);
  eq("decorations: no two share a drawing", D.ITEMS.filter((d, i) => D.ITEMS.findIndex((o) => o.art === d.art) !== i).map((d) => d.id), []);
  eq("decorations: ids are unique", D.ITEMS.filter((d, i) => D.ITEMS.findIndex((o) => o.id === d.id) !== i).map((d) => d.id), []);
  check("react: not everything reacts (a lamp still starts decorating)", !R.has("lamp") && !R.has("fern") && !R.has("constructor"));
  check("react: plenty of creatures do", ["sleeping-cat", "owl", "dinosaur", "duck", "teddy", "fishbowl", "elephant", "bunny", "pegasus", "navy-dragon", "storm-dragon", "phoenix"].every((k) => R.has(k)));
}

/* ----------------------------------------------------------- what's new */
{
  const { SV } = fresh();
  const ctx = { console };
  vm.createContext(ctx);
  ctx.SV = SV;
  vm.runInContext(readFileSync(join(ROOT, "js", "news.js"), "utf8"), ctx, { filename: "news.js" });
  const N = ctx.SV.news, U = SV.util;
  const ids = N.RELEASES.map((r) => r.id);
  check("news: at least one release, newest first", ids.length >= 1 && N.latest() === N.RELEASES[0]);
  check("news: ids are unique, and ones the save keeps", new Set(ids).size === ids.length && ids.every((id) => /^[a-z0-9-]{1,40}$/.test(id)));
  eq("news: each item has an icon, a title and a little text", N.RELEASES.flatMap((r) => r.items).filter((it) => !(U.icon(it.icon).length > U.icon("no-such-icon").length && it.title && it.text && it.text.length < 200)).map((it) => it.title), []);
  check("news: a short list, not an essay", N.RELEASES.every((r) => r.items.length >= 1 && r.items.length <= 6));
}

/* ------------------------------------------------- the files that ship */
{
  const read = (f) => readFileSync(join(ROOT, f), "utf8");
  const html = read("index.html"), sw = read("sw.js"), build = read("scripts/build-www.mjs");
  const shell = [...sw.slice(0, sw.indexOf("];")).matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]);
  const used = [...html.matchAll(/(?:src|href)="((?!https?:|#)[^"]+)"/g)].map((m) => m[1]);
  /* One missing file and a phone can't install the update at all. */
  eq("sw: every file it saves exists", shell.filter((f) => !existsSync(join(ROOT, f))), []);
  eq("sw: every file the page uses works offline", used.filter((f) => !shell.includes(f)), []);
  eq("the page loads nothing from anywhere else", [...html.matchAll(/<(?:script|link)[^>]+https?:/g)].map((m) => m[0]), []);
  eq("fonts: every file is there", [...read("fonts/fonts.css").matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]).filter((f) => !existsSync(join(ROOT, "fonts", f))), []);
  eq("App Store app: every file the page uses is packed", used.filter((f) => !build.includes('"' + f.split("/")[0] + '"')), []);
  check("App Store app: Capacitor's script can go in first", html.includes('<script src="js/util.js"></script>'));
  /* Breeds other people's books made up. */
  const { SV } = fresh();
  eq("names: no dragon is one of another series' breeds", SV.decor.ITEMS.filter((d) => /(dagger|sword|club|scorpion|morningstar|feather|horn)tail|ridgeback|ironbelly|opaleye|vipertooth|night ?fury|zippleback/i.test(d.name)).map((d) => d.name), []);
}

/* ------------------------------------------------- the offline copy */
{
  /* A version is fetched whole or not at all: a phone that loses its signal
     partway mustn't be left with files from two. */
  const on = {}, kept = new Map([["./js/app.js", "old"]]), asked = [];
  const cache = { match: async (r) => kept.get(r.url.replace("https://x/", "./")), put: async (r, v) => { kept.set(r.url.replace("https://x/", "./"), v); } };
  vm.runInContext(readFileSync(join(ROOT, "sw.js"), "utf8"), vm.createContext({
    URL, Request: class {}, self: { location: { origin: "https://x" }, addEventListener: (t, f) => { on[t] = f; } },
    caches: { open: async () => cache }, fetch: async (r) => { asked.push(r.url); return { ok: true, clone: () => "new" }; }
  }));
  const get = (url) => new Promise((done) => on.fetch({ request: { method: "GET", url }, respondWith: (p) => p.then(done) }));
  eq("sw: a saved file is used as it is, and not swapped for a newer one", [await get("https://x/js/app.js"), asked, kept.get("./js/app.js")], ["old", [], "old"]);
  await get("https://x/fonts/oswald-cyrillic.woff2");
  eq("sw: something extra is fetched once, and kept", [asked.length, kept.get("./fonts/oswald-cyrillic.woff2")], [1, "new"]);
}

/* ----------------------------------------------------------- the name */
{
  const read = (f) => readFileSync(join(ROOT, f), "utf8");
  const man = JSON.parse(read("manifest.webmanifest")), html = read("index.html");
  check("name: the same everywhere it's installed from", man.name === "Shelf Esteem" && man.short_name === man.name &&
    html.includes("<title>" + man.name + "</title>") && html.includes('apple-mobile-web-app-title" content="' + man.name + '"'));
  /* Books, covers and backups are filed under the first name. Changing any of
     these would open the app on an empty shelf. */
  check("name: what's already saved is still found", read("js/store.js").includes('KEY = "shelved.v1"') &&
    read("js/images.js").includes('DB_NAME = "shelved"') && read("js/importer.js").includes('j.app !== "shelved"'));
}

/* ---------------------------------------------------------------- done */

for (const f of fails) console.log("  ✗ " + f);
console.log(`logic: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
