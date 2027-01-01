/* ==========================================================================
   images.js — covers and spine photos, kept in IndexedDB.

   Keys are "cover:<bookId>" and "spine:<bookId>"; values are image Blobs.
   They're kept out of localStorage because it holds about 5 MB in total and
   a shelf of covers is more than that.

   In the App Store app they're files instead (native.js).

   When IndexedDB isn't there at all (some private modes), everything falls
   back to memory for the session rather than failing.

   An iPhone can drop the connection to it while the app is in the
   background, and every request after that fails until it's opened again. So
   a request that fails is tried once more on a new connection, and pictures
   that had to wait in memory are stored as soon as there is one.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  /* The app's first name; the covers are in here, so it never changes. */
  var DB_NAME = "shelved", STORE = "blobs";
  var dbp = null;
  var memory = new Map();
  var urls = new Map();
  var N = SV.native && SV.native.images;

  function open() {
    if (dbp) return dbp;
    var mine = dbp = new Promise(function (resolve) {
      if (!root.indexedDB) return resolve(null);
      var req;
      try { req = root.indexedDB.open(DB_NAME, 1); } catch (e) { return resolve(null); }
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
      req.onsuccess = function () {
        req.result.onclose = forget;
        resolve(req.result);
      };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    }).then(function (db) {
      if (!db) forget();
      return db;
    });
    function forget() { if (dbp === mine) dbp = null; }
    return dbp;
  }

  function run(db, mode, fn) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(STORE, mode);
      var req = fn(tx.objectStore(STORE));
      tx.oncomplete = function () { resolve(req ? req.result : undefined); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error || new Error("aborted")); };
    });
  }

  /* Everything fn does (put, get, delete) comes to the same done twice. */
  function request(mode, fn, again) {
    return open().then(function (db) {
      if (!db) {
        if (root.indexedDB && !again) return request(mode, fn, true);
        var r = fn(null);
        return r ? r.result : undefined;
      }
      return store(db).then(function () { return run(db, mode, fn); }).catch(function (e) {
        if (again || (e && e.name === "QuotaExceededError")) throw e;
        try { db.close(); } catch (x) { /* already gone */ }
        dbp = null;
        return request(mode, fn, true);
      });
    });
  }

  /* Pictures that had to wait in memory. */
  function store(db) {
    if (!memory.size) return Promise.resolve();
    var held = Array.from(memory);
    return run(db, "readwrite", function (st) {
      held.forEach(function (kv) { st.put(kv[1], kv[0]); });
      return null;
    }).then(function () {
      held.forEach(function (kv) { if (memory.get(kv[0]) === kv[1]) memory.delete(kv[0]); });
    });
  }

  function put(key, blob) {
    drop(key);
    if (N) return N.put(key, blob);
    return request("readwrite", function (st) {
      if (!st) { memory.set(key, blob); return null; }
      return st.put(blob, key);
    });
  }

  function get(key) {
    if (N) return N.get(key);
    return request("readonly", function (st) {
      if (!st) return { result: memory.get(key) || null };
      return st.get(key);
    }).then(function (v) { return v || null; });
  }

  function del(key) {
    drop(key);
    if (N) return N.del(key);
    return request("readwrite", function (st) {
      if (!st) { memory.delete(key); return null; }
      return st.delete(key);
    });
  }

  function keys() {
    if (N) return N.keys();
    return request("readonly", function (st) {
      if (!st) return { result: Array.from(memory.keys()) };
      return st.getAllKeys();
    }).then(function (v) { return v || []; });
  }

  function clear() {
    urls.forEach(function (u) { URL.revokeObjectURL(u); });
    urls.clear();
    if (N) return N.clear();
    return request("readwrite", function (st) {
      if (!st) { memory.clear(); return null; }
      return st.clear();
    });
  }

  /* An object URL for a stored image, made once and reused, so the shelf can
     re-render without re-reading every image. Resolves null when missing. */
  function url(key) {
    if (urls.has(key)) return Promise.resolve(urls.get(key));
    return get(key).then(function (blob) {
      if (!blob) return null;
      if (urls.has(key)) return urls.get(key);
      var u = URL.createObjectURL(blob);
      urls.set(key, u);
      return u;
    });
  }

  /* Synchronous peek: the URL if it's already been made. Lets the shelf draw
     a photo in the same frame on re-renders, with no flash. */
  function cached(key) { return urls.get(key) || null; }

  function drop(key) {
    if (urls.has(key)) {
      URL.revokeObjectURL(urls.get(key));
      urls.delete(key);
    }
  }

  /* Ask the browser not to evict our storage when space runs low. It decides;
     an app installed to the home screen is the likeliest to get a yes. */
  function persist() {
    var s = root.navigator && root.navigator.storage;
    if (!s || !s.persist) return Promise.resolve(null);
    return s.persisted().then(function (already) {
      return already || s.persist();
    }).catch(function () { return null; });
  }

  function persisted() {
    if (N) return Promise.resolve(true);
    var s = root.navigator && root.navigator.storage;
    if (!s || !s.persisted) return Promise.resolve(null);
    return s.persisted().catch(function () { return null; });
  }

  SV.images = {
    put: put, get: get, del: del, keys: keys, clear: clear,
    url: url, cached: cached, drop: drop,
    persist: persist, persisted: persisted,
    coverKey: function (id) { return "cover:" + id; },
    spineKey: function (id) { return "spine:" + id; }
  };
})(typeof window !== "undefined" ? window : globalThis);
