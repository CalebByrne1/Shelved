/* ==========================================================================
   decor-worlds.js — decorations for the stories people love: dragons,
   wizardry, the faerie courts, and the classics everybody knows.

   Drawn to call a story to mind without borrowing anything that belongs to
   it: no names, crests or logos — a black dragon with a spiked tail, a
   snowy owl with a letter, a scarf in red and gold. Same rules as
   decor.js: shelf-scale px, bottom edge on the shelf, no ids.

   Some are free; the ones with a `cost` are in the Reading Pass shop.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var P = SV.decor.parts, star = P.star, dots = P.dots;

  /* ------------------------------------------------------------ dragons */

  /* What a dragon's tail ends in, at (7, 62), pointing up. */
  var TAILS = {
    sword: function (c) { return '<path d="M8.5 64 C4 57 3.5 49 5.5 41 C9 48 11 56 10 63Z" fill="' + c + '"/><path d="M8.5 63 C6 57 5.6 50 6.2 45" stroke="#fff" stroke-opacity=".25" stroke-width=".8" fill="none"/>'; },
    dagger: function (c) { return '<path d="M8 64 C5.5 59 5.5 54 7.5 49 C10 54 11 59 10 63Z" fill="' + c + '"/>'; },
    club: function (c) { return '<circle cx="7.5" cy="58" r="5.2" fill="' + c + '"/><circle cx="6" cy="56.4" r="1.8" fill="#fff" opacity=".14"/>'; },
    mace: function (c) {
      var s = "";
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4, x = 7.5 + Math.cos(a) * 4.2, y = 58 + Math.sin(a) * 4.2;
        var x2 = 7.5 + Math.cos(a) * 7.6, y2 = 58 + Math.sin(a) * 7.6;
        var nx = -Math.sin(a) * 1.4, ny = Math.cos(a) * 1.4;
        s += '<path d="M' + (x + nx).toFixed(1) + " " + (y + ny).toFixed(1) + " L" + x2.toFixed(1) + " " + y2.toFixed(1) + " L" + (x - nx).toFixed(1) + " " + (y - ny).toFixed(1) + 'Z" fill="' + c + '"/>';
      }
      return s + '<circle cx="7.5" cy="58" r="4.6" fill="' + c + '"/><circle cx="6.2" cy="56.6" r="1.5" fill="#fff" opacity=".16"/>';
    },
    scorpion: function (c) { return '<path d="M8 64 C3 57 4 48 12 46 C14 46 16 47 17 49 C14 48 11 49 10 52 C9 55 10 59 11 62Z" fill="' + c + '"/><path d="M17 49 L20 47 L17.5 51Z" fill="' + c + '"/>'; },
    feather: function (c, c2) {
      return '<g transform="translate(7.5 62)">' +
        '<ellipse cx="-4" cy="-8" rx="2.6" ry="8" transform="rotate(-28 -4 -8)" fill="' + c2 + '"/>' +
        '<ellipse cx="0" cy="-10" rx="2.8" ry="9" fill="' + c + '"/>' +
        '<ellipse cx="4" cy="-8" rx="2.6" ry="8" transform="rotate(28 4 -8)" fill="' + c2 + '"/>' +
        '<path d="M0 0 V-17 M-4 -1 L-8 -14 M4 -1 L8 -14" stroke="#fff" stroke-opacity=".35" stroke-width=".6"/></g>';
    }
  };

  /* A dragon sitting up, wings half raised, looking right. 90 × 84.
     o: body, dark, belly, wing, horn, eye, tail (a TAILS key). */
  function dragon(o) {
    var B = o.body, D = o.dark, L = o.belly, W = o.wing, H = o.horn || "#e8dcc2", E = o.eye || "#f2c14e";
    return (
      /* far wing, then the near one */
      '<path d="M57 40 L56 13 L41 6 C44 11 44 15 42 19 C46 21 48 25 46 29 C50 31 52 35 52 40Z" fill="' + D + '"/>' +
      '<path d="M53 42 L47 10 L21 4 C25 10 26 14 24 18 C29 20 31 24 28 29 C34 31 36 35 34 40 C39 41 43 44 45 48Z" fill="' + W + '"/>' +
      '<path d="M47 10 L24 18 M47 10 L28 29 M47 10 L34 40" stroke="' + D + '" stroke-width="1.1" fill="none" opacity=".75"/>' +
      '<path d="M53 42 L47 10 L21 4" stroke="' + D + '" stroke-width="2.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' +
      /* tail, curling round to its weapon */
      '<path d="M33 66 C27 72 19 76 13 72 C10 70 8.5 66 8 62 C5 70 6 80 14 82 C22 84 31 82 36 78Z" fill="' + B + '"/>' +
      '<path d="M14 82 C22 84 31 82 36 78 L35 75 C30 79 22 80 15 79Z" fill="#000" opacity=".2"/>' +
      (TAILS[o.tail] || TAILS.dagger)(o.tip || D, o.tip2 || L) +
      /* body and neck in one */
      '<path d="M64 16 C58 24 55 34 50 40 C40 44 31 54 30 68 C30 76 34 82 44 82 L54 82 C60 76 63 68 64 58 C65 46 68 34 74 22Z" fill="' + B + '"/>' +
      /* spines down the neck and back */
      '<path d="M61 21 L55.5 20 L59.5 25Z M57 29 L51.5 29 L56 33Z M53.5 36 L48 37.5 L53 40Z M45 43 L40 46.5 L45.5 46.5Z M38 48 L33 52.5 L38.5 52Z" fill="' + D + '"/>' +
      /* belly plates */
      '<path d="M62 62 C64 50 67 36 72 24 L75 25.5 C71 37 68 50 66.5 63 C65 71 61 78 57 81.5 L54.5 81.5 C58.5 76 61 70 62 62Z" fill="' + L + '"/>' +
      '<path d="M66.6 36 L71.4 37.6 M65.2 44 L69.6 45.2 M64.2 52 L68.4 52.8 M63.4 60 L67.2 60.4 M62 68 L65.6 68.4 M59.4 75 L63 75.6" stroke="' + D + '" stroke-width=".8" opacity=".45"/>' +
      /* haunch and hind foot */
      '<path d="M31 72 C31 61 39 55 47 59 C54 63 54 75 47 80 L36 80 C33 78 31 76 31 72Z" fill="#000" opacity=".16"/>' +
      '<path d="M33 60 C38 56 44 56 48 60" stroke="#fff" stroke-opacity=".12" stroke-width="1.4" fill="none"/>' +
      '<path d="M29 80 C31 76.5 42 76.5 47 80 L48 84 H27Z" fill="' + D + '"/>' +
      '<path d="M28 84 L26 81.5 M33 84 L31.5 81 M38 84 L37 81" stroke="' + H + '" stroke-width="1.1" stroke-linecap="round"/>' +
      /* front leg and foot */
      '<path d="M58 59 C61 66 61.5 73 60 80 L66 80 C67.5 72 67 64 64 57Z" fill="' + B + '"/>' +
      '<path d="M64 57 C67 64 67.5 72 66 80 L63.5 80 C65 72 64.5 64 62 58Z" fill="#000" opacity=".18"/>' +
      '<path d="M56.5 79.5 H68 L70.5 84 H55.5Z" fill="' + D + '"/>' +
      '<path d="M70.5 84 L72.5 81.5 M66 84 L67.5 81" stroke="' + H + '" stroke-width="1.1" stroke-linecap="round"/>' +
      /* head */
      '<path d="M65.5 11 C61.5 6.5 58 4 53.5 2.5 C57 6 59.5 9.5 62.5 13.5Z" fill="' + H + '"/>' +
      '<path d="M69.5 9.5 C68.5 6 67 3.5 64 1.5 C66.5 4.5 68 7.5 70.5 11Z" fill="' + H + '"/>' +
      '<path d="M62 13 C66 8 74 8 79 11 L88 15 C90 17 89.5 20 87.5 21 L78 23 C72 25 66 24 63 20Z" fill="' + B + '"/>' +
      '<path d="M70 21 L87 19.6" stroke="' + D + '" stroke-width="1" stroke-linecap="round"/>' +
      '<path d="M67.5 11.6 L76 11.4" stroke="' + D + '" stroke-width="1.4" stroke-linecap="round"/>' +
      '<circle cx="72.6" cy="14.6" r="1.9" fill="' + E + '"/><path d="M72.6 13 V16.2" stroke="#120d0a" stroke-width=".9"/>' +
      '<circle cx="85.6" cy="16" r=".8" fill="' + D + '"/>' +
      '<path d="M74 22.5 L74.6 24.6 L76 22.2 M79 22 L79.6 23.8 L80.8 21.6" fill="#f4efe4"/>' +
      /* light from the upper left */
      '<path d="M50 41 C42 45 34 53 32 64" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/>' +
      '<path d="M63 18 C68 12 75 11 80 13" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" fill="none"/>'
    );
  }

  /* A dragon asleep, curled up with its head on its paws. 96 × 46. */
  function sleeper(o) {
    var B = o.body, D = o.dark, L = o.belly, H = o.horn || "#e8dcc2";
    return (
      '<path d="M14 44 C8 30 22 16 46 16 C68 16 86 25 86 40 L86 44Z" fill="' + B + '"/>' +
      '<path d="M30 21 C38 7 58 3 72 13 C66 13 63 15 60 18 C57 15 52 15 49 19 C46 16 41 17 38 21 C35 19 32 20 30 21Z" fill="' + o.wing + '"/>' +
      '<path d="M72 13 C63 13 52 14 42 19" stroke="' + D + '" stroke-width="1.6" fill="none"/>' +
      '<path d="M18 30 L14 25 L21 28Z M24 23 L21 17 L27 21Z M32 19 L31 13 L35 18Z" fill="' + D + '"/>' +
      '<path d="M86 44 C86 34 80 27 70 24 C78 30 80 37 80 44Z" fill="#000" opacity=".18"/>' +
      '<path d="M12 41 C10 47 32 47 54 44.5 C61 44 66 42.5 69 40.5 L69 44.5 C50 48.5 22 48.5 11 44Z" fill="' + D + '"/>' +
      '<path d="M8 43 L3 40 L9 41Z" fill="' + D + '"/>' +
      '<path d="M74 29 L66 21.5 L77 27Z M78 28 L74.5 20.5 L80.5 27Z" fill="' + H + '"/>' +
      '<path d="M70 31 C76 26.5 88 28 94 34 C96 38 94.5 42 88 42.5 L70 42.5Z" fill="' + B + '"/>' +
      '<path d="M72 42.5 C80 40 88 40.5 94 38" stroke="' + D + '" stroke-width=".9" fill="none"/>' +
      '<path d="M78 33.2 C80 34.6 82 34.6 84 33.2" stroke="#120d0a" stroke-width="1" fill="none" stroke-linecap="round"/>' +
      '<circle cx="92" cy="35.5" r=".7" fill="' + D + '"/>' +
      '<path d="M62 44 H76 L77 46 H61Z" fill="' + L + '"/>' +
      '<path d="M40 22 C50 18 62 18 70 22" stroke="#fff" stroke-opacity=".1" stroke-width="2" fill="none"/>' +
      '<circle cx="95" cy="30" r="1.4" fill="#d8d2c8" opacity=".5"/><circle cx="93.4" cy="26" r="1.9" fill="#d8d2c8" opacity=".35"/>'
    );
  }

  /* ----------------------------------------------------------- wizardry */

  /* A scarf in house colors, hung over a little peg stand. 40 × 66. */
  function scarf(a, b) {
    function tail(x, y0, y1) {
      var s = '<rect x="' + x + '" y="' + y0 + '" width="9" height="' + (y1 - y0) + '" fill="' + a + '"/>';
      for (var y = y0 + 6; y < y1 - 3; y += 9) s += '<rect x="' + x + '" y="' + y + '" width="9" height="3.2" fill="' + b + '"/>';
      for (var k = 0; k < 5; k++) s += '<path d="M' + (x + 1 + k * 1.8) + " " + y1 + " v3.6" + '" stroke="' + a + '" stroke-width=".9"/>';
      return s;
    }
    return '<rect x="6" y="61" width="28" height="5" rx="1" fill="#5a3b24"/><rect x="18.5" y="12" width="3" height="50" fill="#6b4426"/>' +
      '<rect x="8" y="11" width="24" height="3" rx="1.5" fill="#7a5030"/><circle cx="20" cy="9.5" r="2.6" fill="#7a5030"/>' +
      tail(8.5, 12, 50) + tail(22.5, 12, 43) +
      '<path d="M8.5 12 C10 9.5 30 9.5 31.5 12 L31.5 15 C29 13 11 13 8.5 15Z" fill="' + a + '"/>' +
      '<rect x="14.5" y="12" width="3" height="38" fill="#000" opacity=".12"/><rect x="28.5" y="12" width="3" height="31" fill="#000" opacity=".14"/>';
  }

  /* An animal for a pennant, in b, centred on (x, y), about 11px across. */
  var BEASTS = {
    lion: function (x, y, b, a) {
      return '<circle cx="' + x + '" cy="' + y + '" r="5.6" fill="' + b + '"/>' + dots([[x - 3.6, y - 3.6], [x + 3.6, y - 3.6], [x - 5, y + 1], [x + 5, y + 1], [x, y - 5.4], [x - 2.6, y + 4.6], [x + 2.6, y + 4.6]], 1.7, b) +
        '<circle cx="' + x + '" cy="' + (y + 0.6) + '" r="3.4" fill="' + a + '"/><path d="M' + (x - 1.3) + " " + (y + 1.6) + " h2.6 l-1.3 1.4z" + '" fill="' + b + '"/>' +
        dots([[x - 1.3, y - 0.4], [x + 1.3, y - 0.4]], 0.55, b);
    },
    serpent: function (x, y, b) {
      return '<path d="M' + (x - 4) + " " + (y + 5) + " C" + (x + 6) + " " + (y + 5) + " " + (x + 6) + " " + y + " " + x + " " + y + " C" + (x - 6) + " " + y + " " + (x - 6) + " " + (y - 5) + " " + (x + 3) + " " + (y - 5) +
        '" stroke="' + b + '" stroke-width="2.1" fill="none" stroke-linecap="round"/><ellipse cx="' + (x + 4) + '" cy="' + (y - 5.2) + '" rx="2" ry="1.4" fill="' + b + '"/>';
    },
    eagle: function (x, y, b) {
      return '<path d="M' + x + " " + (y - 1) + " L" + (x - 6.5) + " " + (y - 5) + " L" + (x - 5) + " " + (y - 1) + " L" + (x - 6.5) + " " + (y + 0.5) + " L" + (x - 2) + " " + (y + 1.5) +
        " L" + (x - 1.4) + " " + (y + 6) + " L" + (x + 1.4) + " " + (y + 6) + " L" + (x + 2) + " " + (y + 1.5) + " L" + (x + 6.5) + " " + (y + 0.5) + " L" + (x + 5) + " " + (y - 1) + " L" + (x + 6.5) + " " + (y - 5) + 'Z" fill="' + b + '"/>' +
        '<circle cx="' + x + '" cy="' + (y - 2.6) + '" r="1.7" fill="' + b + '"/>';
    },
    badger: function (x, y, b, a) {
      return '<path d="M' + (x - 5) + " " + (y - 3) + " C" + (x - 4) + " " + (y - 6) + " " + (x + 4) + " " + (y - 6) + " " + (x + 5) + " " + (y - 3) + " L" + x + " " + (y + 6) + 'Z" fill="' + b + '"/>' +
        '<path d="M' + (x - 1) + " " + (y - 5.6) + " L" + (x + 1) + " " + (y - 5.6) + " L" + (x + 0.5) + " " + (y + 3) + " L" + (x - 0.5) + " " + (y + 3) + 'Z" fill="' + a + '"/>' +
        dots([[x - 2.4, y - 1.6], [x + 2.4, y - 1.6]], 0.7, a);
    }
  };

  /* A pennant on a stick, field a, trim and animal b. 40 × 72. */
  function pennant(a, b, beast) {
    return '<rect x="3" y="67" width="12" height="5" rx="1" fill="#5a3b24"/><rect x="7.6" y="4" width="2.6" height="64" fill="#6b4426"/><circle cx="8.9" cy="3.6" r="2.4" fill="' + b + '"/>' +
      '<path d="M10.2 8 L38 20 L10.2 32Z" fill="' + a + '"/>' +
      '<path d="M10.2 8 L14 9.6 V30.4 L10.2 32Z" fill="' + b + '"/>' +
      '<path d="M10.2 30 L38 20 L38 21 L10.2 32Z" fill="#000" opacity=".2"/>' +
      BEASTS[beast](22, 20, b, a);
  }

  /* --------------------------------------------------------- the list */

  var ITEMS = [

    { id: "red-dragon", name: "Red sword-tail", group: "Dragons", w: 90, h: 84, art:
      dragon({ body: "#9b2a22", dark: "#5e1712", belly: "#d98a4e", wing: "#7e2119", tail: "sword" }) },

    { id: "brown-dragon", name: "Brown club-tail", group: "Dragons", w: 90, h: 84, art:
      dragon({ body: "#6e4a2e", dark: "#3f2a1a", belly: "#c49a66", wing: "#5a3c25", tail: "club" }) },

    { id: "black-dragon", name: "Black morningstar-tail", group: "Dragons", cost: 300, w: 90, h: 84, art:
      dragon({ body: "#24222a", dark: "#0e0d12", belly: "#4a4652", wing: "#2c2a34", tail: "mace", eye: "#f2c14e" }) },

    { id: "navy-dragon", name: "Navy dagger-tail", group: "Dragons", cost: 250, w: 90, h: 84, art:
      dragon({ body: "#1f2f55", dark: "#111a33", belly: "#6c86b8", wing: "#243a6a", tail: "dagger", eye: "#9fd3ff" }) },

    { id: "orange-dragon", name: "Orange scorpion-tail", group: "Dragons", cost: 250, w: 90, h: 84, art:
      dragon({ body: "#c4621f", dark: "#7a3a10", belly: "#efb36a", wing: "#a8521a", tail: "scorpion" }) },

    { id: "emerald-dragon", name: "Emerald dagger-tail", group: "Dragons", excl: true, w: 90, h: 84, art:
      dragon({ body: "#1f6a46", dark: "#0f3a26", belly: "#9fd0a2", wing: "#1b5c3d", tail: "dagger", eye: "#f6e27a" }) },

    { id: "sleeping-dragon", name: "Sleeping dragon", group: "Dragons", cost: 200, w: 96, h: 46, art:
      sleeper({ body: "#5d6b5a", dark: "#343d33", belly: "#a7b39c", wing: "#4c5849" }) },

    { id: "dragon-egg", name: "Dragon egg", group: "Dragons", cost: 150, w: 44, h: 56, art:
      '<ellipse cx="22" cy="27" rx="13.5" ry="18.5" fill="#245a5e"/>' +
      '<path d="M12 20 C14 18 16 18 18 20 C20 18 22 18 24 20 C26 18 28 18 30 20 M10 28 C12 26 14 26 16 28 C18 26 20 26 22 28 C24 26 26 26 28 28 C30 26 32 26 34 28 M11 36 C13 34 15 34 17 36 C19 34 21 34 23 36 C25 34 27 34 29 36 C31 34 33 34 33 36 M15 13 C17 11 19 11 21 13 C23 11 25 11 27 13" stroke="#163c40" stroke-width="1.1" fill="none"/>' +
      '<path d="M25 9.5 C33 12 36 22 35 32 C34 38 31 42 27 44.5 C32 38 33 28 31 20 C30 15 28 12 25 9.5Z" fill="#000" opacity=".22"/>' +
      '<ellipse cx="16.5" cy="17" rx="3.5" ry="6" fill="#fff" opacity=".16" transform="rotate(-20 16.5 17)"/>' +
      '<path d="M3 46 C10 40 34 40 41 46 L40 52 C34 56 10 56 4 52Z" fill="#7a5532"/>' +
      '<path d="M3 47 C12 44 20 47 26 44 C32 42 36 45 41 46 M4 51 C12 48 22 52 30 49 C34 48 38 50 40 51 M8 54 L14 48 M20 55 L24 47 M32 54 L30 46" stroke="#4a321c" stroke-width="1.1" fill="none"/>' +
      '<path d="M5 45 L1 42 M39 45 L43 41 M22 42 L21 38" stroke="#8a6440" stroke-width="1.2" stroke-linecap="round"/>' },

    /* Wizardry */

    { id: "owl-letter", name: "Snowy owl & letter", group: "Wizardry", w: 46, h: 64, art:
      '<rect x="4" y="58" width="38" height="4" rx="1.5" fill="#6b4426"/><rect x="8" y="62" width="30" height="2" fill="#4a2f1a"/>' +
      '<path d="M10 58 C6 44 8 28 23 25 C38 28 40 44 36 58Z" fill="#f1eee7"/>' +
      '<path d="M30 28 C37 32 39 44 36 58 L31 58 C34 46 34 36 30 28Z" fill="#000" opacity=".08"/>' +
      dots([[15, 38], [19, 43], [27, 40], [31, 46], [14, 47], [22, 50], [29, 53], [18, 54], [25, 45]], 0.9, "#6e675c") +
      '<circle cx="23" cy="20" r="12" fill="#f6f4ee"/>' +
      '<path d="M11.5 22 C12 17 17 13 23 13.5 C29 13 34 17 34.5 22 C30 20 26 20 23 23 C20 20 16 20 11.5 22Z" fill="#fff"/>' +
      '<circle cx="18" cy="19.6" r="3.3" fill="#f2c14e"/><circle cx="28" cy="19.6" r="3.3" fill="#f2c14e"/>' +
      '<circle cx="18.2" cy="19.8" r="1.7" fill="#1d1a16"/><circle cx="28.2" cy="19.8" r="1.7" fill="#1d1a16"/>' +
      '<path d="M21.6 23 L23 26.5 L24.4 23Z" fill="#2a2420"/>' +
      '<g transform="rotate(-8 23 32)"><rect x="15" y="26" width="16" height="10.5" rx=".8" fill="#efe4cc"/><path d="M15 26.4 L23 32 L31 26.4" stroke="#c9b893" stroke-width=".9" fill="none"/><circle cx="23" cy="32" r="2" fill="#a8282e"/></g>' +
      '<path d="M17 58 V61 M20 58 V61 M26 58 V61 M29 58 V61" stroke="#2a2420" stroke-width="1"/>' },

    { id: "wand", name: "Wand on a stand", group: "Wizardry", w: 66, h: 30, art:
      '<path d="M8 24 H58 L60 30 H6Z" fill="#5a3b24"/><rect x="8" y="22" width="50" height="3" rx="1" fill="#7a5030"/>' +
      '<path d="M18 22 L15 15 M18 22 L21 15 M46 22 L43 13 M46 22 L49 13" stroke="#c9a050" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M5 17.8 L58 11.4 L58.4 12.8 L5.6 20.4Z" fill="#a8774a"/>' +
      '<path d="M5 17.6 C8 16.6 14 16 18 16.4 L18.6 19.6 C14 19.8 8 20.6 5.6 20.6 C4.2 20.2 4 18.2 5 17.6Z" fill="#6b4426"/>' +
      '<path d="M8.5 17.4 L8.9 20.2 M11.6 17 L12 19.8 M14.6 16.7 L15 19.5" stroke="#2a180e" stroke-width=".8"/>' +
      '<path d="M18 16.3 L58 11.4" stroke="#fff" stroke-opacity=".18" stroke-width=".6"/>' +
      star(61.5, 8, 3.2, "#fff2c2") + star(56, 4.5, 1.8, "#fff2c2") + star(64, 14, 1.4, "#fff2c2") },

    { id: "potions", name: "Potion bottles", group: "Wizardry", w: 58, h: 56, art:
      /* round flask */
      '<rect x="9" y="22" width="6" height="9" fill="#cfe3e0" fill-opacity=".5"/><rect x="8.4" y="18" width="7.2" height="5" rx="1" fill="#a7774a"/>' +
      '<circle cx="12" cy="42" r="12" fill="#cfe3e0" fill-opacity=".35" stroke="#e8f2f0" stroke-opacity=".6"/>' +
      '<path d="M0.6 44 C4 42 20 42 23.4 44 C22 51 18 54 12 54 C6 54 2 51 0.6 44Z" fill="#4caf6a"/>' +
      '<ellipse cx="7.5" cy="36" rx="2.4" ry="4" fill="#fff" opacity=".35"/>' + dots([[10, 47], [15, 49], [13, 45]], 0.9, "#c8f5d0") +
      /* tall vial */
      '<rect x="27" y="10" width="8" height="44" rx="3.5" fill="#e0d6ee" fill-opacity=".35" stroke="#efe8f8" stroke-opacity=".55"/>' +
      '<rect x="27.6" y="26" width="6.8" height="27.4" rx="3" fill="#7b4bb3"/><rect x="26.4" y="5" width="9.2" height="6" rx="1" fill="#8a5a34"/>' +
      '<rect x="28.6" y="13" width="1.6" height="36" rx=".8" fill="#fff" opacity=".35"/>' +
      /* square bottle */
      '<rect x="40" y="26" width="15" height="28" rx="2" fill="#f0d8a8" fill-opacity=".35" stroke="#f8ecd2" stroke-opacity=".5"/>' +
      '<rect x="40.6" y="36" width="13.8" height="17.4" rx="1.6" fill="#d4892a"/><rect x="44" y="19" width="8" height="8" fill="#f0d8a8" fill-opacity=".4"/>' +
      '<rect x="43.4" y="15" width="9.2" height="5" rx="1" fill="#6b4426"/>' +
      '<rect x="42" y="39" width="11" height="8" fill="#efe4cc"/><path d="M44 42 H51 M44 44.4 H49" stroke="#8a6a44" stroke-width=".8"/>' +
      '<rect x="41.4" y="28" width="1.6" height="22" fill="#fff" opacity=".3"/>' },

    { id: "wizard-hat", name: "Old wizard hat", group: "Wizardry", cost: 150, w: 58, h: 68, art:
      '<ellipse cx="29" cy="61" rx="27" ry="6.5" fill="#5e4329"/>' +
      '<path d="M12 60 C16 46 20 30 26 16 C28 10 32 6 38 7.5 C43 9 46 14 45 19 C41 14 37 14 35 18 C35 32 41 48 46 60 C36 63 22 63 12 60Z" fill="#7a5a3a"/>' +
      '<path d="M35 18 C35 32 41 48 46 60 C43 61 40 61.5 38 61.8 C35 48 31 32 31 20Z" fill="#000" opacity=".16"/>' +
      '<path d="M17 47 C22 44 28 44 33 47 M20 38 C24 36 28 36 31 38" stroke="#4a3320" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      '<rect x="21" y="26" width="7" height="7" fill="#8f6c44" transform="rotate(-10 24 29)"/>' +
      '<rect x="21" y="26" width="7" height="7" fill="none" stroke="#3d2a1a" stroke-width=".7" stroke-dasharray="1.4 1" transform="rotate(-10 24 29)"/>' +
      '<rect x="31" y="49" width="8" height="6" fill="#664a2c" transform="rotate(8 35 52)"/>' +
      '<path d="M2.5 60 C10 66 48 66 55.5 60" stroke="#3f2c1a" stroke-width="1.2" fill="none"/>' +
      '<path d="M26 16 C28 10 32 6 38 7.5" stroke="#fff" stroke-opacity=".15" stroke-width="1.4" fill="none"/>' },

    { id: "broom", name: "Broomstick", group: "Wizardry", cost: 200, w: 40, h: 102, art:
      '<g transform="rotate(7 20 100)">' +
      '<rect x="18" y="2" width="4" height="70" rx="2" fill="#7a5030"/><rect x="18" y="2" width="1.4" height="70" fill="#fff" opacity=".18"/>' +
      '<path d="M17 4 C15 3 15 1 17 0.5" stroke="#7a5030" stroke-width="2" fill="none"/>' +
      '<path d="M15 70 H25 L34 100 H6Z" fill="#c9a25a"/>' +
      '<path d="M8 100 L16 72 M12 100 L18 72 M16 100 L19.5 72 M20 100 L20.5 72 M24 100 L22 72 M28 100 L24 72 M32 100 L25 74" stroke="#9a7638" stroke-width=".9"/>' +
      '<path d="M25 70 L34 100 H29 L22 72Z" fill="#000" opacity=".14"/>' +
      '<rect x="14" y="70" width="12" height="4" rx="1" fill="#5a3b24"/><rect x="12.5" y="78" width="15" height="2.6" fill="#5a3b24"/></g>' },

    { id: "cauldron", name: "Bubbling cauldron", group: "Wizardry", cost: 200, w: 60, h: 58, art:
      '<path d="M14 50 L10 58 H15 L18 52Z M46 50 L50 58 H45 L42 52Z M28 54 L28 58 H32 L32 54Z" fill="#1c1b1d"/>' +
      '<path d="M6 30 C4 44 14 55 30 55 C46 55 56 44 54 30Z" fill="#2a292d"/>' +
      '<path d="M40 31 C46 34 50 42 46 49 C42 53 36 55 30 55 C40 52 46 44 40 31Z" fill="#000" opacity=".25"/>' +
      '<ellipse cx="30" cy="30" rx="25" ry="5.5" fill="#3a393e"/><ellipse cx="30" cy="30.5" rx="21.5" ry="4" fill="#5ad16a"/>' +
      '<path d="M14 38 C16 46 22 50 28 51" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/>' +
      '<g class="a-rise"><circle cx="22" cy="26" r="2.6" fill="#7ee08a" fill-opacity=".85"/></g>' +
      '<g class="a-rise" style="animation-delay:-1.1s"><circle cx="34" cy="24" r="2" fill="#7ee08a" fill-opacity=".85"/></g>' +
      '<g class="a-rise" style="animation-delay:-2.2s"><circle cx="40" cy="27" r="1.6" fill="#7ee08a" fill-opacity=".85"/></g>' +
      dots([[26, 30], [36, 31], [18, 31]], 1.4, "#8ff09a") },

    { id: "spellbook", name: "Book of spells", group: "Wizardry", cost: 150, w: 46, h: 60, glow: [23, 30, 30], glowColor: "150, 200, 255", art:
      '<path d="M5 56 L9 48 H37 L41 56Z" fill="#5a3b24"/><rect x="4" y="56" width="38" height="4" rx="1" fill="#4a2f1a"/>' +
      '<rect x="8" y="5" width="30" height="45" rx="2" fill="#4b2a55"/><rect x="36" y="6" width="4" height="43" fill="#efe4cc"/>' +
      '<path d="M37 8 V47 M38.6 8 V47" stroke="#c9b893" stroke-width=".5"/>' +
      '<rect x="8" y="5" width="4" height="45" fill="#3a1f42"/>' +
      '<path d="M12 5 h6 l-6 6Z M38 5 h-6 l6 6Z M12 50 h6 l-6 -6Z M38 50 h-6 l6 -6Z" fill="#c9a050"/>' +
      '<circle cx="25" cy="27.5" r="9" fill="none" stroke="#c9a050" stroke-width="1.2"/>' +
      '<g class="a-pulse"><circle cx="25" cy="27.5" r="6" fill="none" stroke="#a8d4ff" stroke-width="1.2"/>' +
      '<path d="M25 21.5 L25 33.5 M19.8 24.5 L30.2 30.5 M30.2 24.5 L19.8 30.5" stroke="#a8d4ff" stroke-width="1"/></g>' +
      '<rect x="36" y="24" width="6" height="7" rx="1" fill="#c9a050"/>' },

    { id: "winged-ball", name: "Winged golden ball", group: "Wizardry", cost: 250, w: 50, h: 46, art:
      '<path d="M15 46 L18 41 H32 L35 46Z" fill="#5a3b24"/><rect x="24" y="24" width="2" height="18" fill="#9a7a40"/>' +
      '<g class="a-flutter" style="transform-origin:19px 19px"><path d="M19 18 C12 8 4 8 1 12 C6 12 8 14 5 16 C9 16 10 18 7 20 C12 20 15 20 19 20Z" fill="#e9e4da"/>' +
      '<path d="M19 18.6 L4 12.6 M19 19.2 L6.4 16.2 M19 19.6 L8 19.6" stroke="#b9b2a4" stroke-width=".5"/></g>' +
      '<g class="a-flutter" style="transform-origin:31px 19px;animation-delay:-.08s"><path d="M31 18 C38 8 46 8 49 12 C44 12 42 14 45 16 C41 16 40 18 43 20 C38 20 35 20 31 20Z" fill="#e9e4da"/>' +
      '<path d="M31 18.6 L46 12.6 M31 19.2 L43.6 16.2 M31 19.6 L42 19.6" stroke="#b9b2a4" stroke-width=".5"/></g>' +
      '<circle cx="25" cy="19" r="6.4" fill="#e0b13a"/><path d="M19.4 17 C22 19 28 19 30.6 17 M19.6 21.4 C22 23 28 23 30.4 21.4" stroke="#b5861e" stroke-width=".7" fill="none"/>' +
      '<circle cx="22.6" cy="16.6" r="2" fill="#fff3c0" opacity=".7"/>' },

    { id: "scarf-lion", name: "Scarf, crimson & gold", group: "Wizardry", cost: 100, w: 40, h: 66, art: scarf("#7d1a1d", "#d9a640") },
    { id: "scarf-serpent", name: "Scarf, emerald & silver", group: "Wizardry", cost: 100, w: 40, h: 66, art: scarf("#1d4a2e", "#b9bec4") },
    { id: "scarf-eagle", name: "Scarf, blue & bronze", group: "Wizardry", cost: 100, w: 40, h: 66, art: scarf("#1f2f5c", "#a8743a") },
    { id: "scarf-badger", name: "Scarf, gold & black", group: "Wizardry", cost: 100, w: 40, h: 66, art: scarf("#e0b22e", "#1e1b18") },

    { id: "pennant-lion", name: "Lion pennant", group: "Wizardry", cost: 100, w: 40, h: 72, art: pennant("#7d1a1d", "#d9a640", "lion") },
    { id: "pennant-serpent", name: "Serpent pennant", group: "Wizardry", cost: 100, w: 40, h: 72, art: pennant("#1d4a2e", "#c3c8ce", "serpent") },
    { id: "pennant-eagle", name: "Eagle pennant", group: "Wizardry", cost: 100, w: 40, h: 72, art: pennant("#1f2f5c", "#b8834a", "eagle") },
    { id: "pennant-badger", name: "Badger pennant", group: "Wizardry", cost: 100, w: 40, h: 72, art: pennant("#d9a92a", "#1e1b18", "badger") },

    /* Faerie */

    { id: "moon-lamp", name: "Crescent moon lamp", group: "Faerie", w: 46, h: 68, glow: [24, 26, 40], glowColor: "190, 210, 255", art:
      '<ellipse cx="23" cy="64.5" rx="13" ry="3.5" fill="#8a7a5a"/><rect x="21.8" y="44" width="2.4" height="21" fill="#a89060"/>' +
      '<path d="M28 6 C14 6 6 16 6 27 C6 38 14 47 26 47 C30 47 34 46 37 43 C26 44 18 37 18 27 C18 17 25 9 34 8 C32 6.6 30 6 28 6Z" fill="#f2ecd6"/>' +
      '<path d="M8 22 C10 14 16 9 23 7.4" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>' +
      '<path d="M26 47 C30 47 34 46 37 43 C30 44 24 42 20 38 C20 42 22 45 26 47Z" fill="#000" opacity=".1"/>' +
      star(38, 16, 2.6, "#f6f0da") + star(42, 28, 1.7, "#f6f0da") },

    { id: "roses", name: "Thorned roses", group: "Faerie", w: 42, h: 74, art:
      '<path d="M21 44 C18 34 12 26 11 16 M21 44 C21 32 22 22 22 12 M21 44 C24 34 30 28 32 20" stroke="#2f5a32" stroke-width="1.5" fill="none"/>' +
      '<path d="M14.6 30 L12.4 29 M21.4 28 L23.4 27 M26 33 L28 33.6 M12.4 22 L10.6 22.6" stroke="#2f5a32" stroke-width="1.2"/>' +
      '<path d="M16 36 C12 33 9 34 8 37 C11 38 14 38 16 36Z M26 30 C30 27 33 28 34 31 C31 32 28 32 26 30Z" fill="#3d6b40"/>' +
      [[11, 14], [22, 10], [32, 18]].map(function (p) {
        return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="#9c1f2a"/><path d="M' + (p[0] - 3) + " " + (p[1] - 1) + " C" + (p[0] - 1) + " " + (p[1] - 4) + " " + (p[0] + 3) + " " + (p[1] - 3) + " " + (p[0] + 3) + " " + p[1] + " C" + (p[0] + 2) + " " + (p[1] + 3) + " " + (p[0] - 2) + " " + (p[1] + 3) + " " + (p[0] - 2) + " " + (p[1] + 1) +
          '" stroke="#6b0f18" stroke-width="1" fill="none"/><circle cx="' + (p[0] - 2) + '" cy="' + (p[1] - 2.5) + '" r="1.8" fill="#fff" opacity=".18"/>';
      }).join("") +
      '<path d="M13 44 H29 L31 70 C31 72 29 74 27 74 H15 C13 74 11 72 11 70Z" fill="#2a2a30"/>' +
      '<ellipse cx="21" cy="44" rx="8" ry="1.8" fill="#3c3c44"/><path d="M25 45 H29 L31 70 C31 72 29 74 27 74 H25Z" fill="#000" opacity=".2"/>' +
      '<path d="M14 52 H28" stroke="#c9a050" stroke-width="1"/>' },

    { id: "star-jar", name: "Jar of stars", group: "Faerie", cost: 150, w: 36, h: 56, glow: [18, 34, 30], glowColor: "200, 215, 255", art:
      '<rect x="9" y="4" width="18" height="7" rx="1.5" fill="#8a6a44"/><path d="M9 7 H27" stroke="#5a4028" stroke-width=".8"/>' +
      '<path d="M8 11 H28 C31 11 32 14 32 17 V50 C32 53 30 55 27 55 H9 C6 55 4 53 4 50 V17 C4 14 5 11 8 11Z" fill="#1a2140" fill-opacity=".72"/>' +
      '<g class="a-twinkle">' + star(12, 22, 2.2, "#fff6d8") + star(24, 40, 2, "#fff6d8") + "</g>" +
      '<g class="a-twinkle" style="animation-delay:-1s">' + star(22, 18, 1.6, "#dfe8ff") + star(13, 44, 1.8, "#dfe8ff") + star(27, 29, 1.3, "#fff6d8") + "</g>" +
      '<g class="a-twinkle" style="animation-delay:-2s">' + star(17, 32, 2.4, "#fff6d8") + star(26, 49, 1.4, "#dfe8ff") + star(9, 34, 1.2, "#fff6d8") + "</g>" +
      '<rect x="6.5" y="14" width="2.2" height="36" rx="1.1" fill="#fff" opacity=".22"/>' +
      '<path d="M8 11 H28 C31 11 32 14 32 17 V50 C32 53 30 55 27 55 H9 C6 55 4 53 4 50 V17 C4 14 5 11 8 11Z" fill="none" stroke="#dfe6f2" stroke-opacity=".45"/>' +
      '<path d="M9 11 C12 13 24 13 27 11" stroke="#b44a5a" stroke-width="1.8" fill="none"/>' },

    { id: "mask", name: "Masquerade mask", group: "Faerie", cost: 150, w: 60, h: 66, art:
      '<rect x="20" y="62" width="20" height="4" rx="1" fill="#2a2424"/><path d="M29 30 L31.5 30 L31 62 H29.5Z" fill="#c9a050"/>' +
      '<path d="M48 10 C52 2 58 2 59 6 C56 6 54 9 52 14Z" fill="#7a1d2c"/><path d="M50 12 C56 6 60 10 58 14 C55 13 53 14 51 16Z" fill="#3a1a2a"/>' +
      '<path d="M8 20 C12 12 22 12 30 18 C38 12 48 12 52 20 C52 28 46 34 38 32 C34 31 32 28 30 28 C28 28 26 31 22 32 C14 34 8 28 8 20Z" fill="#c9a050"/>' +
      '<path d="M14 21 C16 18 21 18 24 21 C21 24 16 24 14 21Z M36 21 C39 18 44 18 46 21 C44 24 39 24 36 21Z" fill="#1a1416"/>' +
      '<path d="M10 22 C9 16 14 14 16 15 M50 22 C51 16 46 14 44 15 M27 15 C28 12 32 12 33 15 M30 24 V27" stroke="#8a6a2a" stroke-width=".9" fill="none"/>' +
      dots([[12, 26], [48, 26], [30, 21], [20, 28], [40, 28]], 0.9, "#f6e7b4") +
      '<path d="M30 18 C38 12 48 12 52 20 C52 28 46 34 38 32 C44 28 46 22 42 18 C38 16 34 16 30 18Z" fill="#000" opacity=".15"/>' },

    { id: "faerie-crown", name: "Crown of leaves", group: "Faerie", cost: 200, w: 56, h: 42, art:
      '<path d="M4 36 C4 30 52 30 52 36 L50 42 H6Z" fill="#3a1f42"/><path d="M8 34 C18 31 38 31 48 34" stroke="#5b3566" stroke-width="2" fill="none"/>' +
      '<path d="M10 33 C10 26 46 26 46 33 L46 30 C46 24 10 24 10 30Z" fill="#c9a050"/>' +
      [[12, 26, -30], [18, 22, -18], [24, 20, -6], [32, 20, 6], [38, 22, 18], [44, 26, 30]].map(function (p) {
        return '<path d="M0 0 C-3 -5 -2 -11 0 -15 C2 -11 3 -5 0 0Z" fill="#d9b25a" transform="translate(' + p[0] + " " + p[1] + ") rotate(" + p[2] + ')"/>' +
          '<path d="M0 0 V-13" stroke="#9a7a30" stroke-width=".6" transform="translate(' + p[0] + " " + p[1] + ") rotate(" + p[2] + ')"/>';
      }).join("") +
      '<path d="M15 25 L13 20 M28 20 L28 13 M41 25 L43 20" stroke="#9a7a30" stroke-width="1.2" stroke-linecap="round"/>' +
      dots([[21, 28], [28, 27.5], [35, 28]], 1.5, "#8fd0e8") },

    { id: "night-wings", name: "Night wings", group: "Faerie", cost: 250, w: 72, h: 72, art:
      '<rect x="26" y="66" width="20" height="6" rx="1" fill="#2a2424"/><rect x="34.6" y="34" width="2.8" height="33" fill="#4a4048"/>' +
      '<path d="M34 34 L20 8 L4 4 C8 12 6 18 2 22 C8 24 10 28 6 34 C12 34 16 38 14 44 C20 42 26 42 30 48 C30 42 32 38 34 34Z" fill="#2b2436"/>' +
      '<path d="M38 34 L52 8 L68 4 C64 12 66 18 70 22 C64 24 62 28 66 34 C60 34 56 38 58 44 C52 42 46 42 42 48 C42 42 40 38 38 34Z" fill="#251f30"/>' +
      '<path d="M20 8 L6 34 M20 8 L14 44 M20 8 L30 48 M52 8 L66 34 M52 8 L58 44 M52 8 L42 48" stroke="#4d3f5e" stroke-width="1.2" fill="none"/>' +
      '<path d="M34 34 L20 8 L4 4 M38 34 L52 8 L68 4" stroke="#14101a" stroke-width="2.2" fill="none" stroke-linejoin="round"/>' +
      '<path d="M20 8 L17 2 L22 6Z M52 8 L55 2 L50 6Z" fill="#c9bfa8"/>' +
      '<path d="M22 12 L8 8 M50 12 L64 8" stroke="#6a5a80" stroke-opacity=".5" stroke-width="1"/>' },

    { id: "star-dagger", name: "Starlight dagger", group: "Faerie", cost: 150, w: 34, h: 70, art:
      '<path d="M2 70 C2 62 8 56 17 56 C26 56 32 62 32 70Z" fill="#6e6a66"/><path d="M17 56 C26 56 32 62 32 70 H24 C24 64 22 59 17 56Z" fill="#000" opacity=".2"/>' +
      '<path d="M5 64 C9 62 12 62 14 63 M20 66 C23 64 27 64 29 66" stroke="#55514d" stroke-width="1" fill="none"/>' +
      '<path d="M14.6 24 H19.4 L18.6 56 H15.4Z" fill="#d7dde6"/><path d="M17 24 V56" stroke="#9aa4b2" stroke-width=".8"/>' +
      '<path d="M7 22 C11 20 23 20 27 22 C27 24 25 25 23 24.4 C20 24 14 24 11 24.4 C9 25 7 24 7 22Z" fill="#c9cfd8"/>' +
      '<rect x="15" y="8" width="4" height="13" rx="1" fill="#2a2433"/><path d="M15 10 L19 12 M15 13 L19 15 M15 16 L19 18" stroke="#4d4260" stroke-width=".9"/>' +
      star(17, 5, 4.6, "#e8edf6") + '<circle cx="17" cy="5" r="1.2" fill="#8fb8ff"/>' },

    /* Legends */

    { id: "lamppost", name: "Lamppost in the snow", group: "Legends", cost: 150, w: 32, h: 112, glow: [16, 24, 46], art:
      '<path d="M8 112 L10 104 H22 L24 112Z" fill="#26282b"/><rect x="14" y="30" width="4" height="76" fill="#2e3034"/>' +
      '<rect x="12" y="66" width="8" height="3" fill="#2e3034"/><path d="M10 34 H22 L20 30 H12Z" fill="#26282b"/>' +
      '<path d="M9 14 H23 L21 30 H11Z" fill="#ffd98a" fill-opacity=".9"/><path d="M9 14 H23 L21 30 H11Z" fill="none" stroke="#26282b" stroke-width="1.6"/>' +
      '<path d="M16 14 V30 M10 22 H22" stroke="#26282b" stroke-width="1"/>' +
      '<path d="M7 14 L16 5 L25 14Z" fill="#26282b"/><rect x="15" y="1" width="2" height="5" fill="#26282b"/>' +
      '<path d="M6.6 13.6 C8 10 12 7 16 5.2 C20 7 24 10 25.4 13.6 C22 12.4 20 13.4 18 12.6 C15 13.6 12 12.2 6.6 13.6Z" fill="#f4f7fb"/>' +
      '<path d="M8 108 C10 105 22 105 24 108 L24.4 110 H7.6Z" fill="#f4f7fb"/>' + dots([[5, 40], [27, 52], [4, 70], [28, 84], [6, 96], [26, 22]], 1, "#fff", ' opacity=".8"') },

    { id: "pocket-watch", name: "Pocket watch", group: "Legends", w: 48, h: 56, art:
      '<path d="M10 56 L14 48 H34 L38 56Z" fill="#5a3b24"/>' +
      '<circle cx="24" cy="8" r="4" fill="none" stroke="#c9a050" stroke-width="1.8"/><rect x="21" y="10.5" width="6" height="5" rx="1" fill="#c9a050"/>' +
      '<circle cx="24" cy="31" r="17" fill="#c9a050"/><circle cx="24" cy="31" r="14" fill="#f6f0e0"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) {
        var a = i * Math.PI / 6, r1 = i % 3 ? 12 : 10.8, r2 = 13;
        return '<path d="M' + (24 + Math.sin(a) * r1).toFixed(1) + " " + (31 - Math.cos(a) * r1).toFixed(1) + " L" + (24 + Math.sin(a) * r2).toFixed(1) + " " + (31 - Math.cos(a) * r2).toFixed(1) + '" stroke="#2a2420" stroke-width="' + (i % 3 ? 0.7 : 1.4) + '"/>';
      }).join("") +
      '<path d="M24 31 L24 23" stroke="#2a2420" stroke-width="1.6" stroke-linecap="round"/>' +
      '<g class="a-tick" style="transform-origin:24px 31px"><path d="M24 31 L32 27" stroke="#2a2420" stroke-width="1.1" stroke-linecap="round"/></g>' +
      '<circle cx="24" cy="31" r="1.3" fill="#2a2420"/>' +
      '<path d="M12 22 C15 17 20 15 25 15" stroke="#fff" stroke-width="1.6" fill="none" opacity=".45"/>' },

    { id: "drink-me", name: "“Drink me” bottle", group: "Legends", w: 30, h: 50, art:
      '<rect x="11" y="4" width="8" height="5" rx="1" fill="#8a6a44"/><rect x="12" y="9" width="6" height="8" fill="#d8e6f0" fill-opacity=".45"/>' +
      '<path d="M12 17 C4 20 3 26 3 32 V46 C3 48 5 50 7 50 H23 C25 50 27 48 27 46 V32 C27 26 26 20 18 17Z" fill="#d8e6f0" fill-opacity=".35" stroke="#eef4f8" stroke-opacity=".55"/>' +
      '<path d="M3.5 32 C10 30 20 30 26.5 32 V46 C26.5 48 25 49.5 23 49.5 H7 C5 49.5 3.5 48 3.5 46Z" fill="#7c4fb0"/>' +
      '<rect x="5.5" y="22" width="2" height="24" rx="1" fill="#fff" opacity=".3"/>' +
      '<path d="M18 13 C24 14 27 18 26 22" stroke="#c9b893" stroke-width=".7" fill="none"/>' +
      '<g transform="rotate(12 25 26)"><rect x="18" y="22" width="12" height="8" rx="1" fill="#efe4cc"/><path d="M20 25 h8 M20 27.4 h6" stroke="#6a5038" stroke-width=".8"/></g>' },

    { id: "trident", name: "Trident", group: "Legends", cost: 200, w: 34, h: 112, art:
      '<path d="M6 112 L9 104 H25 L28 112Z" fill="#3e4a4c"/><rect x="15.6" y="26" width="2.8" height="80" fill="#a8783e"/><rect x="15.6" y="26" width="1" height="80" fill="#fff" opacity=".2"/>' +
      '<path d="M4 6 L6.5 2 L7.5 18 C7.5 24 12 27 17 27 C22 27 26.5 24 26.5 18 L27.5 2 L30 6 L29 19 C29 27 23 31 17 31 C11 31 5 27 5 19Z" fill="#4f9a92"/>' +
      '<path d="M15 4 L17 -1 L19 4 L18.4 28 H15.6Z" fill="#4f9a92"/>' +
      '<path d="M4 6 L1.5 9 L5 9Z M30 6 L32.5 9 L29 9Z M15 4 L13 7 L16 6Z M19 4 L21 7 L18 6Z" fill="#3a7a72"/>' +
      '<path d="M7 18 C8 24 12 26.5 17 26.5" stroke="#9fe0d6" stroke-width=".8" fill="none" opacity=".6"/>' +
      '<rect x="13" y="30" width="8" height="4" rx="1" fill="#c9a050"/>' },

    { id: "pegasus", name: "Winged horse", group: "Legends", cost: 250, w: 70, h: 70, art:
      '<path d="M8 70 L11 64 H59 L62 70Z" fill="#5a5048"/><rect x="10" y="62" width="50" height="3" fill="#6e6258"/>' +
      '<path d="M18 40 C20 30 34 28 44 32 C48 26 50 18 54 12 C57 8 62 8 64 12 L66 17 C66 19 64 20 62 19 L58 20 C56 26 54 32 52 38 C54 44 52 50 46 52 L24 52 C18 50 16 46 18 40Z" fill="#f2efe8"/>' +
      '<path d="M22 50 L20 63 H24 L26 52 M30 51 L30 63 H34 L34 52 M42 51 L44 63 H48 L46 51 M48 48 L54 62 H58 L52 47Z" fill="#e6e1d6"/>' +
      '<path d="M20 63 H24 V64 H20Z M30 63 H34 V64 H30Z M44 63 H48 V64 H44Z M54 62 H58 V64 H54Z" fill="#8a8070"/>' +
      '<path d="M18 42 C10 40 6 46 4 54 C8 50 12 48 18 47Z" fill="#e0dbd0"/>' +
      '<path d="M54 12 C50 14 47 20 46 26 C49 22 52 18 56 16Z" fill="#e0dbd0"/>' +
      '<path d="M32 34 C26 20 18 10 6 6 C10 12 10 16 8 18 C14 18 16 22 14 24 C20 24 22 28 20 30 C26 30 28 32 28 36Z" fill="#fbfaf6"/>' +
      '<path d="M32 34 C26 20 18 10 6 6 M10 18 L28 30 M16 24 L28 33" stroke="#cfc8ba" stroke-width=".8" fill="none"/>' +
      '<circle cx="60" cy="13.6" r="1" fill="#2a2420"/><path d="M58 8 L59 4 L61 8.6Z" fill="#e6e1d6"/>' +
      '<path d="M44 34 C50 38 50 46 46 52 L40 52 C44 46 46 40 44 34Z" fill="#000" opacity=".08"/>' },

    { id: "crow-cane", name: "Crow-head cane", group: "Legends", cost: 200, w: 34, h: 106, art:
      '<g transform="rotate(-6 17 104)">' +
      '<rect x="15" y="22" width="4" height="82" rx="1.6" fill="#1c1a1e"/><rect x="15.6" y="22" width="1.2" height="82" fill="#fff" opacity=".14"/>' +
      '<rect x="14.4" y="100" width="5.2" height="5" rx="1" fill="#8c9096"/>' +
      '<rect x="13.6" y="20" width="6.8" height="4" rx="1" fill="#b9bec6"/>' +
      '<path d="M12 20 C10 14 12 7 18 5 C22 4 25 6 26 9 L33 11 L26 13 C25 16 23 19 20 20Z" fill="#c9ced6"/>' +
      '<path d="M26 9 L33 11 L26 13Z" fill="#9aa0a8"/><circle cx="21.6" cy="9.4" r="1.3" fill="#1c1a1e"/>' +
      '<path d="M14 18 C13 14 14 10 17 8 M17 13 C19 15 21 16 23 15" stroke="#8c9096" stroke-width=".8" fill="none"/></g>' },

    { id: "circus-tent", name: "Striped circus tent", group: "Legends", cost: 200, w: 64, h: 62, art:
      '<path d="M4 34 L32 10 L60 34Z" fill="#f2efe8"/>' +
      '<path d="M32 10 L10 34 H18Z M32 10 L26 34 H34Z M32 10 L42 34 H50Z" fill="#1d1b1e"/>' +
      '<path d="M4 34 H60 V60 H4Z" fill="#f2efe8"/>' +
      '<path d="M4 34 H12 V60 H4Z M20 34 H28 V60 H20Z M36 34 H44 V60 H36Z M52 34 H60 V60 H52Z" fill="#1d1b1e"/>' +
      '<path d="M24 60 C24 48 28 44 32 44 C36 44 40 48 40 60Z" fill="#14121a"/>' +
      '<path d="M4 34 C8 39 12 39 16 34 C20 39 24 39 28 34 C32 39 36 39 40 34 C44 39 48 39 52 34 C56 39 60 39 60 34Z" fill="#a8282e"/>' +
      '<rect x="31" y="2" width="1.6" height="9" fill="#1d1b1e"/><path d="M32.6 2 L40 4.5 L32.6 7Z" fill="#a8282e"/>' +
      dots([[8, 34], [20, 34], [32, 34], [44, 34], [56, 34]], 1.3, "#ffe3a0") +
      '<path d="M48 34 H60 V60 H48Z" fill="#000" opacity=".12"/>' },

    { id: "bow-quiver", name: "Bow & quiver", group: "Legends", cost: 150, w: 54, h: 98, art:
      '<path d="M12 4 C28 18 28 80 12 94" stroke="#7a5030" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M12 4 C26 18 26 80 12 94" stroke="#fff" stroke-opacity=".15" stroke-width="1" fill="none"/>' +
      '<path d="M12 4 V94" stroke="#e6dcc6" stroke-width=".7"/><rect x="19" y="44" width="6" height="10" rx="1.5" fill="#4a2f1a"/>' +
      '<path d="M36 34 L38 6 M42 34 L44 2 M47 34 L47 8" stroke="#a8783e" stroke-width="1.2"/>' +
      '<path d="M36 6 L38 1 L40 6 L38 9Z M42 2 L44 -3 L46 2 L44 5Z M45 8 L47 3 L49 8 L47 11Z" fill="#9a9ea4"/>' +
      '<path d="M33 34 H51 L49 96 H35Z" fill="#6b4426"/><path d="M46 34 H51 L49 96 H45Z" fill="#000" opacity=".2"/>' +
      '<path d="M33 40 H51 M34 88 H50" stroke="#c9a050" stroke-width="1.6"/>' +
      '<path d="M36 34 L33 28 L38 32Z M42 34 L40 27 L44 31Z M47 34 L46 28 L50 31Z" fill="#c4553b"/>' },

    { id: "red-apple", name: "Red apple", group: "Legends", w: 36, h: 38, art:
      '<path d="M18 11 C10 6 2 11 2 21 C2 30 8 38 14 37 C16 36.6 17 36 18 36 C19 36 20 36.6 22 37 C28 38 34 30 34 21 C34 11 26 6 18 11Z" fill="#b3141c"/>' +
      '<path d="M26 10 C32 13 34 20 33 26 C31 33 27 37 22 37 C28 32 31 22 26 10Z" fill="#000" opacity=".2"/>' +
      '<ellipse cx="10" cy="18" rx="3" ry="5" fill="#fff" opacity=".35" transform="rotate(20 10 18)"/>' +
      '<path d="M18 11 C18 7 19 4 21 2" stroke="#4a2f1a" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M20 6 C24 2 30 3 31 5 C27 8 23 8 20 6Z" fill="#4f8a3c"/>' }
  ];

  SV.decor.register(ITEMS);
  SV.decor.dragon = dragon;
  SV.decor.beasts = BEASTS;
})(typeof window !== "undefined" ? window : globalThis);
