/* ==========================================================================
   spineart.js — a book's spine made from its own cover, by itself.

   Nobody publishes pictures of spines (every book service has the front
   cover and nothing else), so a book gets the next best thing the moment
   its cover is found: a strip of the cover's own picture down the spine,
   with the title and author set over it. That's spine design 5, "Cover
   art" (spine.js). Photographing the real one is still there for anyone
   who wants to.

   A strip cut just anywhere goes through the middle of the lettering, so
   pick() looks for the part of the cover with the least type in it and the
   most picture. lay says how the title sits on it (spine.lay):
     full   a strip the length of the spine, with the title printed on it
     head   no strip is free of type: a piece of the picture at the top,
            and the title below it on the cover's own color
     foot   the same, with the picture at the bottom
   A cover that's nothing but type gets one of the plain designs instead,
   in its colors.

   The picture is a small JPEG in IndexedDB, "art:<bookId>". It isn't in
   backups: it's made again from the cover whenever it's missing.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util;

  var STYLE = 5;          /* its place in spine.js DESIGNS */
  /* Width ÷ height of what's cut out; a thinner spine shows its middle. */
  var STRIP = 0.24, PIECE = 0.62;

  /* Where the lettering is: 1 for every pixel inside a line of type. Letters
     are patches of one color, about the same height, standing in a row; a
     picture hardly ever has those side by side. */
  function lettering(data, w, h) {
    var n = w * h, seen = new Uint8Array(n), out = new Uint8Array(n), stack = new Int32Array(n), found = [], i;
    for (var start = 0; start < n; start++) {
      if (seen[start]) continue;
      var a = start * 4, r = data[a], g = data[a + 1], b = data[a + 2];
      var top = 0, area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      stack[top++] = start; seen[start] = 1;
      while (top) {
        var p = stack[--top], x = p % w, y = (p - x) / w;
        area++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (var d = 0; d < 4; d++) {
          var q = d === 0 ? (x ? p - 1 : -1) : d === 1 ? (x < w - 1 ? p + 1 : -1) : d === 2 ? p - w : p + w;
          if (q < 0 || q >= n || seen[q]) continue;
          var o = q * 4;
          if (Math.abs(data[o] - r) + Math.abs(data[o + 1] - g) + Math.abs(data[o + 2] - b) > 96) continue;
          seen[q] = 1; stack[top++] = q;
        }
      }
      var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (bh < h * 0.02 || bh > h * 0.26 || bw > w * 0.32 || area < 5 || area < bw * bh * 0.1) continue;
      found.push({ x: x0, y: y0, w: bw, h: bh, c: [r, g, b] });
    }
    found.sort(function (p, q) { return p.x - q.x; });
    function follows(p, q) {
      var tall = Math.max(p.h, q.h), low = Math.min(p.h, q.h);
      return low > tall * 0.55 && Math.abs(p.y + p.h - q.y - q.h) < tall * 0.32 &&
        q.x - (p.x + p.w) < tall * 1.7 && q.x > p.x + p.w * 0.4 &&
        Math.abs(p.c[0] - q.c[0]) + Math.abs(p.c[1] - q.c[1]) + Math.abs(p.c[2] - q.c[2]) < 170;
    }
    found.forEach(function (p, k) {
      if (p.used) return;
      /* Next to any of the last few: a speck between two letters doesn't end the word. */
      var line = [p];
      for (i = k + 1; i < found.length; i++) {
        if (!found[i].used && line.slice(-3).some(function (l) { return follows(l, found[i]); })) line.push(found[i]);
      }
      /* Three close together, or four spread out: a pair of eyes isn't a word. */
      var gap = 0;
      for (i = 1; i < line.length; i++) gap = Math.max(gap, (line[i].x - line[i - 1].x - line[i - 1].w) / Math.max(line[i].h, line[i - 1].h));
      if (line.length < (gap > 0.9 ? 4 : 3)) return;
      var X0 = w, X1 = 0, Y0 = h, Y1 = 0;
      line.forEach(function (l) { l.used = true; X0 = Math.min(X0, l.x); X1 = Math.max(X1, l.x + l.w); Y0 = Math.min(Y0, l.y); Y1 = Math.max(Y1, l.y + l.h); });
      var pad = Math.round((Y1 - Y0) * 0.16) + 1;
      for (var yy = Math.max(0, Y0 - pad); yy < Math.min(h, Y1 + pad); yy++) out.fill(1, yy * w + Math.max(0, X0 - pad), yy * w + Math.min(w, X1 + pad));
    });
    return out;
  }

  /* The best cut of a w × h picture: { x, y, w, h, lay }, in its px. lay is
     "" when the cover is all type and no picture: nothing worth cutting. */
  function pick(data, w, h) {
    var n = w * h, lum = new Float32Array(n), type = lettering(data, w, h), x, y, i, c;
    for (i = 0; i < n; i++) lum[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];

    /* Running totals, so any window's sums take four look-ups: lettering,
       hard edges (small print is full of them), and each channel and its
       square (how much picture there is). */
    var W = w + 1, sums = [];
    for (i = 0; i < 8; i++) sums.push(new Float64Array(W * (h + 1)));
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        i = y * w + x;
        var gx = x ? Math.abs(lum[i] - lum[i - 1]) : 0, gy = y ? Math.abs(lum[i] - lum[i - w]) : 0;
        var v = [type[i], gx + gy > 46 ? 1 : 0];
        for (c = 0; c < 3; c++) { var q = data[i * 4 + c]; v.push(q, q * q); }
        var at = (y + 1) * W + x + 1;
        for (c = 0; c < 8; c++) sums[c][at] = v[c] + sums[c][at - 1] + sums[c][at - W] - sums[c][at - W - 1];
      }
    }
    function mean(k, x0, y0, ww, hh) {
      var s = sums[k], a = y0 * W + x0, b = (y0 + hh) * W + x0;
      return (s[b + ww] - s[b] - s[a + ww] + s[a]) / (ww * hh);
    }

    /* The window of this shape that scores best, over a few sizes (as a
       share of the biggest that fits). */
    function search(aspect, sizes, o) {
      var best = null, full = Math.min(h, w / aspect);
      sizes.forEach(function (k) {
        var hh = Math.max(4, Math.floor(full * k)), ww = Math.max(2, Math.floor(hh * aspect));
        /* Keep off the outermost pixels: scans have dark or white borders. */
        var mx = ww + 6 <= w ? 2 : 0, my = hh + 6 <= h ? 2 : 0;
        for (var y0 = my; y0 + hh <= h - my; y0 += 3) {
          for (var x0 = mx; x0 + ww <= w - mx; x0 += 3) {
            var text = mean(0, x0, y0, ww, hh), edges = mean(1, x0, y0, ww, hh), vary = 0;
            for (var c = 0; c < 3; c++) {
              var m = mean(2 + c * 2, x0, y0, ww, hh);
              vary += Math.max(0, mean(3 + c * 2, x0, y0, ww, hh) - m * m);
            }
            var rich = Math.sqrt(vary / 3);
            var score = text * 3 + edges * o.edges - Math.min(1, rich / 50) * o.rich + (1 - k) * o.small + x0 / w * 0.03;
            if (!best || score < best.score) best = { x: x0, y: y0, w: ww, h: hh, score: score, text: text, edges: edges, rich: rich };
          }
        }
      });
      return best;
    }

    var strip = search(STRIP, [1, 0.84, 0.7], { edges: 1.6, rich: 0.2, small: 0.3 });
    if (strip && strip.text < 0.01 && strip.edges < 0.08 && strip.rich > 9) { strip.lay = "full"; return strip; }
    var piece = search(PIECE, [0.9, 0.7, 0.55, 0.42, 0.32], { edges: 0.7, rich: 0.6, small: 0.2 }) || { x: 0, y: 0, w: w, h: h, text: 1, rich: 0 };
    piece.lay = piece.text > 0.03 || piece.rich < 14 ? "" : piece.y + piece.h / 2 > h * 0.5 ? "foot" : "head";
    return piece;
  }

  /* A cover → { blob, lay, bg, ink }. For "full" the colors are the
     strip's own, for the title to be read against. With no lay, there's no
     blob either. */
  function make(cover) {
    var P = SV.palette;
    return P.loadImage(cover).then(function (img) {
      var iw = img.naturalWidth, ih = img.naturalHeight;
      var small = P.drawScaled(img, 150, 230);
      var px = small.getContext("2d").getImageData(0, 0, small.width, small.height);
      var p = pick(px.data, small.width, small.height), k = iw / small.width, ky = ih / small.height;
      if (!p.lay) return { lay: "", blob: null };
      var out = document.createElement("canvas");
      /* plenty for a spine at 3× */
      out.height = p.lay === "full" ? 440 : 230; out.width = Math.max(1, Math.round(out.height * p.w / p.h));
      var c = out.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(img, p.x * k, p.y * ky, p.w * k, p.h * ky, 0, 0, out.width, out.height);
      var res = { lay: p.lay };
      if (p.lay === "full") {
        var one = document.createElement("canvas");
        one.width = one.height = 1;
        var oc = one.getContext("2d");
        oc.imageSmoothingQuality = "high";
        oc.drawImage(P.drawScaled(out, 8, 24), 0, 0, 1, 1);
        var m = oc.getImageData(0, 0, 1, 1).data;
        res.bg = P.tame(U.rgbToHex({ r: m[0], g: m[1], b: m[2] }));
        res.ink = SV.store.inkFor(res.bg);
      }
      return P.canvasBlob(out, 0.84).then(function (blob) { res.blob = blob; return res; });
    });
  }

  /* The spine a book gets from its cover: pal is the cover's palette
     (palette.js), art what make() gave. A cover with no picture to use
     lends its colors to whichever design the book had. */
  function spine(old, pal, art) {
    if (!art || !art.lay) {
      return Object.assign({}, old, { bg: pal.bg, ink: pal.ink, accent: pal.accent, src: "cover", lay: "", style: old.style === STYLE ? 0 : old.style });
    }
    return Object.assign({}, old, {
      bg: art.bg || pal.bg, ink: art.ink || pal.ink, accent: pal.accent,
      src: "cover", style: STYLE, lay: art.lay
    });
  }

  /* Books whose cover hasn't been tried on their spine: ones shelved before
     the app did this by itself. A spine you photographed, or picked the
     color of, is left alone. */
  function waiting() {
    return SV.store.state.books.filter(function (b) {
      return b.cover && !b.spinePhoto && b.spine.src !== "custom" && b.spine.style !== STYLE && b.spine.lay === undefined;
    });
  }

  function key(id) { return "art:" + id; }

  /* The strip for a book on the shelf, as an object URL — made from its
     cover if there isn't one yet. A few at a time: decoding a hundred
     covers at once is more than a phone can hold. Null if it has no cover. */
  var busy = {}, line = [], running = 0;

  function url(id) {
    var had = SV.images.cached(key(id));
    if (had) return Promise.resolve(had);
    if (busy[id]) return busy[id];
    busy[id] = SV.images.url(key(id)).then(function (u) {
      if (u) return u;
      return turn(function () {
        return SV.images.get(SV.images.coverKey(id)).then(function (cover) {
          if (!cover) return null;
          return make(cover).then(function (a) {
            return a.blob ? SV.images.put(key(id), a.blob).then(function () { return SV.images.url(key(id)); }) : null;
          });
        });
      });
    }).catch(function () { return null; }).then(function (u) { delete busy[id]; return u; });
    return busy[id];
  }

  function turn(job) {
    return new Promise(function (resolve, reject) {
      line.push(function () { return job().then(resolve, reject); });
      next();
    });
  }
  function next() {
    if (running >= 2 || !line.length) return;
    running++;
    line.shift()().then(function () { running--; next(); });
  }

  SV.spineart = { STYLE: STYLE, pick: pick, make: make, spine: spine, waiting: waiting, key: key, url: url };
})(typeof window !== "undefined" ? window : globalThis);
