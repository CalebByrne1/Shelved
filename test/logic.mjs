/* ==========================================================================
   test/logic.mjs — the rules, in Node, no browser.

     node test/logic.mjs

   Loads util, store, palette, lookup and importer into a bare context (they
   are plain scripts that hang off a global SV) and checks names, dates,
   sizes, packing, arranging, stats and pace, the save, reading colors off
   pixels, CSV and Goodreads parsing.
   ========================================================================== */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const ROOT = join(import.meta.dirname, "..");

function fresh(globals = {}) {
  const ctx = vm.createContext({ console, ...globals });
  for (const f of ["util", "store", "palette", "lookup", "importer"]) {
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
  check("backup: someone else's JSON is refused", /isn't a Shelved backup/.test(bad || ""));
  const ok = I.readBackup(JSON.stringify({ app: "shelved", state: { books: [{ title: "X" }], goals: { "2026": 5 } }, images: { "evil:1": "data:,x" } }));
  check("backup: parsed and normalized", ok.state.books[0].title === "X" && ok.state.goals["2026"] === 5);
  check("backup: unknown image keys ignored", Object.keys(ok.images).length === 0);
}

/* ---------------------------------------------------------------- done */

for (const f of fails) console.log("  ✗ " + f);
console.log(`logic: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
