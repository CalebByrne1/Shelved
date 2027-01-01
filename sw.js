/* Offline cache for the app shell.
   Bump CACHE whenever you change any file below, or phones will keep
   serving the old copy. An open app reloads into the new copy by itself
   once it's safe to (app.js, "updates").

   A version is only ever fetched whole, by install. Files used to be
   refreshed one at a time as well, and a phone that lost its signal partway
   was left running half of one version and half of the next. */
var CACHE = "shelved-v12";

var SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./fonts/fonts.css",
  "./fonts/fraunces-latin.woff2",
  "./fonts/fraunces-italic-latin.woff2",
  "./fonts/oswald-latin.woff2",
  "./js/util.js",
  "./js/native.js",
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

/* Cache first. Only the app's own files: Open Library and Apple Books
   searches and covers go straight to the network (covers are kept in
   IndexedDB with each book, so they're there offline anyway). Something that
   isn't in SHELL, like the letters of another alphabet, is kept once it's
   been needed. */
self.addEventListener("fetch", function (ev) {
  if (ev.request.method !== "GET") return;

  var url = new URL(ev.request.url);
  if (url.origin !== self.location.origin) return;

  ev.respondWith(
    caches.open(CACHE).then(function (c) {
      return c.match(ev.request, { ignoreSearch: true }).then(function (cached) {
        return cached || fetch(ev.request).then(function (res) {
          if (res && res.ok) c.put(ev.request, res.clone());
          return res;
        });
      });
    })
  );
});
