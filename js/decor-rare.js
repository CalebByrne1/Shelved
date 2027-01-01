/* ==========================================================================
   decor-rare.js — the rare decorations, which can't be bought: each is a
   reward from the Reading Pass or from the top level of a challenge
   (rewards.js says which). They're the showpieces, so they move — a
   candle bobbing in mid-air, lightning in a jar, planets on an orrery —
   with the a-* animations in style.css, and most give off light.

   An animated part that also needs placing sits in a <g transform> of its
   own, because the animation's transform replaces the element's.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var P = SV.decor.parts, star = P.star, dots = P.dots, flame = P.flame;
  var dragon = SV.decor.dragon;
  var G = SV.rig, part = G.part, chain = G.chain, puff = G.puff, blink = G.blink;

  function delay(s) { return ' style="animation-delay:' + s + 's"'; }

  /* A candle with nothing holding it up. */
  function floater(x, top, h, d) {
    return part("bob", 0, 0, { a: 6, t: 4.1, d: d * 1.3 }, part("sway", x, top + h, { a: 4, t: 5.3, d: d * 1.9 },
      '<rect x="' + (x - 3.6) + '" y="' + top + '" width="7.2" height="' + h + '" rx="1" fill="#f3ead6"/>' +
      '<rect x="' + (x + 1.2) + '" y="' + top + '" width="2.4" height="' + h + '" fill="#000" opacity=".1"/>' +
      '<path d="M' + (x - 3.6) + " " + (top + 1) + " C" + (x - 3.6) + " " + (top + 6) + " " + (x - 2) + " " + (top + 7) + " " + (x - 2) + " " + (top + 3) + 'Z" fill="#fbf5e8"/>' +
      '<path d="M' + x + " " + top + " V" + (top - 3) + '" stroke="#2a2420" stroke-width="1"/>' +
      part("sway", x, top - 2, { a: 7, t: 5.3, d: d * 1.9 - 1.9 }, flame(x, top - 13, 11))));
  }

  /* A music note. */
  function note(x, y, d) {
    return '<g transform="translate(' + x + " " + y + ')">' + part("slide", 0, 0, { a: 3.4, t: 1.9 }, part("sway", 0, 0, { a: 13, t: 1.9 }, '<g class="a-float"' + delay(d) + '>' +
      '<ellipse cx="0" cy="0" rx="2.6" ry="2" fill="#f0d590" transform="rotate(-20)"/><path d="M2.2 -.6 V-10 L6 -8" stroke="#f0d590" stroke-width="1.2" fill="none"/></g>')) + "</g>";
  }

  /* A four-point glint. */
  function glint(x, y, s, d) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="a-glint"' + delay(d) +
      ' d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2Z" fill="#fff8dc"/></g>';
  }

  /* A planet on its ring of the orrery (style.css, orb*). */
  function orbit(n, art) { return '<g class="orb' + n + 'x"><g class="orb' + n + 'y">' + art + "</g></g>"; }

  /* A lightning bolt. */
  function bolt(d, w, del) {
    return '<path class="a-zap"' + delay(del) + ' d="' + d + '" stroke="#d9efff" stroke-width="' + w + '" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
  }

  function petal(x, y, dx, dy, t, d, fill) {
    return '<g transform="translate(' + x + " " + y + ')">' + part("fall", 0, 0, { t: t, d: d, css: "--x:" + dx + "px;--y:" + dy + "px" }, '<path d="M0 -2 C2.4 -1.6 2.6 1.4 0 2.2 C-2.2 1.2 -2 -1.4 0 -2Z" fill="' + fill + '"/>') + "</g>";
  }

  /* A wisp of blue light. */
  function wisp(x, y, d) {
    return '<g transform="translate(' + x + " " + y + ')">' + part("slide", -1.6, 0, { a: 1.7, t: 2.7 }, '<g class="a-float"' + delay(d) + '>' +
      '<circle r="4.6" fill="#7fd0ff" opacity=".28"/><circle r="2.8" fill="#bfe9ff" opacity=".6"/><circle r="1.5" fill="#fff"/></g>') + "</g>";
  }

  var gold = { body: "#c99a2e", dark: "#8a6414", belly: "#f3d98a", wing: "#d9b04a", tail: "tuft", crest: "antler", back: "smooth", wings: "fan", tip: "#f3d98a", tip2: "#e8c060", eye: "#3b2a12" };
  var teal = { body: "#3fb3a8", dark: "#1f7a74", belly: "#9fe8de", wing: "#53c4b8", tail: "tuft", crest: "antler", back: "smooth", wings: "fan", tip: "#9fe8de", tip2: "#53c4b8", eye: "#3b2a12" };
  var violet = { body: "#8a5ad0", dark: "#5a3496", belly: "#d4baf6", wing: "#9b6ee0", tail: "tuft", crest: "antler", back: "smooth", wings: "fan", tip: "#d4baf6", tip2: "#9b6ee0", eye: "#3b2a12" };

  /* One dragon in three colors, so that all three move as one. */
  var hatchling = dragon(gold);
  function recolor(art, to) {
    Object.keys(to).forEach(function (k) { if (to[k].charAt(0) === "#") art = art.split(gold[k]).join(to[k]); });
    return art;
  }

  var ITEMS = [

    { id: "floating-candles", name: "Floating candles", group: "Rare", excl: true, w: 60, h: 104, glow: [30, 28, 52], art:
      floater(13, 30, 26, 0) + floater(30, 16, 32, -1.2) + floater(47, 36, 22, -2.3) +
      dots([[8, 80], [24, 92], [41, 86], [52, 96]], 0.8, "#ffe9b0", ' opacity=".55"') },

    { id: "crystal-ball", name: "Crystal ball", group: "Rare", excl: true, w: 50, h: 64, glow: [25, 25, 46], glowColor: "170, 140, 255", art:
      '<path d="M10 64 C10 58 16 55 25 55 C34 55 40 58 40 64Z" fill="#6b4a2a"/>' +
      '<path d="M13 56 C11 50 13 45 16 43 M37 56 C39 50 37 45 34 43 M25 55 V45" stroke="#a8783e" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="25" cy="25" r="19" fill="#2a1f55" fill-opacity=".88"/>' +
      part("spin", 25, 25, { t: 9 },
        '<ellipse cx="21" cy="24" rx="11" ry="5.5" fill="#b9a6ff" opacity=".45" transform="rotate(-25 21 24)"/><circle cx="25" cy="15" r="1.4" fill="#fff"/><circle cx="16" cy="30" r="1" fill="#fff"/>') +
      part("spin", 25, 25, { t: 14, css: "animation-direction:reverse" },
        '<ellipse cx="29" cy="27" rx="9" ry="4.5" fill="#7fd0ff" opacity=".4" transform="rotate(35 29 27)"/>' +
        '<circle cx="33" cy="33" r="1.2" fill="#fff"/>') +
      part("breathe", 25, 25, { a: 0.35, t: 3.6 }, '<circle cx="25" cy="25" r="7" fill="#d8ccff" opacity=".35"/>') +
      '<path d="M12 18 C15 11 21 7.5 27 7.4" stroke="#fff" stroke-width="2.2" fill="none" opacity=".55" stroke-linecap="round"/>' +
      '<circle cx="25" cy="25" r="19" fill="none" stroke="#e8e0ff" stroke-opacity=".35"/>' },

    { id: "phoenix", name: "Phoenix", group: "Rare", excl: true, w: 66, h: 88, glow: [33, 38, 52], glowColor: "255, 150, 70", art:
      '<path d="M20 88 L23 82 H43 L46 88Z" fill="#3a2a22"/><rect x="31.6" y="54" width="2.8" height="29" fill="#4a3428"/><rect x="16" y="52" width="34" height="3.6" rx="1.8" fill="#5a3e2c"/>' +
      part("sway", 33, 52, { a: 9, t: 3.7 }, '<path d="M28 50 C20 58 18 70 24 80 C24 72 26 64 31 56Z" fill="#e8641f"/>') +
      part("sway", 35, 52, { a: 11, t: 4.3 }, '<path d="M37 50 C44 56 48 66 44 76 C43 68 41 60 35 54Z" fill="#d94a1a"/>') +
      part("sway", 34, 52, { a: 8, t: 3.1 }, '<path d="M33 51 C30 62 32 72 38 80 C36 70 37 62 36 54Z" fill="#f29a2a"/>') +
      part("sway", 32, 53, { a: 9, t: 2.7 }, '<path d="M31 54 C28 62 29 70 32 75 C32 68 33 62 34 56Z" fill="#ffd36a"/>') +
      G.wing(27, 36, { a: 19, b: 6, t: 6.4, bt: 2.9, d: -1 }, '<path d="M28 33 C18 22 9 15 2 17 C8 21 10 25 8 29 C14 29 18 33 24 38Z" fill="#e8641f"/>' +
        part("sway", 26, 36, { a: 5, t: 2.9 }, '<path d="M27 35 C20 28 13 24 8 25 C12 28 14 31 13 33 C18 33 21 35 25 38Z" fill="#ffb347"/>')) +
      G.wing(40, 34, { a: -19, b: -6, t: 6.4, bt: 2.9, d: -1 }, '<path d="M38 31 C46 18 55 10 64 10 C59 15 58 20 60 24 C54 24 50 28 46 34Z" fill="#d94a1a"/>' +
        part("sway", 41, 34, { a: 5, t: 2.9 }, '<path d="M39 33 C45 25 51 20 57 19 C54 23 54 26 55 28 C50 28 47 31 44 35Z" fill="#f29a2a"/>')) +
      part("breathe", 33, 54, { a: 0.05, t: 2.9 }, '<path d="M33 52 C25 50 23 38 28 30 C32 25 39 26 40 32 C41 40 39 49 33 52Z" fill="#c43a16"/>' +
        '<path d="M33 52 C29 46 29 38 32 33 C35 36 36 44 33 52Z" fill="#f29a2a"/>') +
      part("look", 36, 30, { a: 13, t: 7.1, cls: "m-neck" }, '<circle cx="38" cy="24" r="5.4" fill="#d94a1a"/>' +
        '<g class="flame" style="animation-delay:-.4s"><path d="M35 20 C33 14 34 9 37 6 C37 11 39 14 41 15 C41 11 43 9 45 8 C44 13 43 17 41 20Z" fill="#ffb347"/></g>' +
        '<path d="M42.6 23 L48 25 L42.6 26.4Z" fill="#f2c14e"/>' + blink(39.6, 22.8, '<circle cx="39.6" cy="22.8" r="1.1" fill="#1a0e08"/>')) +
      puff(12, 26, 0.9, "#ffd36a", -6, -20, { t: 3.3 }) + puff(54, 22, 0.9, "#ffb347", 6, -18, { t: 2.9 }) + puff(28, 66, 0.8, "#ffd36a", -7, 12, { t: 3.9 }) + puff(42, 64, 0.8, "#ff8a2a", 7, 13, { t: 3.5 }) +
      '<path d="M30 56 H36 L35 59 H31Z" fill="#2a1a10"/>' },

    { id: "golden-hatchling", name: "Butterscotch, the opal hatchling", group: "Rare", excl: true, w: 63, h: 59, art:
      '<g transform="scale(.7)">' + hatchling +
      '<g class="a-iris">' + recolor(hatchling, teal) + "</g>" +
      '<g class="a-iris" style="animation-delay:-3.5s">' + recolor(hatchling, violet) + "</g></g>" +
      glint(10, 8, 0.7, 0) + glint(56, 30, 0.6, -1.3) },

    { id: "storm-dragon", name: "Thunderhead, the storm dragon", group: "Rare", excl: true, w: 100, h: 96, glow: [56, 30, 56], glowColor: "130, 180, 255", art:
      '<g transform="translate(6 12)">' + dragon({ body: "#48506a", dark: "#20253a", belly: "#aab6d2", wing: "#5c6688", tail: "bolt", crest: "crown", back: "plates", wings: "torn", horn: "#dfe8ff", ridge: "#9fe8ff", tip2: "#9fe8ff", eye: "#9fe8ff", lit: "#9fe8ff" }) + "</g>" +
      bolt("M14 2 L22 12 L17 14 L27 26", 1.8, 0) +
      bolt("M2 30 L10 34 L6 38 L16 44", 1.5, -1.1) +
      bolt("M88 4 L84 12 L90 14 L84 24", 1.6, -2.1) +
      bolt("M32 8 L36 16 L32 18 L38 26", 1.2, -0.6) },

    { id: "flying-books", name: "Flying books", group: "Rare", excl: true, w: 72, h: 92, art:
      [[20, 20, "#7d1a1d", 0], [52, 44, "#1f3a5c", -0.6], [26, 72, "#2c5a3a", -1.2]].map(function (b) {
        /* each half of the book is a wing, and the whole of it lifts on the downbeat */
        function half(s) {
          function X(x) { return s * x; }
          return part("beat", 0, 4, { a: s * -30, t: 1.05, d: b[3] * 1.3 },
            '<path d="M0 4 L' + X(15) + " -7 L" + X(16) + " -2 L" + X(1) + ' 8Z" fill="' + b[2] + '"/><path d="M0 4 L' + X(12) + " -5 C" + X(8) + " -7.5 " + X(3) + ' -6.5 0 -3Z" fill="#f4ecd8"/>' +
            '<path d="M' + X(2) + " -3.5 L" + X(9) + " -6 M" + X(2) + " -1 L" + X(10) + ' -4" stroke="#c9b893" stroke-width=".5"/>');
        }
        return '<g transform="translate(' + b[0] + " " + b[1] + ')">' + part("drift", 0, 0, { a: 7, t: 8.3 + b[3] * 1.5 }, part("bob", 0, 0, { a: -3, t: 1.05, d: b[3] * 1.3 - 0.12 }, part("sway", 0, 4, { a: 7, t: 4.3 }, half(-1) + half(1) +
          '<path d="M0 4 L1 8 L-1 8Z" fill="#000" opacity=".3"/>'))) + "</g>";
      }).join("") +
      dots([[8, 40], [44, 16], [62, 70], [12, 88]], 0.9, "#fff3c0", ' opacity=".7"') },

    { id: "enchanted-hourglass", name: "Enchanted hourglass", group: "Rare", excl: true, w: 42, h: 76, glow: [21, 40, 36], art:
      '<rect x="6" y="70" width="30" height="6" rx="1" fill="#5a3b24"/>' +
      /* the sand runs through, and when it's all gone the glass turns over */
      part("flip", 21, 37, { t: 16, d: -3 }, '<rect x="3" y="64" width="36" height="6" rx="1.5" fill="#c9a050"/><rect x="3" y="4" width="36" height="6" rx="1.5" fill="#c9a050"/>' +
      '<path d="M7 10 V64 M35 10 V64" stroke="#a8783e" stroke-width="3"/><path d="M7 14 L7 18 M7 24 V28 M7 34 V38 M7 44 V48 M7 54 V58 M35 14 V18 M35 24 V28 M35 34 V38 M35 44 V48 M35 54 V58" stroke="#e8c97a" stroke-width="3"/>' +
      '<path d="M11 10 C11 26 18 32 21 38 C18 44 11 48 11 64 H31 C31 48 24 44 21 38 C24 32 31 26 31 10Z" fill="#dfe8f0" fill-opacity=".22"/>' +
      part("drain", 21, 36, { t: 16, d: -3 }, '<path d="M13.6 19 H28.4 C27 27 23 33 21 36 C19 33 15 27 13.6 19Z" fill="#f3cf6a"/>') +
      part("fill", 21, 64, { t: 16, d: -3 }, '<path d="M12.6 64 C14 56 18 52.4 21 51.6 C24 52.4 28 56 29.4 64Z" fill="#f3cf6a"/>') +
      '<path class="a-sand" d="M21 36 V62" stroke="#ffe39a" stroke-width="1.4" stroke-dasharray="2 4"/>' +
      '<path d="M11 10 C11 26 18 32 21 38 C18 44 11 48 11 64 H31 C31 48 24 44 21 38 C24 32 31 26 31 10Z" fill="none" stroke="#fff" stroke-opacity=".4"/>' +
      '<rect x="13" y="12" width="1.6" height="12" rx=".8" fill="#fff" opacity=".35"/>' +
      '<g class="a-twinkle">' + star(21, 7, 2, "#fff4cf") + star(21, 67, 2, "#fff4cf") + "</g>") },

    { id: "gramophone", name: "Gramophone", group: "Rare", excl: true, w: 66, h: 82, art:
      '<rect x="6" y="60" width="40" height="22" rx="2" fill="#6b4426"/><rect x="6" y="60" width="40" height="4" fill="#7a5030"/>' +
      '<path d="M36 60 H46 V82 H36Z" fill="#000" opacity=".18"/><rect x="12" y="68" width="28" height="9" rx="1" fill="#5a3820"/>' +
      '<ellipse cx="25" cy="60" rx="17" ry="3.6" fill="#1a1818"/><ellipse cx="25" cy="59.8" rx="5" ry="1.2" fill="#a8282e"/>' +
      /* light going round on the record, which lies flat */
      '<g transform="translate(25 60) scale(1 .21)">' + part("spin", 0, 0, { t: 2.4 }, '<path d="M5 -1 L16 -4 A16.5 16.5 0 0 1 16 4 L5 1Z M-5 1 L-16 4 A16.5 16.5 0 0 1 -16 -4 L-5 -1Z" fill="#fff" opacity=".2"/><circle cx="3" r="1.3" fill="#ffd9a0"/>') + "</g>" +
      part("sway", 40, 58, { a: 2.4, t: 1.2 }, '<path d="M40 58 L32 56" stroke="#c9a050" stroke-width="1.4" stroke-linecap="round"/>') +
      /* the horn, in time with it */
      part("breathe", 34, 57, { a: 0.045, t: 1.2, d: 0 }, part("sway", 34, 57, { a: 1.4, t: 2.4, d: 0 }, '<path d="M31 57 C33 47 37 37 43 26 L64.6 10.5 C56 22 45 36 36 57Z" fill="#c9a050"/>' +
      '<path d="M36 57 C45 36 56 22 64.6 10.5 L60 13.6 C52 24 43 38 34.4 57Z" fill="#000" opacity=".16"/>' +
      '<ellipse cx="54" cy="18" rx="13" ry="6.4" fill="#6e4f18" transform="rotate(-35 54 18)"/>' +
      '<ellipse cx="54" cy="18" rx="13" ry="6.4" fill="none" stroke="#e8c97a" stroke-width="1.4" transform="rotate(-35 54 18)"/>' +
      '<ellipse cx="55" cy="17.5" rx="6" ry="2.6" fill="#3a2a0c" transform="rotate(-35 55 17.5)"/>' +
      '<path d="M33 54 C36 44 40 35 45 27" stroke="#fff3c0" stroke-width="1.2" fill="none" opacity=".5"/>')) +
      note(58, 10, 0) + note(50, 6, -1.4) + note(62, 22, -2.7) },

    { id: "orrery", name: "Orrery", group: "Rare", excl: true, w: 62, h: 80, art:
      '<path d="M12 80 L16 72 H46 L50 80Z" fill="#5a3b24"/><rect x="29.6" y="34" width="2.8" height="39" fill="#a8783e"/>' +
      '<path d="M20 72 L31 56 L42 72" stroke="#a8783e" stroke-width="1.6" fill="none"/>' +
      '<ellipse cx="31" cy="28" rx="26" ry="8" fill="none" stroke="#c9a050" stroke-width=".9" opacity=".7"/>' +
      '<ellipse cx="31" cy="28" rx="16" ry="5" fill="none" stroke="#c9a050" stroke-width=".9" opacity=".7"/>' +
      /* each planet twice, behind the sun and in front of it; the one in
         front shows only on the near half of its orbit */
      orbit(2, '<circle cx="31" cy="28" r="3.4" fill="#d98a4e"/><ellipse cx="31" cy="28" rx="5.6" ry="1.4" fill="none" stroke="#e8c97a" stroke-width=".7"/>') +
      orbit(1, '<circle cx="31" cy="28" r="2.6" fill="#6fa8dc"/>') +
      part("breathe", 31, 28, { a: 0.07, t: 3.4 }, '<circle cx="31" cy="28" r="6.4" fill="#f0b43a"/>') + '<circle cx="29" cy="26" r="2.4" fill="#fff3c0" opacity=".7"/>' +
      part("front", 31, 28, { t: 6, d: 0 }, orbit(1, '<circle cx="31" cy="28" r="2.6" fill="#6fa8dc"/>')) +
      part("front", 31, 28, { t: 10, d: -5 }, orbit(2, '<circle cx="31" cy="28" r="3.4" fill="#d98a4e"/><ellipse cx="31" cy="28" rx="5.6" ry="1.4" fill="none" stroke="#e8c97a" stroke-width=".7"/>')) +
      '<g class="a-twinkle">' + star(8, 8, 1.6, "#fff4cf") + star(56, 12, 1.3, "#fff4cf") + "</g>" },

    { id: "treasure-hoard", name: "Treasure hoard", group: "Rare", excl: true, w: 86, h: 50, art:
      '<path d="M2 50 C8 32 24 20 43 20 C62 20 78 32 84 50Z" fill="#c9952b"/>' +
      '<path d="M43 20 C62 20 78 32 84 50 H70 C66 36 56 24 43 20Z" fill="#000" opacity=".14"/>' +
      [[20, 38], [30, 30], [42, 26], [54, 30], [64, 38], [14, 46], [28, 44], [40, 36], [52, 40], [70, 46], [36, 46], [58, 47], [46, 31], [24, 34]].map(function (p, i) {
        return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="4.6" ry="1.9" fill="' + (i % 3 ? "#f0c75a" : "#e0b13a") + '" transform="rotate(' + ((i * 37) % 30 - 15) + " " + p[0] + " " + p[1] + ')"/>';
      }).join("") +
      '<path d="M10 22 H22 L20 32 C20 34 18 35 16 35 C14 35 12 34 12 32Z" fill="#e0b13a"/><rect x="14.6" y="35" width="2.8" height="7" fill="#c9952b"/><ellipse cx="16" cy="43" rx="5" ry="1.6" fill="#c9952b"/>' +
      dots([[13, 27], [19, 27]], 1.2, "#a8282e") +
      '<path d="M58 22 L62 18 L66 22 L62 28Z" fill="#2f7fd0"/><path d="M62 18 L66 22 L62 22Z" fill="#9fd0ff" opacity=".6"/>' +
      '<path d="M32 18 L35 14 L38 18 L35 23Z" fill="#c4232e"/><path d="M35 14 L38 18 L35 18Z" fill="#ff9aa0" opacity=".6"/>' +
      '<path d="M74 40 L77 37 L80 40 L77 44Z" fill="#2f9a5a"/>' +
      part("tumble", 50, 25, { t: 6.1, css: "--x:22px;--y:22px" }, '<ellipse cx="50" cy="25" rx="4.6" ry="1.9" fill="#ffdf86"/>') + part("tumble", 34, 27, { t: 8.3, css: "--x:-20px;--y:20px" }, '<ellipse cx="34" cy="27" rx="4.6" ry="1.9" fill="#f0c75a"/>') +
      glint(30, 28, 0.8, 0) + glint(60, 34, 0.7, -0.9) + glint(46, 22, 0.9, -1.7) + glint(18, 44, 0.6, -2.2) },

    { id: "wisp-lantern", name: "Wisp lantern", group: "Rare", excl: true, w: 44, h: 86, glow: [22, 52, 46], glowColor: "130, 200, 255", art:
      '<path d="M22 2 C27 2 29 6 29 9" stroke="#3a3a40" stroke-width="2" fill="none"/>' +
      '<path d="M12 18 L22 8 L32 18Z" fill="#3a3a40"/><rect x="10" y="18" width="24" height="4" fill="#4a4a52"/>' +
      '<rect x="12" y="22" width="20" height="52" fill="#1d4a6e" fill-opacity=".85"/>' +
      '<g class="a-pulse"><ellipse cx="22" cy="52" rx="9" ry="18" fill="#6cc4ff" opacity=".42"/></g>' +
      wisp(18, 60, 0) + wisp(26, 66, -1.3) + wisp(21, 54, -2.6) + wisp(15, 70, -3.4) +
      '<path d="M12 22 V74 M32 22 V74" stroke="#4a4a52" stroke-width="2"/><path d="M22 22 V74" stroke="#4a4a52" stroke-width="1.2" opacity=".7"/>' +
      '<rect x="8" y="74" width="28" height="5" fill="#4a4a52"/><rect x="11" y="79" width="22" height="7" fill="#3a3a40"/>' +
      '<rect x="13" y="24" width="2" height="46" fill="#fff" opacity=".12"/>' },

    { id: "lightning-jar", name: "Lightning in a jar", group: "Rare", excl: true, w: 38, h: 62, glow: [19, 36, 34], glowColor: "170, 210, 255", art:
      '<rect x="10" y="4" width="18" height="7" rx="1.5" fill="#8a6a44"/>' +
      '<path d="M8 11 H30 C33 11 34 14 34 17 V56 C34 59 32 61 29 61 H9 C6 61 4 59 4 56 V17 C4 14 5 11 8 11Z" fill="#14203a" fill-opacity=".7"/>' +
      '<g class="a-pulse"><ellipse cx="19" cy="38" rx="11" ry="16" fill="#7fbfff" opacity=".22"/></g>' +
      bolt("M20 16 L14 30 L21 32 L13 50", 1.8, 0) +
      bolt("M24 20 L28 30 L22 34 L27 48", 1.3, -1.2) +
      bolt("M12 22 L17 28 L13 34", 1, -2.1) +
      '<rect x="6.5" y="15" width="2.2" height="40" rx="1.1" fill="#fff" opacity=".22"/>' +
      '<path d="M8 11 H30 C33 11 34 14 34 17 V56 C34 59 32 61 29 61 H9 C6 61 4 59 4 56 V17 C4 14 5 11 8 11Z" fill="none" stroke="#dfe6f2" stroke-opacity=".45"/>' },

    { id: "enchanted-rose", name: "Moonlit rose", group: "Rare", excl: true, w: 48, h: 78, glow: [24, 38, 36], glowColor: "150, 180, 255", art:
      '<path d="M10 78 L6 40 L24 12 L42 40 L38 78Z" fill="#dfe9ff" fill-opacity=".12"/>' +
      '<path d="M11 70 C16 65 32 65 37 70 L38 78 H10Z" fill="#4a3a2a"/><path d="M11 70 C16 65 32 65 37 70 C32 72 16 72 11 70Z" fill="#6f8f5a"/>' +
      part("sway", 24, 68, { a: 3.4, t: 5.7 }, '<path d="M24 68 C25 60 22 52 24 44" stroke="#3f7060" stroke-width="1.6" fill="none"/><path d="M23.6 60 C19 56 15 57 13.6 60 C17 62 21 62 23.6 60Z M23.4 54 C28 50 32 51 33.4 54 C30 56 26 56 23.4 54Z" fill="#4f8a74"/>' +
      '<g class="a-pulse"><circle cx="24" cy="38" r="12" fill="#a9c4ff" opacity=".3"/></g>' +
      '<path d="M24 47 C17 47 14 41 16 36 C15 32 19 29 22 31 C24 28 30 29 31 33 C35 35 34 42 31 44 C29 47 26 47.6 24 47Z" fill="#6f95ea"/><path d="M24 44 C19 44 18 39 20 36 C22 33 27 33 28.6 36 C30 40 28 44 24 44Z" fill="#a9c4ff"/><path d="M22 39.6 C22 36.6 26.4 36.4 26.6 39.2 C26.4 41.4 23.4 41.4 23.6 39.4" stroke="#4467b8" stroke-width="1" fill="none"/>') +
      /* a petal lets go, and then another */
      petal(18, 44, -4, 25, 6.5, 0, "#6f95ea") + petal(30, 45, 4, 24, 8.1, -3, "#a9c4ff") +
      '<path d="M10 78 L6 40 L24 12 L42 40 L38 78 M6 40 L18 44 L24 12 L30 44 L42 40 M18 44 L16 78 M30 44 L32 78 M18 44 H30" stroke="#d9b25a" stroke-width="1.5" fill="none" stroke-linejoin="round"/><path d="M10 40 L22 18" stroke="#fff" stroke-width="1.4" opacity=".4"/>' +
      '<circle cx="24" cy="9.4" r="2.6" fill="none" stroke="#d9b25a" stroke-width="1.3"/><rect x="8" y="75" width="32" height="3" rx="1" fill="#d9b25a"/>' +
      glint(14, 32, 0.6, 0) + glint(34, 28, 0.7, -1.2) + glint(30, 58, 0.5, -2) },

    { id: "hatching-egg", name: "Hatching egg", group: "Rare", excl: true, w: 46, h: 60, glow: [23, 30, 36], glowColor: "255, 140, 60", art:
      part("twitch", 23, 48, { a: 9, t: 4.3, d: 0 }, part("hop", 23, 48, { a: 3, t: 4.3, d: -0.2 }, '<ellipse cx="23" cy="29" rx="14" ry="19" fill="#2a2430"/>' +
      '<path d="M13 22 C15 20 17 20 19 22 C21 20 23 20 25 22 C27 20 29 20 31 22 C33 20 35 20 35 22 M11 31 C13 29 15 29 17 31 C19 29 21 29 23 31 C25 29 27 29 29 31 C31 29 33 29 35 31 M14 40 C16 38 18 38 20 40 C22 38 24 38 26 40 C28 38 30 38 32 40" stroke="#3d3546" stroke-width="1.1" fill="none"/>' +
      '<g class="a-pulse"><path d="M23 11 L20 18 L25 22 L19 30 L24 35 L21 42 M25 22 L30 26 M19 30 L14 31" stroke="#ff9a3a" stroke-width="1.6" fill="none" stroke-linejoin="round"/>' +
      '<path d="M23 11 L20 18 L25 22 L19 30 L24 35 L21 42" stroke="#ffe08a" stroke-width=".6" fill="none"/></g>' +
      '<ellipse cx="17.5" cy="19" rx="3.4" ry="6" fill="#fff" opacity=".1" transform="rotate(-20 17.5 19)"/>')) +
      '<path d="M3 50 C10 44 36 44 43 50 L42 56 C36 60 10 60 4 56Z" fill="#5a3b24"/>' +
      '<path d="M3 51 C12 48 20 51 26 48 C32 46 36 49 43 50 M4 55 C12 52 22 56 30 53 C34 52 38 54 42 55" stroke="#3a2614" stroke-width="1.1" fill="none"/>' }
  ];

  SV.decor.register(ITEMS);
})(typeof window !== "undefined" ? window : globalThis);
