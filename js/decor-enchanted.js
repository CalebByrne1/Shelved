/* ==========================================================================
   decor-enchanted.js — the decorations that put on a show: a lava lamp,
   fireflies, a portal, a galaxy in a jar, a mimic, a rocket that launches
   when you tap it, and pets that wag and scurry.

   Same rules as decor.js: drawn at shelf scale, no ids, light from the
   upper left. The movement is the e-* animations in style.css. An animated
   part that also needs placing sits in a <g transform> of its own (the
   animation's transform replaces the element's), and turns about its own
   origin — so the place it spins round is where that <g> puts (0, 0).

   Most of these also do something when tapped on the shelf; react.js says
   what.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var P = SV.decor.parts, star = P.star, dots = P.dots, flame = P.flame;
  var G = SV.rig, part = G.part, chain = G.chain, puff = G.puff, blink = G.blink;

  function at(x, y, extra) { return '<g transform="translate(' + x + " " + y + ")" + (extra ? " " + extra : "") + '">'; }
  function anim(cls, delay, dur) {
    var st = [];
    if (delay) st.push("animation-delay:" + delay + "s");
    if (dur) st.push("animation-duration:" + dur + "s");
    return '<g class="' + cls + '"' + (st.length ? ' style="' + st.join(";") + '"' : "") + ">";
  }

  /* A small repeatable shuffle, so a drawing comes out the same every time. */
  function seeded(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* A jagged line from (0, 0) straight up `len`, for plasma and sparks. */
  function jag(rnd, len, steps, spread) {
    var d = "M0 0";
    for (var i = 1; i <= steps; i++) {
      var x = i === steps ? (rnd() - 0.5) * spread * 0.6 : (rnd() - 0.5) * spread * 2;
      d += " L" + x.toFixed(1) + " " + (-len * i / steps).toFixed(1);
    }
    return d;
  }

  /* A music note, drifting up. */
  function note(x, y, d, fill) {
    return at(x, y) + part("slide", 0, 0, { a: 3.4, t: 2 }, part("sway", 0, 0, { a: 13, t: 2 }, anim("a-float", d) +
      '<ellipse cx="0" cy="0" rx="2.6" ry="2" fill="' + fill + '" transform="rotate(-20)"/>' +
      '<path d="M2.2 -.6 V-10 L6 -8" stroke="' + fill + '" stroke-width="1.2" fill="none"/></g>')) + "</g>";
  }

  /* A bubble, rising. */
  function bubble(x, y, r, d, dur) {
    return at(x, y) + anim("e-bubble", d, dur) +
      '<circle r="' + r + '" fill="none" stroke="#dff4ff" stroke-width=".8" opacity=".8"/>' +
      '<circle cx="' + (-r * 0.35) + '" cy="' + (-r * 0.35) + '" r="' + (r * 0.3) + '" fill="#fff" opacity=".8"/></g></g>';
  }

  /* A firefly that wanders and blinks. */
  function firefly(x, y, path, d, dur) {
    return at(x, y) + anim("e-wander" + path, d, dur) + anim("e-blink", d * 0.7) +
      '<circle r="3.2" fill="#d8ff7a" opacity=".3"/><circle r="1.4" fill="#f4ffc8"/></g></g></g>';
  }

  /* The baby dragon's tail, from its seat round to the tip. */
  var babyTail = G.ribbon("22 56 18 58 14.5 58.5 11.75 57.75 9 57 7 55 6 52", "26 58 24 62 20 66 14 66 6 66 4 58 6 52");

  function bird(d, y, t) { return part("flap", 0, y, { t: t }, '<path d="' + d + '" stroke="#3a3a44" stroke-width=".9" fill="none" stroke-linecap="round"/>'); }

  var ITEMS = [

    /* ---------------------------------------------------------- enchanted */

    { id: "lava-lamp", name: "Lava lamp", group: "Enchanted", w: 34, h: 96, glow: [17, 46, 40], glowColor: "255, 120, 90", art:
      '<path d="M12.5 18 L14.5 5 H19.5 L21.5 18Z" fill="#3a3540"/><path d="M18 5 H19.5 L21.5 18 H19.5Z" fill="#000" opacity=".25"/>' +
      '<rect x="13.5" y="3" width="7" height="2.6" rx="1" fill="#57505e"/>' +
      '<path d="M12.5 18 C9 34 8 54 10 72 H24 C26 54 25 34 21.5 18Z" fill="#5a1d78"/>' +
      part("breathe", 17, 72, { a: 0.32, t: 5.3 }, part("slosh", 17, 72, { a: 9, t: 6.9 }, '<path d="M10 72 C11 64 14 62 17 63.5 C20 62 23 64 24 72Z" fill="#ff8a3d"/>')) +
      at(17, 62) + anim("e-lava", 0, 11) + part("slide", 0, 0, { a: 1.3, t: 7.1 }, anim("e-morph", 0, 3.4) + '<ellipse rx="4.4" ry="3.6" fill="#ff9447"/></g>') + "</g></g>" +
      at(16, 58) + anim("e-lava", -4.5, 13) + part("slide", 0, 0, { a: 2, t: 5.9 }, anim("e-morph", -1.2, 2.8) + '<ellipse rx="3" ry="2.6" fill="#ffb347"/></g>') + "</g></g>" +
      at(18.5, 60) + anim("e-lava", -8, 9) + part("slide", 0, 0, { a: 2, t: 4.7 }, anim("e-morph", -2, 3.9) + '<ellipse rx="2.2" ry="2" fill="#ff7a3a"/></g>') + "</g></g>" +
      '<path d="M12.5 21 C10.5 34 10 50 11.2 66" stroke="#fff" stroke-opacity=".22" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M21 22 C23 36 23.6 54 22.6 70" stroke="#000" stroke-opacity=".22" stroke-width="2" fill="none"/>' +
      '<path d="M10 72 H24 L28.5 93 H5.5Z" fill="#3a3540"/><path d="M19 72 H24 L28.5 93 H22Z" fill="#000" opacity=".25"/>' +
      '<path d="M11.5 74 L8 90" stroke="#fff" stroke-opacity=".14" stroke-width="1.4"/>' +
      '<rect x="4.5" y="92" width="25" height="4" rx="1" fill="#2a2630"/>' },

    { id: "firefly-jar", name: "Firefly jar", group: "Enchanted", w: 38, h: 60, glow: [19, 40, 34], glowColor: "200, 255, 120", art:
      '<path d="M9 20 C6 22 5 26 5 30 V54 C5 58 8 60 12 60 H26 C30 60 33 58 33 54 V30 C33 26 32 22 29 20Z" fill="#163024" fill-opacity=".72"/>' +
      ["M8 60 C10 52 9 46 11 42 C12 48 13 54 13 60Z", "M16 60 C15 52 17 45 19 40 C19 47 19 54 19 60Z", "M22 60 C23 53 25 49 28 46 C27 51 26 56 26 60Z", "M27 60 C28 55 30 52 31 50 C31 54 30 57 30 60Z"].map(function (d, i) {
        return part("slosh", 0, 60, { a: i % 2 ? 7 : 5, t: 3.6 + i * 0.5, d: -i * 0.7 }, '<path d="' + d + '" fill="#3f7a3a"/>');
      }).join("") +
      firefly(13, 30, 1, 0, 6) + firefly(24, 36, 2, -1.3, 7) + firefly(17, 46, 3, -2.1, 5.4) +
      firefly(27, 27, 3, -3.4, 6.6) + firefly(11, 50, 2, -4.2, 5.8) + firefly(22, 50, 1, -0.6, 7.4) +
      '<path d="M9 20 C6 22 5 26 5 30 V54 C5 58 8 60 12 60 H26 C30 60 33 58 33 54 V30 C33 26 32 22 29 20Z" fill="none" stroke="#e6f4ee" stroke-opacity=".45" stroke-width="1.2"/>' +
      '<path d="M8.5 28 V52" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="8" y="11" width="22" height="9" rx="1.5" fill="#b08d4a"/><path d="M8 14 H30 M8 17 H30" stroke="#7d6230" stroke-width=".8"/>' +
      '<rect x="24" y="11" width="6" height="9" fill="#000" opacity=".18"/>' +
      '<path d="M10 11 C12 6 26 6 28 11" stroke="#7d6230" stroke-width="1.2" fill="none"/>' },

    { id: "hot-air-balloon", name: "Hot-air balloon", group: "Enchanted", w: 56, h: 104, art:
      at(0, 0) + anim("e-cloud", 0, 14) + '<path d="M2 40 C2 36 6 35 8 37 C9 33 15 33 16 37 C19 36 21 38 20 41 H2Z" fill="#fff" opacity=".55"/></g></g>' +
      at(0, 0) + anim("e-cloud", -7, 17) + '<path d="M38 66 C38 63 41 62 43 64 C44 61 49 61 50 64 C52 63 54 65 53 67 H38Z" fill="#fff" opacity=".45"/></g></g>' +
      part("bob", 0, 0, { a: 5, t: 5.2, d: 0 }, '<path d="M28 74 C27 84 29 92 28 100 V104" stroke="#8a7a5a" stroke-width="1" fill="none"/>' + part("sway", 28, 78, { a: 3.4, t: 6.8 },
        part("breathe", 28, 57, { a: 0.018, t: 4.1 },
        '<path d="M28 4 C42 4 50 14 50 27 C50 40 40 49 34 57 H22 C16 49 6 40 6 27 C6 14 14 4 28 4Z" fill="#d6453d"/>' +
        '<path d="M28 4 C22 6 18 16 18 27 C18 40 21 49 24 57 H32 C35 49 38 40 38 27 C38 16 34 6 28 4Z" fill="#f2c14e"/>' +
        '<path d="M28 4 C26 6 25 16 25 27 C25 40 26 49 27 57 H29 C30 49 31 40 31 27 C31 16 30 6 28 4Z" fill="#d6453d"/>' +
        '<path d="M9 18 C11 14 14 11 17 10" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M28 4 C42 4 50 14 50 27 C50 40 40 49 34 57 H30 C36 49 44 40 44 27 C44 15 38 6 28 4Z" fill="#000" opacity=".18"/>') +
        '<path d="M22 57 H34 L33 60 H23Z" fill="#7a3a2a"/>' +
        '<path d="M23 60 L22.5 67 M33 60 L33.5 67 M26 60 L25.8 67 M30 60 L30.2 67" stroke="#5a4a3a" stroke-width=".7"/>' +
        at(28, 62) + anim("e-burn") + '<path d="M0 -4 C2 -1 2 1 0 3 C-2 1 -2 -1 0 -4Z" fill="#ffd36a"/></g></g>' +
        at(28, 66) + part("sway", 0, -6, { a: 7, t: 3.4 },
          '<path d="M-7 0 H7 L6 10 H-6Z" fill="#a8743e"/><path d="M-7 0 H7 V2 H-7Z" fill="#7a4f26"/>' +
          '<path d="M-6.5 4 H6.5 M-6.2 7 H6.2" stroke="#7a4f26" stroke-width=".7"/><path d="M2 0 H7 L6 10 H1.5Z" fill="#000" opacity=".18"/>') + "</g>")) +
      '<path d="M22 100 C22 97 25 95.5 28 95.5 C31 95.5 34 97 34 100 V104 H22Z" fill="#8a6a3a"/><path d="M22 99 H34" stroke="#6a4f2a" stroke-width=".8"/>' +
      '<path d="M29 95.6 C32 96 34 97.5 34 100 V104 H30Z" fill="#000" opacity=".2"/>' },

    { id: "plasma-globe", name: "Plasma globe", group: "Enchanted", cost: 250, w: 54, h: 76, glow: [27, 31, 44], glowColor: "190, 120, 255", art: (function () {
      var rnd = seeded(7), out = "";
      for (var i = 0; i < 7; i++) {
        var a = i * 51 + rnd() * 20, len = 18 + rnd() * 4;
        out += at(27, 31, "rotate(" + a.toFixed(0) + ")") +
          anim("e-plasma" + (i % 3 + 1), -(rnd() * 5).toFixed(1), (4 + rnd() * 3).toFixed(1)) +
          '<path class="e-arc" style="animation-delay:-' + (rnd() * 2).toFixed(1) + 's" d="' + jag(rnd, len, 6, 2.6) +
          '" stroke="#e7b8ff" stroke-width="1.1" fill="none" stroke-linejoin="round"/>' +
          '<circle cy="' + (-len).toFixed(1) + '" r="1.6" fill="#f6dcff"/></g></g>';
      }
      return '<path d="M10 76 L14.5 58 H39.5 L44 76Z" fill="#23202a"/><path d="M31 58 H39.5 L44 76 H34Z" fill="#000" opacity=".3"/>' +
        '<path d="M14 61 L11 74" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>' +
        '<rect x="15" y="54" width="24" height="5" rx="1.5" fill="#3a3644"/>' +
        '<circle cx="27" cy="31" r="24" fill="#1c0f36" fill-opacity=".9"/>' + out +
        at(27, 31) + anim("e-core") + '<circle r="7" fill="#c98cff" opacity=".35"/></g></g>' +
        '<circle cx="27" cy="31" r="4.2" fill="#efdcff"/><circle cx="25.6" cy="29.6" r="1.4" fill="#fff"/>' +
        '<path d="M10 21 C13 13 20 8 27 7.4" stroke="#fff" stroke-width="2" fill="none" opacity=".4" stroke-linecap="round"/>' +
        '<circle cx="27" cy="31" r="24" fill="none" stroke="#e6dcff" stroke-opacity=".3"/>';
    })() },

    { id: "portal", name: "Swirling portal", group: "Enchanted", cost: 400, w: 70, h: 96, glow: [35, 56, 52], glowColor: "150, 100, 255", art: (function () {
      var arms = "", motes = "", i;
      var cols = ["#9b6bff", "#4fc8ff", "#ff6fd8"];
      for (i = 0; i < 3; i++) {
        arms += '<path d="M0 0 C4 -1.5 8 -5.5 9 -10 C10 -12.5 11.5 -13.5 14 -13.5" transform="rotate(' + i * 120 + ')" stroke="' + cols[i] +
          '" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".85"/>';
      }
      var inner = "";
      for (i = 0; i < 4; i++) {
        inner += '<path d="M0 0 C4 -1 8 -5 9 -10" transform="rotate(' + (i * 90 + 30) + ')" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".55"/>';
      }
      for (i = 0; i < 7; i++) {
        motes += at(35, 55, "scale(1 1.85) rotate(" + i * 51 + ")") + anim("e-inward", -i * 0.55, 3.8) +
          '<circle cx="19" r="1.1" fill="' + (i % 2 ? "#cfe9ff" : "#ffd6f4") + '"/></g></g>';
      }
      return '<path d="M15 96 V42 C15 26 24 15 35 15 C46 15 55 26 55 42 V96Z" fill="#12061f"/>' +
        at(35, 55, "scale(1 1.85)") + '<circle r="20" fill="#2a1250"/>' + anim("e-spin", 0, 6) + arms + "</g>" +
        anim("e-spin-back", 0, 4) + inner + "</g></g>" + motes +
        at(35, 55) + anim("e-core") + '<ellipse rx="6" ry="9" fill="#e8d8ff" opacity=".7"/></g></g>' +
        '<ellipse cx="35" cy="55" rx="2.6" ry="4" fill="#fff"/>' +
        '<path fill-rule="evenodd" d="M4 96 V40 C4 18 18 4 35 4 C52 4 66 18 66 40 V96Z M15 96 V42 C15 26 24 15 35 15 C46 15 55 26 55 42 V96Z" fill="#6d6874"/>' +
        '<path d="M4 40 H15 M55 40 H66 M4 58 H15 M55 58 H66 M4 76 H15 M55 76 H66 M10 18 L18 25 M60 18 L52 25 M35 4 V15" stroke="#4a4650" stroke-width="1.2"/>' +
        '<path d="M55 42 C55 26 46 15 35 15 C46 15 52 22 54 30 L66 26 C63 16 56 9 48 6 C58 12 66 26 66 40 V96 H55Z" fill="#000" opacity=".22"/>' +
        '<path d="M6 38 C7 22 18 9 32 6" stroke="#fff" stroke-opacity=".14" stroke-width="2" fill="none"/>' +
        '<g fill="#a98bff">' +
          '<path class="a-twinkle" d="M9 48 h2.4 v2.4 h-2.4z"/>' +
          '<path class="a-twinkle" style="animation-delay:-1s" d="M58.6 48 h2.4 v2.4 h-2.4z"/>' +
          '<path class="a-twinkle" style="animation-delay:-2s" d="M9 66 l1.2 -2 1.2 2z"/>' +
          '<path class="a-twinkle" style="animation-delay:-.5s" d="M58.6 66 l1.2 -2 1.2 2z"/>' +
          '<circle class="a-twinkle" style="animation-delay:-1.5s" cx="35" cy="9.5" r="1.4"/>' +
        "</g>" +
        '<path d="M8 92 H62 V96 H8Z" fill="#4e4a55"/>';
    })() },

    { id: "galaxy-jar", name: "Galaxy in a jar", group: "Enchanted", cost: 300, w: 40, h: 62, glow: [20, 40, 34], glowColor: "170, 120, 255", art: (function () {
      var arm = "", i;
      for (i = 0; i < 16; i++) {
        var a = i * 0.48, r = 1.4 + i * 0.85;
        var c = i % 3 === 0 ? "#ffd6f4" : i % 3 === 1 ? "#b9d8ff" : "#fff";
        var sz = (1.1 - i * 0.04).toFixed(2);
        arm += '<circle cx="' + (Math.cos(a) * r).toFixed(1) + '" cy="' + (Math.sin(a) * r).toFixed(1) + '" r="' + sz + '" fill="' + c + '"/>';
        arm += '<circle cx="' + (-Math.cos(a) * r).toFixed(1) + '" cy="' + (-Math.sin(a) * r).toFixed(1) + '" r="' + sz + '" fill="' + c + '"/>';
      }
      return '<path d="M13 16 C6 20 4 26 4 34 V52 C4 58 8 62 14 62 H26 C32 62 36 58 36 52 V34 C36 26 34 20 27 16Z" fill="#120a2c" fill-opacity=".92"/>' +
        at(20, 40, "scale(1 .5) rotate(-18)") + '<circle r="13" fill="#6a3cc8" opacity=".25"/><circle r="7" fill="#c49bff" opacity=".3"/>' +
          anim("e-spin", 0, 12) + arm + "</g>" + '<circle r="2.6" fill="#fff4d8"/></g>' +
        dots([[10, 28], [29, 31], [12, 53], [30, 51], [24, 24]], 0.7, "#fff", ' class="a-twinkle"') +
        at(26, 26) + '<path class="a-glint" style="animation-delay:-1.2s" d="M0 -3 L.8 -.8 L3 0 L.8 .8 L0 3 L-.8 .8 L-3 0 L-.8 -.8Z" fill="#fff"/></g>' +
        at(11, 47) + '<path class="a-glint" d="M0 -2.4 L.6 -.6 L2.4 0 L.6 .6 L0 2.4 L-.6 .6 L-2.4 0 L-.6 -.6Z" fill="#fff"/></g>' +
        '<path d="M13 16 C6 20 4 26 4 34 V52 C4 58 8 62 14 62 H26 C32 62 36 58 36 52 V34 C36 26 34 20 27 16Z" fill="none" stroke="#e8e0ff" stroke-opacity=".4" stroke-width="1.1"/>' +
        '<path d="M7.6 30 V52" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="13" y="11.5" width="14" height="5" rx="1" fill="#d8d0ea" fill-opacity=".35"/>' +
        '<path d="M14.5 4 H25.5 L24.5 12.5 H15.5Z" fill="#b88a5a"/><path d="M21.5 4 H25.5 L24.5 12.5 H21Z" fill="#000" opacity=".2"/>' +
        '<path d="M13 14 C10 16 9 19 11 21" stroke="#c9a46a" stroke-width="1" fill="none"/><circle cx="11" cy="22" r="1.4" fill="#f3cf6a"/>';
    })() },

    { id: "campfire", name: "Campfire", group: "Enchanted", cost: 200, w: 64, h: 58, glow: [32, 38, 50], art:
      at(0, 0) + anim("e-smoke", 0, 4.2) + '<circle cx="31" cy="12" r="4" fill="#9a948c" opacity=".5"/></g></g>' +
      at(0, 0) + anim("e-smoke", -1.4, 4.2) + '<circle cx="34" cy="14" r="3.4" fill="#a8a29a" opacity=".45"/></g></g>' +
      at(0, 0) + anim("e-smoke", -2.8, 4.2) + '<circle cx="29" cy="15" r="3" fill="#8f8981" opacity=".45"/></g></g>' +
      '<path d="M10 50 L50 40 L52 45 L12 55Z" fill="#6b4226"/><path d="M12 55 L52 45 L52 47 L13 56.5Z" fill="#000" opacity=".25"/>' +
      '<path d="M54 50 L14 40 L12 45 L52 55Z" fill="#7d4f2e"/><circle cx="13" cy="42.5" r="2.6" fill="#c89a6a"/><circle cx="51" cy="42.5" r="2.6" fill="#b5875a"/>' +
      '<g class="flame" style="animation-duration:1.4s"><path d="M32 12 C40 22 46 30 44 40 C43 46 38 49 32 49 C26 49 21 46 20 40 C18 30 25 22 32 12Z" fill="#e8641f"/></g>' +
      '<g class="flame" style="animation-duration:1.1s;animation-delay:-.4s"><path d="M24 26 C28 32 29 38 27 44 C25 47 21 46 20 42 C19 36 21 31 24 26Z" fill="#f29a2a"/></g>' +
      '<g class="flame" style="animation-duration:1.25s;animation-delay:-.8s"><path d="M41 24 C44 30 45 36 43 42 C41 46 37 46 36 42 C35 36 37 30 41 24Z" fill="#f29a2a"/></g>' +
      '<g class="flame" style="animation-duration:.9s;animation-delay:-.2s"><path d="M32 24 C36 30 38 36 37 41 C36 45 34 47 32 47 C30 47 28 45 27 41 C26 36 28 30 32 24Z" fill="#ffd36a"/></g>' +
      '<g class="flame" style="animation-duration:.8s"><path d="M32 34 C34 37 35 40 34.5 43 C34 45 33 46 32 46 C31 46 30 45 29.5 43 C29 40 30 37 32 34Z" fill="#fff4cf"/></g>' +
      at(28, 36) + anim("e-ember", 0, 2.2) + '<circle r=".9" fill="#ffcf6a"/></g></g>' +
      at(36, 34) + anim("e-ember2", -0.7, 2.6) + '<circle r=".8" fill="#ffb347"/></g></g>' +
      at(32, 30) + anim("e-ember", -1.3, 1.9) + '<circle r=".7" fill="#ffe08a"/></g></g>' +
      at(25, 38) + anim("e-ember2", -1.8, 2.4) + '<circle r=".8" fill="#ff9a3a"/></g></g>' +
      '<ellipse cx="9" cy="54" rx="6" ry="4" fill="#7c7670"/><ellipse cx="20" cy="56" rx="6" ry="3.6" fill="#8d8780"/><ellipse cx="32" cy="56.6" rx="6.4" ry="3.4" fill="#76706a"/>' +
      '<ellipse cx="44" cy="56" rx="6" ry="3.6" fill="#8a847c"/><ellipse cx="55" cy="54" rx="6" ry="4" fill="#6f6a64"/>' +
      '<path d="M5 52 C7 50.5 10 50.5 12 52 M16 54 C18 53 21 53 23 54 M41 54 C43 53 46 53 48 54" stroke="#fff" stroke-opacity=".18" stroke-width="1" fill="none"/>' },

    { id: "rocket", name: "Toy rocket", group: "Enchanted", cost: 300, w: 40, h: 110, art:
      '<path d="M8 104 L13 96 M32 104 L27 96" stroke="#6a6f78" stroke-width="2.2"/>' +
      at(0, 0) + anim("e-steam", 0, 3) + '<circle cx="12" cy="100" r="3" fill="#e8ecf0" opacity=".6"/></g></g>' +
      at(0, 0) + anim("e-steam", -1.5, 3) + '<circle cx="28" cy="100" r="2.6" fill="#e8ecf0" opacity=".5"/></g></g>' +
      part("twitch", 20, 104, { a: 1.8, t: 5.7 }, '<g class="rk-body">' +
        '<g class="rk-flame"><path d="M14 92 C14 100 17 106 20 112 C23 106 26 100 26 92Z" fill="#ff9a3a"/><path d="M16.5 92 C16.5 98 18.5 102 20 106 C21.5 102 23.5 98 23.5 92Z" fill="#ffe08a"/></g>' +
        '<path d="M11 70 L3 88 V95 L11 87Z" fill="#c73c3c"/><path d="M29 70 L37 88 V95 L29 87Z" fill="#a83232"/>' +
        '<path d="M14 86 H26 L28 92 H12Z" fill="#4a4f58"/>' +
        '<path d="M20 8 C27 16 29 30 29 50 V87 H11 V50 C11 30 13 16 20 8Z" fill="#eef0f4"/>' +
        '<path d="M23 12 C27 20 29 32 29 50 V87 H23Z" fill="#000" opacity=".14"/>' +
        '<path d="M20 8 C25 14 27.5 22 28.4 30 H11.6 C12.5 22 15 14 20 8Z" fill="#d64545"/>' +
        '<path d="M11 78 H29 V82 H11Z" fill="#d64545"/>' +
        '<circle cx="20" cy="46" r="6" fill="#9aa3ad"/><circle cx="20" cy="46" r="4.4" fill="#4fb6e8"/>' +
        '<path d="M17.6 44 C18.4 42.8 19.6 42.2 21 42.3" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7" stroke-linecap="round"/>' +
        '<path d="M14 34 V74" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>' +
        '<circle class="a-twinkle" style="animation-duration:1.2s" cx="20" cy="9.5" r="1.2" fill="#ff6a6a"/>' +
      "</g>") +
      '<path d="M2 104 H38 V110 H2Z" fill="#59606a"/><path d="M2 104 H38 V105.4 H2Z" fill="#8a929c"/>' +
      '<circle class="a-twinkle" style="animation-duration:1.6s" cx="6" cy="107" r="1" fill="#7dff8a"/>' +
      '<circle class="a-twinkle" style="animation-duration:1.6s;animation-delay:-.8s" cx="34" cy="107" r="1" fill="#ff6a6a"/>' },

    { id: "music-box", name: "Music box", group: "Enchanted", cost: 250, w: 52, h: 70, art:
      '<path d="M6 46 L4 16 H48 L46 46Z" fill="#7a3f22"/><path d="M9 42 L7.6 20 H44.4 L43 42Z" fill="#c9d6e0"/>' +
      '<path d="M12 24 L30 40 M24 22 L40 38" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>' +
      '<ellipse cx="26" cy="50" rx="12" ry="2.6" fill="#5a2e16"/>' +
      '<ellipse cx="26" cy="49" rx="5" ry="1.4" fill="#d9b04a"/>' +
      at(26, 48) + part("bob", 0, 0, { a: 1.3, t: 1.2, d: 0 }, part("sway", 0, 0, { a: 5, t: 4.8 }, anim("e-twirl", 0, 2.4) +
        '<path d="M-.8 0 L-1.6 -9 M.8 0 L2.4 -8" stroke="#f1d4c4" stroke-width="1.1" stroke-linecap="round"/>' +
        '<path d="M-7 -10 C-4 -13 4 -13 7 -10 C4 -8.4 -4 -8.4 -7 -10Z" fill="#ffb3cf"/>' +
        '<path d="M-2 -10 C-2.6 -14 -2 -18 0 -19 C2 -18 2.6 -14 2 -10Z" fill="#ff8fb9"/>' +
        '<path d="M-1.6 -17 C-5 -19 -6 -23 -4 -26 M1.6 -17 C5 -19 6 -23 4 -26" stroke="#f1d4c4" stroke-width="1" fill="none" stroke-linecap="round"/>' +
        '<circle cy="-21.6" r="2.4" fill="#f1d4c4"/><path d="M-2.2 -22.6 C-2 -25 2 -25 2.2 -22.6" fill="#5a3a22"/></g>')) + "</g>" +
      note(42, 30, 0, "#f3cf6a") + note(36, 24, -1.6, "#ffd6e8") + note(46, 22, -2.8, "#f3cf6a") +
      '<path d="M4 50 H48 V70 H4Z" fill="#8a4b2a"/><path d="M34 50 H48 V70 H34Z" fill="#000" opacity=".18"/>' +
      '<path d="M3 48 H49 V52 H3Z" fill="#a3602f"/><path d="M4 66 H48" stroke="#d9b04a" stroke-width="1.2"/>' +
      '<rect x="18" y="55" width="16" height="8" rx="1.5" fill="none" stroke="#d9b04a" stroke-width="1.1"/>' +
      '<path d="M26 57 L27 59 L26 61 L25 59Z" fill="#d9b04a"/>' +
      at(50, 60) + anim("e-crank", 0, 2.4) + '<path d="M0 0 H4 M4 -3 V3" stroke="#c9a04a" stroke-width="1.6" stroke-linecap="round"/></g></g>' },

    { id: "floating-island", name: "Floating island", group: "Enchanted", cost: 400, w: 74, h: 100, glow: [37, 90, 30], glowColor: "140, 220, 255", art:
      at(0, 0) + anim("e-birds", 0, 9) + bird("M8 14 L10 16 L12 14", 15.4, 0.62) + bird("M14 10 L15.6 11.6 L17.2 10", 11.2, 0.51) + "</g></g>" +
      anim("e-island") +
        '<path d="M56.5 45 C57.5 55 57.5 66 57 78" stroke="#9fdcff" stroke-width="3" fill="none" opacity=".9"/>' +
        '<path class="e-water" d="M56.5 45 C57.5 55 57.5 66 57 78" stroke="#e8f8ff" stroke-width="1.4" stroke-dasharray="3 4" fill="none"/>' +
        at(57, 80) + anim("e-mist", 0, 1.8) + '<circle r="2.6" fill="#e8f8ff" opacity=".7"/></g></g>' +
        at(55, 80) + anim("e-mist", -0.9, 1.8) + '<circle r="2" fill="#e8f8ff" opacity=".6"/></g></g>' +
        '<path d="M8 41 C14 58 26 72 37 79 C48 72 60 58 66 41Z" fill="#7a5a3e"/>' +
        '<path d="M14 49 C24 52 50 52 62 47 M20 59 C30 61 44 61 55 57 M28 69 C33 70 40 70 46 68" stroke="#5e432c" stroke-width="1.2" fill="none"/>' +
        '<path d="M44 41 C48 56 52 62 66 41Z" fill="#000" opacity=".18"/>' +
        '<path d="M6 40 C12 34 62 34 68 40 C68 44 60 45.6 37 45.6 C14 45.6 6 44 6 40Z" fill="#6fb04f"/>' +
        '<path d="M6 40 C12 36 30 35 40 35.2 C26 36 14 38 10 42Z" fill="#fff" opacity=".18"/>' +
        '<path d="M54 44 C55 41 58 41 59 44Z" fill="#5a9be0"/>' +
        part("sway", 22.3, 38, { a: 4.5, t: 3.8 }, '<rect x="21" y="26" width="2.6" height="12" fill="#6a4a2a"/>' +
          part("sway", 22, 28, { a: 6, t: 3.8 }, '<circle cx="22" cy="22" r="8" fill="#3f8a3f"/><circle cx="19.6" cy="19.6" r="4" fill="#5aa652"/>')) +
        puff(42, 27, 1.5, "#e8e4dc", 5, -13, { t: 3.6, d: 0 }) + puff(42, 27, 1.2, "#d8d4cc", 8, -11, { t: 3.6, d: -1.5 }) +
        '<path d="M34 38 V31 L39 27 L44 31 V38Z" fill="#efe3c8"/><path d="M33 31.6 L39 26 L45 31.6" stroke="#b5553a" stroke-width="2.2" fill="none" stroke-linejoin="round"/>' +
        '<rect x="37.6" y="33" width="2.8" height="5" fill="#6a4a2a"/><rect x="41" y="32" width="1.8" height="1.8" fill="#f3cf6a"/>' +
      "</g>" +
      at(12, 60) + anim("a-bob", -1) + '<path d="M-3 0 L3 -1 L2 3 L-2 3Z" fill="#7a5a3e"/><path d="M-3 0 C-1 -1.6 1 -1.6 3 -1" stroke="#6fb04f" stroke-width="1.2" fill="none"/></g></g>' +
      at(66, 62) + anim("a-bob", -2.2) + '<path d="M-2 0 L2 -.6 L1.4 2.4 L-1.4 2.4Z" fill="#7a5a3e"/></g></g>' +
      '<path d="M24 92 H50 L54 100 H20Z" fill="#7d7884"/><path d="M42 92 H50 L54 100 H44Z" fill="#000" opacity=".2"/>' +
      '<path d="M22 90 H52 V93 H22Z" fill="#9893a0"/>' +
      '<ellipse class="a-pulse" cx="37" cy="90" rx="11" ry="2.2" fill="#8fe3ff"/>' },

    { id: "mimic", name: "Mimic chest", group: "Enchanted", cost: 350, w: 56, h: 52, art:
      '<path d="M7 20 H49 V30 H7Z" fill="#3a0d12"/>' +
      '<path d="M9 27 L11.5 22 L14 27 L16.5 22.5 L19 27 L21.5 22 L24 27 L26.5 22.5 L29 27 L31.5 22 L34 27 L36.5 22.5 L39 27 L41.5 22 L44 27 L46.5 22.5 L49 27Z" fill="#f4ecd8"/>' +
      '<g class="mm-eyes"><ellipse cx="21" cy="22.5" rx="2.4" ry="1.8" fill="#ffd84a"/><ellipse cx="35" cy="22.5" rx="2.4" ry="1.8" fill="#ffd84a"/>' +
        part("glare", 28, 22.5, { a: 1.3, t: 3.7 }, '<path d="M21 21 V24 M35 21 V24" stroke="#1a0a06" stroke-width="1"/>') + "</g>" +
      '<g class="mm-lid" style="transform-origin:5px 27px"><path d="M8 27 L10.5 31.5 L13 27 L15.5 31 L18 27 L20.5 31.5 L23 27 L25.5 31 L28 27 L30.5 31.5 L33 27 L35.5 31 L38 27 L40.5 31.5 L43 27 L45.5 31 L48 27Z" fill="#f4ecd8"/></g>' +
      '<path d="M5 27 H51 V52 H5Z" fill="#8a5a2e"/>' +
      '<path d="M5 34 H51 M5 42 H51" stroke="#6e4522" stroke-width="1"/>' +
      '<path d="M40 27 H51 V52 H40Z" fill="#000" opacity=".18"/>' +
      '<path d="M11 27 H16 V52 H11Z M40 27 H45 V52 H40Z" fill="#4a4a54"/>' +
      '<circle cx="13.5" cy="31" r=".8" fill="#9a9aa6"/><circle cx="13.5" cy="48" r=".8" fill="#9a9aa6"/><circle cx="42.5" cy="31" r=".8" fill="#9a9aa6"/><circle cx="42.5" cy="48" r=".8" fill="#9a9aa6"/>' +
      '<path class="mm-tongue" d="M29 28 C31 34 32 40 30 45 C29 47 27 47 26.4 45 C26 42 27 36 26 30Z" fill="#d9536a"/>' +
      '<g class="mm-lid" style="transform-origin:5px 27px">' +
        '<path d="M5 27 V18 C5 12 14 9 28 9 C42 9 51 12 51 18 V27Z" fill="#9a6634"/>' +
        '<path d="M5 22 H51" stroke="#7a4e26" stroke-width="1"/>' +
        '<path d="M40 9.6 C47 10.6 51 13.4 51 18 V27 H40Z" fill="#000" opacity=".16"/>' +
        '<path d="M11 10.4 H16 V27 H11Z M40 9.6 H45 V27 H40Z" fill="#4a4a54"/>' +
        '<path d="M8 16 C10 12.6 16 11 24 10.6" stroke="#fff" stroke-opacity=".2" stroke-width="1.6" fill="none"/>' +
        '<rect x="24" y="22" width="8" height="8" rx="1.2" fill="#d9b04a"/><circle cx="28" cy="25.4" r="1.2" fill="#3a2a12"/><path d="M28 25.4 V28" stroke="#3a2a12" stroke-width="1"/>' +
      "</g>" },

    { id: "ghost", name: "Friendly ghost", group: "Enchanted", cost: 200, w: 40, h: 62, glow: [20, 28, 30], glowColor: "200, 220, 255", art:
      at(20, 59) + anim("e-shadow", 0, 3.2) + '<ellipse rx="10" ry="2.2" fill="#000" opacity=".28"/></g></g>' +
      anim("e-haunt", 0, 3.2) +
        part("slosh", 20, 10, { a: -7, t: 3.4 }, '<path d="M8 46 V22 C8 10 13.5 4 20 4 C26.5 4 32 10 32 22 V46 C30 44 28.6 43 27 44.6 C25.6 46 24 46.4 22.6 44.8 C21.4 43.4 20 43 18.4 44.6 C17 46 15.2 46.2 13.8 44.8 C12.4 43.4 10 43.6 8 46Z" fill="#f4f2ff" fill-opacity=".94"/>' +
        '<path d="M26 7 C30 10 32 16 32 22 V46 C30 44 28.6 43 27 44.6 L27 22 C27 15 26.6 10 26 7Z" fill="#b8bce8" opacity=".35"/>' +
        part("sway", 9, 29, { a: 26, t: 2.3 }, '<path d="M9 27 L8 28 C5 30 3.6 33 4.4 35 C6 34 7 33 8 33 L9 33Z" fill="#eceaff"/>') + part("sway", 31, 29, { a: -26, t: 2.7 }, '<path d="M31 27 L32 28 C35 30 36.4 33 35.6 35 C34 34 33 33 32 33 L31 33Z" fill="#eceaff"/>')) +
        part("glare", 20, 22, { a: 1.9, t: 6.3 }, blink(20, 20, '<ellipse cx="15.6" cy="20" rx="2" ry="2.8" fill="#2a2440"/><ellipse cx="24.4" cy="20" rx="2" ry="2.8" fill="#2a2440"/>' +
        '<circle cx="16.2" cy="19" r=".7" fill="#fff"/><circle cx="25" cy="19" r=".7" fill="#fff"/>') +
        '<ellipse cx="20" cy="27" rx="2.2" ry="2.8" fill="#2a2440"/>' +
        '<ellipse cx="12.4" cy="25" rx="2.2" ry="1.2" fill="#ffb3c8" opacity=".6"/><ellipse cx="27.6" cy="25" rx="2.2" ry="1.2" fill="#ffb3c8" opacity=".6"/>') +
      "</g>" },

    { id: "jellyfish", name: "Jellyfish tank", group: "Enchanted", cost: 250, w: 44, h: 80, glow: [22, 40, 34], glowColor: "255, 140, 220", art:
      '<rect x="6" y="8" width="32" height="64" fill="#0c2f4d" fill-opacity=".85"/>' +
      bubble(12, 66, 1.2, 0, 4) + bubble(31, 64, 1, -2, 5) + bubble(26, 68, 0.8, -3.2, 4.4) +
      at(22, 36) + anim("e-jdrift", 0, 7) + anim("e-jelly", 0, 1.8) +
        part("slosh", 0, 0, { a: 15, t: 3.3 }, '<path d="M-6 0 C-6 6 -8 10 -5 15 M2 0 C2.6 6 0 11 2 17" stroke="#ff9ad8" stroke-width=".9" fill="none" opacity=".75"/>') +
        part("slosh", 0, 0, { a: 13, t: 3.9 }, '<path d="M-2 0 C-2.6 6 0 11 -2 17 M6 0 C6 6 8 10 5 15" stroke="#ff9ad8" stroke-width=".9" fill="none" opacity=".75"/>') +
        part("slosh", 0, 0, { a: 10, t: 2.7 }, '<path d="M-3 0 C-3.6 4 -1.6 7 -2.4 10 M3 0 C3.6 4 1.6 7 2.4 10" stroke="#ffd0ee" stroke-width="1.6" fill="none" opacity=".7" stroke-linecap="round"/>') +
        '<path d="M-9 0 C-9 -8 -5 -12 0 -12 C5 -12 9 -8 9 0 C6 -1.2 3 1 0 0 C-3 1 -6 -1.2 -9 0Z" fill="#ff9ad8" fill-opacity=".85"/>' +
        '<path d="M-6 -4 C-5 -8 -3 -10 0 -10.4" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
        '<circle cy="-5" r="2.4" fill="#ffe0f4" opacity=".6"/>' +
      "</g></g></g>" +
      at(14, 58) + anim("e-jdrift", -3, 9) + anim("e-jelly", -0.6, 2.1) +
        part("slosh", 0, 0, { a: 14, t: 2.9 }, '<path d="M-2 0 C-2.4 3 0 5 -1 8 M2 0 C2.4 3 0 5 1 8" stroke="#9adcff" stroke-width=".8" fill="none" opacity=".7"/>') +
        '<path d="M-4 0 C-4 -4 -2 -6 0 -6 C2 -6 4 -4 4 0 C2 -.6 -2 -.6 -4 0Z" fill="#9adcff" fill-opacity=".8"/>' +
      "</g></g></g>" +
      '<path d="M9 12 V68" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>' +
      '<rect x="6" y="8" width="32" height="64" fill="none" stroke="#bfe6ff" stroke-opacity=".35"/>' +
      '<rect x="4" y="3" width="36" height="6" rx="1.5" fill="#2a2e38"/>' +
      '<path d="M3 72 H41 V80 H3Z" fill="#2a2e38"/><path d="M30 72 H41 V80 H30Z" fill="#000" opacity=".25"/>' +
      '<rect class="a-pulse" x="6" y="72.6" width="32" height="1.4" fill="#ff9ad8"/>' },

    { id: "star-whale", name: "Star whale", group: "Enchanted", cost: 450, w: 96, h: 76, glow: [44, 40, 52], glowColor: "130, 150, 255", art:
      at(46, 73) + anim("e-shadow", 0, 5) + '<ellipse rx="30" ry="2.6" fill="#000" opacity=".26"/></g></g>' +
      anim("e-swim", 0, 5) +
        at(74, 38) + part("sway", 0, 0, { a: 9, t: 3.8, d: -3.8 }, '<path d="M-3 -4 L8 -6 L10 5 L-3 5Z" fill="#1d2758"/>' + part("sway", 8, 0, { a: 15, t: 3.8, d: -3.1 }, '<path d="M4 -7.1 L14 -14 C18 -16 21 -14 19 -10 L12 0 L20 8 C22 12 18 14 14 12 L4 7Z" fill="#1d2758"/>')) + "</g>" +
        '<path d="M6 40 C6 24 22 14 42 14 C60 14 72 22 78 34 L78 42 C72 56 58 62 42 62 C22 62 6 54 6 40Z" fill="#1f2a5e"/>' +
        '<path d="M10 46 C18 56 32 60 46 59 C58 58 66 54 72 48 C62 52 50 54 40 54 C28 54 18 51 10 46Z" fill="#6f7fc9"/>' +
        '<path d="M14 49 L16 53 M21 52 L22.4 56 M29 54 L29.6 58 M37 55 V59 M45 55 L44.6 59 M53 54 L52 58 M61 52 L59.6 56" stroke="#1f2a5e" stroke-width=".9" opacity=".7"/>' +
        '<path d="M10 32 C14 24 24 18 36 17" stroke="#fff" stroke-opacity=".14" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M60 18 C70 22 76 28 78 34 V42 C74 50 66 56 56 59 C66 52 70 42 68 32 C66 26 64 22 60 18Z" fill="#000" opacity=".2"/>' +
        '<path d="M22 26 L34 22 L46 28 L58 24 M34 22 L38 34 L52 38" stroke="#aebcff" stroke-width=".5" fill="none" opacity=".5"/>' +
        dots([[22, 26], [34, 22], [46, 28], [58, 24], [38, 34], [52, 38]], 1, "#e8ecff") +
        dots([[28, 40], [44, 44], [62, 34], [18, 34], [66, 44], [30, 30]], 0.6, "#fff", ' class="a-twinkle"') +
        at(48, 20) + '<path class="a-glint" d="M0 -3 L.8 -.8 L3 0 L.8 .8 L0 3 L-.8 .8 L-3 0 L-.8 -.8Z" fill="#fff"/></g>' +
        at(24, 46) + '<path class="a-glint" style="animation-delay:-1.3s" d="M0 -2.4 L.6 -.6 L2.4 0 L.6 .6 L0 2.4 L-.6 .6 L-2.4 0 L-.6 -.6Z" fill="#fff"/></g>' +
        part("sway", 38, 53, { a: 17, t: 3.8 }, '<path d="M34 52 C30 60 26 65 19 67 C25 67.6 34 64 41 56Z" fill="#2a367a"/>') +
        blink(18, 37, '<circle cx="18" cy="37" r="2.2" fill="#fff"/>' + part("glare", 17.4, 37, { a: 0.6, t: 6.9 }, '<circle cx="17.4" cy="37.4" r="1.2" fill="#1a1a3a"/>')) +
        '<path d="M8 44 C11 46 14 46.6 17 46" stroke="#0f1638" stroke-width="1" fill="none" stroke-linecap="round"/>' +
        at(30, 15) +
          anim("e-spout") +
            '<path d="M0 0 C-1 -4 -1 -7 0 -10 C1 -7 1 -4 0 0Z" fill="#cfe0ff" opacity=".7"/>' +
            star(-5, -12, 2.2, "#fff4c8") + star(5, -13, 2, "#e8ecff") + star(0, -17, 2.6, "#fff") + star(-8, -6, 1.4, "#ffd6f4") + star(8, -7, 1.6, "#cfe0ff") +
          "</g>" +
        "</g>" +
      "</g>" },

    /* ------------------------------------------------------------ animals */

    { id: "puppy", name: "Puppy", group: "Animals", w: 52, h: 50, art:
      at(40, 40) + part("wag", 0, 0, { a: 25, t: 3.6 }, '<path d="M-2 1 L0 0 C3 -3 7 -9 6 -15 C9 -9 8 -3 3 2 L0 4Z" fill="#c98d52"/><path d="M5.6 -13 C6.6 -14 6.6 -15 6 -15 C7.4 -13 7.6 -11 7.2 -10Z" fill="#fff" opacity=".7"/>') + "</g>" +
      part("breathe", 28, 50, { a: 0.035, t: 1.9 }, '<path d="M15 50 C13 40 17 30 27 28 C37 27 44 33 44 42 V50Z" fill="#c98d52"/>' +
      '<path d="M32 36 C40 34 45 40 44 47 L44 50 H30 C29 44 29 39 32 36Z" fill="#b67a42"/>' +
      "") + '<path d="M36 50 C34 46 36 43 40 43 C44 43 46 46 45 50Z" fill="#a86f3a"/>' +
      '<path d="M18 36 H23 V50 H18Z M25 37 H30 V50 H25Z" fill="#d9a066"/>' +
      '<path d="M17 48 H24 V50 H17Z M24 48 H31 V50 H24Z" fill="#f4e6d0"/>' +
      '<path d="M18 30 C20 36 26 38 30 34 C28 40 22 42 18 38Z" fill="#f4e6d0"/>' +
      '<path d="M15 33 C20 35 27 34 30 30" stroke="#c43c3c" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      part("sway", 22, 33.6, { a: 17, t: 1.2 }, '<circle cx="22" cy="35.6" r="1.8" fill="#f3cf6a"/>') +
      /* a tilt of the head, and the ears flop after it */
      part("look", 22, 31, { a: 13, t: 6.1, d: 0 }, part("bob", 0, 0, { a: 0.8, t: 1.9 }, '<circle cx="20" cy="20" r="11" fill="#d39a5c"/>' +
      part("sway", 12, 13, { a: 7, t: 3.1 }, part("twitch", 12, 13, { a: 22, t: 5.3 }, '<path d="M12 12 C7 12 5 18 6 25 C8 27 10 25 11 21Z" fill="#8a5a32"/>')) +
      part("sway", 27.6, 13, { a: 9, t: 2.7 }, '<path d="M27 12 C32 12 34 18 33 25 C31 27 29 25 28 21Z" fill="#7a4f2a"/>') +
      '<ellipse cx="14" cy="25" rx="6.4" ry="4.6" fill="#f4e6d0"/>' +
      '<ellipse cx="9.4" cy="22.6" rx="2.4" ry="1.8" fill="#2a1d14"/><circle cx="8.8" cy="22" r=".6" fill="#fff"/>' +
      '<path d="M10 26 C12 28 15 28 17 26.6" stroke="#2a1d14" stroke-width=".9" fill="none" stroke-linecap="round"/>' +
      blink(20, 18.3, '<circle cx="16" cy="18" r="1.8" fill="#2a1d14"/><circle cx="16.6" cy="17.4" r=".6" fill="#fff"/>' +
      '<circle cx="24" cy="18.6" r="1.6" fill="#2a1d14"/>') +
      '<path d="M13 10.4 C16 9 22 9 26 11" stroke="#fff" stroke-opacity=".22" stroke-width="1.4" fill="none"/>')) },

    { id: "hamster", name: "Hamster wheel", group: "Animals", cost: 150, w: 70, h: 66, art:
      '<path d="M35 32 L14 64 M35 32 L56 64" stroke="#8a929c" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M8 62 H62 V66 H8Z" fill="#b58a5a"/><path d="M8 62 H62 V63 H8Z" fill="#d9b07a"/>' +
      '<g class="hw-wheel" style="transform-origin:35px 32px">' +
        '<circle cx="35" cy="32" r="27" fill="none" stroke="#c2cad2" stroke-width="2.2"/>' +
        '<circle cx="35" cy="32" r="23" fill="none" stroke="#c2cad2" stroke-width="1.4"/>' +
        (function () {
          var s = "";
          for (var i = 0; i < 16; i++) {
            var a = i * Math.PI / 8;
            s += '<path d="M' + (35 + Math.cos(a) * 23).toFixed(1) + " " + (32 + Math.sin(a) * 23).toFixed(1) + " L" + (35 + Math.cos(a) * 27).toFixed(1) + " " + (32 + Math.sin(a) * 27).toFixed(1) + '" stroke="#9aa3ad" stroke-width="1.2"/>';
          }
          for (var j = 0; j < 6; j++) {
            var b = j * Math.PI / 3;
            s += '<path d="M35 32 L' + (35 + Math.cos(b) * 23).toFixed(1) + " " + (32 + Math.sin(b) * 23).toFixed(1) + '" stroke="#aab2bb" stroke-width="1"/>';
          }
          return s;
        })() +
      "</g>" +
      '<circle cx="35" cy="32" r="2.6" fill="#7a828c"/>' +
      at(35, 51) + anim("e-scurry", 0, 0.32) +
        [["M-6 2 L-8 6", -6, 2, 0], ["M-2 3 L-3 7", -2, 3, -0.16], ["M4 3 L5 7", 4, 3, -0.08], ["M7 2 L9 6", 7, 2, -0.24]].map(function (l) {
          return part("run", l[1], l[2], { a: -38, t: 0.32, d: l[3] }, '<path d="' + l[0] + '" stroke="#f0a6a6" stroke-width="1.3" stroke-linecap="round"/>');
        }).join("") +
        '<ellipse cx="1" cy="-1" rx="10" ry="6.6" fill="#e0a35e"/>' +
        '<path d="M-6 2 C-2 5.6 6 5.6 10 1 C8 4 2 6 -4 5Z" fill="#fbecd6"/>' +
        '<path d="M4 -7 C8 -7 11 -4 11 0 C9 -3 7 -5 4 -5.6Z" fill="#000" opacity=".12"/>' +
        part("sway", -4, 1, { a: 5, t: 0.64 }, '<circle cx="-8" cy="-1" r="5.2" fill="#e8ad68"/>' +
        '<path d="M-11 2 C-9 3.6 -6 3.6 -4 2" fill="#fbecd6"/>' +
        part("twitch", -6, -5, { a: 24, t: 3.1 }, '<circle cx="-6" cy="-6.6" r="2" fill="#e0a35e"/><circle cx="-6" cy="-6.6" r="1" fill="#f0a6a6"/>') +
        blink(-9.4, -2, '<circle cx="-9.4" cy="-2" r="1.1" fill="#1a120c"/><circle cx="-9.7" cy="-2.3" r=".35" fill="#fff"/>') +
        '<circle cx="-13" cy="0" r=".9" fill="#f0a6a6"/>' +
        part("sway", -13, 1, { a: 12, t: 0.5 }, '<path d="M-13 1 L-17 0 M-13 1.4 L-16.6 2.4" stroke="#fff" stroke-width=".4" opacity=".8"/>')) +
      "</g></g>" },

    { id: "aquarium", name: "Aquarium", group: "Animals", cost: 200, w: 92, h: 66, art: (function () {
      function fish(x, y, cls, d, dur, body, fin, stripe) {
        return at(x, y) + anim(cls, d, dur) + '<g class="aq-fish">' +
          part("fin", -4.6, 0, { t: 0.5 + dur / 60 }, '<path d="M-5 0 L-10 -4 V4Z" fill="' + fin + '"/>') +
          '<ellipse cx="0" cy="0" rx="6" ry="3.6" fill="' + body + '"/>' +
          (stripe ? '<path d="M-1 -3.4 V3.4 M2 -3 V3" stroke="' + stripe + '" stroke-width="1"/>' : "") +
          '<path d="M-1 -3.4 L1 -6 L3 -3Z" fill="' + fin + '"/>' +
          '<circle cx="3.4" cy="-.8" r=".9" fill="#111"/></g></g></g>';
      }
      return '<rect x="4" y="8" width="84" height="50" fill="#2f7fb0" fill-opacity=".55"/>' +
        '<rect x="4" y="8" width="84" height="6" fill="#bfe6ff" fill-opacity=".2"/>' + part("slide", 0, 0, { a: 5, t: 5.1 }, '<path d="M12 12 C20 10.6 26 13.4 34 12 M44 12.4 C52 11 60 13.8 68 12.2" stroke="#fff" stroke-opacity=".35" stroke-width="1" fill="none" stroke-linecap="round"/>') +
        '<path d="M4 52 C20 49 40 51 56 49 C70 48 80 50 88 49 V58 H4Z" fill="#e3c98f"/>' +
        '<path d="M62 52 V40 H66 V36 H69 V40 H72 V36 H75 V40 H78 V52Z" fill="#a8a3b0"/><path d="M68 52 V46 C68 44 72 44 72 46 V52Z" fill="#3a3a44"/>' +
        part("slosh", 14, 52, { a: 12, t: 4.3, d: 0 }, '<path d="M14 52 C11 44 17 38 13 30 C18 36 15 44 16 52Z" fill="#3f9a5a"/>') +
        part("slosh", 22, 52, { a: 14, t: 3.7, d: -1.2 }, '<path d="M21 52 C19 46 24 42 21 36 C25 41 23 46 24 52Z" fill="#5ab86e"/>') +
        part("slosh", 54, 51, { a: 12, t: 4.9, d: -2 }, '<path d="M53 51 C51 44 56 40 53 33 C57 39 55 45 56 51Z" fill="#4aa862"/>') +
        bubble(70, 34, 1.2, 0, 3) + bubble(73, 30, 0.9, -1, 3.2) + bubble(71, 32, 0.7, -2, 2.8) +
        fish(16, 22, "e-swim1", 0, 9, "#ff8a3d", "#ff6a2a", "#fff") +
        fish(26, 36, "e-swim2", -3, 11, "#ffd23f", "#4a7bd0", "#4a7bd0") +
        fish(30, 28, "e-swim1", -5.5, 13, "#4aa3ff", "#2a6bd0", "") +
        '<path d="M8 12 V54" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>' +
        '<rect x="4" y="8" width="84" height="50" fill="none" stroke="#d8f0ff" stroke-opacity=".45" stroke-width="1.2"/>' +
        '<rect x="2" y="5" width="88" height="4" rx="1" fill="#2a2e38"/>' +
        '<path d="M2 58 H90 V66 H2Z" fill="#6b4a2e"/><path d="M2 58 H90 V59.4 H2Z" fill="#8a6440"/><path d="M68 58 H90 V66 H68Z" fill="#000" opacity=".2"/>';
    })() },

    /* ------------------------------------------------------------ dragons */

    { id: "baby-dragon", name: "Blueberry, the baby dragon", group: "Dragons", cost: 350, w: 70, h: 84, art:
      at(36, 81) + anim("e-shadow", 0, 2.4) + '<ellipse rx="14" ry="2.4" fill="#000" opacity=".26"/></g></g>' +
      /* hovering: the wings beat, the body lifts on every downstroke, and
         the head, the tail and the feet follow on behind */
      anim("e-hover", 0, 2.4) + part("bob", 0, 0, { a: -2, t: 0.7, d: -0.12 },
        at(30, 38) + part("beat", 0, 0, { a: 30, t: 0.7, d: -0.05, css: "--u:0.2" }, '<path d="M0 0 L-6 -24 C-10 -20 -16 -20 -20 -22 C-18 -16 -20 -12 -24 -10 C-18 -6 -10 -2 0 0Z" fill="#4f5fb0"/>') + "</g>" +
        chain([
          { x: 24, y: 58, a: 7, art: '<path d="M26 54 H30 V60 H26Z" fill="#6c7ed6"/>' + babyTail.link(0, 0.66, "#6c7ed6") },
          { x: 15.4, y: 62, a: 11, art: babyTail.link(0.66, 1.3, "#6c7ed6") },
          { x: 8.6, y: 60, a: 16, art: babyTail.link(1.3, 2, "#6c7ed6") + '<path d="M6 52 L2 48 L8 50Z" fill="#f3cf6a"/>' }
        ], { t: 2.4, lag: 0.32 }) +
        part("breathe", 37, 66, { a: 0.03, t: 2.9 }, '<path d="M24 62 C20 52 24 40 34 38 C44 36 50 44 50 54 C50 62 44 66 36 66 C30 66 26 65 24 62Z" fill="#7d8fe0"/>' +
        '<path d="M32 44 C38 42 44 46 45 54 C45 60 41 63 36 63 C33 63 31 60 31 56 C31 50 31 46 32 44Z" fill="#f6e7c4"/>' +
        '<path d="M33 49 H44 M32 54 H45 M33 59 H43" stroke="#d9c49a" stroke-width=".8"/>') +
        part("sway", 31, 64, { a: 13, t: 2.4, d: -2 }, '<path d="M28 63 C27 68 28 71 31 71 C33 71 34 68 33 64Z" fill="#6c7ed6"/><path d="M28.6 71 L28 72.6 M31 71 V72.8" stroke="#f4efe4" stroke-width=".9" stroke-linecap="round"/>') +
        part("sway", 42, 64, { a: 13, t: 2.4, d: -1.7 }, '<path d="M40 64 C40 69 42 71 44 71 C46 70 46 67 45 63Z" fill="#6c7ed6"/><path d="M41.6 71 L41 72.6 M44 70.6 L44.4 72.4" stroke="#f4efe4" stroke-width=".9" stroke-linecap="round"/>') +
        part("sway", 44, 45, { a: 15, t: 2.1 }, '<path d="M44 44 C48 46 50 49 49 52 C47 51 45 49 44 47Z" fill="#6c7ed6"/>') +
        part("sway", 42, 38, { a: 4, t: 2.4, d: -1.9 }, part("look", 42, 37, { a: 9, t: 7.3 },
        '<path d="M36 18 C33 13 32 10 33 6 C35 9 37 12 40 15Z M48 15 C49 10 51 7 54 6 C53 10 52 13 50 17Z" fill="#f3e3c2"/>' +
        '<path d="M30 28 C30 18 36 13 44 13 C52 13 57 18 58 24 C62 25 64 28 63 31 C62 35 58 36 54 35 C50 38 44 39 38 38 C33 37 30 33 30 28Z" fill="#8597e6"/>' +
        '<path d="M50 34 C54 35.4 58 35.6 61 34" stroke="#4f5fb0" stroke-width=".9" fill="none" stroke-linecap="round"/>' +
        '<circle cx="60" cy="28" r=".8" fill="#4f5fb0"/>' +
        blink(46, 25.4, '<ellipse cx="46" cy="25" rx="4" ry="4.6" fill="#fff"/>' + part("glare", 47, 25, { a: 0.9, t: 5.9 }, '<circle cx="47.4" cy="25.6" r="2.6" fill="#2a2440"/><circle cx="48.2" cy="24.6" r=".9" fill="#fff"/>')) +
        '<ellipse cx="40" cy="31" rx="2.4" ry="1.3" fill="#ff9ab4" opacity=".6"/>' +
        '<path d="M33 22 C35 17 39 15 44 15" stroke="#fff" stroke-opacity=".25" stroke-width="1.4" fill="none" stroke-linecap="round"/>')) +
        at(36, 40) + part("beat", 0, 0, { a: 40, t: 0.7, d: 0, css: "--u:0.12" }, '<path d="M0 0 L-4 -28 C-9 -24 -15 -25 -19 -27 C-17 -20 -19 -15 -24 -13 C-17 -8 -9 -3 0 0Z" fill="#9aaaf0"/>' +
          '<path d="M-4 -28 L-12 -14 M-4 -28 L-6 -10" stroke="#6c7ed6" stroke-width=".9" fill="none"/>') + "</g>") +
      "</g>" }
  ];

  SV.decor.register(ITEMS);
})(typeof window !== "undefined" ? window : globalThis);
