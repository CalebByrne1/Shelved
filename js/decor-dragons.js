/* ==========================================================================
   decor-dragons.js — sixteen dragons, no two built alike: one spreads its
   wings at you, one is a tortoise with a volcano on its back, one is all
   bones, one wears reading glasses.

   They're ours. Dragons belong to everybody, but particular dragons don't,
   so none of these has the name, the coloring-and-tail combination or the
   story of a dragon out of a book, film or game. Keep it that way when
   adding one, and look the name up first.

   Bodies, necks and tails are tubes: a line of [x, y, radius] points,
   smoothed, with the belly, the scales across it and the spikes along the
   back worked out from the same line. Everything else is ordinary paths.
   Same rules as decor.js: shelf-scale px, bottom edge on the shelf, light
   from the upper left, no ids.

   They're also puppets (rig.js). piece() draws a stretch of a tube and
   limb() hangs several off one another, so a neck or a tail bends along its
   length; wings turn at the shoulder, and a head looks about and blinks.
   Whatever stands on the shelf stays still.

   A part that moves when the dragon's tapped has a d-* class; style.css
   moves it while react.js has the decoration marked rx-on.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var P = SV.decor.parts, star = P.star, dots = P.dots;
  var G = SV.rig, part = G.part, chain = G.chain, puff = G.puff;

  function f(n) { return String(Math.round(n * 10) / 10); }
  function path(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '"' + (extra || "") + "/>"; }
  function line(d, color, w, extra) {
    return '<path d="' + d + '" stroke="' + color + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + "/>";
  }
  function put(x, y, inner, more) { return '<g transform="translate(' + x + " " + y + ")" + (more ? " " + more : "") + '">' + inner + "</g>"; }
  function cls(c, inner, delay) { return '<g class="' + c + '"' + (delay ? ' style="animation-delay:' + delay + 's"' : "") + ">" + inner + "</g>"; }
  function mirror(cx, inner) { return '<g transform="translate(' + 2 * cx + ' 0) scale(-1 1)">' + inner + "</g>"; }

  /* ------------------------------------------------------------- tubes */

  /* A smooth line through the points, each sample knowing its radius and
     which way it's heading. */
  function spine(pts, n) {
    n = n || 7;
    var out = [];
    function at(i) { return pts[Math.max(0, Math.min(pts.length - 1, i))]; }
    for (var i = 0; i < pts.length - 1; i++) {
      var a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      for (var k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) {
        var t = k / n, p = [];
        for (var j = 0; j < 3; j++) {
          p.push(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t));
        }
        out.push({ x: p[0], y: p[1], r: Math.max(0.2, p[2]) });
      }
    }
    out.forEach(function (s, i) {
      var q = out[Math.min(out.length - 1, i + 1)], o = out[Math.max(0, i - 1)];
      var dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1;
      s.tx = dx / l; s.ty = dy / l;
    });
    return out;
  }
  /* side 1 is the upper side of a tube heading right; -1 is the lower. */
  function edge(s, side) { return [s.x + s.ty * s.r * side, s.y - s.tx * s.r * side]; }
  function pick(sp, t) { return sp[Math.max(0, Math.min(sp.length - 1, Math.round(t * (sp.length - 1))))]; }
  function band(sp, lo, hi, t0, t1) {
    return span(sp, lo, hi, Math.round((t0 || 0) * (sp.length - 1)), Math.round((t1 == null ? 1 : t1) * (sp.length - 1)));
  }
  function span(sp, lo, hi, i0, i1) {
    var a = [], b = [];
    for (var i = i0; i <= i1; i++) {
      a.push(edge(sp[i], hi).map(f).join(" "));
      b.unshift(edge(sp[i], lo).map(f).join(" "));
    }
    return "M" + a.concat(b).join("L") + "Z";
  }
  function scales(sp, lo, hi, t0, t1, n, color, w, i0, i1) {
    var d = "";
    for (var i = 0; i < n; i++) {
      var j = Math.round((t0 + (t1 - t0) * i / (n - 1)) * (sp.length - 1)), s = sp[j];
      if (i0 != null && (j < i0 || j > i1)) continue;
      d += "M" + edge(s, lo).map(f).join(" ") + "L" + edge(s, hi).map(f).join(" ");
    }
    return line(d, color, w || 0.7, ' opacity=".45"');
  }
  /* Spikes standing on one side, leaning back toward the tail. */
  function spikes(sp, side, t0, t1, n, len, wide, lean, color, i0, i1) {
    var d = "";
    for (var i = 0; i < n; i++) {
      var k = i / Math.max(1, n - 1), s = pick(sp, t0 + (t1 - t0) * k);
      if (i0 != null && (sp.indexOf(s) < i0 || sp.indexOf(s) >= i1)) continue;
      var L = typeof len === "function" ? len(k) : len;
      var e = edge(s, side * 0.86), nx = s.ty * side, ny = -s.tx * side;
      d += "M" + f(e[0] - s.tx * wide) + " " + f(e[1] - s.ty * wide) +
        "L" + f(e[0] + nx * L - s.tx * L * lean) + " " + f(e[1] + ny * L - s.ty * L * lean) +
        "L" + f(e[0] + s.tx * wide) + " " + f(e[1] + s.ty * wide) + "Z";
    }
    return path(d, color);
  }
  /* The whole tube: body, belly, belly scales, light and shade. */
  function tube(sp, o) {
    var t0 = o.from || 0.25, side = o.belly2 || -1;
    return path(band(sp, -1, 1), o.body) +
      path(band(sp, side * 0.98, side * 0.3, t0, 1), o.belly) +
      scales(sp, side * 0.98, side * 0.3, t0 + 0.03, 0.97, o.scales || 9, o.dark) +
      path(band(sp, side * 1, side * 0.72), "#000", ' opacity=".14"') +
      path(band(sp, -side * 0.78, -side * 0.5, 0.3, 0.92), "#fff", ' opacity=".12"');
  }

  /* The same, for the stretch from sample i0 to i1 only. It starts a little
     early and ends in a round knuckle (at the lower end if it's `down`, a
     tail), so the outline stays whole when the joint bends. o is what tube()
     takes, and:
       spikes  a list of what spikes() takes after the tube
       ridge   the same, for spikes that stand in front of the tube
       on      [[sample, art]…]: whatever's fixed on at that point
       plain   no belly or shading */
  function piece(sp, o, i0, i1, down, both) {
    var N = sp.length - 1, a = Math.max(0, i0 - (down ? 0 : 1)), b = Math.min(N, i1 + (down ? 1 : 0)), side = o.belly2 || -1;
    var end = i1 >= N ? N + 1 : i1, t0 = o.from || 0.25, from = Math.round(t0 * N);
    function some(l) { return (l || []).map(function (s) { return spikes.apply(null, [sp].concat(s, [i0, end])); }).join(""); }
    function strip(lo, hi, c, x, lo2, hi2) { var p = Math.max(a, lo2 || 0), q = Math.min(b, hi2 == null ? N : hi2); return q > p ? path(span(sp, lo, hi, p, q), c, x) : ""; }
    function knuckle(i) { return i > 0 && i < N ? '<circle cx="' + f(sp[i].x) + '" cy="' + f(sp[i].y) + '" r="' + f(sp[i].r * 0.99) + '" fill="' + o.body + '"/>' : ""; }
    return some(o.spikes) + strip(-1, 1, o.body) + (down && !both ? "" : knuckle(i1)) + (down || both ? knuckle(i0) : "") +
      (o.plain ? "" : strip(side * 0.98, side * 0.3, o.belly, "", from) +
        scales(sp, side * 0.98, side * 0.3, t0 + 0.03, 0.97, o.scales || 9, o.dark, 0.7, a, b) +
        strip(side, side * 0.72, "#000", ' opacity=".14"') +
        strip(-side * 0.78, -side * 0.5, "#fff", ' opacity=".12"', Math.round(0.3 * N), Math.round(0.92 * N))) +
      some(o.ridge) + (o.on || []).filter(function (p) { return p[0] >= i0 && p[0] < end; }).map(function (p) { return p[1]; }).join("");
  }
  /* A limb: the tube from sample i0 (where it joins the body) to i1 (its
     tip, which may be the lower number), in n links. m: a0 and a1, degrees
     at the first joint and the last; t, d, lag, kind and cls as for chain().
     end is what's on the tip. */
  function limb(sp, o, i0, i1, n, m, end) {
    var links = [];
    for (var j = 0; j < n; j++) {
      var p = Math.round(i0 + (i1 - i0) * j / n), q = Math.round(i0 + (i1 - i0) * (j + 1) / n);
      links.push({ x: sp[p].x, y: sp[p].y, a: m.a0 + (m.a1 - m.a0) * (n > 1 ? j / (n - 1) : 0), art: piece(sp, o, Math.min(p, q), Math.max(p, q), i1 < i0, i1 < i0 && !j) + (j === n - 1 ? end || "" : "") });
    }
    return chain(links, m);
  }
  /* A neck with a head on it, which also looks about by itself. */
  function neckOf(sp, o, i0, n, m, top) {
    var e = sp[sp.length - 1];
    return limb(sp, o, i0, sp.length - 1, n, Object.assign({ cls: "m-neck" }, m), part("look", e.x, e.y, { a: m.look || 7, t: m.lt || m.t * 1.6, d: m.ld, cls: "m-neck" }, top));
  }

  /* ------------------------------------------------------------- wings */

  /* A bat wing: shoulder, wrist, the fingertips, and where it meets the
     body again. sag pulls the edge between fingertips in toward the wrist. */
  function wing(s, w, tips, e, o) {
    var sag = o.sag == null ? 0.28 : o.sag;
    var all = tips.concat([e]);
    var d = "M" + s.join(" ") + "L" + w.join(" ") + "L" + tips[0].join(" ");
    for (var i = 1; i < all.length; i++) {
      var mx = (all[i - 1][0] + all[i][0]) / 2, my = (all[i - 1][1] + all[i][1]) / 2;
      d += "Q" + f(mx + (w[0] - mx) * sag * 1.6) + " " + f(my + (w[1] - my) * sag * 1.6) + " " + all[i].join(" ");
    }
    var ribs = tips.slice(1).map(function (t) { return "M" + w.join(" ") + "L" + t.join(" "); }).join("");
    return path(d + "Z", o.skin) + (o.sheen ? path(d + "Z", o.sheen, ' opacity=".18"') : "") +
      line(ribs, o.bone, o.rib || 1, ' opacity=".8"') +
      line("M" + s.join(" ") + "L" + w.join(" ") + "L" + tips[0].join(" "), o.bone, o.arm || 2.4) +
      (o.claw ? path("M" + (w[0] - 1.6) + " " + w[1] + "L" + (w[0] + 0.6) + " " + (w[1] - 5.5) + "L" + (w[0] + 1.8) + " " + (w[1] + 0.4) + "Z", o.claw) : "");
  }

  /* ------------------------------------------------------------- heads */

  /* A head in profile, looking right, its jaw joint at (0,0): about 34
     across. The lower jaw is a d-jaw and drops open on a tap. The eye
     blinks and its pupil wanders; o.doze has it nodding off instead, and
     o.chat ({ t, d }) keeps the jaw going. */
  var HORNS = {
    swept: function (h) { return path("M-4 -6 C-10 -10 -17 -12 -24 -11 C-17 -8 -11 -4 -7 0Z M1 -8.4 C-3 -13 -9 -16 -15 -17 C-10 -12 -6 -8 -3 -5Z", h); },
    ram: function (h) { return line("M-3 -6 C-10 -13 -19 -9 -17 -1.5 C-15.5 3.4 -9 2 -9.6 -2", h, 3.8) + line("M-15.6 -7 L-13.6 -5 M-17.4 -2 L-14.8 -2.4 M-11 -9.6 L-10.4 -7", "#000", 0.7, ' opacity=".3"'); },
    crown: function (h) { return path("M-7 1 L-19 -1 L-8 -3.4Z M-6 -3 L-17 -8.6 L-5.6 -6.6Z M-3.4 -6 L-10 -15 L-1 -8Z M0 -8 L-1.6 -17 L4 -8.6Z", h); },
    antler: function (h) { return line("M-2 -8 C-6 -14 -11 -17 -17 -18 M-7 -13.6 C-7 -17 -8 -20 -10 -22 M-12 -16.8 L-17 -13.6 M3 -8.6 C2 -14 0 -18 -3 -21 M1.4 -14.6 L5 -19", h, 1.7); },
    nubs: function (h) { return path("M-4 -6.6 C-7 -9 -8 -12 -7.4 -14 C-4.6 -13 -2 -10.6 -0.6 -8Z M1.4 -8.6 C0.4 -11.6 1 -14 2.4 -15.4 C4.4 -13.4 5 -11 4.6 -8.4Z", h); },
    broken: function (h) { return path("M-4 -6 C-10 -10 -17 -13 -25 -12 C-18 -8 -11 -4 -7 0Z", h) + path("M1 -8.4 C-2 -12 -6 -14.4 -9 -15.4 L-10 -12.6 L-7.6 -12 L-8 -10 C-6 -8.4 -4 -7 -3 -5Z", h); },
    frill: function (h, c) {
      return path("M-1 -8 C-6 -16 -14 -20 -22 -19 C-19 -15 -20 -12 -25 -9 C-20 -8 -19 -4 -23 1 C-17 1 -14 4 -15 9 C-10 7 -7 6 -5 4Z", c) +
        line("M-2 -6 L-22 -19 M-4 -3 L-25 -9 M-5 0 L-23 1 M-5 3 L-15 9", h, 1);
    },
    none: function () { return ""; }
  };
  var UPPER = "M-8 5 C-11 -2 -7 -9 1 -9.4 C6 -9.4 9 -6.6 13 -5.8 C18 -5.2 24 -4.6 25.6 -1 C26.4 1.6 24.6 3 22 3 C14 3 7 2.6 1 5 C-2 6.6 -6 7.4 -8 5Z";

  function head(x, y, rot, s, o) {
    var B = o.body, D = o.dark, E = o.eye || "#f2c14e";
    var jaw = '<g class="d-jaw">' +
      path("M0 0 C8 .4 16 .6 24 .2 L23 2.4 H3Z", "#5a1418") +
      path("M-3 0 C5 1.4 14 1.8 23.6 0.8 C23.4 3.4 19 5 14 5 C7 5.4 1 5.2 -4 3.4Z", D) +
      path("M10 1.6 L11 -.8 L12.2 1.6Z M15 1.7 L16 -.6 L17.2 1.6Z M20 1.3 L20.8 -1.2 L22 1.1Z", "#f4efe4") + "</g>";
    jaw = '<g transform="translate(-1 3)">' + (o.chat ? part("chat", 0, 0, { a: 15, t: o.chat.t, d: o.chat.d }, jaw) : jaw) + "</g>";
    var eye = '<circle cx="6" cy="-3.6" r="2.3" fill="' + E + '"/>' + part("glare", 6, -3.6, { a: 0.7, t: 7.7 }, '<path d="M6 -5.4 V-1.8" stroke="#120d0a" stroke-width="1.1"/>');
    var g = (HORNS[o.horns || "swept"])(o.horn || "#e8dcc2", o.frill || o.dark) + jaw +
      path("M12 2.4 L13 5.4 L14.4 2.4Z M17 2.6 L17.9 5.2 L19.1 2.6Z M21.6 2.6 L22.6 6 L23.6 2.4Z", "#f4efe4") +
      path(UPPER, B) +
      path("M-8 5 C-6 7.4 -2 6.6 1 5 C7 2.6 14 3 22 3 C24.6 3 26.4 1.6 25.6 -1 C24 1 18 1 12 .6 C5 .4 -2 2 -8 5Z", "#000", ' opacity=".16"') +
      line("M-1 -9 C4 -9.6 8 -7 12 -6", "#fff", 1.1, ' opacity=".2"') +
      (o.closed ? line("M3 -3 C4.6 -1.8 6.6 -1.8 8 -3", "#120d0a", 1.1)
        : o.doze ? part("doze", 6, -3.2, { t: o.doze }, eye) : G.blink(6, -3.6, eye)) +
      line("M1.4 -6.4 L10 -5.4", D, 1.6) + '<circle cx="22" cy="-1.6" r=".9" fill="' + D + '"/>' + (o.extra || "");
    return '<g transform="translate(' + x + " " + y + ") rotate(" + rot + ") scale(" + (o.flip ? -s : s) + " " + s + ')">' + g + "</g>";
  }

  function leg(x, y, h, w, o, back) {
    return path("M" + (x - w) + " " + y + "C" + (x - w * 1.1) + " " + (y - w * 1.7) + " " + (x + w * 1.1) + " " + (y - w * 1.7) + " " + (x + w) + " " + y + "L" + (x - w) + " " + y + "C" + (x - w * 1.3) + " " + (y + h * 0.4) + " " + (x - w * 0.5) + " " + (y + h * 0.6) + " " + (x - w * 0.6) + " " + (y + h - 3) +
      "L" + (x + w * 0.7) + " " + (y + h - 3) + "C" + (x + w * 0.7) + " " + (y + h * 0.6) + " " + (x + w * 1.4) + " " + (y + h * 0.4) + " " + (x + w) + " " + y + "Z", back ? o.dark : o.body) +
      (back ? "" : line("M" + (x - w * 0.9) + " " + (y - w * 0.2) + "C" + (x - w * 0.8) + " " + f(y - w * 1.4) + " " + (x + w * 0.5) + " " + f(y - w * 1.5) + " " + f(x + w * 0.9) + " " + f(y - w * 0.4), "#000", 0.9, ' opacity=".16"')) +
      path("M" + (x - w * 0.9) + " " + (y + h) + "L" + (x - w * 0.7) + " " + (y + h - 4) + "H" + (x + w * 0.9) + "L" + (x + w * 1.6) + " " + (y + h) + "Z", o.dark) +
      path("M" + (x + w * 1.2) + " " + (y + h - 2) + "L" + (x + w * 2) + " " + (y + h) + "H" + (x + w * 1.1) + "Z M" + (x + w * 0.4) + " " + (y + h - 2) + "L" + (x + w * 1) + " " + (y + h) + "H" + (x + w * 0.2) + "Z", o.claw || "#e8dcc2");
  }

  /* ----------------------------------------------------------- the list */

  var ITEMS = [];
  function add(id, name, w, h, cost, art, more) {
    ITEMS.push(Object.assign({ id: id, name: name, group: "Dragons", w: w, h: h, art: art }, cost ? { cost: cost } : {}, more || {}));
  }

  /* Folio: the library's dragon, on a stack of books, in its glasses. */
  (function () {
    var c = { body: "#8a5480", dark: "#573150", belly: "#f0dcc0" };
    var tail = spine([[62, 60, 4], [74, 62, 3.4], [80, 70, 2.6], [77, 80, 2], [70, 84, 0.6]]);
    var book = function (x, y, w, h, a, b) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.4" fill="' + a + '"/><rect x="' + (x + w - 5) + '" y="' + (y + 1.6) + '" width="4" height="' + (h - 3.2) + '" fill="#f1e6cd"/>' +
        '<path d="M' + (x + 6) + " " + y + "v" + h + "M" + (x + 9) + " " + y + "v" + h + '" stroke="' + b + '" stroke-width="1.2"/>';
    };
    add("library-dragon", "Folio, the library dragon", 86, 98, 0,
      book(10, 88, 62, 10, "#2f5d62", "#e0b56a") + book(15, 79, 54, 9, "#a8442f", "#f0d8a0") + book(9, 71, 58, 8, "#38456e", "#d8c08a") +
      G.wing(29, 49, { a: 20, b: 6, t: 10 }, path("M26 44 C16 34 8 34 3 38 C8 40 9 44 6 49 C12 48 15 51 14 56 C20 53 25 53 29 56Z", c.dark) + line("M26 44 L6 49 M26 44 L14 56", "#3d2038", 0.9)) +
      limb(tail, { body: c.body, plain: true }, 0, 28, 4, { a0: 3, a1: 11, t: 5.4 }, path("M70 84 L64 82 L66 89 Z", c.dark)) +
      part("breathe", 44, 71, { a: 0.035, t: 4.6 }, path("M26 71 C18 58 24 42 38 40 C54 38 62 50 61 62 C61 68 59 71 56 71Z", c.body) +
      path("M34 71 C29 60 33 48 42 46 C51 47 54 58 51 71Z", c.belly) + line("M33 55 H51 M32 61 H52.4 M32.6 66.4 H52", "#cbb08c", 0.8)) +
      path("M24 71 C24 65 32 63 37 67 L37 71Z M50 71 C50 65 58 63 62 67 L63 71Z", c.dark) +
      /* the head, big and bookish */
      part("sway", 43, 43, { a: 2.6, t: 6.3 }, part("look", 43, 41, { a: 4, t: 12.5 },
      path("M24 14 C19 9 17 4 19 0 C24 2 29 6 31 11Z M52 9 C54 4 58 1 62 1 C62 6 60 11 56 15Z", "#f0dcb0") +
      path("M20 25 C18 13 28 7 40 7 C53 7 60 13 62 21 C69 22 73 26 72 31 C71 37 64 39 57 38 C51 43 42 44 35 42 C26 40 21 34 20 25Z", c.body) +
      path("M22 32 C26 40 34 43 42 42.4 C50 42 54 40 57 38 C64 39 71 37 72 31 C68 34 60 34 54 33 C44 37 32 37 22 32Z", "#000", ' opacity=".12"') +
      line("M55 35 C60 37 65 37 69 34", c.dark, 1) + '<circle cx="68" cy="27" r="1" fill="' + c.dark + '"/>' +
      line("M26 16 C30 11 36 9.6 42 9.6", "#fff", 1.4, ' opacity=".25"') +
      G.blink(45, 25.6, '<circle cx="37" cy="25" r="5" fill="#fff"/><circle cx="54" cy="24.6" r="4.4" fill="#fff"/>' +
        part("read", 45, 26, { a: 1.5, t: 6.5 }, '<circle cx="38.2" cy="26.4" r="2.7" fill="#2a1c30"/><circle cx="54.7" cy="26.1" r="2.4" fill="#2a1c30"/><circle cx="39.2" cy="25.2" r=".9" fill="#fff"/><circle cx="55.5" cy="25.1" r=".8" fill="#fff"/>'), 7.1) +
      '<circle cx="37" cy="25.4" r="7.2" fill="#fff" fill-opacity=".1" stroke="#e3b65a" stroke-width="1.5"/><circle cx="54" cy="25" r="6.4" fill="#fff" fill-opacity=".1" stroke="#e3b65a" stroke-width="1.5"/>' +
      line("M44.2 25 C45.4 23.6 46.6 23.6 47.6 24.6 M29.8 24.6 L21.6 22", "#e3b65a", 1.4))) +
      /* the book it's reading */
      cls("d-read", path("M27 60 L44 64 L61 60 V48 L44 52 L27 48Z", "#7a2430") + path("M29 58 L44 61.6 L59 58 V46 C53 45 47 47 44 50 C41 47 35 45 29 46Z", "#f6ecd6") +
        line("M44 50 V61 M32 49.6 L41 52 M32 52.6 L41 55 M32 55.4 L41 57.8 M56 49.6 L47 52 M56 52.6 L47 55 M56 55.4 L47 57.8", "#bfa987", 0.7) +
        /* the page it's turning, lying on the one it came from */
        part("page", 44, 55, { t: 6.5, d: -2 }, path("M44 61.6 L59 58 V46 C53 45 47 47 44 50Z", "#f6ecd6") + line("M56 49.6 L47 52 M56 52.6 L47 55 M56 55.4 L47 57.8", "#bfa987", 0.7))) +
      path("M25 55 C27 52 31 53 31 56 C31 59 27 60 25 58Z M63 55 C61 52 57 53 57 56 C57 59 61 60 63 58Z", c.body));
  })();

  /* Kilnback: half tortoise, half volcano. */
  (function () {
    var c = { body: "#6d5a50", dark: "#3d302b", belly: "#c9a27c", claw: "#d8c8b0" };
    var tail = spine([[2, 54, 0.6], [10, 60, 2.4], [20, 58, 4.4], [32, 52, 7]]);
    var neck = spine([[80, 50, 8], [90, 44, 7], [97, 35, 6], [100, 30, 5.6]]);
    var rock = "M12 54 C14 38 26 30 36 24 L46 10 L52 7 L58 10 L64 7 L70 11 L78 24 C88 32 94 42 94 54 C80 60 26 60 12 54Z";
    add("volcano-dragon", "Kilnback, the volcano dragon", 122, 74, 0,
      leg(28, 50, 24, 6, c, true) + leg(80, 50, 24, 6, c, true) +
      limb(tail, { body: c.body, plain: true }, 21, 0, 4, { a0: 3, a1: 10, t: 5.8 }, path("M2 54 L-1 47 L7 53Z M10 57 L9 50 L15 56Z", c.dark)) +
      neckOf(neck, { body: c.body, dark: c.dark, belly: c.belly, scales: 5, from: 0.1 }, 2, 3, { a0: 3, a1: 5, t: 7.4, look: 8 },
        head(103, 28, 8, 0.72, { body: c.body, dark: c.dark, horns: "nubs", horn: "#d8c8b0", eye: "#ff9a3a" })) +
      puff(55, 7, 3.4, "#9a8f88", 7, -20, { t: 5.2, d: 0 }) + puff(61, 7, 2.6, "#b8aca4", -5, -24, { t: 5.2, d: -1.7 }) + puff(58, 7, 3, "#857a74", 3, -22, { t: 5.2, d: -3.4 }) +
      puff(53, 8, 0.8, "#ffb03a", -9, -18, { t: 3.1, d: -0.4 }) + puff(63, 8, 0.7, "#ffd36a", 10, -15, { t: 2.7, d: -1.3 }) + puff(58, 8, 0.8, "#ff8a2a", 3, -24, { t: 3.7, d: -2.2 }) +
      part("breathe", 54, 62, { a: 0.03, t: 5 },
      path(rock, "#4a403c") +
      path("M36 24 L46 10 L52 7 L58 10 L64 7 L70 11 L78 24 L66 20 L58 24 L48 19Z", "#5e524c") +
      path("M64 7 L70 11 L78 24 C88 32 94 42 94 54 C88 57 80 58 70 58 C80 46 78 30 64 7Z", "#000", ' opacity=".2"') +
      path("M46 10 L52 7 L58 10 L64 7 L70 11 C64 15 52 15 46 10Z", "#ff8a2a") + part("slide", 58, 10, { a: 1.6, t: 3.4 }, path("M50 10 C54 12.6 62 12.6 66 10 C62 9 54 9 50 10Z", "#fff0b0")) +
      cls("a-pulse", line("M56 13 L52 22 L58 29 L51 38 L55 48 M58 29 L68 34 L66 42 L74 50 M52 22 L40 28 L36 38 L28 44 M51 38 L42 44 L42 52 M68 34 L80 38 L86 46", "#ff7a1f", 2.6)) +
      line("M56 13 L52 22 L58 29 L51 38 L55 48 M58 29 L68 34 L66 42 L74 50 M52 22 L40 28 L36 38 L28 44 M51 38 L42 44 L42 52 M68 34 L80 38 L86 46", "#ffd36a", 0.9) +
      line("M22 40 C26 33 32 29 38 26", "#fff", 1.6, ' opacity=".16"') +
      path("M12 54 C26 60 80 60 94 54 C93 58 90 60 84 61 C64 64 40 64 22 61 C16 60 13 58 12 54Z", c.dark)) +
      leg(36, 54, 20, 7, c) + leg(72, 54, 20, 7, c),
      { glow: [58, 14, 40], glowColor: "255, 130, 50" });
  })();

  /* Briarback: a hedge that got up and walked. */
  (function () {
    var c = { body: "#6d8c45", dark: "#3c5427", belly: "#d3d79c", claw: "#efe6c8" };
    var sp = spine([[3, 60, 0.6], [12, 52, 2], [24, 50, 4.4], [40, 46, 9], [60, 43, 12], [80, 43, 10.6], [94, 36, 7.4], [102, 28, 5.6]]);
    function leaf(x, y, a, s, col) { return part("sway", x, y, { a: s > 1 ? 4 : 9, t: s > 1 ? 5.2 : 3.4 + s * 2 }, stem(x, y, a, s, col)); }
    function stem(x, y, a, s, col) { return put(x, y, path("M0 0 C-7 -6 -7 -16 0 -23 C7 -16 7 -6 0 0Z", col) + line("M0 0 V-19 M0 -7 L-3.6 -10.6 M0 -7 L3.6 -10.6 M0 -12.4 L-3 -15.6 M0 -12.4 L3 -15.6", c.dark, 0.8, ' opacity=".6"'), "rotate(" + a + ") scale(" + s + ")"); }
    function rose(x, y, r, a, b) {
      return part("sway", x, y + r * 1.6, { a: 7, t: 4.4 }, '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + a + '"/>' + dots([[x - r * 0.7, y + r * 0.2], [x + r * 0.7, y + r * 0.2], [x, y - r * 0.8], [x, y + r * 0.8]], r * 0.55, a) +
        line("M" + f(x - r * 0.5) + " " + y + "C" + f(x - r * 0.3) + " " + f(y - r * 0.8) + " " + f(x + r * 0.6) + " " + f(y - r * 0.6) + " " + f(x + r * 0.4) + " " + f(y + r * 0.2) + "C" + f(x + r * 0.2) + " " + f(y + r * 0.6) + " " + f(x - r * 0.3) + " " + f(y + r * 0.4) + " " + f(x - r * 0.1) + " " + f(y - r * 0.1), b, 0.9));
    }
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.3, scales: 12, spikes: [[1, 0.12, 0.9, 13, 6, 1.8, 0.5, c.dark]],
      on: [[12, leaf(22, 45, -50, 0.42, "#8fc060") + rose(24, 44, 2.8, "#f9c0cb", "#c44a6a")]] };
    add("bramble-dragon", "Briarback, the bramble dragon", 128, 74, 0,
      leg(44, 48, 26, 5, c, true) + leg(86, 46, 28, 5, c, true) +
      part("wing", 60, 40, { a: 16, t: 11, d: -2 }, leaf(60, 36, -52, 1.35, "#4e7a3a")) + part("wing", 66, 40, { a: 20, t: 11, d: -2.2 }, leaf(66, 36, -24, 1.5, "#5e8f42")) +
      limb(sp, skin, 18, 0, 4, { a0: 2.5, a1: 11, t: 5.6 }) +
      part("breathe", 64, 62, { a: 0.03, t: 4.8 }, piece(sp, skin, 18, 37)) +
      neckOf(sp, skin, 37, 3, { a0: 2.5, a1: 4, t: 6.8 }, head(105, 25, 6, 0.78, { body: c.body, dark: c.dark, horns: "antler", horn: "#8a6a3e", eye: "#ffd86a" })) +
      line("M26 41 C34 38 40 40 46 33 C54 26 62 36 72 31 C82 27 88 32 96 24", "#5b4326", 2.2) + line("M28 40 L25 35 M41 38 L42 32 M57 31 L55 26 M78 30 L80 25 M90 29 L93 25", "#5b4326", 1.5) +
      leaf(34, 40, -30, 0.5, "#7fb054") + leaf(50, 31, 30, 0.5, "#7fb054") + leaf(72, 31, -14, 0.52, "#8fc060") + leaf(88, 30, 34, 0.46, "#7fb054") +
      rose(42, 36, 4.2, "#f4879f", "#b83a5c") + rose(63, 32, 5, "#f7a6b6", "#c44a6a") + rose(83, 29, 4, "#f4879f", "#b83a5c") +
      leg(52, 50, 24, 6, c) + leg(78, 50, 24, 6, c));
  })();

  /* Tidecurl: comes up out of its own wave. */
  (function () {
    var c = { body: "#1f86a3", dark: "#0f4c66", belly: "#c4eee2" };
    var neck = spine([[52, 88, 11], [60, 72, 10.6], [58, 56, 9], [54, 42, 7.6], [60, 28, 6.4], [72, 22, 5.6]]);
    var hump = spine([[8, 92, 5], [14, 74, 6.4], [26, 66, 7.4], [38, 74, 7], [42, 92, 6]]);
    var tail = spine([[92, 92, 4], [97, 76, 3.4], [102, 66, 2.2], [103, 60, 1]]);
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.08, scales: 12 };
    function fin(d) { return path(d, "#4fd0c0") + path(d, "#fff", ' opacity=".12"'); }
    add("tide-dragon", "Tidecurl, the tide dragon", 112, 96, 0,
      limb(tail, { body: c.body, plain: true }, 0, 21, 3, { a0: 4, a1: 9, t: 4.8 }, part("sway", 103, 61, { a: 11, t: 4.8, d: -1.2 },
        fin("M103 62 C94 58 90 50 92 43 C98 46 102 50 103.4 55 C105 49 109 45 113 44 C114 52 110 59 103 62Z") + line("M103 60 L94 47 M103 60 L111 48", c.dark, 0.8, ' opacity=".5"'))) +
      part("slide", 26, 90, { a: 1.6, t: 5.4, d: -1.3 }, part("bob", 26, 90, { a: 5, t: 5.4, d: 0 }, spikes(hump, 1, 0.2, 0.85, 7, 6, 2.6, 0.3, "#4fd0c0") + tube(hump, { body: c.body, dark: c.dark, belly: c.belly, from: 0.12, scales: 8 }))) +
      part("sway", 54, 94, { a: 3, t: 6.6, d: -6.6, cls: "m-neck" }, part("bob", 54, 94, { a: 2.4, t: 5.4, d: -2.2, cls: "m-neck" },
      part("sway", 54, 64, { a: 2.4, t: 6.6, d: -5.2 }, fin("M52 84 C40 80 38 68 42 60 C36 56 34 46 40 40 C37 32 42 22 52 20 C56 18 60 18 62 21 L56 34 L52 48 L55 66Z") +
      line("M54 78 L41 72 M54 66 L42 60 M50 52 L36.6 51 M50 42 L40 39 M54 32 L43 27", c.dark, 0.9, ' opacity=".45"')) +
      piece(neck, skin, 0, 12) + neckOf(neck, skin, 12, 4, { a0: 1.6, a1: 4, t: 6.6, d: -6 }, head(76, 21, 4, 0.92, { body: c.body, dark: c.dark, horns: "frill", horn: c.dark, frill: "#4fd0c0", eye: "#ffe27a" })))) +
      part("slosh", 56, 96, { a: 8, t: 5.4, d: 0 }, path("M0 96 V84 C6 78 12 80 16 84 C20 88 26 88 30 83 C34 78 42 78 46 83 C50 88 56 88 60 83 C64 78 72 78 76 83 C80 88 86 88 90 84 C95 79 103 78 112 85 V96Z", "#2a7fb0") + line("M1 84 C7 78.6 12 80.4 16 84 C20 88 26 88 30 83 C34 78.4 42 78.4 46 83 C50 88 56 88 60 83 C64 78.4 72 78.4 76 83 C80 88 86 88 90 84 C95 79.4 102 78.8 111 84.6", "#e8fbff", 1.8)) +
      part("slosh", 56, 96, { a: 11, t: 4.3, d: -2.6 }, path("M0 96 V90 C8 86 14 90 20 91 C28 92 34 87 42 88 C50 89 54 92 62 91 C70 90 76 87 84 89 C94 92 102 87 112 90 V96Z", "#1b5f8c")) +
      part("bob", 0, 0, { a: 4, t: 2.7 }, dots([[12, 78], [74, 77]], 1.3, "#e8fbff")) + part("bob", 0, 0, { a: 5, t: 3.3 }, dots([[48, 77], [96, 75]], 1.3, "#e8fbff")) + part("bob", 0, 0, { a: 4, t: 2.2 }, dots([[30, 78]], 1.3, "#e8fbff")));
  })();

  /* Thimblewing: small enough to stand on a toadstool. */
  (function () {
    var c = { body: "#d98ac4", dark: "#8f4a86", belly: "#fdeaf0" };
    var tail = spine([[26, 40, 2.6], [18, 43, 2.2], [12, 38, 1.7], [14, 32, 1.2], [18, 33, 0.5]]);
    function pane(d, a, b) { return path(d, a, ' fill-opacity=".92"') + path(d, "none", ' stroke="' + b + '" stroke-width="1.1"'); }
    add("pixie-dragon", "Thimblewing, the pixie dragon", 62, 66, 150,
      path("M26 66 C28 58 28 54 27 49 H37 C36 54 36 58 38 66Z", "#f6ead2") + path("M33 49 H37 C36 54 36 58 38 66 H34Z", "#000", ' opacity=".12"') +
      path("M10 51 C12 40 22 37 32 37 C42 37 52 40 54 51 C44 55 20 55 10 51Z", "#d8443c") + '<ellipse cx="20" cy="46" rx="3.4" ry="2.4" fill="#fff4e4"/><ellipse cx="44" cy="47" rx="3" ry="2" fill="#fff4e4"/><ellipse cx="33" cy="50" rx="2.6" ry="1.4" fill="#fff4e4"/>' +
      put(28, 30, part("flit", 0, 0, { a: 26, t: 5.2, d: -0.1 }, pane("M0 0 C-6 -16 -14 -24 -22 -24 C-28 -22 -26 -10 -18 -5 C-12 -2 -6 0 0 0Z", "#7fd4e8", "#3a7fa8") + dots([[-19, -18], [-14, -12]], 1.7, "#fff7c8") + pane("M0 1 C-8 0 -18 3 -20 10 C-16 16 -6 10 0 3Z", "#a6e4d8", "#3a7fa8"))) +
      limb(tail, { body: c.body, plain: true }, 0, 28, 4, { a0: 5, a1: 15, t: 3.6 }, path("M18 33 C16 29 18 26 21 27 C24 28 22 32 18 33Z", "#ffd36a")) +
      part("breathe", 32, 43, { a: 0.05, t: 3.1 }, path("M26 42 C23 33 26 26 32 26 C39 26 41 34 38 42Z", c.body) + path("M30 42 C28 36 30 30 33 29 C37 31 37 37 36 42Z", c.belly) +
      "") + path("M25 43 C25 40 30 39 31 42 L31 43Z M34 43 C34 40 39 39 40 42 L40 43Z", c.dark) +
      put(31, 30, part("flit", 0, 0, { a: 32, t: 5.2, d: 0 }, pane("M0 0 C-4 -14 -10 -26 -18 -29 C-26 -28 -26 -16 -18 -8 C-12 -3 -6 -1 0 0Z", "#a8e8f4", "#3a7fa8") + dots([[-17, -22], [-13, -15], [-20, -16]], 1.8, "#fff7c8") + line("M0 0 L-16 -22 M0 0 L-20 -14", "#3a7fa8", 0.7, ' opacity=".6"'))) +
      part("sway", 36, 29, { a: 4, t: 4.3 }, part("look", 36, 28, { a: 8, t: 8.6 },
      part("sway", 31, 13, { a: 13, t: 2.9 }, line("M31 13 C29 8 26 5 23 5", c.dark, 1.2) + dots([[23, 5]], 1.8, "#ffd36a")) + part("sway", 40, 12, { a: 13, t: 3.3 }, line("M40 12 C41 7 44 4 47 4", c.dark, 1.2) + dots([[47, 4]], 1.8, "#ffd36a")) +
      path("M24 21 C24 14 30 11 37 11 C44 11 48 15 49 19 C53 20 54 23 53 25 C51 28 47 28 44 28 C40 31 33 31 29 29 C26 27 24 25 24 21Z", c.body) +
      G.blink(38, 20.4, '<ellipse cx="38" cy="20" rx="3.6" ry="4.2" fill="#fff"/>' + part("glare", 39, 20, { a: 0.9, t: 6.1 }, '<circle cx="39.2" cy="20.8" r="2.4" fill="#3a1c40"/><circle cx="40" cy="19.8" r=".8" fill="#fff"/>'), 4.9) + '<ellipse cx="33" cy="25.4" rx="2.2" ry="1.2" fill="#ff8ab0" opacity=".7"/>' +
      line("M43 25 C46 26.4 49 26.2 51 24.8", c.dark, 0.9) + line("M27 18 C29 14.4 33 13 37 13", "#fff", 1.1, ' opacity=".4"'))));
  })();

  /* Pennypinch: asleep on its savings with one eye open. */
  (function () {
    var c = { body: "#b83f6d", dark: "#741f42", belly: "#f6c9a8", claw: "#fff1d0" };
    var sp = spine([[4, 60, 0.6], [6, 48, 2.2], [16, 40, 4.6], [32, 32, 11], [52, 28, 15], [70, 32, 11], [82, 36, 7.4]]);
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.4, scales: 8, spikes: [[1, 0.24, 0.9, 9, 4.6, 2.4, 0.3, "#ffcf6a"]] };
    var coins = [];
    for (var i = 0; i < 26; i++) {
      var x = 8 + (i * 37 % 94), top = 50 + Math.abs(x - 54) * 0.22;
      coins.push('<ellipse cx="' + x + '" cy="' + f(top + (i * 13 % 16)) + '" rx="5" ry="2.1" fill="' + ["#f3cc5c", "#e2b03a", "#ffdf86"][i % 3] + '" transform="rotate(' + (i * 29 % 26 - 13) + " " + x + " " + f(top) + ')"/>');
    }
    add("hoard-dragon", "Pennypinch, the hoard dragon", 116, 72, 200,
      path("M0 72 C6 56 30 46 56 46 C84 46 108 56 116 72Z", "#c9952b") +
      G.wing(48, 27, { a: 12, b: 4, t: 13, bt: 5.6 }, wing([50, 24], [40, 4], [[24, 2], [18, 12], [22, 20]], [36, 26], { skin: "#8f2c54", bone: c.dark, sag: 0.24 })) +
      limb(sp, skin, 18, 0, 4, { a0: 3, a1: 9, t: 6.6 }, path("M1 60 L4 66 L8 59Z", "#ffcf6a")) +
      part("breathe", 54, 52, { a: 0.075, t: 5.6, d: 0 }, piece(sp, skin, 18, 42)) +
      coins.join("") +
      path("M60 40 C66 44 74 48 82 50 C84 52 82 55 79 55 C70 54 60 50 55 44Z", c.body) + part("tap", 78, 52, { a: -24, t: 6.2 }, path("M80 50 L86 51 L81 52.4 L86.6 54 L81 54.6 L84 57 L78 55Z", c.claw)) +
      part("bob", 0, 0, { a: 1.8, t: 5.6, d: -0.5, cls: "m-neck" }, part("sway", 80, 38, { a: 2, t: 5.6, d: -0.9, cls: "m-neck" }, head(88, 38, 10, 0.92, { body: c.body, dark: c.dark, horns: "ram", horn: "#f3d9a4", eye: "#ffe27a", doze: 9 }))) +
      puff(111, 40, 1.6, "#f0e4d4", 7, -12, { t: 5.6, d: -0.4 }) +
      '<g transform="translate(30 50)"><path d="M-6 -6 H6 L4.6 1 C4 4 -4 4 -4.6 1Z" fill="#ffdf86"/><path d="M-1 3 H1 V7 H-1Z M-4 7 H4 V9 H-4Z" fill="#e2b03a"/><circle cy="-2" r="1.5" fill="#3f8fd0"/></g>' +
      path("M100 58 L104 54 L108 58 L104 64Z", "#5ac8a8") + path("M104 54 L108 58 L104 58Z", "#fff", ' opacity=".5"') +
      put(20, 58, '<path class="a-glint" d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2Z" fill="#fff8dc"/>') +
      put(66, 60, '<path class="a-glint" style="animation-delay:-1.2s" d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2Z" fill="#fff8dc"/>'));
  })();

  /* Frostfern: glass-thin, with fern fronds for wings. */
  (function () {
    var c = { body: "#a9d6ec", dark: "#4f86a8", belly: "#f2fbff", claw: "#ffffff" };
    var sp = spine([[4, 80, 0.5], [10, 96, 1.8], [26, 100, 3.6], [42, 90, 6.6], [50, 74, 9], [50, 58, 7.4], [48, 44, 5.6], [54, 31, 4.8], [66, 25, 4.4]]);
    function frond(x, y, a, len, col) {
      var s = line("M0 0 C" + f(len * 0.3) + " -3 " + f(len * 0.7) + " -3 " + len + " 2", "#fff", 1.4), n = Math.round(len / 4.4);
      for (var i = 1; i < n; i++) {
        var k = i / n, l = 9.5 * Math.sin(Math.PI * (0.2 + k * 0.72)) + 1.5, px = f(len * k), py = f(-2.6 * Math.sin(Math.PI * k));
        s += path("M" + px + " " + py + "q" + f(l * 0.2) + " " + f(-l * 0.7) + " " + f(l * 0.8) + " " + f(-l) + "q" + f(-l * 0.1) + " " + f(l * 0.7) + " " + f(2.2 - l * 0.8) + " " + f(l) + "Z M" + px + " " + py + "q" + f(l * 0.2) + " " + f(l * 0.7) + " " + f(l * 0.8) + " " + f(l) + "q" + f(-l * 0.1) + " " + f(-l * 0.7) + " " + f(2.2 - l * 0.8) + " " + f(-l) + "Z", col);
      }
      return put(x, y, s, "rotate(" + a + ")");
    }
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.3, scales: 12, spikes: [[1, 0.2, 0.94, 12, function (k) { return 4 + 6 * Math.sin(k * Math.PI); }, 1.8, 0.35, "#e6f8ff"]] };
    /* the fronds open and close like a fan, one after another */
    function fan(x, y, a, late, inner) { return part("wing", x, y, { a: a * 2.6, t: 12, d: late - 3 }, part("sway", x, y, { a: a, t: 5, d: late - 5 }, inner)); }
    function shard(d, a) { return path(d, a) + path(d, "none", ' stroke="#fff" stroke-width=".6" stroke-opacity=".8"'); }
    add("ice-dragon", "Frostfern, the ice dragon", 100, 108, 250,
      fan(48, 58, 7, 0, frond(48, 58, -158, 44, "#5fa9d0")) + fan(49, 56, 5.5, 0.35, frond(49, 56, -136, 52, "#7fc4e6")) + fan(51, 54, 4.5, 0.7, frond(51, 54, -114, 54, "#9ad6f0")) +
      leg(44, 80, 28, 4, c, true) +
      limb(sp, skin, 20, 0, 5, { a0: 2, a1: 11, t: 6.2 }) +
      part("breathe", 48, 92, { a: 0.02, t: 5 }, piece(sp, skin, 20, 33) +
        neckOf(sp, skin, 33, 4, { a0: 2, a1: 5, t: 7.6 }, head(69, 24, 4, 0.8, { body: c.body, dark: c.dark, horns: "crown", horn: "#e6f8ff", eye: "#2a6fd0" }) +
          puff(90, 25, 1.8, "#eafaff", 15, -2, { t: 6.1, d: 0 }) + puff(90, 25, 1.3, "#fff", 18, 4, { t: 6.1, d: -0.35 }) + puff(90, 25, 1.5, "#d8f2ff", 13, -7, { t: 6.1, d: -0.6 })) +
        part("sway", 56, 62, { a: 7, t: 4.4 }, line("M56 62 C62 64 66 68 66 73", c.body, 3) + line("M66 73 L69 76 M66 73 L65.6 77", "#fff", 1.1))) +
      leg(54, 80, 28, 4.6, c) +
      shard("M2 108 L6 90 L12 108Z", "#8fcbe8") + shard("M10 108 L16 97 L21 108Z", "#c2ecfb") + shard("M78 108 L84 88 L90 108Z", "#a9dcf2") + shard("M87 108 L93 98 L98 108Z", "#7fc4e6") +
      put(30, 22, '<path class="a-glint" d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2Z" fill="#fff"/>') +
      put(84, 91, '<path class="a-glint" style="animation-delay:-1.1s;animation-duration:3.7s" d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1Z" fill="#fff"/>'),
      { glow: [52, 52, 46], glowColor: "150, 215, 255" });
  })();

  /* Mama Bristle: wrapped round her clutch, all spikes on the outside. */
  (function () {
    var c = { body: "#8b7440", dark: "#4b3b1c", belly: "#e8d2a0", claw: "#fff1d0" };
    var sp = spine([[92, 70, 0.8], [74, 74, 3], [48, 72, 5.6], [24, 64, 9], [14, 48, 11.4], [22, 30, 12], [44, 22, 11], [64, 25, 8.4], [78, 24, 6.6], [88, 20, 6]]);
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.24, scales: 16,
      spikes: [[1, 0.22, 0.96, 15, function (k) { return 8 + 6 * Math.sin(k * Math.PI); }, 2.6, 0.35, "#e2b96c"]], ridge: [[1, 0.26, 0.9, 11, 5, 2.4, 0.4, c.dark]] };
    /* They rock in their shells, and the one that's nearly out (peek) has a
       look at the world every so often. */
    function egg(x, y, a, spot, cl, peek) {
      function lid(s) { return peek ? part("peek", 7, -3, { a: 20, t: 9.5, d: -3 }, s) : s; }
      return put(x, y, part("twitch", 0, 12, { a: peek ? 5 : 8, t: 6.5 + x % 5 }, '<g class="d-hatch"><path d="M-5 0 C-6 -6 -3 -9 0 -9 C3 -9 6 -6 5 0Z" fill="' + spot + '"/><circle cx="-2" cy="-4.6" r="1.5" fill="#fff"/><circle cx="2" cy="-4.6" r="1.5" fill="#fff"/><circle cx="-1.8" cy="-4.4" r=".8" fill="#1e1610"/><circle cx="2.2" cy="-4.4" r=".8" fill="#1e1610"/><path d="M-3.4 -8 L-5 -12 L-1.4 -9Z M3.4 -8 L5 -12 L1.4 -9Z" fill="#fff1d0"/></g>' +
        path("M-8 -2 L-5 -5 L-2.4 -1.6 L0.4 -5 L3 -1.6 L5.6 -4.6 L8 -2 C9 6 5 12 0 12 C-5 12 -9 6 -8 -2Z", a) + dots([[-4, 3], [2, 6], [4, 1.4], [-1, 8.6]], 1.1, spot) +
        lid('<g class="d-lid">' + path("M-8 -1.6 C-7.6 -10 -4 -15 0 -15 C4 -15 7.6 -10 8 -1.6 L5.6 -4.2 L3 -1.2 L0.4 -4.6 L-2.4 -1.2 L-5 -4.6Z", a) + dots([[-3, -8], [2.4, -10], [4, -6.4]], 1, spot) + '<ellipse cx="-3.4" cy="-8.6" rx="1.3" ry="3" fill="#fff" opacity=".45" transform="rotate(18 -3.4 -8.6)"/></g>')), cl);
    }
    add("nest-dragon", "Mama Bristle & her clutch", 134, 84, 250, put(9, 0,
      part("breathe", 50, 78, { a: 0.03, t: 5.2 }, piece(sp, skin, 0, 40) +
      neckOf(sp, skin, 40, 4, { a0: 1.8, a1: 4, t: 7, look: 9 }, head(92, 20, 16, 0.98, { body: c.body, dark: c.dark, horns: "crown", horn: "#e2b96c", eye: "#ff9a3a", extra: path("M20 -4 L22 -10 L24.4 -3.4Z", "#e2b96c") }))) +
      egg(46, 58, "#efe3cc", "#b58a5a") + egg(62, 60, "#cfe3da", "#5f9a88") + egg(78, 58, "#e3d4ee", "#8a68b0", "", true) +
      path("M26 66 C40 60 84 60 98 66 L94 78 C80 84 44 84 30 78Z", "#7a5532") +
      line("M26 67 C40 63 50 68 62 64 C74 60 86 65 98 67 M28 72 C42 68 54 74 68 70 C80 67 90 71 96 73 M32 78 L42 66 M52 81 L58 65 M74 81 L70 66 M88 79 L82 66", "#4a321c", 1.2) +
      part("swish", 92, 73, { a: 13, t: 7.4 }, path("M92 70 C96 74 104 74 108 69 L112 74 L104 78 C98 78 92 76 90 72Z", c.body) + path("M108 69 L119 65 L112 74Z", "#e2b96c"))));
  })();

  /* Ribbonwind: a long sky dragon tying itself in a bow above a cloud. */
  (function () {
    var c = { body: "#2f9c86", dark: "#14594c", belly: "#fbe6b4" };
    var sp = spine([[10, 104, 0.6], [22, 110, 2.6], [44, 108, 4.4], [62, 98, 5.8], [66, 84, 6.6], [50, 74, 7], [28, 66, 7], [20, 50, 7], [34, 38, 7], [54, 36, 6.6], [66, 27, 6.2], [70, 18, 5.8]], 8);
    function paw(x, y, fl) { return put(x, y, part("sway", 0, 0, { a: 16, t: 4.1 }, line("M0 0 C4 3 5 7 3 10", c.body, 3.4) + line("M3 10 L7 12 M3 10 L3.4 14.4 M3 10 L-1 13", "#fff1d0", 1.2)), fl ? "scale(-1 1)" : ""); }
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.12, scales: 34, spikes: [[1, 0.06, 0.97, 34, 5.6, 2.2, 0.7, "#f07a4a"]],
      on: [[20, paw(56, 100)], [48, paw(26, 70, true)], [72, paw(48, 42)]] };
    /* It swims: one wave, out from the middle of it to both ends. */
    var swim = { a0: 2.6, a1: 5, t: 6.2, lag: 0.62, d: 0 }, end = sp[sp.length - 1];
    add("sky-dragon", "Ribbonwind, the sky dragon", 112, 122, 300,
      cls("e-cloud", '<ellipse cx="30" cy="116" rx="22" ry="6" fill="#dfe8f2"/><ellipse cx="58" cy="117" rx="26" ry="5" fill="#eef4fa"/><circle cx="42" cy="110" r="8" fill="#eef4fa"/><circle cx="62" cy="111" r="7" fill="#dfe8f2"/><circle cx="24" cy="112" r="5" fill="#eef4fa"/>') +
      /* d-self: all but its cloud and its pearl, which stay when it flies off */
      '<g class="d-self">' + part("bob", 0, 0, { a: 4, t: 6.2, d: -1 }, part("sway", 46, 72, { a: 2, t: 9.4 },
      limb(sp, skin, 42, 0, 6, swim, part("sway", 10, 104, { a: 14, t: 3.6 }, path("M10 104 C4 102 2 96 4 91 C7 94 9 96 10 98 C10 93 13 90 16 89 C17 95 15 101 10 104Z", "#f07a4a"))) +
      piece(sp, skin, 42, 46) +
      limb(sp, skin, 46, sp.length - 1, 6, Object.assign({ cls: "m-neck" }, swim), part("look", end.x, end.y, { a: 6, t: 11, cls: "m-neck" },
      part("sway", 68, 22, { a: 7, t: 3.9 }, path("M66 26 C56 22 52 14 54 6 C58 9 60 10 62 10 C61 5 64 1 68 -1 C68 4 70 7 73 8 L74 22Z", "#f07a4a")) +
      head(74, 17, 6, 0.92, { body: c.body, dark: c.dark, horns: "antler", horn: "#e8c98a", eye: "#fff0a0", extra: part("sway", 23, 0, { a: 14, t: 3.3 }, line("M23 0 C30 0 33 -5 38 -4", "#f7c08a", 1.2)) + part("sway", 22, 2, { a: 16, t: 2.9 }, line("M22 2 C28 6 32 4 36 9", "#f7c08a", 1.2)) + path("M-6 6 C-10 10 -10 14 -7 17 C-5 13 -2 11 1 9 C1 13 3 15 6 16 C6 12 7 9 8 6Z", "#f07a4a") }))))) + "</g>" +
      part("bob", 0, 0, { a: 5, t: 4.3 }, part("breathe", 96, 44, { a: 0.3, t: 2.9 }, '<circle cx="96" cy="44" r="9" fill="#fff6d8" opacity=".25"/>') + '<circle cx="96" cy="44" r="5.4" fill="#fdf3dc"/><circle cx="94.4" cy="42.2" r="1.8" fill="#fff"/>'),
      { glow: [96, 44, 26], glowColor: "255, 236, 190" });
  })();

  /* Old Rattle: only the bones, and none the worse for it. */
  (function () {
    var B = "#e9dfc8", D = "#a4957a", GH = "#6affc8";
    var sp = spine([[4, 66, 0.8], [14, 78, 1.6], [30, 76, 2.6], [46, 62, 3.6], [62, 52, 4], [76, 44, 3.4], [82, 30, 3], [90, 22, 2.6]]);
    var verts = [];
    for (var i = 1; i < 25; i++) {
      var s = pick(sp, i / 25), r = 1.2 + s.r * 0.62;
      verts[i] = '<g transform="translate(' + f(s.x) + " " + f(s.y) + ") rotate(" + f(Math.atan2(s.ty, s.tx) * 57.3) + ')"><path d="M-1.6 ' + f(-r * 0.4) + " L0 " + f(-r * 1.9) + " L1.6 " + f(-r * 0.4) + 'Z" fill="' + D + '"/><ellipse rx="2" ry="' + f(r) + '" fill="' + B + '"/></g>';
    }
    function bones(a, b) { return verts.slice(a, b + 1).join(""); }
    /* the joint between one bone and the next */
    function at(i, a, art) { var s = pick(sp, i / 25); return { x: s.x, y: s.y, a: a, art: art }; }
    var ribs = [0.5, 0.55, 0.6, 0.65, 0.7].map(function (t, i) {
      var s = pick(sp, t), l = [15, 19, 21, 19, 14][i];
      return "M" + f(s.x) + " " + f(s.y) + "c6 " + f(l * 0.3) + " 6 " + f(l * 0.8) + " -2 " + l;
    }).join("");
    function bone(x1, y1, x2, y2, w) { return line("M" + x1 + " " + y1 + "L" + x2 + " " + y2, B, w) + dots([[x1, y1], [x2, y2]], w * 0.82, B); }
    add("bone-dragon", "Old Rattle, the bone dragon", 118, 96, 300,
      cls("a-pulse", '<ellipse cx="62" cy="64" rx="11" ry="8" fill="' + GH + '" opacity=".35"/>') +
      /* a wing with only scraps of skin left on it */
      G.wing(61, 49, { a: 16, b: 4, t: 9, bt: 5.2 }, path("M36 4 C40 10 41 16 38 22 L54 8Z M22 20 C28 22 32 26 32 31 L50 11Z", "#5d5a6a", ' opacity=".75"') +
      bone(62, 50, 55, 8, 2.6) + line("M55 8 L24 1 M55 8 L14 18 M55 8 L16 36 M55 8 L32 46", B, 1.6) + path("M53 8 L56 0 L57.6 8Z", B)) +
      bone(44, 64, 38, 78, 2.6) + bone(38, 78, 42, 92, 2.2) + bone(76, 48, 80, 70, 2.6) + bone(80, 70, 77, 92, 2.2) +
      line("M42 93 L50 95 M42 93 L44 95.4 M42 93 L37 95 M77 93 L86 95 M77 93 L79 95.4 M77 93 L72 95", B, 1.6) +
      part("breathe", 60, 54, { a: 0.05, t: 4.6 }, line(ribs, D, 3) + line(ribs, B, 1.8)) +
      chain([at(9, 3, bones(8, 9)), at(7.5, 4, bones(6, 7)), at(5.5, 6, bones(4, 5)), at(3.5, 9, bones(3, 3)), at(2.5, 12, bones(1, 2))], { t: 5.1, lag: 0.5 }) + bones(10, 17) +
      chain([at(17.5, 2.5, bones(18, 19)), at(19.5, 3, bones(20, 21)), at(21.5, 4, bones(22, 24))], { t: 6.6, lag: 0.45, cls: "m-neck" }).replace(/(<\/g>){3}$/, "") + part("look", 90, 22, { a: 8, t: 10.4, cls: "m-neck" },
      '<g transform="translate(93 20) rotate(8) scale(.96)">' + path("M-4 -6 C-10 -10 -17 -12 -24 -11 C-17 -8 -11 -4 -7 0Z M1 -8.4 C-3 -13 -9 -16 -15 -17 C-10 -12 -6 -8 -3 -5Z", D) +
        '<g transform="translate(-1 3)">' + part("chat", 0, 0, { a: 11, t: 6.4 }, '<g class="d-jaw">' + path("M-3 1 C5 3 14 3.4 23 1.6 C23 4 18 5.6 13 5.4 L4 6 L-3 4Z", B) + path("M8 2.4 L9 -.4 L10 2.4Z M12 2.6 L13 -.2 L14 2.6Z M16 2.4 L17 -.2 L18 2.4Z M20 2 L20.8 -.8 L22 1.8Z", "#fff") + "</g>") + "</g>" +
        path(UPPER, B) + path("M2 -5.4 C5 -7.4 10 -6 10.4 -3.4 C10 -.6 5 0 2.6 -1.6 C1.4 -2.8 1.2 -4.4 2 -5.4Z", "#1c1720") + path("M20.4 -2.6 L23.4 -2.4 L21.6 -.6Z", "#1c1720") +
        path("M9 2.6 L10 5.4 L11 2.6Z M13 2.6 L14 5.6 L15 2.6Z M17 2.6 L18 5.4 L19 2.6Z M21 2.8 L22 6 L23 2.6Z", "#fff") + line("M-6 1 L-2 -3 L-4 -6 M13 -5 L14.6 -2.4", D, 0.8) +
        part("glare", 6, -3.4, { a: 1.3, t: 6.9 }, cls("a-pulse", '<circle cx="6" cy="-3.4" r="3.4" fill="' + GH + '" opacity=".45"/>') + '<circle cx="6" cy="-3.4" r="1.6" fill="' + GH + '"/>') + "</g>") + "</g></g></g>",
      { glow: [66, 56, 38], glowColor: "106, 255, 200" });
  })();

  /* Brasswhistle: wound up every morning. */
  (function () {
    var B = "#c8923e", D = "#7a4f1c", C = "#b0603a", S = "#8f98a3", H = "#f2cf86";
    function gear(x, y, r, n, col, hole, c) {
      var d = "";
      for (var i = 0; i < n * 2; i++) {
        var a0 = Math.PI * i / n, a1 = Math.PI * (i + 0.72) / n, R = i % 2 ? r * 0.8 : r;
        d += (i ? "L" : "M") + f(Math.cos(a0) * R) + " " + f(Math.sin(a0) * R) + "L" + f(Math.cos(a1) * R) + " " + f(Math.sin(a1) * R);
      }
      return put(x, y, cls(c || "e-spin", path(d + "Z", col) + '<circle r="' + f(r * 0.5) + '" fill="' + hole + '"/>' + line("M" + f(-r * 0.6) + " 0H" + f(r * 0.6) + "M0 " + f(-r * 0.6) + "V" + f(r * 0.6), col, r * 0.18)));
    }
    var rivets = function (l) { return dots(l, 0.9, H); };
    var tail = [[36, 66, 6], [27, 70, 5], [19, 72, 4.2], [12, 69, 3.4], [7, 62, 2.6]].map(function (p, i) { return { x: p[0] + 3, y: p[1], a: 2 + i * 2.6, art: (i === 4 ? path("M7 62 L2 54 L9 48 L13 56Z", S) : "") + '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="' + (i % 2 ? C : B) + '"/><circle cx="' + (p[0] - 1) + '" cy="' + (p[1] - 1.4) + '" r="' + p[2] * 0.35 + '" fill="' + H + '" opacity=".6"/>' }; });
    var neck = [[76, 44, 9], [81, 36, 8], [85, 28, 7], [89, 21, 6.4]].map(function (p, i) { return { x: p[0] - 1, y: p[1] + 3, a: 1.6 + i * 0.5, art: '<rect x="' + (p[0] - p[2]) + '" y="' + (p[1] - 4) + '" width="' + p[2] * 2 + '" height="9" rx="3" fill="' + (i % 2 ? C : B) + '" transform="rotate(' + (-26 + i * 3) + " " + p[0] + " " + p[1] + ')"/>' }; });
    add("clockwork-dragon", "Brasswhistle, the clockwork dragon", 122, 96, 300,
      chain(tail, { t: 4.8, lag: 0.16, kind: "tock" }) +
      /* chimney, and the key in its back */
      '<rect x="40" y="26" width="9" height="20" fill="' + C + '"/><rect x="38" y="23" width="13" height="5" rx="1" fill="' + D + '"/>' + puff(44.5, 21, 3.4, "#dfe3e8", -6, -20, { t: 3, d: 0 }) + puff(44.5, 21, 2.8, "#cfd5dc", -2, -24, { t: 3, d: -1 }) + puff(44.5, 21, 3.1, "#eef1f4", -9, -17, { t: 3, d: -2 }) +
      put(30, 44, cls("e-crank", '<rect x="-1.2" y="-9" width="2.4" height="18" rx="1.2" fill="' + S + '"/><circle cy="-9" r="4" fill="none" stroke="' + S + '" stroke-width="2.4"/><circle cy="9" r="4" fill="none" stroke="' + S + '" stroke-width="2.4"/>')) + '<rect x="29" y="42.6" width="10" height="3" fill="' + D + '"/>' +
      /* a folding wing of brass struts and canvas */
      part("tock", 62, 42, { a: 7, t: 4.8, d: -1 }, G.wing(62, 42, { a: 20, b: 0.01, t: 9 }, path("M62 42 L56 8 L30 6 L38 16 L30 22 L42 28 L40 36 L52 38Z", "#e8d6b0") + line("M56 8 L38 16 M56 8 L42 28 M56 8 L52 38", D, 1.2) + line("M62 42 L56 8 L30 6", B, 3.2) + dots([[56, 8], [62, 42], [30, 6]], 2.4, D))) +
      '<path d="M44 84 L46 72 H54 L53 84 L57 92 V96 H42 V92Z M72 84 L72 72 H80 L81 84 L85 92 V96 H70 V92Z" fill="' + D + '"/>' +
      /* the boiler, chugging */
      part("breathe", 60, 78, { a: 0.022, t: 1.5 }, '<rect x="34" y="42" width="50" height="34" rx="15" fill="' + B + '"/><path d="M34 62 C36 72 42 76 49 76 H69 C77 76 83 71 84 60 C74 68 46 70 34 62Z" fill="#000" opacity=".18"/><path d="M42 48 C48 44.6 62 44.4 72 45" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M46 42.4 V75.6 M74 42.6 V75.4" stroke="' + D + '" stroke-width="1.6"/>' + rivets([[40, 52], [40, 60], [40, 67], [79, 52], [79, 60], [79, 67]]) +
      '<circle cx="60" cy="59" r="11.4" fill="#3a2612"/>' + gear(57, 57, 7.6, 9, H, "#3a2612") + gear(65.4, 64, 5, 7, S, "#3a2612", "e-spin-back") + '<circle cx="60" cy="59" r="11.4" fill="none" stroke="' + C + '" stroke-width="2.4"/>' + '<path d="M52 54 C54 50.6 57 49 60 49" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" fill="none" stroke-linecap="round"/>') +
      '<path d="M50 84 L52 72 H60 L59 84 L63 92 V96 H48 V92Z M78 82 L76 70 H84 L87 82 L91 92 V96 H76 V92Z" fill="' + B + '"/>' + rivets([[55, 78], [55, 92], [81, 77], [84, 92]]) +
      /* the neck, in hoops, and the head: plates and a glass eye */
      chain(neck.concat([{ x: 90, y: 19, a: 7, art: '<g transform="translate(93 17)">' + path("M-6 -6 L-20 -12 L-8 -1Z M-2 -8 L-12 -19 L2 -9Z", S) + '<g transform="translate(-1 4)"><g class="d-jaw"><path d="M-3 0 H22 V3 L16 6 H0Z" fill="' + D + '"/><path d="M8 .4 L9.4 -2 L10.8 .4Z M14 .4 L15.4 -2 L16.8 .4Z" fill="#e9edf2"/></g></g>' +
        path("M-9 5 V-5 L-3 -10 H7 L13 -5 H24 L27 -1 V4 H4Z", B) + path("M-9 5 L4 4 H27 V1 H2 L-9 2Z", "#000", ' opacity=".2"') + path("M12 4 L13.4 6.8 L14.8 4Z M18 4 L19.4 6.8 L20.8 4Z M23 4 L24.4 7.2 L25.8 4Z", "#e9edf2") +
        '<circle cx="5" cy="-3" r="4.2" fill="' + D + '"/>' + G.blink(5, -3, '<circle cx="5" cy="-3" r="2.8" fill="#8ff0ff"/><circle cx="4" cy="-4" r=".9" fill="#fff"/>') + rivets([[-5, 1], [14, -1.6], [19, -1.6]]) + '<circle cx="24" cy="-.6" r="1" fill="' + D + '"/></g>' }]), { t: 6.4, lag: 0.18, kind: "tock", cls: "m-neck" }));
  })();

  /* Bicker & Snap: two heads, one body, no agreement. */
  (function () {
    var r = { body: "#c4482e", dark: "#742213", belly: "#f7c98a" }, b = { body: "#3f7fc4", dark: "#1c4373", belly: "#d4ecfb" };
    var nr = spine([[68, 74, 12], [78, 58, 9.4], [82, 42, 7.4], [88, 28, 6.2], [97, 22, 5.6]]);
    var nb = spine([[60, 74, 12], [50, 58, 9.4], [46, 42, 7.4], [40, 28, 6.2], [31, 22, 5.6]]);
    var tr = spine([[82, 92, 5], [98, 92, 4], [110, 84, 2.6], [112, 74, 0.6]]), tb = spine([[46, 92, 5], [30, 92, 4], [18, 84, 2.6], [16, 74, 0.6]]);
    var or = { body: r.body, dark: r.dark, belly: r.belly, from: 0.05, scales: 9, belly2: -1, spikes: [[1, 0.2, 0.95, 7, 5, 2.4, 0.3, "#ffb84a"]] };
    var ob = { body: b.body, dark: b.dark, belly: b.belly, from: 0.05, scales: 9, belly2: 1, spikes: [[-1, 0.2, 0.95, 7, 5, 2.4, 0.3, "#e6f8ff"]] };
    function shake(w, d) { return G.wing(82, 62, { a: -16, b: -5, t: 10, d: d }, w); }
    var wr = wing([80, 60], [104, 34], [[124, 36], [122, 48], [112, 56]], [90, 66], { skin: "#9a3420", bone: r.dark, sag: 0.24 });
    var wb = wing([80, 60], [104, 34], [[124, 36], [122, 48], [112, 56]], [90, 66], { skin: "#2f62a0", bone: b.dark, sag: 0.24 });
    add("twin-dragon", "Bicker & Snap, the twin dragon", 128, 100, 350,
      shake(wr, -2) + mirror(64, shake(wb, -6.5)) +
      limb(tr, { body: r.body, plain: true }, 0, 21, 4, { a0: 3, a1: 10, t: 4.7 }, path("M112 74 L107 66 L114 60 L118 69Z", r.dark)) + limb(tb, { body: b.body, plain: true }, 0, 21, 4, { a0: 3, a1: 10, t: 5.5 }, path("M16 74 L21 66 L14 60 L10 69Z", b.dark)) +
      path("M64 56 C78 58 90 68 90 84 C90 92 86 98 78 98 H64Z", r.body) + path("M64 56 C50 58 38 68 38 84 C38 92 42 98 50 98 H64Z", b.body) +
      piece(nr, or, 0, 6) + piece(nb, ob, 0, 6) +
      path("M64 62 C74 66 78 76 77 98 H64Z", r.belly) + path("M64 62 C54 66 50 76 51 98 H64Z", b.belly) + line("M54 72 H74 M52 80 H76 M51.4 88 H76.6", "#6a4a5a", 0.8, ' opacity=".5"') +
      path("M78 84 C88 82 92 92 90 100 H72 C72 92 73 86 78 84Z", r.dark) + path("M50 84 C40 82 36 92 38 100 H56 C56 92 55 86 50 84Z", b.dark) + line("M76 100 V97 M82 100 V97 M87 100 V97 M41 100 V97 M46 100 V97 M52 100 V97", "#fff1d0", 1.5) +
      /* they take it in turns to have the last word */
      neckOf(nr, or, 6, 4, { a0: 2, a1: 5, t: 5.8, lt: 7, ld: -2.6, look: 9 }, head(100, 20, 4, 0.84, { body: r.body, dark: r.dark, horns: "swept", horn: "#ffdf9a", eye: "#ffe27a", chat: { t: 7, d: 0 } })) +
      neckOf(nb, ob, 6, 4, { a0: 2, a1: 5, t: 6.9, lt: 7, ld: -6.1, look: -9 }, head(28, 20, -4, 0.84, { body: b.body, dark: b.dark, horns: "ram", horn: "#e6f8ff", eye: "#bff4ff", flip: true, chat: { t: 7, d: -3.5 } })));
  })();

  /* Hush: what the dark looks like curled up. */
  (function () {
    var c = { body: "#1f1b3a", dark: "#0d0b1e", belly: "#4a4378" };
    var tail = spine([[24, 66, 7], [40, 76, 6], [62, 78, 4.6], [80, 76, 3], [90, 72, 0.8]]);
    function sheen(a, b) { return path(span(tail, 0.55, 0.8, a, b), "#7a6fc0", ' opacity=".5"'); }
    function ear(x, y, a, s) { return part("twitch", x, y, { a: a, t: 6.7 }, s); }
    add("night-dragon", "Hush, the night dragon", 118, 84, 350,
      part("breathe", 50, 82, { a: 0.045, t: 5.4, d: 0 }, path("M10 80 C2 60 12 36 38 32 C62 28 84 38 88 58 C90 70 88 80 84 82 H16Z", c.body) +
      G.wing(38, 42, { a: 9, b: 3.5, t: 12, bt: 5.4, bd: -0.4 }, path("M34 40 C30 20 40 6 60 2 C56 8 57 12 62 16 C70 12 80 14 86 20 C80 22 78 27 80 33 C86 34 90 38 92 44 C82 42 74 46 70 54 C58 44 46 40 34 40Z", "#2c2658") +
      line("M34 40 C40 24 48 10 60 2 M40 38 L62 16 M48 40 L86 20 M56 44 L80 33", c.dark, 1.4) + line("M34 40 C33 22 42 8 60 2", "#7a6fc0", 0.9, ' opacity=".6"')) +
      cls("a-twinkle", star(52, 24, 1.8, "#fff6d8") + star(24, 52, 1.6, "#dfe8ff") + star(66, 26, 1.4, "#fff6d8") + star(46, 58, 1.8, "#fff6d8")) +
      cls("a-twinkle", star(36, 48, 1.3, "#dfe8ff") + star(18, 66, 1.5, "#fff6d8") + star(60, 64, 1.4, "#dfe8ff") + star(72, 38, 1.2, "#fff6d8"), -1.3) +
      dots([[30, 60], [54, 50], [40, 68], [68, 56], [16, 58], [44, 32], [58, 34]], 0.6, "#cfd8ff")) +
      limb(tail, { body: "#26214a", plain: true, on: [[1, sheen(0, 7)], [9, sheen(6, 14)], [15, sheen(13, 21)], [22, sheen(20, 25)]] }, 0, 28, 4, { a0: 1.5, a1: 9, t: 6.1 }, part("swish", 90, 73, { a: 18, t: 7.9 }, path("M90 72 L100 66 L97 75 L102 80 L90 77Z", "#5a4fa0"))) +
      path("M66 82 C64 74 74 70 82 73 L92 82Z", "#26214a") + line("M74 82 V79 M80 82 V79 M86 82 V79.4", "#cfc4ff", 1.2) +
      /* a cat's face with horns */
      part("bob", 0, 0, { a: 1.6, t: 5.4, d: -0.5 }, part("look", 91, 60, { a: 5, t: 10.6 },
      ear(78, 29, -16, path("M72 32 C68 24 68 16 72 11 C78 14 83 20 85 26Z", "#3a3270")) + ear(103, 28, 18, path("M108 30 C113 23 113 15 110 10 C104 13 100 19 98 25Z", "#3a3270")) + path("M80 24 C76 16 77 8 81 4 C84 10 87 16 88 23Z M102 24 C106 16 106 8 103 4 C99 10 96 16 95 23Z", "#cfc4ff") +
      path("M68 44 C66 30 78 21 91 21 C104 21 115 30 113 44 C112 55 103 62 91 63 C79 62 69 55 68 44Z", c.body) + path("M70 48 C74 58 82 62.4 91 63 C100 62.4 108 58 112 48 C106 55 99 57 91 57 C83 57 76 55 70 48Z", "#000", ' opacity=".3"') +
      part("doze", 91.5, 43, { t: 11 }, '<ellipse cx="81" cy="42" rx="7.4" ry="8" fill="#f3ecff"/><ellipse cx="102" cy="42" rx="7.4" ry="8" fill="#f3ecff"/><g class="a-pulse"><ellipse cx="81" cy="42" rx="7.4" ry="8" fill="#b9a6ff" opacity=".5"/><ellipse cx="102" cy="42" rx="7.4" ry="8" fill="#b9a6ff" opacity=".5"/></g>' +
      part("glare", 91, 42, { a: 1.8, t: 8.3 }, '<ellipse cx="82" cy="42.6" rx="4.6" ry="6" fill="#0d0b1e"/><ellipse cx="101" cy="42.6" rx="4.6" ry="6" fill="#0d0b1e"/><circle cx="80.4" cy="39.6" r="1.8" fill="#fff"/><circle cx="99.4" cy="39.6" r="1.8" fill="#fff"/>')) +
      path("M89 51.6 H94 L91.5 54Z", "#7a6fc0") + line("M91.5 54 C91 56.4 88.6 57 87 56 M91.5 54 C92 56.4 94.4 57 96 56", "#7a6fc0", 1) + line("M76 26 C80 23.4 86 22.6 91 22.8", "#9a8fe0", 1.2, ' opacity=".6"'))),
      { glow: [91, 42, 40], glowColor: "150, 130, 255" });
  })();

  /* Windlass: saddled, and waiting for you to hurry up. */
  (function () {
    var c = { body: "#5b7488", dark: "#2c3d4b", belly: "#dcd6bd", claw: "#f1e8d2" }, L = "#8a4f2a", Y = "#e0b35a";
    var sp = spine([[3, 30, 0.6], [10, 46, 2.4], [24, 54, 5], [44, 54, 10], [66, 53, 12.4], [84, 48, 10.4], [98, 36, 7.4], [106, 24, 6]]);
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.3, scales: 12, spikes: [[1, 0.1, 0.52, 8, 5, 2.4, 0.4, Y], [1, 0.8, 0.97, 4, 5, 2, 0.4, Y]] };
    add("saddle-dragon", "Windlass, the saddle dragon", 138, 104, 350,
      G.wing(70, 46, { a: 17, b: 5, t: 9.6, d: -1.8 }, wing([72, 44], [74, 8], [[58, -2], [40, 6], [36, 22], [42, 36]], [58, 46], { skin: "#3f5566", bone: c.dark, sag: 0.22 })) +
      leg(44, 56, 48, 6, c, true) + leg(86, 54, 50, 5.6, c, true) +
      limb(sp, skin, 19, 0, 5, { a0: 2, a1: 10, t: 5.2 }, path("M3 30 L-1 20 L6 14 L10 24Z", Y)) +
      piece(sp, skin, 19, 36) +
      neckOf(sp, skin, 36, 3, { a0: 2.4, a1: 4.4, t: 6, d: -6, look: 8 }, head(110, 22, 6, 0.98, { body: c.body, dark: c.dark, horns: "swept", horn: "#f1e8d2", eye: "#ffd36a", extra: line("M12 -6 C11 -2 11 1 12 3.4 M12 -2 L0 1 L-7 3", L, 1.7) + dots([[12, -1.6]], 1.6, Y) })) +
      /* one foot can't wait */
      leg(54, 58, 46, 7, c) + part("tap", 78, 62, { a: -9, t: 5.3 }, leg(78, 56, 48, 6.4, c)) +
      /* saddle, girth, stirrup, reins */
      path("M76 37 C82 34 90 33 95 30 C97 34 96 40 93 43 C88 46 82 46 78 44Z", "#a8323a") + path("M78 36 C76 32 78 29 81 30 C84 33 88 33 91 29 C94 27 97 29 95 33 C92 39 82 42 78 36Z", L) + line("M80 33 C84 36 89 35 93 31", "#c98a56", 1.2) +
      line("M83 44 C84 52 83 58 80 63 M91 43 C92 49 92 53 90 57", L, 2) + part("sway", 86, 45, { a: 13, t: 2.9 }, line("M86 45 V56", L, 1.6) + path("M83 62 C83 57 89 57 89 62Z", "none", ' stroke="' + Y + '" stroke-width="1.6"')) + dots([[84, 47], [91.4, 46]], 1.2, Y) +
      G.wing(64, 47, { a: 22, b: 6, t: 9.6, d: -2 }, wing([66, 46], [60, 6], [[36, -2], [22, 10], [20, 28], [30, 42]], [52, 50], { skin: "#6f8ba0", bone: c.dark, sag: 0.24, claw: c.claw, arm: 3 })) +
      /* the reins give, half as far as the head goes */
      part("sway", 92, 30, { a: 4, t: 6, d: -5.5, cls: "m-neck" }, part("look", 92, 30, { a: 2, t: 9.6, cls: "m-neck" }, line("M121 21 C116 34 104 34 92 30", L, 1.4))));
  })();

  /* Old Grumblecrag: has been up here since before the mountain. */
  (function () {
    var c = { body: "#a29e93", dark: "#56534c", belly: "#d9d2bd", claw: "#3a3732" };
    var sp = spine([[8, 116, 0.6], [12, 100, 2.4], [20, 84, 4.6], [36, 70, 9.4], [54, 58, 12.6], [70, 46, 10], [82, 40, 7.6], [93, 42, 6.4]]);
    var skin = { body: c.body, dark: c.dark, belly: c.belly, from: 0.3, scales: 11, spikes: [[1, 0.08, 0.95, 14, function (k) { return 5 + (Math.round(k * 13) % 3) * 2.6; }, 2.6, 0.4, "#6b665e"]] };
    var far = wing([62, 46], [80, 6], [[104, 0], [110, 12], [100, 18], [106, 28]], [80, 40], { skin: "#5f5b54", bone: c.dark, sag: 0.34 });
    var near = wing([54, 50], [40, 4], [[12, 2], [16, 14], [2, 22], [12, 32], [6, 44], [20, 50]], [36, 62], { skin: "#837d71", bone: c.dark, sag: 0.36, claw: "#e8e0cc", arm: 3 });
    add("mountain-dragon", "Old Grumblecrag, the mountain dragon", 122, 124, 400,
      G.wing(68, 46, { a: 15, b: 4.5, t: 15, d: -3, bt: 7.4 }, far) +
      path("M22 124 L26 104 L20 98 L30 84 L44 80 L86 78 L96 88 L92 98 L100 108 L98 124Z", "#6b665e") + path("M70 79 L86 78 L96 88 L92 98 L100 108 L98 124 H78 L82 104 L74 94Z", "#000", ' opacity=".22"') +
      line("M44 80 L40 94 L48 104 L44 124 M62 80 L66 92 L60 102 L64 116 M30 100 L40 94 M66 92 L76 96", "#47433d", 1.3) + path("M28 86 C36 80 60 77 88 78 L94 85 C84 82 78 86 70 83 C60 80 50 87 42 84 C36 83 32 88 28 86Z", "#f2f6fa") +
      G.wing(52, 54, { a: 17, b: 5, t: 15, d: -3.3, bt: 7.4 }, near + '<ellipse cx="26" cy="24" rx="2.2" ry="4" fill="#1d1712" opacity=".6" transform="rotate(30 26 24)"/><ellipse cx="22" cy="38" rx="1.6" ry="3" fill="#1d1712" opacity=".6"/><ellipse cx="32" cy="14" rx="1.4" ry="2.6" fill="#1d1712" opacity=".6"/>') +
      limb(sp, skin, 19, 0, 5, { a0: 2, a1: 8, t: 7.6 }) +
      part("breathe", 56, 80, { a: 0.04, t: 6.8 }, piece(sp, skin, 19, 35)) +
      neckOf(sp, skin, 35, 3, { a0: 2.2, a1: 4.4, t: 9, look: 6, lt: 14 }, head(96, 43, 12, 1, { body: c.body, dark: c.dark, horns: "broken", horn: "#d9cfb6", eye: "#8fe0ff", extra: path("M2 7.6 L0 14 L5 8.4Z M7 8 L6.4 15.4 L10.4 8.4Z M12.4 8.2 L12.6 14 L15.4 8Z M-3 7 L-6.4 11.6 L-.6 7.6Z", "#d9cfb6") + line("M9 -7 L13 -3 L11.6 0", "#6e2c22", 1) }) +
        puff(119, 44, 2, "#e4ebf0", 9, -10, { t: 6.8, d: 0 }) + puff(119, 44, 1.4, "#fff", 12, -6, { t: 6.8, d: -0.4 })) +
      leg(48, 60, 24, 7, c) + leg(72, 52, 30, 6, c) +
      line("M34 66 L38 70 L36 75 M58 52 L62 56 L59 61 M74 42 L77 46", c.dark, 1, ' opacity=".6"'));
  })();

  /* Scorchwick: looking straight at you. */
  (function () {
    var W = "#7e1f1a", M = "#b0362a", D = "#2e0d10", B = "#4a1418", H = "#f0d6a8", F = "#ff9a3a";
    var half =
      G.wing(79, 54, { a: -17, b: -6, t: 9, bt: 5 }, wing([78, 46], [100, 8], [[134, 14], [130, 34], [118, 46], [104, 54]], [84, 62], { skin: M, bone: D, sag: 0.26, claw: H, arm: 3.4, sheen: "#ff7a3a" })) +
      path("M78 82 C92 80 100 90 98 104 H74Z", B) + path("M76 104 L78 98 H98 L102 104Z", D) + line("M82 104 V101 M88 104 V101 M95 104 V101.4", H, 1.8);
    var face =
      path("M76 20 C82 12 91 6 101 2 C98 12 92 21 82 27Z", H) + path("M80 28 C87 26 93 27 98 30 C92 32 87 35 81 36Z", H) + path("M79 36 C84 36 88 38 91 42 C86 42 82 43 78 43Z", H);
    add("inferno-dragon", "Scorchwick, the inferno dragon", 140, 106, 400,
      half + mirror(70, half) +
      part("breathe", 70, 104, { a: 0.035, t: 4.4, d: 0 }, path("M52 60 C46 76 48 96 56 104 H84 C92 96 94 76 88 60 C84 48 76 42 70 42 C64 42 56 48 52 60Z", W) +
      path("M60 60 C56 74 58 94 63 104 H77 C82 94 84 74 80 60 C77 52 73 50 70 50 C67 50 63 52 60 60Z", "#f0a45a") +
      part("glow", 70, 80, { a: 1, t: 4.4, d: 0 }, path("M63 62 C60 74 62 90 66 100 H74 C78 90 80 74 77 62 C75 56 65 56 63 62Z", F)) + line("M59.6 66 H80.4 M58.6 74 H81.4 M59 82 H81 M60 90 H80 M62 98 H78", D, 1, ' opacity=".5"')) +
      part("bob", 0, 0, { a: 2.6, t: 4.4, d: -0.4, cls: "m-neck" }, part("look", 70, 48, { a: 7, t: 9.8, cls: "m-neck" }, part("sway", 70, 50, { a: 2.5, t: 6.1, cls: "m-neck" },
      face + mirror(70, face) +
      '<g transform="translate(70 44)"><g class="d-maw"><path d="M-9 -4 H9 L7 10 C5 15 -5 15 -7 10Z" fill="' + D + '"/><path d="M-6 0 H6 L4.4 8 C3 11 -3 11 -4.4 8Z" fill="#ff7a1f"/><path d="M-3 2 H3 L2 7 C1 9 -1 9 -2 7Z" fill="#fff0b0"/><path d="M-7 10 L-5.4 5 L-3.6 11Z M7 10 L5.4 5 L3.6 11Z" fill="#fff7e6"/></g></g>' +
      path("M70 11 C80 11 87 18 86 28 C85 36 80 39 79 46 C78 50 62 50 61 46 C60 39 55 36 54 28 C53 18 60 11 70 11Z", W) + path("M70 11 L74 22 L72 40 H68 L66 22Z", "#a83226") + path("M61 46 C62 50 78 50 79 46 C79.4 43 80.6 41 82 38.4 C76 45 64 45 58 38.4 C59.4 41 60.6 43 61 46Z", "#000", ' opacity=".2"') +
      G.blink(70, 29.4, path("M56.6 24 L67 30 C64 33 58.6 31.4 56.6 24Z M83.4 24 L73 30 C76 33 81.4 31.4 83.4 24Z", "#ffd84a") + part("glare", 70, 29, { a: 0.9, t: 6.7 }, path("M62 27 L63.4 31 L61.6 30.6Z M78 27 L76.6 31 L78.4 30.6Z", "#1a0808"))) + line("M55.6 22.6 L67.4 29 M84.4 22.6 L72.6 29", D, 2) +
      '<ellipse cx="66.4" cy="43" rx="1.5" ry="1" fill="' + D + '"/><ellipse cx="73.6" cy="43" rx="1.5" ry="1" fill="' + D + '"/>' + path("M63 47.6 L64.4 52 L66 48.4Z M77 47.6 L75.6 52 L74 48.4Z", "#fff7e6") +
      puff(66, 43, 1.8, "#8a7a78", -12, -12, { t: 4.4, d: -0.6 }) + puff(74, 43, 1.8, "#8a7a78", 12, -12, { t: 4.4, d: -0.6 }) + puff(66, 43, 1.3, "#b0a19c", -8, -17, { t: 4.4, d: -0.2 }) + puff(74, 43, 1.3, "#b0a19c", 8, -17, { t: 4.4, d: -0.2 })))),
      { glow: [70, 62, 48], glowColor: "255, 120, 40" });
  })();

  SV.decor.register(ITEMS);
  SV.decor.dragons = { spine: spine, band: band, edge: edge };
})(typeof window !== "undefined" ? window : globalThis);
