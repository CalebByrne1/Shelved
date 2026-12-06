/* ==========================================================================
   palette.js — read a spine's colors off a book's cover (or a photo).

   fromPixels() is the arithmetic and runs anywhere, Node included. The rest
   are small canvas helpers for turning Blobs into pixels and back.

   How a cover becomes a spine:
     bg      The front cover's left edge is where it wraps round onto the
             spine, so a strip there is the best guess at the spine color —
             when one color has most of it. When it's busy (a photo, a
             pattern), the cover's most common color instead.
     accent  The commonest color that's clearly different from bg, weighted
             toward the saturated ones, for bands and the author's name.
     ink     Cream or near-black, whichever reads better on bg.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util;

  /* Colors counted in 512 buckets (3 bits a channel), each remembering its
     mean, most common first. */
  function histogram(data, w, x0, x1, y0, y1) {
    var buckets = new Map(), total = 0;
    for (var y = y0; y < y1; y++) {
      for (var x = x0; x < x1; x++) {
        var j = (y * w + x) * 4;
        if (data[j + 3] < 128) continue;
        var key = (data[j] >> 5) << 6 | (data[j + 1] >> 5) << 3 | (data[j + 2] >> 5);
        var bk = buckets.get(key);
        if (!bk) { bk = { n: 0, r: 0, g: 0, b: 0 }; buckets.set(key, bk); }
        bk.n++; bk.r += data[j]; bk.g += data[j + 1]; bk.b += data[j + 2];
        total++;
      }
    }
    var list = [];
    buckets.forEach(function (bk) {
      var hex = U.rgbToHex({ r: bk.r / bk.n, g: bk.g / bk.n, b: bk.b / bk.n });
      list.push({ hex: hex, n: bk.n, s: U.rgbToHsl(U.hexToRgb(hex)).s });
    });
    list.sort(function (a, b) { return b.n - a.n; });
    return { list: list, total: total };
  }

  function fromPixels(data, w, h) {
    var all = histogram(data, w, 0, w, 0, h);
    if (!all.total) return null;
    var list = all.list, total = all.total;

    /* The left edge counts when one color has most of it — a title band or
       a line of type crossing it doesn't spoil a green edge. */
    var strip = histogram(data, w, 0, Math.max(2, Math.round(w * 0.06)), Math.round(h * 0.04), Math.round(h * 0.96));
    var edge = strip.total && strip.list[0].n >= strip.total * 0.6 ? strip.list[0].hex : null;

    var bg = tame(edge || list[0].hex);

    var accent = null, bestScore = 0;
    list.forEach(function (c) {
      if (c.n < total * 0.012) return;
      if (U.dist(c.hex, bg) < 90) return;
      var score = c.n * (0.35 + c.s);
      if (score > bestScore) { bestScore = score; accent = c.hex; }
    });
    if (!accent) accent = U.lum(bg) > 0.35 ? U.mix(bg, "#000000", 0.55) : U.mix(bg, "#f3d9a4", 0.7);

    return { bg: bg, accent: accent, ink: SV.store.inkFor(bg, accent), dominant: list[0].hex };
  }

  /* Scanned covers often come out a dead #050505 or #fdfdfd at the edge. Real
     black cloth and white board aren't that extreme, and the light across a
     spine only reads when there's some tone to shade. */
  function tame(hex) {
    var hsl = U.rgbToHsl(U.hexToRgb(hex));
    if (hsl.l >= 0.085 && hsl.l <= 0.93) return hex;
    hsl.l = U.clamp(hsl.l, 0.085, 0.93);
    return U.rgbToHex(U.hslToRgb(hsl));
  }

  /* ------------------------------------------------------ canvas helpers */

  function loadImage(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("not an image")); };
      img.src = url;
    });
  }

  function drawScaled(img, maxW, maxH) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    var k = Math.min(1, maxW / w, maxH / h);
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    var ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function canvasBlob(canvas, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error("could not encode")); },
        "image/jpeg", quality || 0.86);
    });
  }

  function downscale(blob, maxW, maxH, quality) {
    return loadImage(blob).then(function (img) {
      return canvasBlob(drawScaled(img, maxW, maxH), quality);
    });
  }

  function ofCanvas(canvas) {
    var small = document.createElement("canvas");
    var k = Math.min(1, 60 / canvas.width, 90 / canvas.height);
    small.width = Math.max(1, Math.round(canvas.width * k));
    small.height = Math.max(1, Math.round(canvas.height * k));
    var ctx = small.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, small.width, small.height);
    var px = ctx.getImageData(0, 0, small.width, small.height);
    return fromPixels(px.data, small.width, small.height);
  }

  function ofBlob(blob) {
    return loadImage(blob).then(function (img) { return ofCanvas(drawScaled(img, 60, 90)); });
  }

  SV.palette = {
    fromPixels: fromPixels, tame: tame,
    loadImage: loadImage, drawScaled: drawScaled, canvasBlob: canvasBlob,
    downscale: downscale, ofCanvas: ofCanvas, ofBlob: ofBlob
  };
})(typeof window !== "undefined" ? window : globalThis);
