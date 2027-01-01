/* ==========================================================================
   decor.js — the decorations you can stand on the shelves.

   Each one is a small SVG drawn at shelf scale: its viewBox is its size in
   px on the shelf (books are 22px to the inch, so a 74px fern is about
   3½ inches tall), and its bottom edge is the shelf it stands on. Light
   comes from the upper left, as it does on the spines.

   No ids inside the drawings — the same decoration can be on the shelf
   twice, and in the catalogue sheet at the same time.

   Things that give off light have a `glow` ([x, y, radius] in the
   drawing's own px): the shelf paints a soft pool of light there, over the
   shadow on the shelf. A `flame` class on a flame makes it flicker (unless
   Reduce Motion is on). `glowColor` ("r, g, b") tints that pool, for a
   light that isn't a flame.

   Most decorations are free. One with a `cost` is bought with coins in the
   Reading Pass shop; one marked `excl` is only ever earned — the Reading
   Pass and the challenges (rewards.js) hand those out. The animated ones
   move with the a-* classes in style.css.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  var G = SV.rig, part = G.part, chain = G.chain, ribbon = G.ribbon, blink = G.blink;

  /* The first six fill in from decor-enchanted.js, decor-worlds.js and
     decor-rare.js (and decor-enchanted.js adds to Dragons and Animals). */
  var GROUPS = ["Enchanted", "Dragons", "Wizardry", "Faerie", "Legends", "Rare", "Plants", "Cozy", "Curios", "Art", "Animals", "Bookish", "Seasonal"];

  /* Bits several drawings share. */
  function pot(x, y, w, h, body, rim) {
    var r = x + w, inset = w * 0.09;
    return '<path d="M' + x + " " + y + " H" + r + " L" + (r - inset) + " " + (y + h) + " H" + (x + inset) + 'Z" fill="' + body + '"/>' +
      '<path d="M' + (x - 2) + " " + (y - 3) + " H" + (r + 2) + " V" + (y + 2) + " H" + (x - 2) + 'Z" fill="' + rim + '"/>' +
      '<path d="M' + (x + w * 0.66) + " " + (y + 2) + " H" + r + " L" + (r - inset) + " " + (y + h) + " H" + (x + w * 0.62) + 'Z" fill="#000" opacity=".14"/>';
  }
  function flame(cx, top, h) {
    var w = h * 0.36, b = top + h;
    return '<g class="flame"><path d="M' + cx + " " + top + " C" + (cx + w) + " " + (top + h * 0.42) + " " + (cx + w * 1.05) + " " + (top + h * 0.7) + " " + cx + " " + b +
      " C" + (cx - w * 1.05) + " " + (top + h * 0.7) + " " + (cx - w) + " " + (top + h * 0.42) + " " + cx + " " + top + 'Z" fill="#ffc861"/>' +
      '<path d="M' + cx + " " + (top + h * 0.4) + " C" + (cx + w * 0.5) + " " + (top + h * 0.62) + " " + (cx + w * 0.5) + " " + (top + h * 0.78) + " " + cx + " " + (b - h * 0.1) +
      " C" + (cx - w * 0.5) + " " + (top + h * 0.78) + " " + (cx - w * 0.5) + " " + (top + h * 0.62) + " " + cx + " " + (top + h * 0.4) + 'Z" fill="#fff4cf"/></g>';
  }
  /* A monstera leaf, stem end at (0,0), pointing up. */
  var LEAF = "M0 0 C-3 0 -7 -1 -11 -3 L-7 -9 L-14 -6 C-17 -9 -19 -13 -19 -18 L-9 -22 L-18 -25 C-15 -31 -8 -35 0 -34 " +
    "C8 -35 15 -31 18 -25 L9 -22 L19 -18 C19 -13 17 -9 14 -6 L7 -9 L11 -3 C7 -1 3 0 0 0Z";
  function leaf(x, y, rot, scale, fill) {
    return '<g transform="translate(' + x + " " + y + ") rotate(" + rot + ") scale(" + scale + ')">' +
      '<path d="' + LEAF + '" fill="' + fill + '"/><path d="M0 -2 V-31" stroke="#2f5236" stroke-width="1.2" fill="none"/></g>';
  }
  function tulip(x, y, fill, inner) {
    return '<g transform="translate(' + x + " " + y + ')">' +
      '<path d="M-6 0 C-7 -6 -6 -11 -4.5 -13 L-2 -9 L0 -14 L2 -9 L4.5 -13 C6 -11 7 -6 6 0 C4 3.5 -4 3.5 -6 0Z" fill="' + fill + '"/>' +
      '<path d="M-2 -9 L0 -14 L2 -9 C1.5 -4 -1.5 -4 -2 -9Z" fill="' + inner + '"/></g>';
  }
  function star(cx, cy, r, fill) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      pts.push((cx + Math.cos(a) * rr).toFixed(1) + " " + (cy + Math.sin(a) * rr).toFixed(1));
    }
    return '<path d="M' + pts.join(" L") + 'Z" fill="' + fill + '"/>';
  }
  function dots(list, r, fill, extra) {
    return list.map(function (p) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="' + fill + '"' + (extra || "") + "/>";
    }).join("");
  }

  var ITEMS = [

    /* ------------------------------------------------------------ plants */

    { id: "fern", name: "Fern", group: "Plants", w: 58, h: 74, art:
      '<path d="M29 40 C22 28 10 26 4 30 C12 31 20 36 27 44Z" fill="#4f7a45"/>' +
      '<path d="M29 40 C30 24 40 12 52 12 C44 18 37 28 31 42Z" fill="#5f8f52"/>' +
      '<path d="M29 42 C24 22 26 8 32 2 C33 14 33 28 31 42Z" fill="#6ea35e"/>' +
      '<path d="M30 42 C38 34 50 34 56 40 C47 39 39 41 32 46Z" fill="#4a7240"/>' +
      '<path d="M28 42 C20 38 9 40 2 47 C11 45 19 45 27 47Z" fill="#567f4a"/>' +
      '<path d="M14 46 H44 L40 74 H18 Z" fill="#b5653f"/>' +
      '<path d="M12 44 H46 V50 H12 Z" fill="#c97a51"/>' +
      '<path d="M18 74 H40 L41 68 H17Z" fill="#000" opacity=".18"/>' },

    { id: "succulent", name: "Succulent", group: "Plants", w: 44, h: 42, art:
      '<g transform="translate(22 24)">' +
        '<ellipse cy="-8" rx="4.6" ry="10" fill="#5f8a70" transform="rotate(-72)"/>' +
        '<ellipse cy="-8" rx="4.6" ry="10" fill="#5f8a70" transform="rotate(72)"/>' +
        '<ellipse cy="-8" rx="4.8" ry="10.5" fill="#6f9c80" transform="rotate(-38)"/>' +
        '<ellipse cy="-8" rx="4.8" ry="10.5" fill="#6f9c80" transform="rotate(38)"/>' +
        '<ellipse cy="-9" rx="5" ry="11" fill="#7fae8f"/>' +
        '<ellipse cy="-5" rx="3.6" ry="7" fill="#93c2a2" transform="rotate(-24)"/>' +
        '<ellipse cy="-5" rx="3.6" ry="7" fill="#93c2a2" transform="rotate(24)"/>' +
        '<ellipse cy="-4" rx="2.6" ry="5" fill="#a9d3b4"/>' +
        '<circle cx="-15.5" cy="-11" r="1.3" fill="#d98b8b"/><circle cx="15.5" cy="-11" r="1.3" fill="#d98b8b"/><circle cy="-19.5" r="1.3" fill="#d98b8b"/>' +
      "</g>" + pot(9, 27, 26, 15, "#c4704a", "#d4825a") },

    { id: "cactus", name: "Cactus", group: "Plants", w: 38, h: 78, art:
      '<path d="M15 46 H10 a4 4 0 0 1 -4 -4 V32 a3 3 0 0 1 6 0 V40 H15Z" fill="#5a8f57"/>' +
      '<path d="M27 40 H31 a4 4 0 0 0 4 -4 V26 a3 3 0 0 0 -6 0 V34 H27Z" fill="#4f8250"/>' +
      '<path d="M15 60 V22 a6 6 0 0 1 12 0 V60Z" fill="#5a8f57"/>' +
      '<path d="M23 60 V17.5 a6 6 0 0 1 4 4.5 V60Z" fill="#000" opacity=".12"/>' +
      '<path d="M21 18 V58" stroke="#7bb174" stroke-width="1.3"/><path d="M17.5 21 V58 M24.5 21 V58" stroke="#4a7c48" stroke-width="1"/>' +
      '<path d="M8.5 31 V40 M32 25 V34" stroke="#7bb174" stroke-width="1"/>' +
      '<circle cx="21" cy="15" r="3.4" fill="#e8869b"/><circle cx="21" cy="15" r="1.4" fill="#f6c0cb"/>' +
      pot(8, 59, 22, 19, "#ece3cf", "#f6efe0") +
      '<path d="M8.6 67 H29.4 L29.1 70 H8.9Z" fill="#c9a56a"/>' },

    { id: "snake-plant", name: "Snake plant", group: "Plants", w: 50, h: 124, art:
      '<path d="M14 98 C9 70 9 40 13 14 C17 40 20 70 21 98Z" fill="#3e6a45" stroke="#c8bb5a" stroke-width="1.1"/>' +
      '<path d="M27 98 C28 70 32 44 39 22 C39 48 36 74 34 98Z" fill="#3a6340" stroke="#c8bb5a" stroke-width="1.1"/>' +
      '<path d="M20 98 C17 62 19 26 24 2 C28 28 29 64 28 98Z" fill="#4a7a4f" stroke="#c8bb5a" stroke-width="1.1"/>' +
      '<path d="M17 98 C15 80 16 62 18 48 C21 62 22 80 22 98Z" fill="#5c8c55"/>' +
      '<path d="M30 98 C30 84 33 70 37 60 C37 74 36 86 35 98Z" fill="#567f4c"/>' +
      '<path d="M12.5 40 h4 M12 58 h5.5 M21.5 28 h5 M21 46 h6 M21 66 h6.5 M31.5 50 h4 M30 70 h5" stroke="#7aa56f" stroke-width="1.6" opacity=".7"/>' +
      pot(11, 96, 28, 28, "#33404b", "#46535e") },

    { id: "monstera", name: "Monstera", group: "Plants", w: 92, h: 130, art:
      '<path d="M46 100 C45 84 38 70 30 62 M46 100 C48 80 56 64 64 54 M46 100 C46 82 45 64 46 46 M46 100 C40 88 32 84 25 86 M46 100 C52 90 60 86 67 88" stroke="#4f7a45" stroke-width="2" fill="none"/>' +
      leaf(25, 86, -62, 0.74, "#3f6b46") + leaf(67, 88, 62, 0.74, "#3f6b46") +
      leaf(30, 62, -36, 0.95, "#4a7a4f") + leaf(64, 54, 34, 0.95, "#4a7a4f") +
      leaf(46, 46, 0, 1.12, "#557f4a") +
      '<path d="M24 100 H68 L64 130 H28Z" fill="#cdb48a"/>' +
      '<path d="M25 108 H67 M26 116 H66 M27 124 H65" stroke="#a88d5f" stroke-width="1.5"/>' +
      '<path d="M30 102 V130 M38 102 V130 M46 102 V130 M54 102 V130 M62 102 V130" stroke="#a88d5f" stroke-width=".8" opacity=".6"/>' +
      '<path d="M22 97 H70 V103 H22Z" fill="#dcc59c"/>' +
      '<path d="M54 103 H68 L64 130 H52Z" fill="#000" opacity=".12"/>' },

    { id: "bonsai", name: "Bonsai", group: "Plants", w: 76, h: 74, art:
      '<path d="M40 60 C36 52 44 46 38 38 C33 31 40 26 46 22" stroke="#5a3b26" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M38 40 C30 38 24 36 18 31 M42 31 C48 31 53 33 57 37" stroke="#5a3b26" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="18" cy="28" rx="14" ry="8" fill="#4a7542"/><ellipse cx="16" cy="25" rx="10" ry="5.5" fill="#5f8f52"/>' +
      '<ellipse cx="58" cy="33" rx="13" ry="7.5" fill="#4a7542"/><ellipse cx="57" cy="30" rx="9" ry="5" fill="#5f8f52"/>' +
      '<ellipse cx="46" cy="17" rx="16" ry="9" fill="#4a7542"/><ellipse cx="44" cy="13" rx="11" ry="6" fill="#6ea35e"/>' +
      '<path d="M8 61 H68 L64 70 H12Z" fill="#6e4a3a"/><path d="M6 58 H70 V62 H6Z" fill="#82594a"/>' +
      '<path d="M14 70 h6 v4 h-6Z M56 70 h6 v4 h-6Z" fill="#4e3328"/>' +
      '<path d="M50 62 H68 L64 70 H48Z" fill="#000" opacity=".14"/>' },

    { id: "tulips", name: "Tulips", group: "Plants", w: 46, h: 108, art:
      '<path d="M21 104 C20 70 15 44 12 26 M23 104 C23 68 24 40 24 18 M25 104 C27 72 31 46 35 30" stroke="#4f7a45" stroke-width="1.8" fill="none"/>' +
      '<path d="M22 78 C14 66 10 54 11 44 C16 54 20 64 23 76Z" fill="#5f8f52"/><path d="M24 78 C32 68 36 58 36 48 C31 58 27 66 24 76Z" fill="#4f7a45"/>' +
      tulip(12, 26, "#d2453f", "#a8322e") + tulip(24, 18, "#e07a8f", "#c65a72") + tulip(35, 30, "#e9b949", "#c9952b") +
      '<path d="M14 72 H32 C35 80 37 90 35 100 C34 106 30 108 23 108 C16 108 12 106 11 100 C9 90 11 80 14 72Z" fill="#cfe6e6" fill-opacity=".22" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>' +
      '<path d="M11.4 88 H34.6 C35.2 93 35.2 97 34.6 100 C33.6 105 30 107 23 107 C16 107 12.4 105 11.4 100 C10.8 97 10.8 93 11.4 88Z" fill="#96c8d2" fill-opacity=".28"/>' +
      '<path d="M15 78 C13 86 13 96 15 102" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" fill="none"/>' },

    { id: "pampas", name: "Pampas grass", group: "Plants", w: 60, h: 172, art:
      '<path d="M28 120 C26 92 18 64 13 40 M30 120 C30 88 30 54 31 24 M32 120 C35 94 42 70 49 48" stroke="#b9a47c" stroke-width="1.4" fill="none"/>' +
      '<ellipse cx="13" cy="40" rx="7.5" ry="27" fill="#e2d2b0" transform="rotate(-13 13 40)"/>' +
      '<ellipse cx="13" cy="38" rx="4" ry="20" fill="#efe3c8" transform="rotate(-13 13 38)"/>' +
      '<ellipse cx="49" cy="48" rx="7.5" ry="25" fill="#e2d2b0" transform="rotate(16 49 48)"/>' +
      '<ellipse cx="49" cy="46" rx="4" ry="18" fill="#efe3c8" transform="rotate(16 49 46)"/>' +
      '<ellipse cx="31" cy="26" rx="8.5" ry="26" fill="#e8dbbe"/><ellipse cx="31" cy="24" rx="4.5" ry="19" fill="#f5ecd9"/>' +
      '<path d="M8 24 l3 3 M7 34 l4 3 M9 46 l3 3 M27 12 l3 3 M26 24 l4 3 M27 36 l3 3 M45 36 l3 3 M46 48 l3 3 M44 58 l3 3" stroke="#c9b48c" stroke-width=".8"/>' +
      '<path d="M22 122 H38 C38 128 46 134 46 148 C46 164 40 172 30 172 C20 172 14 164 14 148 C14 134 22 128 22 122Z" fill="#e8dfcd"/>' +
      '<path d="M20 118 H40 V123 H20Z" fill="#f2ebdc"/>' +
      '<path d="M15 150 H45" stroke="#c9b48c" stroke-width="2"/>' +
      '<path d="M34 124 C38 132 46 136 46 148 C46 164 40 172 30 172 C36 166 39 156 38 146 C38 136 35 130 34 124Z" fill="#000" opacity=".1"/>' },

    /* -------------------------------------------------------------- cozy */

    { id: "candle", name: "Candle", group: "Cozy", w: 26, h: 62, glow: [13, 11, 34], art:
      '<rect x="6" y="20" width="14" height="42" rx="2" fill="#efe5d1"/>' +
      '<rect x="14.5" y="20" width="5.5" height="42" rx="1.5" fill="#000" opacity=".09"/>' +
      '<path d="M6 22 C6 19 20 19 20 22 C20 24 18 25 17 29 C16 25 14 24 12 24 C10 24 9 26 8.5 30 C8 26 6 25 6 22Z" fill="#f8f0e0"/>' +
      '<path d="M13 21 V16" stroke="#2a2420" stroke-width="1.2"/>' + flame(13, 3, 13) },

    { id: "candles", name: "Candle trio", group: "Cozy", w: 58, h: 64, glow: [29, 16, 46], art:
      '<rect x="5" y="26" width="13" height="34" rx="2" fill="#e9dcc2"/><rect x="21" y="16" width="15" height="44" rx="2" fill="#f1e7d4"/><rect x="40" y="34" width="13" height="26" rx="2" fill="#e3d4b8"/>' +
      '<path d="M13 26 h5 v34 h-5Z M30 16 h6 v44 h-6Z M48 34 h5 v26 h-5Z" fill="#000" opacity=".08"/>' +
      '<path d="M11.5 26 V22 M28.5 16 V12 M46.5 34 V30" stroke="#2a2420" stroke-width="1.1"/>' +
      flame(11.5, 11, 11) + flame(28.5, 1, 11) + flame(46.5, 19, 11) +
      '<rect x="1" y="59" width="56" height="5" rx="2.5" fill="#c9a050"/><path d="M3 60 H55" stroke="#e6c37a" stroke-width="1"/>' },

    { id: "lamp", name: "Banker’s lamp", group: "Cozy", w: 80, h: 112, glow: [40, 72, 70], art:
      '<rect x="38" y="44" width="4" height="58" fill="#c9a050"/><rect x="40.6" y="44" width="1.4" height="58" fill="#000" opacity=".2"/>' +
      '<circle cx="40" cy="72" r="3.2" fill="#e2bd6e"/>' +
      '<path d="M60 56 V76" stroke="#c9a050" stroke-width="1"/><circle cx="60" cy="78" r="2.2" fill="#e2bd6e"/>' +
      '<path d="M6 54 C6 40 16 34 40 34 C64 34 74 40 74 54 Z" fill="#2f6b4f"/>' +
      '<path d="M12 50 C13 42 22 38 40 38" stroke="#6bb38f" stroke-width="2.5" fill="none" opacity=".8"/>' +
      '<path d="M52 36 C66 38 72 44 72 54 H60 C60 46 58 40 52 36Z" fill="#000" opacity=".18"/>' +
      '<rect x="5" y="52" width="70" height="4" rx="2" fill="#c9a050"/>' +
      '<path d="M10 57.5 H70" stroke="#fff2c2" stroke-width="2" opacity=".75"/>' +
      '<rect x="14" y="99" width="52" height="7" rx="3" fill="#c9a050"/>' +
      '<path d="M14 105 H66 C66 109 60 112 40 112 C20 112 14 109 14 105Z" fill="#8f6d2c"/>' },

    { id: "lantern", name: "Lantern", group: "Cozy", w: 44, h: 82, glow: [22, 50, 44], art:
      '<path d="M16 11 C16 3 28 3 28 11" stroke="#3a3630" stroke-width="2.5" fill="none"/>' +
      '<path d="M8 22 L22 10 L36 22Z" fill="#3a3630"/><rect x="6" y="21" width="32" height="4" rx="1" fill="#2a2724"/>' +
      '<rect x="9" y="25" width="26" height="47" fill="#ffd27a" opacity=".32"/>' +
      '<ellipse cx="22" cy="50" rx="9" ry="14" fill="#ffe3a0" opacity=".5"/>' +
      '<rect x="18.5" y="54" width="7" height="17" rx="1" fill="#efe5d1"/>' +
      '<path d="M22 54 V50" stroke="#2a2420" stroke-width="1"/>' + flame(22, 40, 10) +
      '<rect x="9" y="25" width="26" height="47" fill="none" stroke="#3a3630" stroke-width="2.4"/>' +
      '<path d="M9 48 H35" stroke="#3a3630" stroke-width="1.2" opacity=".5"/>' +
      '<rect x="6" y="72" width="32" height="6" rx="1" fill="#2a2724"/><rect x="9" y="78" width="26" height="4" fill="#3a3630"/>' },

    { id: "mug", name: "Coffee mug", group: "Cozy", w: 46, h: 42, art:
      '<path d="M16 15 C12 11 20 8 16 3 M24 15 C20 11 28 8 24 3" stroke="#f2e8d6" stroke-width="1.6" fill="none" opacity=".4" stroke-linecap="round"/>' +
      '<path d="M34 22 C44 22 44 36 34 36" stroke="#c4553b" stroke-width="4" fill="none"/>' +
      '<path d="M6 18 H36 V36 C36 40 33 42 30 42 H12 C9 42 6 40 6 36Z" fill="#c4553b"/>' +
      '<path d="M27 18 H36 V36 C36 40 33 42 30 42 H27Z" fill="#000" opacity=".15"/>' +
      '<ellipse cx="21" cy="18" rx="15" ry="2.6" fill="#d9694d"/><ellipse cx="21" cy="18.5" rx="13" ry="1.6" fill="#4a2c1c"/>' +
      '<path d="M12 27 C14 25 17 25 19 27 C17 29 14 29 12 27Z" fill="#f1e4c8" opacity=".85"/>' },

    { id: "teapot", name: "Teapot", group: "Cozy", w: 70, h: 54, art:
      '<path d="M14 37 C8 35 6 27 2 23 C6 22 10 26 15 31Z" fill="#3f7f8a"/>' +
      '<path d="M54 27 C66 27 66 47 54 47" stroke="#3f7f8a" stroke-width="4.5" fill="none"/>' +
      '<ellipse cx="34" cy="36" rx="22" ry="17" fill="#3f7f8a"/>' +
      '<path d="M13 36 C20 40 48 40 55 36" stroke="#e9f0ee" stroke-width="2" fill="none" opacity=".75"/>' +
      dots([[20, 44], [27, 46], [34, 46.5], [41, 46], [48, 44]], 1.2, "#e9f0ee", ' opacity=".7"') +
      '<ellipse cx="25" cy="29" rx="6" ry="3.5" fill="#fff" opacity=".18"/>' +
      '<path d="M44 21 C52 25 56 30 56 36 C56 46 47 53 34 53 C44 50 50 44 50 36 C50 30 48 25 44 21Z" fill="#000" opacity=".14"/>' +
      '<path d="M22 21 C24 14 44 14 46 21Z" fill="#4d93a0"/><circle cx="34" cy="13" r="3" fill="#4d93a0"/>' +
      '<rect x="22" y="50" width="24" height="4" rx="1" fill="#2f6670"/>' },

    { id: "fairy-jar", name: "Fairy-light jar", group: "Cozy", w: 42, h: 60, glow: [21, 36, 40], art:
      '<path d="M10 52 C18 44 30 50 32 40 C34 30 12 36 12 26 C12 20 28 24 30 18" stroke="#8a7a5a" stroke-width=".8" fill="none"/>' +
      dots([[10, 52], [16, 47.5], [24, 47], [31, 44], [31.5, 36], [22, 33], [13, 30], [13.5, 23], [22, 22], [29, 19]], 3.6, "#ffe08a", ' opacity=".3"') +
      dots([[10, 52], [16, 47.5], [24, 47], [31, 44], [31.5, 36], [22, 33], [13, 30], [13.5, 23], [22, 22], [29, 19]], 1.6, "#fff0b8") +
      '<path d="M8 14 H34 C36 18 37 22 37 28 V54 C37 57 35 60 31 60 H11 C7 60 5 57 5 54 V28 C5 22 6 18 8 14Z" fill="#dcf0f0" fill-opacity=".18" stroke="#fff" stroke-opacity=".4" stroke-width="1"/>' +
      '<path d="M9 22 V50" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>' +
      '<rect x="7" y="8" width="28" height="7" rx="1.5" fill="#b5893f"/><path d="M7 11.5 H35" stroke="#8f6a2c" stroke-width="1"/>' },

    { id: "hourglass", name: "Hourglass", group: "Cozy", w: 34, h: 64, art:
      '<path d="M9 5 H25 C25 18 19 26 18 32 C19 38 25 46 25 59 H9 C9 46 15 38 16 32 C15 26 9 18 9 5Z" fill="#dcf0f0" fill-opacity=".22" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/>' +
      '<path d="M11.5 15 H22.5 C21.5 22 18.5 27 17 31 C15.5 27 12.5 22 11.5 15Z" fill="#e0b46a"/>' +
      '<path d="M17 31 V52" stroke="#e0b46a" stroke-width=".8"/>' +
      '<path d="M10.2 59 C11 52 14 48 17 47 C20 48 23 52 23.8 59Z" fill="#e0b46a"/>' +
      '<rect x="4" y="5" width="3" height="54" fill="#8a5a34"/><rect x="27" y="5" width="3" height="54" fill="#8a5a34"/>' +
      '<rect x="2" y="0" width="30" height="5" rx="1.5" fill="#6b4426"/><rect x="2" y="59" width="30" height="5" rx="1.5" fill="#6b4426"/>' },

    /* ------------------------------------------------------------ curios */

    { id: "globe", name: "Globe", group: "Curios", w: 70, h: 102, art:
      '<circle cx="35" cy="46" r="30" stroke="#c9a050" stroke-width="3" fill="none"/>' +
      '<circle cx="35" cy="46" r="26" fill="#3f7aa0"/>' +
      '<path d="M22 30 C28 26 34 30 33 36 C32 42 26 40 24 46 C22 50 16 46 16 40 C16 35 18 32 22 30Z" fill="#9bb874"/>' +
      '<path d="M40 50 C46 48 52 52 50 60 C48 66 42 70 38 66 C36 62 38 56 40 50Z" fill="#9bb874"/>' +
      '<path d="M42 28 C46 26 52 30 54 36 C50 36 46 34 42 28Z" fill="#c9b47a"/>' +
      '<path d="M9 46 H61" stroke="#fff" stroke-width=".6" opacity=".3"/><ellipse cx="35" cy="46" rx="11" ry="26" stroke="#fff" stroke-width=".6" fill="none" opacity=".25"/>' +
      '<path d="M44 21.6 A26 26 0 0 1 35 72 A30 30 0 0 0 44 21.6Z" fill="#000" opacity=".22"/>' +
      '<ellipse cx="26" cy="34" rx="7" ry="5" fill="#fff" opacity=".18"/>' +
      '<circle cx="35" cy="16" r="2" fill="#e2bd6e"/><circle cx="35" cy="76" r="2" fill="#e2bd6e"/>' +
      '<rect x="33" y="78" width="4" height="15" fill="#c9a050"/>' +
      '<rect x="22" y="92" width="26" height="7" rx="2" fill="#8a5a34"/>' +
      '<path d="M18 98 H52 C52 101 46 102 35 102 C24 102 18 101 18 98Z" fill="#6b4426"/>' },

    { id: "clock", name: "Mantel clock", group: "Curios", w: 66, h: 68, art:
      '<path d="M4 64 V46 C4 40 10 38 16 36 C20 24 26 20 33 20 C40 20 46 24 50 36 C56 38 62 40 62 46 V64Z" fill="#6b3d22"/>' +
      '<path d="M6 46 C6 41 11 39 17 37.5 C21 26 27 22 33 22" stroke="#a66b43" stroke-width="1.5" fill="none"/>' +
      '<path d="M50 36 C56 38 62 40 62 46 V64 H54 V46 C54 41 52 38 50 36Z" fill="#000" opacity=".16"/>' +
      '<circle cx="33" cy="43" r="13" fill="#c9a050"/><circle cx="33" cy="43" r="11" fill="#f4ecd8"/>' +
      '<path d="M33 33.5 V35.5 M33 50.5 V52.5 M23.5 43 H25.5 M40.5 43 H42.5" stroke="#2a2420" stroke-width="1.2"/>' +
      '<path d="M33 43 L33 36 M33 43 L38 46" stroke="#2a2420" stroke-width="1.4" stroke-linecap="round"/><circle cx="33" cy="43" r="1.2" fill="#2a2420"/>' +
      '<rect x="1" y="62" width="64" height="6" rx="1.5" fill="#4d2a16"/>' },

    { id: "camera", name: "Vintage camera", group: "Curios", w: 66, h: 48, art:
      '<path d="M22 13 V7 C22 5 24 4 26 4 H40 C42 4 44 5 44 7 V13Z" fill="#a9acaf"/>' +
      '<rect x="27" y="7" width="12" height="4" rx="1" fill="#3a4a55"/>' +
      '<rect x="8" y="9" width="7" height="4" rx="1" fill="#8e9195"/><circle cx="54" cy="10" r="3" fill="#8e9195"/>' +
      '<rect x="2" y="13" width="62" height="35" rx="4" fill="#232220"/>' +
      '<path d="M2 17 C2 15 4 13 6 13 H60 C62 13 64 15 64 17 V23 H2Z" fill="#b9bcbf"/>' +
      '<rect x="7" y="15.5" width="8" height="5" rx="1" fill="#4b5a66"/>' +
      '<circle cx="33" cy="33" r="13" fill="#9ea2a6"/><circle cx="33" cy="33" r="10" fill="#1c1d1f"/>' +
      '<circle cx="33" cy="33" r="6.5" fill="#2e3d4a"/><circle cx="30.5" cy="30.5" r="2.2" fill="#fff" opacity=".45"/>' },

    { id: "typewriter", name: "Typewriter", group: "Curios", w: 86, h: 56, art:
      '<path d="M26 0 H60 V22 H26Z" fill="#f6f1e6"/>' +
      '<path d="M30 6 H56 M30 10 H54 M30 14 H50" stroke="#9a948a" stroke-width=".8"/>' +
      '<rect x="14" y="18" width="58" height="7" rx="3.5" fill="#1f1f22"/>' +
      '<rect x="8" y="19" width="6" height="5" rx="1" fill="#b9bcbf"/><rect x="72" y="19" width="6" height="5" rx="1" fill="#b9bcbf"/>' +
      '<path d="M6 28 C6 25 9 24 12 24 H74 C77 24 80 25 80 28 L84 52 C84 54 82 56 80 56 H6 C4 56 2 54 2 52Z" fill="#3c6e64"/>' +
      '<path d="M12 24 H74 C77 24 80 25 80 28 L81 34 H5 L6 28 C6 25 9 24 12 24Z" fill="#335f56"/>' +
      '<path d="M30 34 C32 28 54 28 56 34Z" fill="#1f2a28"/>' +
      dots([[14, 41], [21, 41], [28, 41], [35, 41], [42, 41], [49, 41], [56, 41], [63, 41], [70, 41]], 2.4, "#ece6d8", ' stroke="#1f2a28" stroke-width=".8"') +
      dots([[17.5, 47], [24.5, 47], [31.5, 47], [38.5, 47], [45.5, 47], [52.5, 47], [59.5, 47], [66.5, 47]], 2.4, "#ece6d8", ' stroke="#1f2a28" stroke-width=".8"') +
      '<rect x="28" y="50.5" width="30" height="3" rx="1.5" fill="#ece6d8"/>' },

    { id: "radio", name: "Retro radio", group: "Curios", w: 70, h: 50, art:
      '<path d="M50 6 L60 0" stroke="#8e9195" stroke-width="1.4"/>' +
      '<rect x="2" y="6" width="66" height="40" rx="8" fill="#c8553d"/>' +
      '<rect x="3" y="7" width="64" height="38" rx="7" fill="none" stroke="#e8d9c0" stroke-width="2"/>' +
      '<rect x="8" y="12" width="32" height="28" rx="4" fill="#e8d9c0"/>' +
      '<path d="M11 17 H37 M11 21 H37 M11 25 H37 M11 29 H37 M11 33 H37" stroke="#a8977c" stroke-width="1.4"/>' +
      '<circle cx="54" cy="21" r="8" fill="#f4ecd8"/><path d="M48 21 H60" stroke="#d6c8ad" stroke-width=".8"/><path d="M54 21 L58 16" stroke="#b5553a" stroke-width="1.2"/>' +
      '<circle cx="48" cy="36" r="3.5" fill="#3a2a22"/><circle cx="60" cy="36" r="3.5" fill="#3a2a22"/>' +
      '<rect x="8" y="46" width="8" height="4" rx="1" fill="#3a2a22"/><rect x="54" y="46" width="8" height="4" rx="1" fill="#3a2a22"/>' },

    { id: "telescope", name: "Telescope", group: "Curios", w: 80, h: 104, art:
      '<path d="M40 62 L22 102 M40 62 L58 102 M40 62 L40 102" stroke="#6b4426" stroke-width="3" stroke-linecap="round"/>' +
      '<g transform="rotate(-28 40 58)">' +
        '<rect x="6" y="52" width="66" height="12" rx="2" fill="#c9a050"/>' +
        '<rect x="62" y="50" width="14" height="16" rx="2" fill="#a8823c"/>' +
        '<rect x="0" y="54" width="8" height="8" rx="1" fill="#8f6d2c"/>' +
        '<path d="M8 55 H62" stroke="#efd08b" stroke-width="1.5" opacity=".7"/>' +
        '<rect x="30" y="51" width="4" height="14" fill="#8f6d2c"/>' +
      "</g>" +
      '<circle cx="40" cy="61" r="4" fill="#3a3630"/>' },

    { id: "geode", name: "Geode", group: "Curios", w: 54, h: 44, art:
      '<path d="M4 44 C2 30 8 12 22 6 C36 2 50 12 52 28 C53 36 52 40 50 44Z" fill="#7d7468"/>' +
      '<path d="M9 42 C8 30 13 16 24 11 C35 8 46 16 47 29 C48 35 47 39 46 42Z" fill="#cfc6d6"/>' +
      '<path d="M14 42 C14 32 18 22 26 18 C34 16 41 22 42 31 C42.5 36 42 39 41 42Z" fill="#6a3f86"/>' +
      '<path d="M18 42 L22 30 L26 42Z M24 42 L29 26 L33 42Z M31 42 L36 32 L39 42Z M20 34 L25 24 L28 33Z M29 30 L33 22 L37 31Z" fill="#9c6cc0"/>' +
      '<path d="M22 30 L24 36 M29 26 L30.5 33 M36 32 L37 37 M25 24 L26 29" stroke="#e3cdf3" stroke-width="1"/>' +
      '<path d="M2.6 40 H51" stroke="#5e574e" stroke-width="2"/>' },

    { id: "chess-knight", name: "Chess knight", group: "Curios", w: 32, h: 62, art:
      '<path d="M9 48 C9 42 11 38 13 35 C9 35 5 34 3 31 C1 29 1 25 3 23 C5 20 8 17 10 14 L12.5 6 L15 1.5 L17.5 8 C22.5 8.5 27 13 28 22 C29 32 26 40 26 48Z" fill="#2a2826"/>' +
      '<path d="M18 9 C23 11 26.5 16 27 23 C27.5 31 25 39 25 47" stroke="#55504b" stroke-width="1.8" fill="none"/>' +
      '<path d="M19.5 11 L22 14 M21.5 16 L24.5 18.5 M22.5 22 L25.5 24 M23 28 L26 29.5" stroke="#55504b" stroke-width="1.1"/>' +
      '<path d="M3.5 24 C5 21 8 18 10.5 15" stroke="#4a4642" stroke-width="1.1" fill="none"/>' +
      '<circle cx="11.5" cy="18" r="1.3" fill="#a59e95"/><circle cx="4.2" cy="26.5" r=".9" fill="#7a746d"/>' +
      '<rect x="6" y="47" width="21" height="7" rx="2" fill="#363330"/>' +
      '<path d="M3 62 H29 V57 C29 55 27 54 25 54 H7 C5 54 3 55 3 57Z" fill="#2a2826"/>' +
      '<path d="M5 56 H27" stroke="#4a4642" stroke-width="1"/>' },

    { id: "skull", name: "Skull", group: "Curios", w: 50, h: 52, art:
      '<path d="M25 2 C38 2 47 11 47 24 C47 31 44 35 41 37 V43 H9 V37 C6 35 3 31 3 24 C3 11 12 2 25 2Z" fill="#e9e1cc"/>' +
      '<path d="M36 5 C43 9 47 16 47 24 C47 31 44 35 41 37 V43 H37 V36 C41 33 43 28 43 22 C43 14 40 9 36 5Z" fill="#000" opacity=".08"/>' +
      '<path d="M13 40 H37 V48 C37 50 35 52 33 52 H17 C15 52 13 50 13 48Z" fill="#ddd3bb"/>' +
      '<path d="M18 43 V50 M22 43 V51 M26 43 V51 M30 43 V51 M34 43 V50" stroke="#a69c86" stroke-width="1"/>' +
      '<path d="M10 24 C10 19 14 17 18 18 C22 19 22 24 21 27 C20 30 16 31 13 30 C11 29 10 27 10 24Z" fill="#3a332c"/>' +
      '<path d="M40 24 C40 19 36 17 32 18 C28 19 28 24 29 27 C30 30 34 31 37 30 C39 29 40 27 40 24Z" fill="#3a332c"/>' +
      '<path d="M25 30 L22 36 H28Z" fill="#3a332c"/>' },

    /* --------------------------------------------------------------- art */

    { id: "landscape", name: "Landscape print", group: "Art", w: 96, h: 74, art:
      '<rect x="2" y="0" width="92" height="74" rx="1.5" fill="#2b2a28"/>' +
      '<rect x="8" y="6" width="80" height="62" fill="#f1ebde"/>' +
      '<rect x="16" y="14" width="64" height="46" fill="#9cc3d5"/>' +
      '<circle cx="64" cy="26" r="6" fill="#f3d38a"/>' +
      '<path d="M16 50 L32 30 L42 42 L52 28 L72 50 L80 46 V60 H16Z" fill="#5f7f8f"/>' +
      '<path d="M28 34.5 L32 30 L36 35Z M49 32 L52 28 L56 33Z" fill="#eef2f2"/>' +
      '<path d="M16 52 C30 46 44 54 58 50 C68 47 74 50 80 50 V60 H16Z" fill="#6f9a5e"/>' +
      '<path d="M8 6 H88 L84 10 H12Z" fill="#000" opacity=".06"/>' },

    { id: "portrait", name: "Portrait", group: "Art", w: 60, h: 78, art:
      '<rect x="2" y="0" width="56" height="78" rx="3" fill="#b8913f"/>' +
      '<rect x="6" y="4" width="48" height="70" rx="2" fill="#8f6d2c"/>' +
      '<rect x="9" y="7" width="42" height="64" fill="#3e4a3a"/>' +
      '<path d="M14 71 C14 58 22 54 30 54 C38 54 46 58 46 71Z" fill="#2a2420"/>' +
      '<path d="M26 54 L30 60 L34 54Z" fill="#f1ebde"/>' +
      '<path d="M25 56 V46 H35 V56Z" fill="#d6ad8a"/>' +
      '<ellipse cx="30" cy="38" rx="8" ry="10" fill="#e0b896"/>' +
      '<path d="M21 38 C20 28 25 25 30 25 C36 25 40 28 39 38 C37 32 33 30 30 30 C27 30 23 32 21 38Z" fill="#4a2f1e"/>' +
      '<rect x="2.5" y=".5" width="55" height="77" rx="3" fill="none" stroke="#e6c37a" stroke-width="1"/>' },

    { id: "mirror", name: "Round mirror", group: "Art", w: 72, h: 72, art:
      '<circle cx="36" cy="36" r="35" fill="#c49a5a"/>' +
      '<circle cx="36" cy="36" r="31.5" fill="none" stroke="#a87e42" stroke-width="2.4" stroke-dasharray="3 2"/>' +
      '<circle cx="36" cy="36" r="27" fill="#a9b8bd"/>' +
      '<path d="M14 24 C20 14 30 10 40 11 L18 42 C14 36 13 30 14 24Z" fill="#fff" opacity=".28"/>' +
      '<path d="M23 50 L48 15 C52 17 56 21 58 25 L33 60 C29 58 25 54 23 50Z" fill="#fff" opacity=".13"/>' +
      '<path d="M57 22 C62 30 63 40 59 49" stroke="#000" stroke-width="3" fill="none" opacity=".08"/>' },

    { id: "bust", name: "Marble bust", group: "Art", w: 54, h: 92, art:
      '<path d="M6 74 C6 62 14 56 22 54 H32 C40 56 48 62 48 74Z" fill="#ece8e0"/>' +
      '<path d="M14 66 C20 62 28 66 34 60 M18 72 C26 66 36 70 42 64" stroke="#d2ccc0" stroke-width="1.2" fill="none"/>' +
      '<path d="M22 56 V45 H32 V56Z" fill="#e2ddd3"/>' +
      '<ellipse cx="27" cy="32" rx="12" ry="15" fill="#efebe3"/>' +
      '<path d="M15 30 C14 20 20 15 27 15 C35 15 40 20 39 30 C37 24 33 21 27 21 C21 21 17 24 15 30Z" fill="#dcd6cb"/>' +
      dots([[17, 22], [21, 18], [26, 16.5], [31, 17], [35.5, 20], [38, 24.5]], 2.6, "#e6e1d7") +
      '<path d="M27 29 L25 37 H28" stroke="#b9b2a5" stroke-width="1" fill="none"/><path d="M21 29 H24 M30 29 H33" stroke="#b9b2a5" stroke-width="1"/>' +
      '<path d="M33 18 C37 21 39 26 39 32 C39 40 35 46 30 47 C34 42 36 37 36 31 C36 26 35 21 33 18Z" fill="#000" opacity=".07"/>' +
      '<rect x="9" y="74" width="36" height="5" fill="#e8e4dc"/><rect x="12" y="79" width="30" height="9" fill="#d9d4cb"/><rect x="9" y="88" width="36" height="4" fill="#c9c3b8"/>' },

    { id: "bud-vase", name: "Bud vase", group: "Art", w: 36, h: 76, art:
      '<path d="M18 40 C18 30 16 20 13 12" stroke="#5f8f52" stroke-width="1.4" fill="none"/>' +
      '<path d="M17 30 C12 28 9 24 10 20 C14 22 16 25 17 29Z" fill="#6ea35e"/>' +
      dots([[13, 5], [18.5, 8], [17.5, 14.5], [10.5, 16], [7.5, 9.5]], 3.6, "#f4efe6") +
      '<circle cx="13" cy="11" r="3" fill="#e9b949"/>' +
      '<path d="M15 38 H21 V46 C21 50 29 54 29 64 C29 72 25 76 18 76 C11 76 7 72 7 64 C7 54 15 50 15 46Z" fill="#5e8fa0"/>' +
      '<path d="M14 37 H22 V40 H14Z" fill="#6fa3b4"/>' +
      '<path d="M21 46 C21 50 29 54 29 64 C29 72 25 76 18 76 C23 72 25 68 25 63 C25 55 21 51 21 46Z" fill="#000" opacity=".14"/>' +
      '<ellipse cx="13" cy="60" rx="2" ry="5" fill="#fff" opacity=".22"/>' },

    { id: "jug", name: "Blue & white jug", group: "Art", w: 50, h: 58, art:
      '<path d="M36 14 C48 14 48 34 38 36" stroke="#f1ede4" stroke-width="5" fill="none"/>' +
      '<path d="M12 8 H34 L36 4 L41 6 L36 12 C40 20 42 30 42 40 C42 52 36 58 24 58 C12 58 6 52 6 40 C6 30 8 20 12 12Z" fill="#f1ede4"/>' +
      '<path d="M12 12 H36" stroke="#3a5f9a" stroke-width="2"/>' +
      '<path d="M8.5 30 C14 26 19 34 25 30 C31 26 35 34 40 30" stroke="#3a5f9a" stroke-width="2" fill="none"/>' +
      '<path d="M7 42 C13 38 19 46 25 42 C31 38 36 46 41 42" stroke="#3a5f9a" stroke-width="2" fill="none"/>' +
      dots([[24.5, 36], [16, 50], [33, 50]], 2.2, "#3a5f9a") +
      '<path d="M34 16 C39 24 41 32 41 40 C41 52 35 57 24 58 C32 54 36 48 36 40 C36 30 35 22 34 16Z" fill="#000" opacity=".08"/>' },

    { id: "stones", name: "Stacked stones", group: "Art", w: 46, h: 58, art:
      '<ellipse cx="23" cy="50" rx="21" ry="8" fill="#7c7a74"/><ellipse cx="18" cy="47" rx="9" ry="3" fill="#fff" opacity=".1"/>' +
      '<ellipse cx="22" cy="37" rx="16" ry="7" fill="#9a968e"/><ellipse cx="17" cy="34.5" rx="7" ry="2.5" fill="#fff" opacity=".12"/>' +
      '<ellipse cx="24" cy="25" rx="12" ry="6" fill="#6e6b66"/><ellipse cx="20" cy="23" rx="5" ry="2" fill="#fff" opacity=".1"/>' +
      '<ellipse cx="23" cy="15" rx="9" ry="5" fill="#a9a59c"/><ellipse cx="20" cy="13.5" rx="4" ry="1.6" fill="#fff" opacity=".14"/>' +
      '<ellipse cx="24" cy="7" rx="6" ry="4" fill="#85827b"/>' },

    /* ----------------------------------------------------------- animals */

    { id: "sleeping-cat", name: "Sleeping cat", group: "Animals", w: 100, h: 48, art: (function () {
      var tail = ribbon("86 42 72 50 44 50 30 46", "91 45 80 52 44 54 28 48");
      return part("breathe", 56, 48, { a: 0.09, t: 5, d: 0 }, '<path d="M14 48 C6 48 4 38 10 30 C18 18 40 12 60 14 C80 16 94 26 94 38 C94 44 90 48 84 48Z" fill="#d9883f"/>' +
          '<path d="M52 16 C50 22 52 28 54 30 M64 15 C62 22 64 28 66 31 M76 18 C74 24 76 30 78 33" stroke="#b8672a" stroke-width="2.5" fill="none" stroke-linecap="round"/>') +
        '<path d="M86 42 C90 40 93 42 91 45 L84 47 L82 44Z" fill="#c4742f"/>' + tail.link(0, 0.52, "#c4742f") +
        chain([{ x: 58, y: 50, a: 5, art: tail.link(0.52, 0.76, "#c4742f") }, { x: 43.5, y: 50.2, a: 15, art: tail.link(0.76, 1, "#c4742f") }], { t: 6.7, kind: "swish", lag: 0.18 }) +
        part("bob", 0, 0, { a: 1.3, t: 5, d: -0.4 },
          part("twitch", 15, 24, { a: -16, t: 7.9 }, '<path d="M10 24 L12 14 L19 22 L18 27 L10 28Z" fill="#e09450"/><path d="M13 18 L17 23 L13 24Z" fill="#f0b9a0"/>') +
          part("twitch", 34, 25, { a: 18, t: 5.9 }, '<path d="M31 22 L37 15 L37 27 L34 30 L30 27Z" fill="#e09450"/><path d="M35 19 L35 26 L31 23Z" fill="#f0b9a0"/>') +
          '<path d="M8 44 C2 40 2 28 10 24 L19 22 C23 21 27 21 31 22 L37 27 C41 32 40 42 34 46 C26 49 14 48 8 44Z" fill="#e09450"/>' +
          '<path d="M14 24.3 L17 23 L13 24Z M35 25.2 L35 26 L33.4 24.6Z" fill="#f0b9a0"/>' +
          '<path d="M14 34 C16 36 19 36 21 34 M26 34 C28 36 31 36 33 34" stroke="#5a3418" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
          '<path d="M22.5 38 L24 39.5 L25.5 38Z" fill="#c76a6a"/>' +
          '<path d="M20 27 C22 25 26 25 28 27" stroke="#c4742f" stroke-width="1.5" fill="none"/>');
    })() },

    { id: "black-cat", name: "Black cat", group: "Animals", w: 44, h: 76, art:
      chain([
        { x: 34, y: 74, a: 7, art: '<path d="M33 74 C37.5 74 40.25 72 41.4 69.3" stroke="#232120" stroke-width="4" fill="none" stroke-linecap="round"/>' },
        { x: 41.4, y: 69.3, a: 30, art: '<path d="M41.4 69.3 C42.5 66.5 42 63 40 60" stroke="#232120" stroke-width="4" fill="none" stroke-linecap="round"/>' }
      ], { t: 3.9, lag: 0.5 }) +
      part("breathe", 22, 76, { a: 0.03, t: 4.1 },
        '<path d="M10 76 C6 76 6 70 8 62 C10 50 12 42 16 36 L34 34 C38 42 40 54 38 66 C38 72 36 76 32 76Z" fill="#232120"/>' +
        '<path d="M16 36 C12 44 10 56 9 66" stroke="#4a4643" stroke-width="1.8" fill="none"/>' +
        part("look", 25, 37, { a: 7, t: 9.3 },
          part("twitch", 18, 18, { a: -14, t: 6.1 }, '<path d="M15.6 22 L16 18 L14 6 L22 14 L22 20Z" fill="#232120"/>') +
          part("twitch", 32, 18, { a: 14, t: 7.7 }, '<path d="M30 20 L30 14 L36 6 L35 18 L35.4 22Z" fill="#232120"/>') +
          '<path d="M16 36 C14 30 14 24 16 18 L22 14 C24 13 28 13 30 14 L35 18 C37 24 36 30 34 34 C33 40 18 41 16 36Z" fill="#232120"/>' +
          '<path d="M16 18 C14.5 24 14.5 30 16 36" stroke="#4a4643" stroke-width="1.8" fill="none"/>' +
          blink(25, 24, '<ellipse cx="21" cy="24" rx="2.3" ry="2.9" fill="#e8c75a"/><ellipse cx="29" cy="24" rx="2.3" ry="2.9" fill="#e8c75a"/>' +
            part("glare", 25, 24, { a: 0.9, t: 5.3 }, '<path d="M21 22 V26 M29 22 V26" stroke="#232120" stroke-width="1"/>')) +
          '<path d="M24 28.5 L25 29.5 L26 28.5Z" fill="#c97a8a"/>')) },

    /* Its head turns on its body: the tufts behind and the face in front, together. */
    { id: "owl", name: "Owl", group: "Animals", w: 44, h: 56, art:
      part("look", 22, 24, { a: 15, t: 8.2, d: -1 }, '<path d="M8 12 L6 2 L15 8Z M36 12 L38 2 L29 8Z" fill="#8a6440"/><path d="M8 12 L15 8 L22 14 L29 8 L36 12 L30 20 H14Z" fill="#8a6440"/>') +
      part("breathe", 22, 56, { a: 0.03, t: 3.7 },
        '<path d="M22 4 C34 4 40 14 40 28 C40 44 34 56 22 56 C10 56 4 44 4 28 C4 14 10 4 22 4Z" fill="#8a6440"/>' +
        '<path d="M22 26 C31 26 34 34 34 42 C34 50 29 55 22 55 C15 55 10 50 10 42 C10 34 13 26 22 26Z" fill="#d9c09a"/>' +
        '<path d="M17 36 l2 2 l2 -2 M23 36 l2 2 l2 -2 M14 42 l2 2 l2 -2 M20 42 l2 2 l2 -2 M26 42 l2 2 l2 -2 M17 48 l2 2 l2 -2 M23 48 l2 2 l2 -2" stroke="#a88758" stroke-width="1" fill="none"/>' +
        part("twitch", 8, 30, { a: 13, t: 9.1 }, '<path d="M5 30 C4 40 8 50 12 52 C10 44 10 36 12 28Z" fill="#6e4e30"/>') + part("twitch", 36, 30, { a: -13, t: 9.1, d: -3.1 }, '<path d="M39 30 C40 40 36 50 32 52 C34 44 34 36 32 28Z" fill="#6e4e30"/>')) +
      part("look", 22, 24, { a: 15, t: 8.2, d: -1 }, part("glare", 22, 19, { a: 1.8, t: 8.2, d: -1.2 },
        '<circle cx="15" cy="19" r="7" fill="#efe2c8"/><circle cx="29" cy="19" r="7" fill="#efe2c8"/>' +
        blink(22, 19, '<circle cx="15" cy="19" r="4" fill="#e8b23c"/><circle cx="29" cy="19" r="4" fill="#e8b23c"/>' +
          '<circle cx="15" cy="19" r="2" fill="#1e1a16"/><circle cx="29" cy="19" r="2" fill="#1e1a16"/>', 5.7) +
        '<path d="M20 24 L22 29 L24 24Z" fill="#c98a2b"/>')) +
      '<path d="M16 55 h4 M24 55 h4" stroke="#c98a2b" stroke-width="2"/>' },

    { id: "dinosaur", name: "Dinosaur", group: "Animals", w: 78, h: 58, art: (function () {
      var g = "#6aa36a", neck = ribbon("52 36 56 26 58 14 62 8", "60 40 62 34 63 26 65 18"), tail = ribbon("34 30 22 32 14 40 2 40", "34 48 22 49 10 46.5 2 40");
      function p(d) { return '<path d="' + d + '" fill="' + g + '"/>'; }
      return '<rect x="20" y="44" width="8" height="14" rx="2" fill="#5a925a"/><rect x="44" y="44" width="8" height="14" rx="2" fill="#5a925a"/>' +
        chain([{ x: 22.6, y: 40.6, a: 5, art: tail.knuckle(0.34, g) + tail.link(0.34, 0.58, g) }, { x: 14.3, y: 41.6, a: 9, art: tail.link(0.58, 0.8, g) }, { x: 7.8, y: 41.4, a: 14, art: tail.link(0.8, 1, g) }], { t: 4.9, lag: 0.45 }) +
        part("breathe", 40, 50, { a: 0.045, t: 4.3 }, p(tail.strip(0, 0.36)) + p("M31 31 L34 30 C46 28 56 32 60 38 C62 42 60 46 56 48 H30Z") +
          dots([[34, 35], [44, 33], [40, 40], [50, 39]], 2.2, "#8fc18a") +
          '<path d="M21 47.8 L30 48 H56 C58 47 60 45 60 42 C50 46 30 46 21 46.2Z" fill="#000" opacity=".12"/>') +
        chain([
          { x: 56, y: 38, a: 3.4, art: neck.link(0, 0.42, g) },
          { x: 59, y: 26.4, a: 5, art: neck.link(0.42, 0.78, g) },
          { x: 61.7, y: 16.6, a: 6, art: neck.link(0.78, 1, g) + neck.knuckle(1, g) + part("look", 64, 12, { a: 9, t: 9.7 }, p("M62 8 C64 4 70 2 74 5 C77 7 76 11 72 11 C68 11 66 14 65 18 L61 14Z") + blink(70, 6.5, '<circle cx="70" cy="6.5" r="1.3" fill="#1e1a16"/>')) }
        ], { t: 6.3, lag: 0.5 }) +
        '<rect x="30" y="44" width="8" height="14" rx="2" fill="#6aa36a"/><rect x="52" y="44" width="8" height="14" rx="2" fill="#6aa36a"/>';
    })() },

    { id: "duck", name: "Rubber duck", group: "Animals", w: 44, h: 40, art:
      part("sway", 22, 42, { a: 5, t: 3.3, d: 0 },
        '<path d="M4 26 C4 20 10 18 16 20 C22 22 30 20 36 18 C40 22 42 28 40 33 C38 38 30 40 20 40 C10 40 4 34 4 26Z" fill="#f2c230"/>' +
        part("sway", 28, 21, { a: 6, t: 3.3, d: -2.8 }, part("look", 28, 20, { a: 8, t: 7.9 },
          '<circle cx="28" cy="12" r="10" fill="#f2c230"/>' +
          '<path d="M37 12 C42 11 44 13 43 15 C41 17 38 17 36 16Z" fill="#e8732f"/>' +
          blink(31, 9, '<circle cx="31" cy="9" r="1.8" fill="#1e1a16"/><circle cx="31.6" cy="8.4" r=".6" fill="#fff"/>') +
          '<ellipse cx="23" cy="7" rx="3" ry="2" fill="#fff" opacity=".4"/>')) +
        part("twitch", 25, 27, { a: 18, t: 5.1 }, '<path d="M12 26 C16 22 24 24 26 28 C22 32 16 32 12 26Z" fill="#e0ac1c"/>') +
        '<path d="M8 36 C16 40 30 40 38 35" stroke="#000" stroke-width="2" fill="none" opacity=".1"/>') },

    { id: "teddy", name: "Teddy bear", group: "Animals", w: 56, h: 64, art:
      part("wave", 16, 34, { a: 96, t: 7.5 }, '<ellipse cx="11" cy="40" rx="6" ry="9" fill="#93653a" transform="rotate(25 11 40)"/>') +
      part("sway", 40, 34, { a: 6, t: 4.7 }, '<ellipse cx="45" cy="40" rx="6" ry="9" fill="#93653a" transform="rotate(-25 45 40)"/>') +
      part("breathe", 28, 62, { a: 0.03, t: 4.4 }, '<ellipse cx="28" cy="44" rx="16" ry="16" fill="#a0703f"/><ellipse cx="28" cy="46" rx="9" ry="10" fill="#d6aa7a"/>') +
      '<ellipse cx="15" cy="57" rx="8" ry="7" fill="#93653a"/><ellipse cx="41" cy="57" rx="8" ry="7" fill="#93653a"/>' +
      '<ellipse cx="15" cy="58" rx="4.5" ry="4" fill="#d6aa7a"/><ellipse cx="41" cy="58" rx="4.5" ry="4" fill="#d6aa7a"/>' +
      part("sway", 28, 34, { a: 3, t: 5.3 }, part("look", 28, 33, { a: 9, t: 8.8 },
        '<circle cx="15" cy="9" r="7" fill="#a0703f"/><circle cx="41" cy="9" r="7" fill="#a0703f"/>' +
        '<circle cx="15" cy="9" r="3.5" fill="#d6aa7a"/><circle cx="41" cy="9" r="3.5" fill="#d6aa7a"/>' +
        '<circle cx="28" cy="20" r="14" fill="#a87843"/>' +
        '<ellipse cx="28" cy="25" rx="6" ry="4.5" fill="#d6aa7a"/>' +
        '<ellipse cx="28" cy="23" rx="2" ry="1.4" fill="#2a1e16"/>' +
        '<path d="M28 24.5 V27 M26 27.5 C27 28.5 29 28.5 30 27.5" stroke="#2a1e16" stroke-width=".9" fill="none"/>' +
        blink(28, 17, '<circle cx="22.5" cy="17" r="1.6" fill="#2a1e16"/><circle cx="33.5" cy="17" r="1.6" fill="#2a1e16"/>'))) +
      '<path d="M22 33 L28 36 L22 39Z M34 33 L28 36 L34 39Z" fill="#c4553b"/><circle cx="28" cy="36" r="1.6" fill="#a8432e"/>' },

    { id: "fishbowl", name: "Goldfish bowl", group: "Animals", w: 64, h: 60, art:
      part("sway", 32, 38, { a: 2.6, t: 4.6 }, '<path d="M4 30 H60 C61 33 62 35 62 38 C62 51 50 59 32 59 C14 59 3 51 3 38 C3 35 3 33 4 30Z" fill="#5a9ab5" opacity=".45"/>') +
      '<path d="M10 52 C16 50 22 54 28 52 C34 50 40 54 46 52 C50 51 54 52 56 50 C52 56 44 59 32 59 C22 59 14 56 10 52Z" fill="#c9b48c"/>' +
      part("slosh", 50, 52, { a: 11, t: 4.1 }, '<path d="M50 52 C46 44 54 40 50 32" stroke="#4f8a4f" stroke-width="2" fill="none"/>') + part("slosh", 54, 52, { a: 11, t: 4.9 }, '<path d="M54 52 C52 46 58 42 56 36" stroke="#4f8a4f" stroke-width="2" fill="none"/>') +
      part("roam", 32, 40, { a: 11, t: 9 }, part("sway", 34, 40, { a: 5, t: 2.3 },
        part("fin", 27, 40, { t: 0.62 }, '<path d="M28 40 L19 35 L20 40 L19 45Z" fill="#f2a24e"/>') + '<path d="M26 40 C30 34 40 34 44 40 C40 46 30 46 26 40Z" fill="#ef8a2f"/>' +
        '<circle cx="40" cy="39" r="1.2" fill="#1e1a16"/>')) +
      part("bubble", 46, 30, { t: 3.4 }, '<circle cx="46" cy="30" r="1.4" fill="none" stroke="#fff" stroke-width=".7" opacity=".7"/>') + part("bubble", 48, 28, { t: 4.3 }, '<circle cx="48" cy="24" r="1" fill="none" stroke="#fff" stroke-width=".7" opacity=".7"/>') +
      '<path d="M16 6 H48 C48 10 46 12 44 13 C56 18 62 28 62 38 C62 51 50 60 32 60 C14 60 2 51 2 38 C2 28 8 18 20 13 C18 12 16 10 16 6Z" fill="#d2ebf0" fill-opacity=".16" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>' +
      '<path d="M10 28 C8 34 8 40 11 46" stroke="#fff" stroke-width="2" fill="none" opacity=".35"/>' },

    { id: "elephant", name: "Elephant", group: "Animals", w: 68, h: 54, art: (function () {
      var trunk = ribbon("4 28 4 34 6 38 8 42 9 46 8 50 5 52", "14 34 12 36 13 40 13 44 13 50 9 54 5 52");
      function p(a, b) { return trunk.link(a, b, "#9aa0a6"); }
      return part("swish", 62, 28, { a: 24, t: 5.6 }, '<path d="M62 28 C66 32 66 36 64 40" stroke="#8e9399" stroke-width="2" fill="none"/>') +
        '<rect x="26" y="38" width="8" height="16" rx="2" fill="#7d8288"/><rect x="48" y="38" width="8" height="16" rx="2" fill="#7d8288"/>' +
        part("breathe", 40, 48, { a: 0.035, t: 4.9 }, '<path d="M18 22 C26 14 50 14 58 22 C64 28 64 38 60 42 H20 C16 38 14 28 18 22Z" fill="#8e9399"/>') +
        '<rect x="20" y="38" width="8" height="16" rx="2" fill="#8e9399"/><rect x="52" y="38" width="8" height="16" rx="2" fill="#8e9399"/>' +
        part("sway", 24, 26, { a: 3.4, t: 6.7 },
          chain([{ x: 9, y: 31, a: 6, art: p(0, 0.5) }, { x: 9.2, y: 38, a: 9, art: p(0.5, 1) }, { x: 10.5, y: 43, a: 13, art: p(1, 1.5) }, { x: 10, y: 48.6, a: 18, art: p(1.5, 2) }], { t: 4.4, lag: 0.42 }) +
          '<path d="M22 20 C14 14 4 18 4 28 L4.2 30 L13 35 L14 34 C18 36 22 34 24 30Z" fill="#9aa0a6"/>' +
          part("fan", 16, 22, { t: 5.9 }, '<path d="M15 18 C23 14 31 20 29 30 C27 36 19 36 17 32 C15 28 13 22 15 18Z" fill="#848a90"/>') +
          blink(10, 26, '<circle cx="10" cy="26" r="1.3" fill="#1e1a16"/>') +
          '<path d="M9 34 C11 38 15 38 17 36" stroke="#f1ebde" stroke-width="2" fill="none" stroke-linecap="round"/>');
    })() },

    /* ----------------------------------------------------------- bookish */

    { id: "bookend", name: "Marble bookend", group: "Bookish", w: 40, h: 92, art:
      '<path d="M4 92 V14 C4 6 10 2 20 2 C30 2 36 6 36 14 V92Z" fill="#ebe7e0"/>' +
      '<path d="M8 30 C14 34 12 44 20 48 C26 51 24 60 32 64 M10 70 C16 72 18 80 26 82" stroke="#a9a49b" stroke-width="1" fill="none" opacity=".8"/>' +
      '<path d="M22 12 C24 18 30 20 30 28" stroke="#c4bfb6" stroke-width=".8" fill="none"/>' +
      '<path d="M28 4 C33 7 36 10 36 14 V92 H30 V16 C30 10 29 7 28 4Z" fill="#000" opacity=".07"/>' +
      '<rect x="2" y="88" width="36" height="4" fill="#d6d1c8"/>' },

    { id: "book-stack", name: "Book stack", group: "Bookish", w: 86, h: 46, art:
      '<rect x="3" y="34" width="80" height="12" rx="1.5" fill="#2f4a6b"/>' +
      '<path d="M10 34 V46 M76 34 V46" stroke="#d4a85a" stroke-width="1.2"/><path d="M30 40 H56" stroke="#e9dfc6" stroke-width="2"/>' +
      '<rect x="8" y="24" width="72" height="10" rx="1.5" fill="#8c2f2a"/><path d="M28 29 H52" stroke="#f1e4c8" stroke-width="1.6"/>' +
      '<rect x="5" y="15" width="70" height="9" rx="1.5" fill="#d8c8a2"/><path d="M24 19.5 H50" stroke="#3a2a22" stroke-width="1.4"/>' +
      '<rect x="12" y="6" width="60" height="9" rx="1.5" fill="#3d6b52"/><path d="M30 10.5 H52" stroke="#efe6d0" stroke-width="1.4"/>' +
      '<path d="M3 36 H83 M8 26 H80 M5 17 H75 M12 8 H72" stroke="#fff" stroke-width="1" opacity=".12"/>' +
      '<path d="M40 6 C40 2 44 0 46 2 C44 3 43 4 43 6Z" fill="#6ea35e"/>' },

    { id: "glasses", name: "Reading glasses", group: "Bookish", w: 58, h: 26, art:
      '<path d="M6 23 C20 26 38 26 52 23" stroke="#6b4426" stroke-width="1.6" fill="none"/>' +
      '<circle cx="16" cy="13" r="10" fill="#e6f3f7" fill-opacity=".22" stroke="#8a5a34" stroke-width="2.6"/>' +
      '<circle cx="42" cy="13" r="10" fill="#e6f3f7" fill-opacity=".22" stroke="#8a5a34" stroke-width="2.6"/>' +
      '<circle cx="16" cy="13" r="10" fill="none" stroke="#c48a52" stroke-width="1" stroke-dasharray="3 4" opacity=".7"/>' +
      '<circle cx="42" cy="13" r="10" fill="none" stroke="#c48a52" stroke-width="1" stroke-dasharray="3 4" opacity=".7"/>' +
      '<path d="M26 11 C28 8 30 8 32 11" stroke="#8a5a34" stroke-width="2.2" fill="none"/>' +
      '<path d="M10 10 C11.5 7.5 13.5 6.5 16 6.3 M36 10 C37.5 7.5 39.5 6.5 42 6.3" stroke="#fff" stroke-width="1.5" opacity=".65" fill="none" stroke-linecap="round"/>' +
      '<path d="M18 19 L21 16 M44 19 L47 16" stroke="#fff" stroke-width="1" opacity=".35"/>' },

    { id: "quill", name: "Quill & ink", group: "Bookish", w: 40, h: 76, art:
      '<path d="M20 48 L34 6" stroke="#cfc6b4" stroke-width="1"/>' +
      '<path d="M21 44 C20 32 26 14 37 1 C38 12 32 30 23 46Z" fill="#f1ebde"/>' +
      '<path d="M24 38 L30 34 M26 30 L32 26 M28 22 L34 17 M23 42 L20.5 37 M25 34 L22.5 29 M27 26 L25 21" stroke="#cfc6b4" stroke-width=".8"/>' +
      '<rect x="13" y="46" width="14" height="5" rx="1" fill="#1a2128"/>' +
      '<path d="M12 50 H28 V54 C34 56 36 60 36 66 V72 C36 74 34 76 32 76 H8 C6 76 4 74 4 72 V66 C4 60 6 56 12 54Z" fill="#26303a"/>' +
      '<rect x="8" y="62" width="24" height="8" fill="#e9dfc6"/><path d="M11 66 H29" stroke="#9a8f78" stroke-width="1"/>' +
      '<path d="M7 60 V72" stroke="#fff" stroke-width="1.2" opacity=".25"/>' },

    { id: "trophy", name: "Trophy", group: "Bookish", w: 46, h: 70, art:
      '<path d="M8 10 C0 10 0 24 9 26 M38 10 C46 10 46 24 37 26" stroke="#c9a050" stroke-width="3" fill="none"/>' +
      '<path d="M8 6 H38 V18 C38 32 30 42 23 42 C16 42 8 32 8 18Z" fill="#d9b35f"/>' +
      '<path d="M32 8 H38 V18 C38 30 32 39 26 41.5 C30 37 32 30 32 18Z" fill="#000" opacity=".12"/>' +
      '<path d="M13 10 V22 C13 28 16 33 19 36" stroke="#fff3c8" stroke-width="2" fill="none" opacity=".6"/>' +
      star(23, 21, 6, "#b88a32") +
      '<rect x="6" y="4" width="34" height="4" rx="1.5" fill="#e6c37a"/>' +
      '<rect x="20" y="42" width="6" height="5" fill="#c9a050"/>' +
      '<path d="M19 46 H27 L29 56 H17Z" fill="#c9a050"/><rect x="15" y="54" width="16" height="4" rx="1" fill="#d9b35f"/>' +
      '<rect x="8" y="58" width="30" height="12" rx="1" fill="#3a2a22"/><rect x="13" y="61" width="20" height="5" rx="1" fill="#c9a050"/>' },

    { id: "pencil-cup", name: "Pencil cup", group: "Bookish", w: 38, h: 64, art:
      '<g transform="rotate(-14 13 40)"><rect x="10" y="8" width="5" height="32" fill="#e8b23c"/><path d="M10 8 L12.5 2 L15 8Z" fill="#e9c9a0"/><path d="M11.6 4.2 L12.5 2 L13.4 4.2Z" fill="#2a2420"/><rect x="10" y="8" width="1.6" height="32" fill="#fff" opacity=".25"/></g>' +
      '<g transform="rotate(8 22 40)"><rect x="19.5" y="5" width="5" height="34" rx="1" fill="#2f4a6b"/><rect x="19.5" y="5" width="5" height="7" rx="1" fill="#1f3149"/><path d="M24.5 8 H26 V20" stroke="#c9a050" stroke-width="1" fill="none"/></g>' +
      '<g transform="rotate(20 28 40)"><rect x="26" y="12" width="4.5" height="28" fill="#c4553b"/><path d="M26 12 L28.25 6 L30.5 12Z" fill="#e9c9a0"/><path d="M27.4 8.2 L28.25 6 L29.1 8.2Z" fill="#c4553b"/></g>' +
      '<path d="M5 31 H33 V60 C33 62 31 64 29 64 H9 C7 64 5 62 5 60Z" fill="#3d6b8a"/>' +
      '<ellipse cx="19" cy="31" rx="14" ry="2.5" fill="#4d7da0"/>' +
      '<path d="M5 45 H33" stroke="#e9dfc6" stroke-width="2"/>' +
      '<path d="M25 33 H33 V60 C33 62 31 64 29 64 H25Z" fill="#000" opacity=".14"/>' },

    /* ---------------------------------------------------------- seasonal */

    { id: "pumpkin", name: "Pumpkin", group: "Seasonal", w: 60, h: 48, art:
      '<path d="M29 11 C28 5 31 2 35 3 C33 5 32 8 32 12Z" fill="#5a6b33"/>' +
      '<ellipse cx="17" cy="30" rx="13" ry="17" fill="#d9742b"/><ellipse cx="43" cy="30" rx="13" ry="17" fill="#c9661f"/>' +
      '<ellipse cx="30" cy="30" rx="13" ry="18" fill="#e8843a"/>' +
      '<path d="M23 14 C20 22 20 38 23 46 M37 14 C40 22 40 38 37 46" stroke="#c2621f" stroke-width="1.2" fill="none"/>' +
      '<ellipse cx="27" cy="22" rx="3" ry="6" fill="#fff" opacity=".16"/>' +
      '<path d="M33 10 C38 7 44 9 42 13 C40 11 36 11 34 12Z" fill="#6e8a3c"/>' },

    { id: "tree", name: "Little tree", group: "Seasonal", w: 58, h: 96, art:
      '<rect x="26" y="68" width="6" height="9" fill="#6b4426"/>' +
      '<path d="M29 42 L56 70 H2Z" fill="#2f5638"/><path d="M29 26 L52 56 H6Z" fill="#355f3f"/><path d="M29 12 L46 40 H12Z" fill="#3d6b47"/>' +
      '<path d="M14 50 C24 54 34 50 44 46 M10 64 C22 68 38 64 50 60 M18 34 C26 37 34 34 40 31" stroke="#e6c37a" stroke-width="1" fill="none" opacity=".85"/>' +
      dots([[22, 36], [38, 46], [16, 54], [32, 52], [44, 62], [24, 64], [8, 66], [30, 26]], 2.4, "#c4453b") +
      dots([[34, 34], [24, 46], [40, 56], [14, 62], [34, 64], [48, 66]], 2.2, "#e6c37a") +
      star(29, 9, 6, "#f0c95a") +
      pot(18, 79, 22, 17, "#b5553a", "#c96a4d") },

    { id: "snowman", name: "Snowman", group: "Seasonal", w: 44, h: 68, art:
      '<path d="M11 36 L3 30 M33 36 L41 29" stroke="#6b4426" stroke-width="1.5"/>' +
      '<circle cx="22" cy="53" r="15" fill="#f4f1ea"/><circle cx="22" cy="34" r="11" fill="#f8f6f0"/><circle cx="22" cy="19" r="8" fill="#fbfaf6"/>' +
      '<path d="M30 42 C34 46 37 50 37 54 C37 61 31 67 22 67 C30 63 33 58 33 53 C33 48 32 45 30 42Z" fill="#000" opacity=".06"/>' +
      '<rect x="12.5" y="10" width="19" height="3" rx="1" fill="#2a2826"/><rect x="16" y="1" width="12" height="10" fill="#2a2826"/>' +
      '<rect x="16" y="8" width="12" height="2" fill="#c4453b"/>' +
      '<path d="M13 25 C18 28 26 28 31 25 V29 C26 32 18 32 13 29Z" fill="#c4453b"/><path d="M26 29 L29 38 L25 38 L23 30Z" fill="#a8372e"/>' +
      '<circle cx="19" cy="17" r="1.1" fill="#2a2826"/><circle cx="25" cy="17" r="1.1" fill="#2a2826"/>' +
      '<path d="M22 19.5 L29 21 L22 22Z" fill="#e8843a"/>' +
      dots([[22, 34], [22, 39], [22, 49], [22, 55]], 1.3, "#2a2826") },

    { id: "gift", name: "Gift box", group: "Seasonal", w: 50, h: 48, art:
      '<rect x="5" y="18" width="40" height="30" fill="#3d6b8a"/>' +
      dots([[11, 25], [17, 33], [11, 41], [35, 25], [41, 33], [35, 41]], 1.3, "#fff", ' opacity=".45"') +
      '<rect x="36" y="20" width="9" height="28" fill="#000" opacity=".12"/>' +
      '<rect x="2" y="12" width="46" height="8" rx="1" fill="#4a7ea0"/>' +
      '<rect x="22" y="12" width="6" height="36" fill="#e6c37a"/><rect x="26" y="12" width="2" height="36" fill="#000" opacity=".1"/>' +
      '<path d="M25 12 C18 2 8 4 12 10 C14 13 20 13 25 12Z M25 12 C32 2 42 4 38 10 C36 13 30 13 25 12Z" fill="#e6c37a"/>' +
      '<circle cx="25" cy="12" r="2.6" fill="#d4a94f"/>' },

    { id: "snow-globe", name: "Snow globe", group: "Seasonal", w: 46, h: 58, art:
      '<path d="M5 30 C12 28 34 28 41 30 C40 38 33 44 23 45 C13 44 6 38 5 30Z" fill="#f4f1ea"/>' +
      '<path d="M11 31 L14 20 L17 31Z M32 31 L35 22 L38 31Z" fill="#3d6b47"/>' +
      '<rect x="17" y="24" width="12" height="9" fill="#b5553a"/><path d="M15 25 L23 17 L31 25Z" fill="#f4f1ea"/><rect x="21" y="27.5" width="3.5" height="5.5" fill="#3a2a22"/>' +
      dots([[12, 14], [18, 9], [28, 11], [34, 16], [14, 22], [30, 20], [24, 14], [37, 25], [9, 25]], 1, "#fff", ' opacity=".9"') +
      '<circle cx="23" cy="24" r="21" fill="#c8e1f0" fill-opacity=".22" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>' +
      '<path d="M10 14 C12 9 16 6 21 5" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/>' +
      '<rect x="8" y="44" width="30" height="4" rx="1" fill="#8a5a34"/><path d="M6 58 L9 47 H37 L40 58Z" fill="#6b4426"/>' },

    { id: "bunny", name: "Bunny", group: "Seasonal", w: 42, h: 58, art:
      part("hop", 20, 58, { a: 9, t: 7.3 },
        part("twitch", 9, 47, { a: 26, t: 4.7 }, '<circle cx="5" cy="46" r="4" fill="#fbf8f3"/>') +
        part("breathe", 22, 58, { a: 0.045, t: 2.9 },
          '<path d="M8 58 C2 58 2 48 6 40 C10 32 18 28 26 30 C34 32 38 40 38 48 C38 54 36 58 32 58Z" fill="#efe9df"/>') +
        part("look", 25, 31, { a: 7, t: 8.3 },
          part("twitch", 31, 18, { a: 17, t: 5.3 }, '<path d="M29 17 C29 8 32 1 35 2 C38 4 34 12 31 18 L31 20Z" fill="#e6dfd3"/>') +
          part("twitch", 26, 18, { a: -15, t: 6.7 }, '<path d="M24 17 C20 8 20 0 24 1 C27 2 28 10 27 17 L26 20Z" fill="#f4efe6"/><path d="M24 15 C22 9 22 4 24 4 C25.5 5 26 10 25.8 15Z" fill="#eab5b5"/>') +
          '<ellipse cx="27" cy="24" rx="9" ry="8" fill="#f4efe6"/>' +
          blink(30, 22, '<circle cx="30" cy="22" r="1.3" fill="#3a2a22"/>') + part("bob", 0, 0, { a: 0.9, t: 0.6 }, '<circle cx="35.5" cy="25" r="1" fill="#d98a8a"/>')) +
        '<path d="M30 40 C34 44 36 50 34 56" stroke="#000" stroke-width="2" fill="none" opacity=".05"/>' +
        '<ellipse cx="30" cy="57" rx="7" ry="2" fill="#e2dbcf"/>') }
  ];

  var BY_ID = Object.create(null);   /* so "constructor" is no decoration */
  ITEMS.forEach(function (d) { BY_ID[d.id] = d; });

  function get(id) { return BY_ID[id] || null; }

  /* More drawings, from decor-worlds.js, decor-rare.js and decor-enchanted.js. */
  function register(list) {
    list.forEach(function (d) {
      if (BY_ID[d.id]) return;
      BY_ID[d.id] = d;
      ITEMS.push(d);
    });
  }

  /* The drawing at shelf size, or scaled (k) for the catalogue. */
  function svg(id, k) {
    var d = BY_ID[id];
    if (!d) return "";
    k = k || 1;
    return '<svg viewBox="0 0 ' + d.w + " " + d.h + '" width="' + Math.round(d.w * k) + '" height="' + Math.round(d.h * k) +
      '" aria-hidden="true" focusable="false">' + d.art + "</svg>";
  }

  SV.decor = {
    GROUPS: GROUPS, ITEMS: ITEMS, get: get, svg: svg, register: register,
    parts: { pot: pot, flame: flame, leaf: leaf, tulip: tulip, star: star, dots: dots }
  };
})(typeof window !== "undefined" ? window : globalThis);
