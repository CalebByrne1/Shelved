/* ==========================================================================
   lookup.js — finding books and their covers on Open Library.

   Open Library is free, needs no key, and allows requests straight from a
   web page (CORS), covers included — which is what lets the app read a
   cover's colors. Google Books' keyless quota is zero, so it isn't used.

   Nothing here is cached by the service worker: covers are downloaded once,
   shrunk, and kept in IndexedDB with the book (images.js).
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  var OL = "https://openlibrary.org";
  var COVERS = "https://covers.openlibrary.org";
  var FIELDS = "key,title,subtitle,author_name,cover_i,number_of_pages_median,first_publish_year,isbn";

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
      olKey: d.key || "",
      isbn: pickIsbn(d.isbn)
    };
  }

  function isIsbn(q) { return /^(97[89])?\d{9}[\dXx]$/.test(String(q).replace(/[\s-]/g, "")); }

  /* Title, author, or an ISBN typed or pasted with dashes. */
  function search(q, signal) {
    q = String(q || "").trim();
    if (!q) return Promise.resolve([]);
    var param = isIsbn(q) ? "isbn=" + q.replace(/[\s-]/g, "") : "q=" + encodeURIComponent(q);
    return getJSON(OL + "/search.json?" + param + "&fields=" + FIELDS + "&limit=15", signal)
      .then(function (j) { return (j.docs || []).map(toResult).filter(function (r) { return r.title; }); });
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
    search: search, match: match, isIsbn: isIsbn,
    coverUrl: coverUrl, isbnCoverUrl: isbnCoverUrl, fetchCover: fetchCover,
    toResult: toResult
  };
})(typeof window !== "undefined" ? window : globalThis);
