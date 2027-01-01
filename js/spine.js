/* ==========================================================================
   spine.js — draws one book's spine as DOM.

   Two kinds:
     photo   the real spine, photographed and cropped (cropper.js)
     drawn   the title and author set sideways and sized to fit, in one of
             six designs: five built from the book's colors, and "Cover
             art", which has a piece of the cover on it (spineart.js) and
             is what a book gets by itself once its cover is found

   A book can also stand face out (book.faceOut), showing its front cover
   the way a favorite goes on display: face() draws that — the cover
   photo, or a drawn cover if there isn't one.

   Text runs top to bottom, the way English-language spines are printed
   (writing-mode: vertical-rl). Sizes are measured on a canvas, so a long
   title shrinks, goes onto two lines on a fat spine, or loses words with an
   ellipsis — never overflows.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util;

  var FONTS = {
    cond:  { family: "Oswald, 'Arial Narrow', sans-serif", weight: 500, style: "normal", upper: true, ls: 0.06 },
    serif: { family: "Fraunces, Georgia, serif", weight: 600, style: "normal", upper: false, ls: 0.01 },
    ital:  { family: "Fraunces, Georgia, serif", weight: 500, style: "italic", upper: false, ls: 0 },
    sans:  { family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", weight: 700, style: "normal", upper: false, ls: -0.01 }
  };

  /* Each design: which fonts, and where along the spine (as fractions of its
     height, from the top) the title and author sit: [start, length]. */
  var DESIGNS = [
    { name: "Classic", title: "serif", author: "cond", t: [0.13, 0.6], a: [0.76, 0.13], deco: "bands" },
    { name: "Bold",    title: "cond",  author: "cond", t: [0.05, 0.63], a: [0.70, 0.13], deco: "foot" },
    { name: "Foil",    title: "ital",  author: "cond", t: [0.12, 0.6], a: [0.75, 0.13], deco: "foil" },
    { name: "Split",   title: "serif", author: "cond", t: [0.29, 0.62], a: [0.035, 0.2], deco: "head" },
    { name: "Minimal", title: "sans",  author: "sans", t: [0.07, 0.65], a: [0.76, 0.14], deco: "dot" },
    { name: "Cover art", author: "cond", deco: "art",
      lay: { full: { t: [0.06, 0.66], a: [0.76, 0.17] }, head: { t: [0.32, 0.46], a: [0.81, 0.15] }, foot: { t: [0.05, 0.47], a: [0.545, 0.14] } } }
  ];

  /* A shelf of these shouldn't look like one publisher's list. */
  var ART_FONTS = ["cond", "serif", "sans", "cond", "ital"];

  var MIN_FONT = 6, FLOOR_FONT = 4.5;

  /* ------------------------------------------------------ measuring text */

  var probe = null, widths = new Map();

  function cssFont(f, size) { return f.style + " " + f.weight + " " + size + "px " + f.family; }

  /* Width per px of font-size, measured in the page at about the size it'll
     be drawn. Fraunces changes shape with size (optical sizing — small text
     is cut wider), so a width taken at one size is wrong at another, and a
     canvas doesn't apply it the way the page does. A hidden span does. */
  function measure(text, f, size) {
    size = Math.max(4, Math.round((size || 12) * 2) / 2);
    var k = f.family + f.style + f.weight + "|" + size + "|" + text;
    if (widths.has(k)) return widths.get(k);
    if (!probe) {
      probe = document.createElement("span");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;" +
        "font-kerning:normal;font-optical-sizing:auto;pointer-events:none";
      document.body.appendChild(probe);
    }
    probe.style.font = cssFont(f, size);
    probe.style.letterSpacing = f.ls + "em";
    probe.textContent = text;
    var w = probe.getBoundingClientRect().width / size;
    widths.set(k, w);
    return w;
  }

  /* The size at which text spans len, no bigger than limit. The width per
     px depends on the size, so settle it over a few passes. */
  function sizeFor(text, f, len, limit) {
    var s = Math.min(limit, len / measure(text, f, 12));
    for (var i = 0; i < 4; i++) {
      var next = Math.min(limit, len / measure(text, f, s));
      var done = Math.abs(next - s) < 0.05;
      s = next;
      if (done) break;
    }
    while (s > 3 && measure(text, f, s) * s > len) s -= 0.1;
    return s;
  }

  /* Forget measurements once real fonts arrive; they were taken with the
     fallback faces. */
  function resetMeasurements() { widths.clear(); }

  function halves(text) {
    var mid = text.length / 2, best = -1;
    for (var i = 0; i < text.length; i++) {
      if (text[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    return best < 0 ? [text] : [text.slice(0, best), text.slice(best + 1)];
  }

  /* The biggest size that fits `len` along the spine and `thick` across it,
     on one line or — on a fat spine — two. */
  function fit(text, f, len, thick, cap, oneLine) {
    if (!text) return null;
    len *= 0.97;
    var lim1 = Math.min(cap, thick * 0.7);
    var one = sizeFor(text, f, len, lim1);
    var best = { size: one, lines: [text] };

    if (thick >= 24 && !oneLine) {
      var parts = halves(text);
      if (parts.length === 2) {
        var lim2 = Math.min(cap, thick * 0.7 / 2.1);
        var two = Math.min(sizeFor(parts[0], f, len, lim2), sizeFor(parts[1], f, len, lim2));
        if (two > one * 1.15) best = { size: two, lines: parts };
      }
    }

    /* Too small to read: drop words from the end until it isn't. If no
       shortening gets there, keep the whole text small rather than a stub —
       either way it is never bigger than the space, so it's never clipped. */
    if (best.size < MIN_FONT) {
      var words = text.split(/\s+/), stub = null;
      while (words.length > 1) {
        words.pop();
        var t = words.join(" ").replace(/[,;:\-–—]+$/, "") + "…";
        var s = sizeFor(t, f, len, lim1);
        if (s >= MIN_FONT) return { size: Math.floor(s * 10) / 10, lines: [t] };
        if (!stub && s >= FLOOR_FONT && best.size < FLOOR_FONT) stub = { size: s, lines: [t] };
      }
      if (stub) best = stub;
    }
    best.size = Math.floor(best.size * 10) / 10;
    return best;
  }

  /* ------------------------------------------------------------ drawing */

  function textSpan(cls, fitted, f, color, extraStyle) {
    if (!fitted) return "";
    var style = "font:" + cssFont(f, fitted.size) + ";letter-spacing:" + f.ls + "em;" +
      (color ? "color:" + color + ";" : "") + (extraStyle || "");
    return '<span class="sp-text ' + cls + '" style="' + style + '">' +
      fitted.lines.map(U.esc).join("<br>") + "</span>";
  }

  function zone(cls, at, inner) {
    return '<span class="sp-zone ' + cls + '" style="top:' + (at[0] * 100).toFixed(2) + "%;height:" +
      (at[1] * 100).toFixed(2) + '%">' + inner + "</span>";
  }

  /* Foil only reads as foil when it stands off the cloth. */
  function foilColor(bg, accent) {
    if (U.contrast(bg, accent) >= 2.8) return accent;
    return U.lum(bg) < 0.3 ? "#e6c27c" : "#6e4c17";
  }

  function readable(bg, color, fallback) { return U.contrast(bg, color) >= 3 ? color : fallback; }

  /* art: an object URL for the picture on a "Cover art" spine, when it's
     known. */
  function drawn(book, d, art) {
    var sp = book.spine;
    var D = DESIGNS[sp.style] || DESIGNS[0];
    if (D.deco === "art") {
      var at = D.lay[sp.lay] || D.lay.head;
      D = { name: D.name, title: ART_FONTS[U.hash(book.title + "f") % ART_FONTS.length], author: D.author, deco: "art", t: at.t, a: at.a };
    }
    var pad = Math.max(1.5, d.w * 0.1);
    var thick = d.w - pad * 2;
    var tf = FONTS[D.title], af = FONTS[D.author];

    var title = U.spineTitle(book.title) || "Untitled";
    if (tf.upper) title = title.toUpperCase();

    var tLen = d.h * D.t[1] - d.h * 0.02;
    var tCap = Math.min(24, d.h * 0.1);
    var tFit = fit(title, tf, tLen, thick, tCap);

    /* The author is never bigger than the title, and is dropped rather than
       shown unreadably small or cut short. The minimal design tries the full
       name first, then the surname like the others. */
    var aFit = null;
    var full = (book.author || "").split(/\s*(?:&|,| and )\s*/)[0] || "";
    var names = D.name === "Minimal" ? [full, U.surname(book.author)] : [U.surname(book.author)];
    var aThick = D.deco === "head" ? thick * 0.9 : thick;
    for (var n = 0; n < names.length && !aFit; n++) {
      var author = af.upper ? names[n].toUpperCase() : names[n];
      if (!author) continue;
      aFit = fit(author, af, d.h * D.a[1] - d.h * 0.015, aThick, Math.min(11, tFit.size * 0.78), true);
      if (aFit && (aFit.size < 5 || aFit.lines[0].slice(-1) === "…")) aFit = null;
    }

    var html = "";
    var ink = sp.ink, accent = sp.accent;
    /* An audiobook's label sits at the foot of the spine, where these
       designs put an ornament: the label takes its place. */
    var foot = !book.audio;

    if (D.deco === "bands") {
      html += '<span class="sp-band" style="top:5.5%"></span><span class="sp-band thin" style="top:8.4%"></span>';
      if (foot) html += '<span class="sp-band thin" style="bottom:8.4%"></span><span class="sp-band" style="bottom:5.5%"></span>';
      html += zone("t", D.t, textSpan("title", tFit, tf, ink));
      html += zone("a", D.a, textSpan("author", aFit, af, readable(sp.bg, accent, ink)));
    } else if (D.deco === "foot") {
      html += '<span class="sp-foot">' + (foot ? "<i></i>" : "") + "</span>";
      html += zone("t", D.t, textSpan("title", tFit, tf, ink));
      html += zone("a", D.a, textSpan("author", aFit, af, ink, "opacity:.72"));
    } else if (D.deco === "foil") {
      var foil = foilColor(sp.bg, accent);
      html += '<span class="sp-orn" style="top:5%;--c:' + foil + '"></span>';
      if (foot) html += '<span class="sp-orn" style="bottom:5%;--c:' + foil + '"></span>';
      html += '<span class="sp-rule" style="top:9.5%;--c:' + foil + '"></span>';
      if (foot) html += '<span class="sp-rule" style="bottom:9.5%;--c:' + foil + '"></span>';
      html += zone("t", D.t, textSpan("title foil", tFit, tf, foil));
      html += zone("a", D.a, textSpan("author", aFit, af, foil, "opacity:.9"));
    } else if (D.deco === "head") {
      var headInk = SV.store.inkFor(accent);
      html += '<span class="sp-head"></span>';
      html += zone("a", D.a, textSpan("author", aFit, af, headInk));
      html += zone("t", D.t, textSpan("title", tFit, tf, ink));
    } else if (D.deco === "art") {
      html += '<span class="sp-art at-' + (sp.lay || "head") + '">' + (art ? '<img alt="" draggable="false" src="' + art + '">' : "") + "</span>";
      html += zone("t", D.t, textSpan("title", tFit, tf, ink));
      html += zone("a", D.a, textSpan("author", aFit, af, ink, "opacity:.86"));
    } else {
      html += zone("t", D.t, textSpan("title", tFit, tf, ink));
      html += zone("a", D.a, textSpan("author", aFit, af, ink, "opacity:.66;font-weight:500"));
      if (foot) html += '<span class="sp-dot"></span>';
    }
    return html;
  }

  /* The label libraries stick on an audiobook's spine: a cream square near
     the foot with a pair of headphones on it. Sized to the spine, so even a
     sliver of a book shows it. */
  function audioLabel(d) {
    var s = Math.round(Math.max(7, Math.min(16, d.w * 0.68)));
    return '<span class="sp-audio" style="width:' + s + "px;height:" + Math.round(s * 1.12) + 'px" aria-hidden="true">' +
      SV.util.icon("audio", Math.max(5, Math.round(s * 0.78))) + "</span>";
  }

  /* One book. opts.tag picks the element ("button" on the shelf);
     opts.photo and opts.art are object URLs for the spine photo and the
     cover art, when they're known. */
  function render(book, d, opts) {
    opts = opts || {};
    var el = document.createElement(opts.tag || "button");
    if (el.tagName === "BUTTON") el.type = "button";
    var photo = book.spinePhoto;
    el.className = "book fmt-" + (book.audio ? "audio is-audio" : book.format) + (photo ? " is-photo" : " is-drawn") + (opts.cls ? " " + opts.cls : "");
    el.style.width = d.w + "px";
    el.style.height = d.h + "px";
    el.style.setProperty("--bg", photo && book.photoColor ? book.photoColor : book.spine.bg);
    el.style.setProperty("--ink", book.spine.ink);
    el.style.setProperty("--accent", book.spine.accent);
    el.dataset.id = book.id;
    el.setAttribute("aria-label", book.title + (book.author ? ", by " + book.author : "") + (book.audio ? ", audiobook" : ""));

    var inner = "";
    if (photo) {
      var src = opts.photo || SV.images.cached(SV.images.spineKey(book.id));
      inner = '<img class="sp-photo" alt="" draggable="false"' + (src ? ' src="' + src + '"' : "") + ">";
    } else {
      var isArt = book.spine.style === SV.spineart.STYLE;
      var art = isArt ? opts.art || SV.images.cached(SV.spineart.key(book.id)) : "";
      inner = drawn(book, d, art);
    }
    el.innerHTML = '<span class="sp">' + inner + "</span>" + (book.audio ? audioLabel(d) : "") + '<i class="sp-light"></i>';

    if (isArt && !art && !opts.preview) {
      SV.spineart.url(book.id).then(function (u) {
        var host = el.querySelector(".sp-art");
        if (u && host) host.innerHTML = '<img alt="" draggable="false" src="' + u + '">';
      });
    }
    if (photo && !(opts.photo || SV.images.cached(SV.images.spineKey(book.id)))) hydrate(el, book.id);
    return el;
  }

  /* Fill in a spine photo once IndexedDB hands it over. */
  function hydrate(el, id) {
    SV.images.url(SV.images.spineKey(id)).then(function (u) {
      var img = el.querySelector(".sp-photo");
      if (u && img) img.src = u;
    });
  }

  /* ------------------------------------------------------- face out */

  /* A book standing with its front cover to the room. d is its size on
     the shelf (store.shelfDims). */
  function face(book, d, opts) {
    opts = opts || {};
    var el = document.createElement(opts.tag || "button");
    if (el.tagName === "BUTTON") el.type = "button";
    el.className = "book face fmt-" + (book.audio ? "audio is-audio" : book.format) + (opts.cls ? " " + opts.cls : "");
    el.style.width = d.w + "px";
    el.style.height = d.h + "px";
    el.style.setProperty("--bg", book.spine.bg);
    el.style.setProperty("--ink", book.spine.ink);
    el.style.setProperty("--accent", book.spine.accent);
    el.dataset.id = book.id;
    el.setAttribute("aria-label", book.title + (book.author ? ", by " + book.author : "") + (book.audio ? ", audiobook" : "") + ", cover out");
    var key = SV.images.coverKey(book.id);
    var src = book.cover ? SV.images.cached(key) : "";
    el.innerHTML = '<span class="fo">' + (src ? '<img class="fo-img" alt="" draggable="false" src="' + src + '">' : drawnFace(book, d)) + "</span>" +
      (book.audio ? audioLabel({ w: Math.min(22, d.w * 0.16) }) : "") + '<i class="fo-light"></i>';
    if (book.cover && !src) {
      SV.images.url(key).then(function (u) {
        var fo = el.querySelector(".fo");
        if (u && fo) fo.innerHTML = '<img class="fo-img" alt="" draggable="false" src="' + u + '">';
      });
    }
    return el;
  }

  /* A cover for a book with no picture of one: its spine colors, a frame,
     the title and the author, sized to the cover. */
  function drawnFace(book, d) {
    var t = U.spineTitle(book.title);
    var fs = Math.max(8, Math.min(18, d.w * (t.length > 28 ? 0.105 : t.length > 14 ? 0.125 : 0.15)));
    return '<span class="fo-drawn" style="font-size:' + fs.toFixed(1) + 'px">' +
      '<span class="fo-frame"></span>' +
      '<span class="fo-title">' + U.esc(t) + "</span>" +
      (book.author ? '<span class="fo-author">' + U.esc(book.author) + "</span>" : "") + "</span>";
  }

  SV.spine = {
    DESIGNS: DESIGNS, FONTS: FONTS,
    render: render, face: face, fit: fit, measure: measure, halves: halves,
    resetMeasurements: resetMeasurements
  };
})(typeof window !== "undefined" ? window : globalThis);
