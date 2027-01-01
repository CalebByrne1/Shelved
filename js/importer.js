/* ==========================================================================
   importer.js — getting books in and out.

     goodreads(csv)   books from a Goodreads library export
     backup()         the whole save plus every image, as one JSON file
     readBackup(json) checks a backup file and pulls it apart for restoring

   parseCSV and goodreads are plain functions, tested in Node.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util;

  /* RFC 4180: quoted fields, doubled quotes, newlines inside quotes, CRLF. */
  function parseCSV(text) {
    var rows = [], row = [], field = "", q = false;
    text = String(text || "").replace(/^﻿/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else q = false;
        } else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function toObjects(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = (r[i] || "").trim(); });
      return o;
    });
  }

  /* Goodreads writes ISBNs as ="0441013597" so spreadsheets keep the zeros. */
  function cleanIsbn(s) { return String(s || "").replace(/[^0-9Xx]/g, ""); }

  function formatOf(binding) {
    if (/hard|library binding/i.test(binding)) return "hardcover";
    if (/mass market|pocket/i.test(binding)) return "pocket";
    return "paperback";
  }

  /* "Audiobook", "Audible Audio", "Audio CD", "MP3 CD", "Audio Cassette". */
  function isAudio(binding) { return /audio|audible|mp3|cassette/i.test(binding || ""); }

  function grDate(s) {
    var m = /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/.exec(String(s || "").trim());
    if (!m) return null;
    var d = m[1] + "-" + (m[2].length < 2 ? "0" : "") + m[2] + "-" + (m[3].length < 2 ? "0" : "") + m[3];
    /* A year that hasn't come, or is centuries ago, is a typo, and the book
       would be on a shelf you can't get to. */
    if (!U.isDate(d)) return null;
    return U.yearOf(d) >= SV.store.MIN_YEAR && U.yearOf(d) <= U.yearOf(U.today()) ? d : null;
  }

  /* Books on the "read" shelf with a Date Read. Ones with no date can't be
     put in a year, so they're counted and left out. Anything already on
     your shelves (same title, same finish date) is skipped.

     Books on the "to-read" shelf go on your TBR (tbr), in the order you
     added them on Goodreads, skipping any already on it. */
  function goodreads(text, existing, existingTbr) {
    var rows = toObjects(parseCSV(text));
    if (!rows.length || !("Title" in rows[0]) || !("Exclusive Shelf" in rows[0])) {
      throw new Error("That doesn't look like a Goodreads export. It should be the file called goodreads_library_export.csv.");
    }
    /* What's been finished on each day, ready to compare. */
    var have = {};
    function had(b) {
      var k = U.titleKey(b.title), day = have[b.finished] || (have[b.finished] = []);
      if (day.some(function (x) { return U.sameTitle(x, k); })) return true;
      day.push(k);
      return false;
    }
    (existing || []).forEach(had);

    var out = [], undated = 0, dupes = 0, unread = 0, tbr = [], tbrDupes = 0;
    var onTbr = (existingTbr || []).map(SV.store.bookKey);
    var toRead = [];
    rows.forEach(function (r) {
      if (r["Exclusive Shelf"] === "to-read") { toRead.push(r); return; }
      if (r["Exclusive Shelf"] !== "read") { unread++; return; }
      var finished = grDate(r["Date Read"]);
      if (!finished) { undated++; return; }
      var b = {
        id: U.uid(),
        title: r.Title,
        author: r.Author || "",
        pages: Number(r["Number of Pages"]) || null,
        format: formatOf(r.Binding),
        audio: isAudio(r.Binding),
        finished: finished,
        rating: Number(r["My Rating"]) || 0,
        notes: r["Private Notes"] || "",
        isbn: cleanIsbn(r.ISBN13) || cleanIsbn(r.ISBN),
        added: Date.now() + out.length
      };
      if (!b.title) return;
      if (had(b)) { dupes++; return; }
      out.push(b);
    });
    /* Oldest first, so the one you've wanted longest is up next. */
    toRead.sort(function (a, b) { return String(a["Date Added"] || "").localeCompare(String(b["Date Added"] || "")); });
    toRead.forEach(function (r) {
      var t = {
        id: U.uid(),
        title: r.Title,
        author: r.Author || "",
        pages: Number(r["Number of Pages"]) || null,
        isbn: cleanIsbn(r.ISBN13) || cleanIsbn(r.ISBN),
        added: Date.now() + tbr.length
      };
      if (!t.title) return;
      var k = SV.store.bookKey(t);
      if (onTbr.some(function (x) { return SV.store.sameKey(x, k); })) { tbrDupes++; return; }
      onTbr.push(k);
      tbr.push(t);
    });
    return { books: out, tbr: tbr, undated: undated, dupes: dupes, unread: unread, tbrDupes: tbrDupes };
  }

  /* ----------------------------------------------------------- backups */

  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }

  function dataURLToBlob(url) {
    var m = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(url || "");
    if (!m) return null;
    var bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: m[1] || "image/jpeg" });
  }

  /* Everything: the save, and every cover and spine photo for a book that's
     still on a shelf or on your TBR. */
  function backup() {
    var state = SV.store.state;
    var wanted = [];
    state.books.forEach(function (b) {
      if (b.cover) wanted.push(SV.images.coverKey(b.id));
      if (b.spinePhoto) wanted.push(SV.images.spineKey(b.id));
    });
    (state.tbr || []).forEach(function (t) {
      if (t.cover) wanted.push(SV.images.coverKey(t.id));
    });
    var images = {};
    return wanted.reduce(function (p, k) {
      return p.then(function () {
        return SV.images.get(k).then(function (blob) {
          if (!blob) return;
          return blobToDataURL(blob).then(function (d) { images[k] = d; });
        });
      });
    }, Promise.resolve()).then(function () {
      return JSON.stringify({
        app: "shelved",   /* the app's first name: old backups say it, so new ones do too */
        kind: "backup",
        version: 1,
        exported: new Date().toISOString(),
        state: SV.store.snapshot(),
        images: images
      });
    });
  }

  function readBackup(text) {
    var j;
    try { j = JSON.parse(text); } catch (e) { throw new Error("That file isn't a Shelf Esteem backup — it isn't JSON."); }
    if (!j || j.app !== "shelved" || !j.state || !Array.isArray(j.state.books)) {
      throw new Error("That file isn't a Shelf Esteem backup.");
    }
    var images = {};
    Object.keys(j.images || {}).forEach(function (k) {
      if (!/^(cover|spine):/.test(k)) return;
      var b = dataURLToBlob(j.images[k]);
      if (b) images[k] = b;
    });
    /* A backup from before shelf styles and decorations, or before the
       Reading Pass, hasn't got them; say so, so restoring it can keep the
       ones you have now. */
    return {
      state: SV.store.normalize(j.state), images: images, exported: j.exported || null,
      hasLook: typeof j.state.look === "string", hasDecor: Array.isArray(j.state.decor),
      hasRewards: typeof j.state.coins === "number" || !!j.state.owned,
      hasTbr: Array.isArray(j.state.tbr)
    };
  }

  SV.importer = {
    parseCSV: parseCSV, toObjects: toObjects, goodreads: goodreads, grDate: grDate, isAudio: isAudio,
    backup: backup, readBackup: readBackup,
    blobToDataURL: blobToDataURL, dataURLToBlob: dataURLToBlob
  };
})(typeof window !== "undefined" ? window : globalThis);
