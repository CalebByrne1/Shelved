/* ==========================================================================
   lookup.js — finding books and their covers on Open Library and Apple Books.

   Both are free, need no key, and allow requests straight from a web page
   (CORS), covers included — which is what lets the app read a cover's
   colors. Google Books' keyless quota is zero, so it isn't used.

   Open Library has page counts (a spine's thickness) and ISBNs, so it
   answers first. Apple Books fills its gaps: self-published and
   Kindle-era books, brand-new ones Open Library hasn't catalogued, and
   misspelled names. A title search asks both and merges the answers; an
   ISBN goes to Open Library alone, since Apple's ISBN lookup has returned
   the wrong book. Apple asks for no more than about 20 searches a minute;
   when it refuses one, Open Library's results show on their own.

   Before putting this app in a store or charging for it: Apple's terms for
   this search allow its artwork only for promoting what it sells, next to a
   badge linking to the store. Showing Apple's covers on a shelf isn't that.
   So the App Store app doesn't ask Apple, and Open Library carries on
   alone. USE_APPLE = false turns it off on the web, too.

   Nothing here is cached by the service worker: covers are downloaded once,
   shrunk, and kept in IndexedDB with the book (images.js).
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  var USE_APPLE = !SV.native;

  var OL = "https://openlibrary.org";
  var COVERS = "https://covers.openlibrary.org";
  var FIELDS = "key,title,subtitle,author_name,cover_i,number_of_pages_median,first_publish_year,isbn";
  var APPLE = "https://itunes.apple.com/search?media=ebook&entity=ebook&limit=10&term=";
  var MAX_RESULTS = 20;

  function timeoutSignal(ms, outer) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, ms);
    if (outer) {
      if (outer.aborted) ctl.abort();
      else outer.addEventListener("abort", function () { ctl.abort(); });
    }
    ctl.signal.addEventListener("abort", function () { clearTimeout(t); });
    return ctl.signal;
  }

  function getJSON(url, signal) {
    return fetch(url, { signal: timeoutSignal(15000, signal) }).then(function (r) {
      if (!r.ok) throw new Error("Open Library answered " + r.status);
      return r.json();
    });
  }

  /* 13-digit English-language ISBNs first; they're likeliest to have a cover. */
  function pickIsbn(list) {
    if (!Array.isArray(list) || !list.length) return "";
    var best = list.filter(function (s) { return /^978[01]\d{9}$/.test(s); })[0];
    return best || list.filter(function (s) { return /^97[89]\d{10}$/.test(s); })[0] || list[0];
  }

  /* Only the first name: Open Library lists translators and illustrators as
     authors too ("Tara Westover & Orah Danḳner"), and sometimes the same
     author twice. A real co-author can be typed back in. */
  function toResult(d) {
    return {
      title: d.title || "",
      subtitle: d.subtitle || "",
      author: (d.author_name || [])[0] || "",
      year: d.first_publish_year || null,
      pages: d.number_of_pages_median || null,
      coverId: d.cover_i || null,
      coverSrc: "",
      thumb: d.cover_i ? coverUrl(d.cover_i, "M") : "",
      olKey: d.key || "",
      isbn: pickIsbn(d.isbn)
    };
  }

  /* An Apple Books ebook. Its artwork URL names its own size, so the same
     image comes small for the results and large for reading colors off. */
  function appleResult(d) {
    var art = String(d.artworkUrl100 || "");
    function sized(px) { return art.replace(/\/\d+x\d+bb\.(jpg|png)$/, "/" + px + "x" + px + "bb.jpg"); }
    return {
      title: d.trackName || "",
      subtitle: "",
      author: firstAuthor(d.artistName),
      year: /^\d{4}/.test(d.releaseDate || "") ? Number(d.releaseDate.slice(0, 4)) : null,
      pages: null,
      coverId: null,
      coverSrc: /^https:\/\//.test(art) ? sized(1000) : "",
      thumb: /^https:\/\//.test(art) ? sized(200) : "",
      olKey: "",
      isbn: ""
    };
  }

  function firstAuthor(s) { return String(s || "").split(/\s*(?:&|,| and )\s*/)[0].trim(); }

  function isIsbn(q) { return /^(97[89])?\d{9}[\dXx]$/.test(String(q).replace(/[\s-]/g, "")); }

  /* ------------------------------------------------ merging two answers */

  function words(s) { return SV.util.plain(s).split(" ").filter(Boolean); }

  /* One book whichever catalogue it came from: "The Women: A Novel" by
     Kristin Hannah is "The Women" by Kristin Hannah. */
  function keyOf(r) {
    var k = SV.util.titleKey(r.title);
    k.author = SV.util.plain(SV.util.surname(r.author));
    return k;
  }

  /* Summaries and study guides of a book crowd the real one in both
     catalogues; they go to the bottom of the list but aren't hidden. */
  var CRIB = /\b(summary|summaries|study guide|workbook for|analysis of)\b/i;

  /* How many of the words you typed start a word of the title or author.
     The last word counts while it's half typed: "hail mary we" finds Weir. */
  function score(r, typed) {
    var have = words(r.title + " " + r.subtitle + " " + r.author);
    var n = 0;
    typed.forEach(function (w) {
      if (have.some(function (h) { return h.indexOf(w) === 0; })) n++;
    });
    return CRIB.test(r.title) ? n - 100 : n;
  }

  /* Open Library's results, then Apple's, each book once — an Apple cover
     goes to an Open Library match that has none, and a copy with no author
     is dropped when the title's already listed — the closest matches to
     what was typed first, and otherwise in the order the catalogues gave. */
  function merge(q, ol, apple) {
    var keys = [], list = [];
    ol.concat(apple).forEach(function (r) {
      if (!r || !r.title) return;
      var k = keyOf(r), had = null, listed = false;
      keys.forEach(function (o, i) {
        if (!SV.util.sameTitle(o, k)) return;
        listed = true;
        if (!had && o.author === k.author) had = list[i];
      });
      if (!had && !r.author && listed) return;
      if (!had) { keys.push(k); list.push(r); return; }
      if (!had.coverId && !had.coverSrc && r.coverSrc) { had.coverSrc = r.coverSrc; had.thumb = r.thumb; }
      if (!had.pages && r.pages) had.pages = r.pages;
    });
    var typed = words(q).filter(function (w) { return w.length > 1; });
    return list
      .map(function (r, i) { return { r: r, i: i, s: score(r, typed) }; })
      .sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); })
      .slice(0, MAX_RESULTS)
      .map(function (x) { return x.r; });
  }

  /* A request that failed, held as a value so the other can still answer. */
  function settle(p) {
    return p.then(function (v) { return { ok: true, value: v }; }, function (e) { return { ok: false, error: e }; });
  }

  /* Title, author, or an ISBN typed or pasted with dashes. Fails only when
     neither catalogue answers. */
  function search(q, signal) {
    q = String(q || "").trim();
    if (!q) return Promise.resolve([]);
    var isbn = isIsbn(q) ? q.replace(/[\s-]/g, "") : "";
    var ol = getJSON(OL + "/search.json?" + (isbn ? "isbn=" + isbn : "q=" + encodeURIComponent(q)) +
      "&fields=" + FIELDS + "&limit=15", signal)
      .then(function (j) { return (j.docs || []).map(toResult); });
    var apple = !USE_APPLE || isbn || q.length < 3 ? Promise.resolve([])
      : getJSON(APPLE + encodeURIComponent(q), signal).then(function (j) {
        return (j.results || []).filter(function (d) { return d.kind === "ebook"; }).map(appleResult);
      });
    return Promise.all([settle(ol), settle(apple)]).then(function (r) {
      if (!r[0].ok && !r[1].ok) throw r[0].error;
      return merge(q, r[0].ok ? r[0].value : [], r[1].ok ? r[1].value : []);
    });
  }

  /* The best match for a known title and author — for imported books. */
  function match(title, author, signal) {
    var q = "title=" + encodeURIComponent(SV.util.spineTitle(title));
    if (author) q += "&author=" + encodeURIComponent(author.split(/\s*(?:&|,| and )\s*/)[0]);
    return getJSON(OL + "/search.json?" + q + "&fields=" + FIELDS + "&limit=3", signal)
      .then(function (j) {
        var docs = (j.docs || []).map(toResult);
        return docs.filter(function (d) { return d.coverId; })[0] || docs[0] || null;
      });
  }

  function coverUrl(id, size) { return COVERS + "/b/id/" + id + "-" + (size || "M") + ".jpg"; }
  function isbnCoverUrl(isbn, size) { return COVERS + "/b/isbn/" + isbn + "-" + (size || "M") + ".jpg?default=false"; }

  /* Download the large cover, shrink it to a sensible size for a phone, and
     hand back a JPEG Blob — or null if there's no cover to be had. */
  function fetchCover(info, signal) {
    var tries = [];
    if (info.coverId) tries.push(coverUrl(info.coverId, "L") + "?default=false");
    if (info.coverSrc && USE_APPLE) tries.push(info.coverSrc);
    if (info.isbn) tries.push(isbnCoverUrl(info.isbn, "L"));

    /* "No cover exists" resolves null; "couldn't reach the server" rejects,
       so a book imported offline gets looked up again later. */
    var offline = false;

    function next(i) {
      if (i >= tries.length) return offline ? Promise.reject(new Error("offline")) : Promise.resolve(null);
      return fetch(tries[i], { signal: timeoutSignal(20000, signal) })
        .then(function (r) {
          if (!r.ok) throw new Error("no cover");
          return r.blob();
        })
        .then(function (blob) {
          /* Open Library's "no cover" is a tiny placeholder. */
          if (blob.size < 1200) throw new Error("placeholder");
          return SV.palette.downscale(blob, 480, 760, 0.86);
        })
        .catch(function (e) {
          if (signal && signal.aborted) throw e;
          if (e && (e.name === "TypeError" || e.name === "AbortError")) offline = true;
          return next(i + 1);
        });
    }
    return next(0);
  }

  SV.lookup = {
    USE_APPLE: USE_APPLE,
    search: search, match: match, isIsbn: isIsbn,
    coverUrl: coverUrl, isbnCoverUrl: isbnCoverUrl, fetchCover: fetchCover,
    toResult: toResult, appleResult: appleResult, merge: merge
  };
})(typeof window !== "undefined" ? window : globalThis);
