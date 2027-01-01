/* ==========================================================================
   test/fake-ios.js — stands in for the iPhone side of Capacitor, so the App
   Store app's storage (js/native.js) can be tested without a Mac.

   It's the bridge the shell puts in the page before anything else runs;
   Capacitor's own script, loaded after it, can't tell the difference. The
   files are kept in window.name, which outlives a reload. Errors carry the
   codes the real Filesystem plugin gives.
   ========================================================================== */
(function () {
  window.SV_NO_SW = true;
  var disk = window.name ? JSON.parse(window.name) : {};   /* "LIBRARY/shelf/x" → { t: text } or { b: base64 } */
  var T = window.FAKE = { disk: disk, full: false, shared: [], cancel: false, calls: [], keep: keep };
  function keep() { window.name = JSON.stringify(disk); }

  function fail(code, message) { var e = new Error(message); e.code = "OS-PLUG-FILE-" + code; throw e; }
  function file(k) { return disk[k] || fail("0008", "does not exist"); }
  function under(k) { return Object.keys(disk).filter(function (p) { return p.indexOf(k + "/") === 0; }); }

  var DO = {
    Filesystem: {
      readFile: function (o, k) {
        var f = file(k);
        if (o.encoding) return { data: f.t };
        return { data: f.b };
      },
      writeFile: function (o, k) {
        if (T.full) fail("0013", "No space left on device");
        if (!o.recursive && o.directory === "LIBRARY") fail("0011", "Missing parent directory");
        disk[k] = o.encoding ? { t: o.data } : { b: o.data };
        return { uri: "file:///" + k };
      },
      appendFile: function (o, k) { file(k).t += o.data; },
      deleteFile: function (o, k) { file(k); delete disk[k]; },
      rmdir: function (o, k) { if (!under(k).length) fail("0008", "does not exist"); under(k).forEach(function (p) { delete disk[p]; }); },
      readdir: function (o, k) {
        var names = under(k).map(function (p) { return p.slice(k.length + 1).split("/")[0]; });
        if (!names.length) fail("0008", "does not exist");
        return { files: names.filter(function (n, i) { return names.indexOf(n) === i; }).map(function (n) { return { name: n }; }) };
      },
      rename: function (o) { var a = o.directory + "/" + o.from; disk[o.toDirectory + "/" + o.to] = file(a); delete disk[a]; },
      getUri: function (o, k) { return { uri: "file:///" + k }; }
    },
    Share: {
      share: function (o) {
        if (T.cancel) throw new Error("Share canceled");
        T.shared.push({ title: o.title, name: o.files[0].split("/").pop(), text: file(o.files[0].replace("file:///", "")).t });
        return { activityType: "" };
      }
    }
  };

  window.webkit = { messageHandlers: { bridge: { postMessage: function () {} } } };
  window.Capacitor = {
    PluginHeaders: Object.keys(DO).map(function (p) {
      return { name: p, methods: Object.keys(DO[p]).map(function (m) { return { name: m, rtype: "promise" }; }) };
    }),
    nativePromise: function (plugin, method, o) {
      T.calls.push(plugin + "." + method);
      return new Promise(function (r) { setTimeout(r, 2); }).then(function () {
        var out = DO[plugin][method](o, o.directory + "/" + o.path);
        keep();
        return out;
      });
    }
  };
})();
