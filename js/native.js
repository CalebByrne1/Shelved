/* ==========================================================================
   native.js — the iPhone app's own storage and share sheet.

   The App Store app is these same files inside a native shell (Capacitor).
   There, iOS may clear what a page keeps in localStorage and IndexedDB when
   the phone runs low on space, so the save and the pictures go in real files
   in the app's Library folder instead: never cleared, and part of the
   phone's own backups.

   On the web SV.native doesn't exist, and nothing here runs: the save stays
   in localStorage and the pictures in IndexedDB, as they always have.

     shelf/save-a.json, save-b.json   { n, save }: written in turns, highest
                                      n wins. A write cut short can only
                                      spoil the older of the two.
     shelf/images/<name>              a cover or spine, named by its key
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var cap = root.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;

  var files = cap.registerPlugin("Filesystem"), sharer = cap.registerPlugin("Share");
  var LIB = "LIBRARY", DIR = "shelf", IMG = "shelf/images", SLOTS = ["save-a.json", "save-b.json"];
  var CHUNK = 1 << 20;

  function at(path, more) { return Object.assign({ path: path, directory: LIB }, more); }
  function missing(e) { return !!e && e.code === "OS-PLUG-FILE-0008"; }
  function orIfMissing(v) { return function (e) { if (missing(e)) return v; throw e; }; }

  function list(dir) {
    return files.readdir(at(dir)).then(function (r) {
      return r.files.map(function (f) { return f.name; });
    }).catch(orIfMissing([]));
  }

  /* ---------------------------------------------------------- the save */

  /* The store reads and writes straight away, so it's given a copy in
     memory, and each change goes on to a file behind it. */
  var text = null, n = 0, slot = 1, waiting = null, writing = false;

  var storage = {
    getItem: function () { return text; },
    setItem: function (k, v) { text = waiting = String(v); pump(); }
  };

  /* One write at a time; changes made during one go together in the next. */
  function pump() {
    if (writing || waiting === null) return;
    var v = waiting, to = 1 - slot;
    waiting = null;
    writing = true;
    files.writeFile(at(DIR + "/" + SLOTS[to], { data: '{"n":' + (n + 1) + ',"save":' + v + "}", encoding: "utf8", recursive: true })).then(function () {
      n++;
      slot = to;
      writing = false;
      pump();
    }, function () {
      if (waiting === null) waiting = v;
      writing = false;
      if (SV.ui) SV.ui.toast("That couldn’t be saved. Your iPhone may be out of space.");
      setTimeout(pump, 5000);
    });
  }

  function readSlot(i) {
    return files.readFile(at(DIR + "/" + SLOTS[i], { encoding: "utf8" })).then(function (r) {
      var j = JSON.parse(r.data);
      return j.n > 0 && j.save ? { n: j.n, slot: i, text: JSON.stringify(j.save) } : null;
    }).catch(function () { return null; });
  }

  function load() {
    return list(DIR).then(function (names) {
      var there = [0, 1].filter(function (i) { return names.indexOf(SLOTS[i]) >= 0; });
      return Promise.all(there.map(readSlot)).then(function (got) {
        var best = got.filter(Boolean).sort(function (a, b) { return b.n - a.n; })[0];
        /* There's a save, but it can't be read. Going on would write an
           empty shelf over it. */
        if (!best && there.length) throw new Error("unreadable");
        if (best) { text = best.text; n = best.n; slot = best.slot; }
      });
    });
  }

  /* Out of the way, but still on the phone. */
  function setAside() {
    return Promise.all(SLOTS.map(function (f) {
      return files.rename({ from: DIR + "/" + f, to: DIR + "/unreadable-" + Date.now() + "-" + f, directory: LIB, toDirectory: LIB }).catch(orIfMissing());
    }));
  }

  /* Before the app starts: fetch the save. */
  function open() {
    return load().catch(function () {
      if (root.confirm("Your shelf couldn’t be opened.\n\nOK tries again. Cancel starts an empty shelf, and keeps the old file on your iPhone.")) return open();
      return setAside();
    });
  }

  /* ------------------------------------------------------- the pictures */

  /* A key as a safe file name, and back: "cover:x" ↔ "cover_003ax". */
  function toName(key) {
    return key.replace(/[^A-Za-z0-9-]/g, function (c) { return "_" + ("000" + c.charCodeAt(0).toString(16)).slice(-4); });
  }
  function toKey(name) {
    return name.replace(/_([0-9a-f]{4})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
  }

  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result.slice(r.result.indexOf(",") + 1)); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }
  function toBlob(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var type = b64.slice(0, 5) === "iVBOR" ? "image/png" : b64.slice(0, 5) === "UklGR" ? "image/webp" : "image/jpeg";
    return new Blob([bytes], { type: type });
  }

  var images = {
    put: function (key, blob) {
      return toBase64(blob).then(function (d) {
        return files.writeFile(at(IMG + "/" + toName(key), { data: d, recursive: true }));
      });
    },
    get: function (key) {
      return files.readFile(at(IMG + "/" + toName(key))).then(function (r) { return toBlob(r.data); }).catch(orIfMissing(null));
    },
    del: function (key) { return files.deleteFile(at(IMG + "/" + toName(key))).catch(orIfMissing()); },
    keys: function () { return list(IMG).then(function (l) { return l.map(toKey); }); },
    clear: function () { return files.rmdir(at(IMG, { recursive: true })).catch(orIfMissing()); }
  };

  /* --------------------------------------------------------- share sheet */

  /* Offer a text file to the share sheet: Files, AirDrop, Mail… It's handed
     over in pieces, since a backup with its pictures can be very large.
     Resolves false if it's closed without choosing. */
  function share(name, body) {
    function piece(from) {
      var to = Math.min(body.length, from + CHUNK);
      /* Not between the two halves of an emoji. */
      if (to < body.length && /[\uD800-\uDBFF]/.test(body[to - 1])) to++;
      var o = { path: name, directory: "CACHE", data: body.slice(from, to), encoding: "utf8" };
      return (from ? files.appendFile(o) : files.writeFile(o)).then(function () { return to < body.length ? piece(to) : null; });
    }
    function done() { return files.deleteFile({ path: name, directory: "CACHE" }).catch(function () { /* iOS empties it */ }); }

    return piece(0).then(function () {
      return files.getUri({ path: name, directory: "CACHE" });
    }).then(function (r) {
      return sharer.share({ title: "Shelf Esteem backup", files: [r.uri] });
    }).then(function () { return done().then(function () { return true; }); }, function (e) {
      return done().then(function () {
        if (/cancel/i.test(e && e.message)) return false;
        throw e;
      });
    });
  }

  SV.native = { storage: storage, open: open, images: images, share: share };
})(typeof window !== "undefined" ? window : globalThis);
