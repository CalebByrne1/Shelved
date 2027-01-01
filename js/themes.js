/* ==========================================================================
   themes.js — what makes a theme more than a color: a topper, the piece of
   scenery standing on the bookcase's crown (a dragon on its rock, a castle
   with candles floating over it), and the fx, small things drifting across
   the back of every shelf, behind the books.

   The theme's colors, and the strip along the rest of the crown, are in
   style.css under its [data-look].
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var P = SV.decor.parts, star = P.star, dots = P.dots, flame = P.flame;
  var G = SV.rig, part = G.part;

  /* Each topper is drawn in a 240 × 64 box, its bottom edge on the crown. */
  var W = 240, H = 64;

  function candle(x, y, d) {
    return '<g class="a-bob" style="animation-delay:' + d + 's"><rect x="' + (x - 2.6) + '" y="' + y + '" width="5.2" height="15" rx=".8" fill="#f3ead6"/>' +
      '<rect x="' + (x + 0.8) + '" y="' + y + '" width="1.8" height="15" fill="#000" opacity=".1"/>' +
      '<circle cx="' + x + '" cy="' + (y - 5) + '" r="7" fill="#ffc861" opacity=".16"/>' + flame(x, y - 9, 8) + "</g>";
  }

  function rose(x, y, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#a3172a"/>' +
      '<path d="M' + (x - r * 0.5) + " " + (y - r * 0.1) + " C" + (x - r * 0.2) + " " + (y - r * 0.7) + " " + (x + r * 0.5) + " " + (y - r * 0.6) + " " + (x + r * 0.5) + " " + y +
      " C" + (x + r * 0.4) + " " + (y + r * 0.5) + " " + (x - r * 0.3) + " " + (y + r * 0.5) + " " + (x - r * 0.3) + " " + (y + r * 0.1) + '" stroke="#5e0a16" stroke-width="1" fill="none"/>' +
      '<circle cx="' + (x - r * 0.35) + '" cy="' + (y - r * 0.4) + '" r="' + r * 0.3 + '" fill="#fff" opacity=".16"/>';
  }

  function pine(x, base, h, snow) {
    var w = h * 0.42;
    return '<path d="M' + x + " " + (base - h) + " L" + (x + w) + " " + base + " H" + (x - w) + 'Z" fill="#1f3a2c"/>' +
      '<path d="M' + x + " " + (base - h) + " L" + (x + w * 0.55) + " " + (base - h * 0.45) + " C" + (x + w * 0.2) + " " + (base - h * 0.5) + " " + (x - w * 0.2) + " " + (base - h * 0.42) + " " + (x - w * 0.55) + " " + (base - h * 0.48) + 'Z" fill="' + snow + '"/>';
  }

  function medallion(a, b, beast) {
    return '<path d="M84 64 C90 56 100 54 108 56 M156 64 C150 56 140 54 132 56" stroke="' + b + '" stroke-width="3" fill="none"/>' +
      '<path d="M70 50 L100 46 L100 60 L70 62 L76 56Z M170 50 L140 46 L140 60 L170 62 L164 56Z" fill="' + a + '"/>' +
      '<path d="M70 50 L100 46 L100 60 L70 62 L76 56Z M170 50 L140 46 L140 60 L170 62 L164 56Z" fill="none" stroke="' + b + '" stroke-width="1.2"/>' +
      '<circle cx="120" cy="38" r="24" fill="' + b + '"/><circle cx="120" cy="38" r="20" fill="' + a + '"/>' +
      '<circle cx="120" cy="38" r="17.5" fill="none" stroke="' + b + '" stroke-width=".8" stroke-dasharray="2 2"/>' +
      '<g transform="translate(120 38) scale(2.3) translate(-22 -20)">' + SV.decor.beasts[beast](22, 20, b, a) + "</g>" +
      '<path d="M104 24 C108 18 114 15 120 15" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/>';
  }

  var TOPPERS = {
    dragonkeep:
      '<path d="M76 64 C80 54 96 49 120 49 C144 49 160 54 164 64Z" fill="#3a3634"/>' +
      '<path d="M84 56 C96 51 110 50 120 50 M132 52 L146 54" stroke="#55504c" stroke-width="1.4" fill="none"/>' +
      G.wing(112, 45, { a: 11, b: 3, t: 12, d: -3 }, '<path d="M112 41 L84 15 L38 8 C45 16 43 22 37 26 C47 28 49 34 43 40 C53 40 57 44 55 50 C65 46 75 46 83 52 C89 46 100 44 112 47Z" fill="#24202c"/>' +
        '<path d="M84 15 L37 26 M84 15 L43 40 M84 15 L55 50 M84 15 L83 52" stroke="#3a3444" stroke-width="1.1"/><path d="M112 41 L84 15 L38 8" stroke="#0c0b10" stroke-width="2.6" fill="none" stroke-linejoin="round"/>' +
        '<path d="M112 40 L84 14 L39 7.5" stroke="#c8622e" stroke-opacity=".45" stroke-width=".9" fill="none"/>') +
      G.wing(128, 45, { a: -11, b: -3, t: 12, d: -3 }, '<path d="M128 41 L156 15 L202 8 C195 16 197 22 203 26 C193 28 191 34 197 40 C187 40 183 44 185 50 C175 46 165 46 157 52 C151 46 140 44 128 47Z" fill="#24202c"/>' +
        '<path d="M156 15 L203 26 M156 15 L197 40 M156 15 L185 50 M156 15 L157 52" stroke="#3a3444" stroke-width="1.1"/><path d="M128 41 L156 15 L202 8" stroke="#0c0b10" stroke-width="2.6" fill="none" stroke-linejoin="round"/>' +
        '<path d="M128 40 L156 14 L201 7.5" stroke="#c8622e" stroke-opacity=".45" stroke-width=".9" fill="none"/>') +
      part("swish", 109, 58, { a: 9, t: 7.1 }, '<path d="M112 54.6 L110 55 C96 59 84 57 78 51 C80 57 90 63 110 61 L112 60.8Z" fill="#121116"/>') +
      part("breathe", 120, 58, { a: 0.045, t: 5.1 }, '<path d="M107 57 C105 44 111 35 120 33 C129 35 135 44 133 57Z" fill="#121116"/>' +
        '<path d="M120 33 C114 36 110 44 109 52" stroke="#fff" stroke-opacity=".08" stroke-width="2" fill="none"/>') +
      part("sway", 122, 41, { a: 4, t: 6.7 }, '<path d="M118 39 C120 29 126 21 134 17 L146 19 C150 20 152 22 150 24 L140 26 C134 27 128 33 126 41 L122 44Z" fill="#121116"/>' +
        part("look", 133, 20, { a: 6, t: 10.3 }, '<path d="M131 19 L134 17 L146 19 C150 20 152 22 150 24 L140 26 L134 28Z" fill="#121116"/>' +
        '<path d="M134 17 L127 6 L137.5 15.5Z M138.5 16 L137 6 L142 16Z" fill="#cfc4ae"/>' +
        '<g class="a-pulse"><circle cx="141" cy="20" r="3" fill="#ffb347" opacity=".5"/></g>' + G.blink(141, 20, '<circle cx="141" cy="20" r="1.4" fill="#ffd36a"/>')) ) +
      '<path d="M114 57 L112 64 M126 57 L128 64" stroke="#121116" stroke-width="4" stroke-linecap="round"/>',

    starlit:
      '<path d="M40 64 V54 H48 V46 H56 V56 H62 V40 H70 V52 H78 V44 H86 V58 H92 V36 H98 V30 H102 V36 H108 V50 H114 V42 H126 V52 H132 V38 H140 V48 H146 V32 H150 V26 H154 V32 H158 V54 H166 V44 H174 V56 H182 V48 H190 V58 H200 V64Z" fill="#0d1030"/>' +
      dots([[51, 58], [66, 46], [73, 56], [95, 40], [100, 33], [119, 47], [136, 43], [152, 30], [149, 38], [170, 50], [186, 54], [83, 50], [162, 58], [110, 54]], 0.9, "#ffe3a0") +
      '<path d="M128 6 C116 6 108 14 108 24 C108 34 116 42 127 42 C131 42 134 41 137 39 C127 39 120 32 120 23 C120 14 126 8 134 7 C132 6.4 130 6 128 6Z" fill="#eef1fb"/>' +
      '<circle cx="124" cy="24" r="20" fill="#c8d4ff" opacity=".1"/>' +
      '<g class="a-twinkle">' + star(64, 18, 3, "#f4f6ff") + star(176, 14, 3.4, "#f4f6ff") + star(92, 8, 2, "#f4f6ff") + "</g>" +
      '<g class="a-twinkle" style="animation-delay:-1.5s">' + star(150, 8, 2.4, "#f4f6ff") + star(200, 30, 2, "#f4f6ff") + star(40, 32, 2.2, "#f4f6ff") + "</g>" +
      '<g class="a-twinkle" style="animation-delay:-.8s">' + star(30, 12, 1.6, "#f4f6ff") + star(210, 10, 1.6, "#f4f6ff") + star(104, 18, 1.4, "#f4f6ff") + "</g>",

    wizard:
      '<path d="M66 64 V44 H72 V40 H76 V44 H82 V40 H86 V44 H92 V64Z M148 64 V44 H154 V40 H158 V44 H164 V40 H168 V44 H174 V64Z" fill="#3a3540"/>' +
      '<path d="M90 64 V34 H150 V64Z" fill="#3a3540"/>' +
      '<path d="M80 64 V24 H92 V64Z M148 64 V24 H160 V64Z" fill="#433d4a"/><path d="M78 24 L86 4 L94 24Z M146 24 L154 4 L162 24Z" fill="#2b2633"/>' +
      '<path d="M108 64 V18 H132 V64Z" fill="#4a4452"/><path d="M106 18 L120 0 L134 18Z" fill="#2b2633"/>' +
      '<path d="M116 64 V54 C116 50 124 50 124 54 V64Z" fill="#1a1620"/>' +
      [[86, 34], [86, 46], [154, 34], [154, 46], [120, 28], [114, 40], [126, 40], [100, 46], [140, 46]].map(function (p) {
        return '<rect x="' + (p[0] - 1.6) + '" y="' + p[1] + '" width="3.2" height="5" rx="1.6" fill="#ffcf7a"/>';
      }).join("") +
      candle(28, 26, 0) + candle(50, 14, -1) + candle(190, 16, -1.7) + candle(212, 28, -0.5) + candle(102, 6, -2.2) + candle(140, 4, -1.4),

    rosethorn:
      '<path d="M4 62 C40 40 80 54 120 42 C160 30 200 52 236 60" stroke="#26341f" stroke-width="3.4" fill="none"/>' +
      '<path d="M26 50 L22 45 L29 48Z M52 46 L52 40 L56 46Z M88 50 L90 44 L93 50Z M150 38 L150 32 L154 38Z M186 46 L188 40 L191 46Z M214 54 L218 48 L219 55Z M104 46 L100 41 L107 44Z" fill="#26341f"/>' +
      '<path d="M40 52 C34 46 28 48 26 52 C30 54 36 54 40 52Z M96 46 C100 40 106 40 108 44 C104 47 100 47 96 46Z M144 38 C140 32 134 32 132 36 C136 39 140 40 144 38Z M200 50 C204 44 210 44 212 48 C208 51 204 52 200 50Z" fill="#3d6b40"/>' +
      rose(70, 46, 8) + rose(120, 36, 11) + rose(172, 40, 8.5) + rose(30, 56, 5.5) + rose(214, 56, 5.5) +
      '<g transform="translate(118 50)"><path class="a-petal" d="M0 0 C2 -2 4 -1 4 1 C3 3 1 3 0 0Z" fill="#b3142c"/></g>' +
      '<g transform="translate(74 54)"><path class="a-petal" style="animation-delay:-3s" d="M0 0 C2 -2 4 -1 4 1 C3 3 1 3 0 0Z" fill="#b3142c"/></g>',

    wardrobe:
      pine(52, 64, 46, "#eef3f8") + pine(70, 64, 30, "#eef3f8") + pine(186, 64, 44, "#eef3f8") + pine(170, 64, 28, "#eef3f8") +
      /* A cabin with someone home. */
      '<path d="M138 26 C136 20 142 18 140 12 C138.6 8 142 6 142 3" fill="none" stroke="#e8eef4" stroke-width="2" stroke-linecap="round" opacity=".35"/>' +
      '<rect x="134" y="24" width="7" height="16" fill="#5a4a40"/><rect x="133" y="22" width="9" height="3.4" rx="1.6" fill="#f4f7fb"/>' +
      '<rect x="98" y="38" width="46" height="26" fill="#6b4630"/><path d="M98 43.2 H144 M98 48.4 H144 M98 53.6 H144 M98 58.8 H144" stroke="#4a2e1e" stroke-width="1"/>' +
      '<circle cx="110" cy="50" r="17" fill="#ffd98a" opacity=".16"/><rect x="104" y="44" width="12" height="11" fill="#ffd98a" stroke="#38241a" stroke-width="1.4"/><path d="M110 44 V55 M104 49.5 H116" stroke="#38241a" stroke-width="1"/>' +
      '<path d="M124 64 V47 C124 43.4 134 43.4 134 47 V64Z" fill="#38241a"/><circle cx="131.4" cy="56" r=".9" fill="#d8a95e"/>' +
      '<path d="M91 40 C90 37.6 91.4 36.4 93.4 35 L117 19 C119.6 17.2 122.4 17.2 125 19 L148.6 35 C150.6 36.4 152 37.6 151 40 C149 42.4 146.6 41.6 144 40.4 C136 42.6 130 39.8 121 41.2 C112 42.4 106 39.6 98 41 C95 42 92.6 42.4 91 40Z" fill="#f4f7fb"/>' +
      dots([[40, 20], [90, 10], [150, 30], [200, 14], [222, 40], [20, 44], [100, 40], [140, 6]], 1.2, "#fff", ' opacity=".85"'),

    wonderland:
      '<g transform="rotate(-14 86 44)"><rect x="70" y="24" width="24" height="34" rx="2" fill="#f6f1e6" stroke="#c9c0ae" stroke-width=".8"/><path d="M82 34 C78 30 74 34 82 42 C90 34 86 30 82 34Z" fill="#b3141c"/></g>' +
      '<g transform="rotate(10 150 46)"><rect x="138" y="28" width="24" height="34" rx="2" fill="#f6f1e6" stroke="#c9c0ae" stroke-width=".8"/><path d="M150 36 L144 44 L150 52 L156 44Z" fill="#b3141c"/></g>' +
      '<g transform="rotate(-4 118 48)"><rect x="104" y="30" width="24" height="34" rx="2" fill="#f6f1e6" stroke="#c9c0ae" stroke-width=".8"/><path d="M116 38 C110 42 110 48 114 49 L113 54 H119 L118 49 C122 48 122 42 116 38Z" fill="#1d1b1e"/></g>' +
      '<circle cx="120" cy="22" r="17" fill="#c9a050"/><circle cx="120" cy="22" r="14" fill="#f6f0e0"/>' +
      '<path d="M120 22 V13 M120 22 L127 25" stroke="#2a2420" stroke-width="1.4" stroke-linecap="round"/><circle cx="120" cy="22" r="1.3" fill="#2a2420"/>' +
      '<circle cx="120" cy="3.6" r="3" fill="none" stroke="#c9a050" stroke-width="1.6"/>' +
      '<path d="M172 64 C170 56 176 52 184 52 H196 C202 52 204 58 200 64Z" fill="#e8f0f6"/><path d="M200 56 C206 56 208 60 204 62" stroke="#e8f0f6" stroke-width="2.4" fill="none"/>' +
      '<path d="M176 56 H198" stroke="#6e9bc2" stroke-width="2"/><ellipse cx="188" cy="52" rx="11" ry="2" fill="#c4956a"/>' +
      '<path d="M40 64 C40 54 50 48 58 52 C54 54 52 58 54 64Z" fill="#f2efe8"/><circle cx="56" cy="46" r="5" fill="#f2efe8"/><path d="M54 42 C52 34 54 28 56 28 C57 32 57 38 57 42 M58 42 C60 34 62 30 63 31 C63 35 61 39 60 43" fill="#f2efe8"/><circle cx="58" cy="45.4" r=".9" fill="#c4232e"/>',

    lion: function () { return medallion("#a84e24", "#f3e2c0", "fox"); },
    serpent: function () { return medallion("#56683a", "#efe6cf", "stag"); },
    eagle: function () { return medallion("#2a7f86", "#f3b890", "heron"); },
    badger: function () { return medallion("#5e3158", "#f0b04a", "bear"); }
  };

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; }

  function topper(lookId) {
    var t = own(TOPPERS, lookId);
    if (!t) return "";
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">' +
      (typeof t === "function" ? t() : t) + "</svg>";
  }

  /* ----------------------------------------------------------------- fx */

  var COUNTS = { embers: 7, stars: 14, motes: 8, sparks: 8, petals: 5, cards: 5, snow: 12 };

  /* The same row always gets the same particles, so a re-render doesn't
     make them jump. */
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function fx(kind, row) {
    var n = own(COUNTS, kind);
    if (!n) return "";
    var r = rng(SV.util.hash(kind) + row * 7919);
    var html = "";
    for (var i = 0; i < n; i++) {
      var t = kind === "stars" ? 2 + r() * 3 : kind === "embers" ? 5 + r() * 5 : kind === "motes" || kind === "sparks" ? 8 + r() * 6 : kind === "petals" || kind === "cards" ? 9 + r() * 6 : 7 + r() * 6;
      html += '<b style="--x:' + (r() * 100).toFixed(1) + "%;--y:" + (8 + r() * 70).toFixed(1) + "%;--s:" + (kind === "stars" ? 1 + r() * 2 : 2 + r() * 3).toFixed(1) +
        "px;--dx:" + (r() * 40 - 20).toFixed(0) + "px;--t:" + t.toFixed(1) + "s;--d:" + (-r() * t).toFixed(1) + 's"></b>';
    }
    return '<i class="fx fx-' + kind + '" aria-hidden="true">' + html + "</i>";
  }

  SV.themes = { topper: topper, fx: fx, has: function (id) { return !!own(TOPPERS, id); } };
})(typeof window !== "undefined" ? window : globalThis);
