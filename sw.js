/* Offline cache for the app shell.
   Bump CACHE whenever you change any file below, or phones will keep
   serving the old copy. An open app reloads into the new copy by itself
   once it's safe to (app.js, "updates"). */
var CACHE = "shelved-v10";

var SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./js/util.js",
  "./js/store.js",
  "./js/rig.js",
  "./js/decor.js",
  "./js/decor-worlds.js",
  "./js/decor-rare.js",
  "./js/decor-enchanted.js",
  "./js/decor-dragons.js",
  "./js/spectacle.js",
  "./js/react.js",
  "./js/themes.js",
  "./js/rewards.js",
  "./js/images.js",
  "./js/palette.js",
  "./js/lookup.js",
  "./js/spineart.js",
  "./js/spine.js",
  "./js/shelf.js",
  "./js/cropper.js",
  "./js/importer.js",
  "./js/ui.js",
  "./js/view-book.js",
  "./js/view-form.js",
  "./js/tbr.js",
  "./js/decorate.js",
  "./js/pass.js",
  "./js/news.js",
  "./js/app.js",
  "./icon.svg",
  "./apple-touch-icon.png",
  "./manifest.webmanifest"
];

/* Fonts are the only thing from another origin worth keeping offline. */
var FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", function (ev) {
  ev.waitUntil(
    /* Straight from the server: the browser's own cache could hand back
       files from before the update. */
    caches.open(CACHE).then(function (c) {
      return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: "reload" }); }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (ev) {
  ev.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* Cache first, refreshed in the background. Only the app's own files and its
   fonts: Open Library and Apple Books searches and covers go straight to the network (covers
   are kept in IndexedDB with each book, so they're there offline anyway). */
self.addEventListener("fetch", function (ev) {
  if (ev.request.method !== "GET") return;

  var url = new URL(ev.request.url);
  var mine = url.origin === self.location.origin;
  if (!mine && FONT_HOSTS.indexOf(url.hostname) < 0) return;

  ev.respondWith(
    caches.match(ev.request, { ignoreSearch: mine }).then(function (cached) {
      var network = fetch(ev.request).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(ev.request, copy); });
        }
        return res;
      }).catch(function () { return cached; });

      return cached || network;
    })
  );
});
