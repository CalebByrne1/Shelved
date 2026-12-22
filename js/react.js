/* ==========================================================================
   react.js — tap a creature on the shelf and it does something: a dragon
   breathes fire, a cat meows, the rocket blasts off, the mimic bites.

   A reaction is up to three things at once, all gone again in a couple of
   seconds:
     fx     something drawn over the shelf — fire, frost, hearts, bubbles —
            in a layer laid exactly over the decoration, in the drawing's
            own coordinates (so `at` is a point on the drawing, like the
            dragon's mouth), above the books and the shade
     move   a class on the decoration that makes the whole drawing hop,
            shake or tilt (rx-m-*), or a part of it move (rocket, mimic…)
     say    a speech bubble over its head

   With Reduce Motion on, nothing moves: it just says what it does.

   Holding a decoration down still starts decorating (decorate.js), and a
   decoration with no reaction starts decorating on a tap, as before.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  /* fire colors: outside, middle, core */
  var FIRE = ["#e8641f", "#ffb347", "#fff4cf"];
  var FROST = ["#6fc3ff", "#cdeeff", "#ffffff"];
  var GREEN = ["#2fae55", "#8ee86a", "#eaffc8"];
  var SHADOW = ["#6a2fd0", "#b07cff", "#f3e6ff"];

  var DRAGON = { at: [89, 19], head: [74, 4], angle: 9 };
  function dragon(more) { return Object.assign({}, DRAGON, more); }

  /* kind → reaction. `at` is where the fx starts, `head` where the
     speech bubble points, `dir` -1 if it faces left, `size` scales the fx,
     `does` finishes "Tap and it …" (and is said aloud with Reduce Motion). */
  var R = {
    "red-dragon":     dragon({ fx: "fire", does: "breathes fire" }),
    "orange-dragon":  dragon({ fx: "fire", does: "breathes fire" }),
    "black-dragon":   dragon({ fx: "fire", colors: SHADOW, does: "breathes shadow-fire" }),
    "navy-dragon":    dragon({ fx: "frost", does: "breathes frost" }),
    "emerald-dragon": dragon({ fx: "fire", colors: GREEN, does: "breathes green fire" }),
    "brown-dragon":   dragon({ fx: "smoke", say: "ROAR!", move: "shake", does: "roars" }),
    "storm-dragon":   { fx: "lightning", at: [95, 31], head: [80, 14], angle: 8, does: "breathes lightning" },
    "golden-hatchling": { fx: "fire", at: [62, 13.5], head: [52, 2], angle: 10, size: 0.55, say: "Hic!", move: "hop", does: "hiccups a flame" },
    "baby-dragon":    { fx: "fireball", at: [63, 31], head: [44, 8], angle: 4, move: "hop", does: "puffs a fireball" },
    "sleeping-dragon": { fx: "zzz", at: [84, 26], head: [84, 20], move: "breathe", does: "snores" },
    "dragon-egg":     { fx: "embers", at: [22, 12], head: [22, 6], move: "shake", say: "Crack?", does: "wobbles" },
    "hatching-egg":   { fx: "embers", at: [23, 12], head: [23, 6], move: "shake", say: "Crack!", does: "cracks a little more" },
    "phoenix":        { fx: "flare", at: [33, 34], head: [33, 8], move: "rear", does: "bursts into flame" },

    "sleeping-cat":   { fx: "hearts", at: [22, 16], head: [20, 14], say: "Prrr…", move: "breathe", does: "purrs" },
    "black-cat":      { say: "Meow!", head: [25, 6], move: "hop", does: "meows" },
    "owl":            { say: "Hoo-hoo!", head: [22, 2], move: "tilt", does: "hoots" },
    "owl-letter":     { say: "Hoo!", head: [23, 8], move: "tilt", does: "hoots" },
    "dinosaur":       { say: "RAWR!", head: [70, 2], move: "shake", does: "roars" },
    "duck":           { say: "Squeak!", head: [28, 2], move: "squash", does: "squeaks" },
    "teddy":          { fx: "hearts", at: [28, 14], head: [28, 2], move: "wiggle", does: "sends hearts" },
    "fishbowl":       { fx: "bubbles", at: [40, 34], head: [32, 28], say: "Blub!", does: "blows bubbles" },
    "elephant":       { fx: "spray", at: [6, 48], head: [22, 14], say: "Toot!", move: "tilt", does: "toots" },
    "bunny":          { head: [28, 0], move: "bighop", does: "hops" },
    "snowman":        { fx: "snow", at: [22, -4], head: [22, 0], move: "shake", does: "makes it snow" },
    "pegasus":        { fx: "sparks", at: [20, 20], head: [60, 4], say: "Neigh!", move: "rear", does: "neighs" },
    "crow-cane":      { say: "Caw!", head: [20, 4], move: "tilt", does: "caws" },
    "winged-ball":    { fx: "sparks", at: [25, 19], head: [25, 6], move: "zip", does: "zips about" },
    "cauldron":       { fx: "bubbles", at: [30, 26], head: [30, 18], say: "Blorp!", move: "squash", does: "bubbles over" },
    "crystal-ball":   { fx: "glow", at: [25, 25], head: [25, 2], color: "#b9a6ff", move: "glow", does: "glows" },
    "lightning-jar":  { fx: "lightning-up", at: [19, 36], head: [19, 3], move: "shake", does: "crackles" },

    "lava-lamp":      { fx: "glow", at: [17, 44], head: [17, 4], color: "#ff8a5a", move: "glow", does: "glows" },
    "firefly-jar":    { fx: "sparks", at: [19, 34], head: [19, 8], color: "#e4ff8a", move: "glow", does: "lights up" },
    "hot-air-balloon": { fx: "flame-puff", at: [28, 58], head: [28, 2], move: "float", does: "fires its burner" },
    "plasma-globe":   { fx: "glow", at: [27, 31], head: [27, 4], color: "#d39bff", move: "glow", say: "Bzzt!", does: "crackles" },
    "portal":         { fx: "glow", at: [35, 55], head: [35, 2], color: "#a98bff", move: "glow", say: "Whoosh!", does: "whooshes" },
    "galaxy-jar":     { fx: "sparks", at: [20, 40], head: [20, 6], color: "#e8dcff", move: "glow", does: "sparkles" },
    "campfire":       { fx: "embers", at: [32, 26], head: [32, 10], say: "Crackle!", move: "glow", does: "crackles" },
    "rocket":         { fx: "launch-smoke", at: [20, 104], head: [20, 4], move: "launch", lift: true, dur: 3300, does: "blasts off" },
    "music-box":      { fx: "notes", at: [30, 22], head: [26, 14], move: "tune", dur: 2400, does: "plays a tune" },
    "floating-island": { fx: "sparks", at: [37, 44], head: [37, 18], color: "#bff0ff", move: "float", does: "floats up" },
    "mimic":          { say: "CHOMP!", head: [28, 6], move: "chomp", does: "chomps" },
    "ghost":          { say: "Boo!", head: [20, 2], move: "boo", does: "says boo" },
    "jellyfish":      { fx: "glow", at: [22, 34], head: [22, 6], color: "#ff9ad8", move: "glow", does: "glows" },
    "star-whale":     { fx: "starspout", at: [30, 14], head: [30, 8], move: "float", does: "spouts stars" },
    "puppy":          { say: "Woof!", head: [18, 6], move: "hop", does: "barks" },
    "hamster":        { say: "Squeak!", head: [26, 40], move: "fast", dur: 2200, does: "runs faster" },
    "aquarium":       { fx: "bubbles", at: [40, 40], head: [46, 8], move: "dart", does: "darts about" }
  };

  function has(kind) { return Object.prototype.hasOwnProperty.call(R, kind); }
  function does(kind) { return has(kind) ? R[kind].does : ""; }

  /* -------------------------------------------------------- the drawings */

  function d(s) { return s ? ' style="animation-delay:' + s + 's"' : ""; }
  function g(x, y, extra) { return '<g transform="translate(' + x + " " + y + ")" + (extra ? " " + extra : "") + '">'; }

  var CONE = "M0 0 C8 -3 22 -9 40 -10 C54 -11 64 -6 64 0 C64 6 54 11 40 10 C22 9 8 3 0 0Z";
  var HEART = "M0 3 C-4 0 -6 -2 -6 -4.4 C-6 -6.4 -4.4 -7.6 -3 -7.6 C-1.6 -7.6 -.6 -6.8 0 -5.6 C.6 -6.8 1.6 -7.6 3 -7.6 C4.4 -7.6 6 -6.4 6 -4.4 C6 -2 4 0 0 3Z";
  var GLINT = "M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2Z";
  var FLAKE = "M0 -3 V3 M-2.6 -1.5 L2.6 1.5 M-2.6 1.5 L2.6 -1.5";

  function seeded(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* A cone of breath with sparks flying out of it. */
  function breath(cols, flake) {
    var s = '<g class="rx-breath">' +
      '<g class="rx-lick"><path d="' + CONE + '" fill="' + cols[0] + '" opacity=".92"/></g>' +
      '<g transform="scale(.8 .66)"><g class="rx-lick"' + d(-0.1) + '><path d="' + CONE + '" fill="' + cols[1] + '"/></g></g>' +
      '<g transform="scale(.55 .36)"><g class="rx-lick"' + d(-0.2) + '><path d="' + CONE + '" fill="' + cols[2] + '"/></g></g>' +
      "</g>";
    for (var i = 0; i < 10; i++) {
      var a = -15 + i * 3.3;
      s += '<g transform="rotate(' + a.toFixed(1) + ')"><g class="rx-fly"' + d((0.12 + (i * 7 % 10) * 0.07).toFixed(2)) + ">" +
        (flake ? '<path d="' + FLAKE + '" transform="translate(10 0)" stroke="' + cols[2] + '" stroke-width="1" stroke-linecap="round"/>'
               : '<circle cx="10" r="' + (i % 3 ? 1.2 : 1.7) + '" fill="' + cols[i % 2 ? 1 : 2] + '"/>') + "</g></g>";
    }
    return s;
  }

  /* A jagged line out along +x. */
  function zigzag(rnd, len, steps, spread) {
    var p = "M0 0";
    for (var i = 1; i <= steps; i++) p += " L" + (len * i / steps).toFixed(1) + " " + ((rnd() - 0.5) * spread * 2).toFixed(1);
    return p;
  }

  function rising(shape, spots, cls) {
    return spots.map(function (p, i) {
      return g(p[0], p[1]) + '<g class="' + (cls || "rx-rise") + '"' + d((i * 0.22).toFixed(2)) + ">" + shape(i) + "</g></g>";
    }).join("");
  }

  function sparks(color, n, r0, r1, seed) {
    var rnd = seeded(seed || 3), s = "";
    for (var i = 0; i < n; i++) {
      var a = i * 360 / n + rnd() * 20, r = r0 + rnd() * (r1 - r0);
      s += '<g transform="rotate(' + a.toFixed(0) + ") translate(" + r.toFixed(1) + ' 0) scale(' + (0.5 + rnd() * 0.5).toFixed(2) + ')">' +
        '<path class="rx-pop"' + d((rnd() * 0.6).toFixed(2)) + ' d="' + GLINT + '" fill="' + color + '"/></g>';
    }
    return s;
  }

  function glow(color, r) {
    return '<g class="rx-glowburst"><circle r="' + r + '" fill="' + color + '" opacity=".16"/>' +
      '<circle r="' + (r * 0.66) + '" fill="' + color + '" opacity=".22"/><circle r="' + (r * 0.36) + '" fill="#fff" opacity=".35"/></g>';
  }

  function ring(color, r, delay) {
    return '<circle class="rx-ring"' + d(delay) + ' r="' + r + '" fill="none" stroke="' + color + '" stroke-width="2.2"/>';
  }

  var FX = {
    fire: function (r) { return breath(r.colors || FIRE); },
    frost: function () { return breath(FROST, true); },

    smoke: function () {
      var s = "";
      for (var i = 0; i < 6; i++) {
        s += '<g transform="rotate(' + (-12 + i * 5) + ')"><g class="rx-puff"' + d((i * 0.12).toFixed(2)) + '>' +
          '<circle cx="6" r="' + (3.4 + i % 3) + '" fill="' + (i % 2 ? "#8d877f" : "#a8a29a") + '" opacity=".8"/></g></g>';
      }
      return s;
    },

    lightning: function () {
      var rnd = seeded(11), s = '<circle class="rx-flash" r="9" fill="#bfe6ff"/>';
      for (var i = 0; i < 3; i++) {
        var p = zigzag(rnd, 56 + i * 8, 7, 5);
        s += '<g transform="rotate(' + (-10 + i * 10) + ')"><g class="rx-zap"' + d(i * 0.18) + ">" +
          '<path d="' + p + '" stroke="#9fd8ff" stroke-width="3" fill="none" stroke-linejoin="round" opacity=".6"/>' +
          '<path d="' + p + '" stroke="#fff" stroke-width="1.1" fill="none" stroke-linejoin="round"/></g></g>';
      }
      return s;
    },

    "lightning-up": function () {
      var rnd = seeded(5), s = "";
      for (var i = 0; i < 4; i++) {
        var p = zigzag(rnd, 30, 5, 4);
        s += '<g transform="rotate(' + (-150 + i * 40) + ')"><g class="rx-zap"' + d(i * 0.12) + ">" +
          '<path d="' + p + '" stroke="#cfeaff" stroke-width="1.6" fill="none" stroke-linejoin="round"/></g></g>';
      }
      return glow("#9fd8ff", 22) + s;
    },

    fireball: function () {
      return '<g class="rx-shoot">' +
        '<g class="rx-lick"><path d="M0 -5.6 C-10 -5 -22 -2 -30 0 C-22 2 -10 5 0 5.6Z" fill="#e8641f" opacity=".9"/></g>' +
        '<path d="M0 -3.4 C-6 -3 -13 -1 -18 0 C-13 1 -6 3 0 3.4Z" fill="#ffd36a"/>' +
        '<circle r="6" fill="#ff9a3a"/><circle r="3.6" fill="#fff4cf"/></g>' +
        g(118, 0) + ring("#ffb347", 10, 0.8) + "</g>";
    },

    zzz: function () {
      return [0, 1, 2].map(function (i) {
        return '<g class="rx-z"' + d(i * 0.45) + '><text x="0" y="0" font-family="Georgia, serif" font-weight="700" font-size="' + (8 + i * 3) +
          '" fill="#f2e8d6">z</text></g>';
      }).join("");
    },

    hearts: function () {
      return rising(function (i) {
        return '<path d="' + HEART + '" fill="' + (i % 2 ? "#ff8fab" : "#ff5d7e") + '" transform="scale(' + (0.8 + (i % 3) * 0.2) + ')"/>';
      }, [[0, 0], [-10, 4], [9, 2], [-3, 6], [6, 8]]);
    },

    bubbles: function () {
      return rising(function (i) {
        var r = 2 + (i % 3);
        return '<circle r="' + r + '" fill="#dff4ff" fill-opacity=".18" stroke="#e8f7ff" stroke-width=".9"/>' +
          '<circle cx="' + (-r * 0.35) + '" cy="' + (-r * 0.35) + '" r="' + (r * 0.3) + '" fill="#fff"/>';
      }, [[0, 0], [-7, 5], [6, 3], [-2, 9], [8, 10], [2, 4]]);
    },

    notes: function () {
      return rising(function (i) {
        var c = i % 2 ? "#ffd6e8" : "#f3cf6a";
        return '<ellipse rx="3" ry="2.3" fill="' + c + '" transform="rotate(-20)"/><path d="M2.6 -.6 V-11 L7 -9" stroke="' + c + '" stroke-width="1.4" fill="none"/>';
      }, [[0, 0], [10, 4], [-8, 6], [4, 10], [14, 12]], "rx-rise rx-sway");
    },

    sparks: function (r) { return sparks(r.color || "#fff3b0", 9, 10, 26, 7); },

    spray: function () {
      var s = "";
      for (var i = 0; i < 9; i++) {
        s += '<g transform="rotate(' + (-128 + i * 9) + ')"><g class="rx-fly rx-short"' + d((i * 0.05).toFixed(2)) + ">" +
          '<ellipse cx="6" rx="2.4" ry="1.4" fill="' + (i % 2 ? "#9fd8ff" : "#d8f2ff") + '"/></g></g>';
      }
      return s;
    },

    flare: function () {
      return glow("#ff9a4a", 34) + ring("#ffb347", 18, 0) + ring("#ffd36a", 12, 0.2) + sparks("#ffd36a", 10, 18, 34, 9);
    },

    starspout: function () {
      var s = "";
      for (var i = 0; i < 9; i++) {
        s += '<g transform="rotate(' + (-125 + i * 9) + ')"><g class="rx-fly rx-short"' + d((i * 0.06).toFixed(2)) + ">" +
          SV.decor.parts.star(8, 0, i % 3 ? 2 : 3, i % 2 ? "#fff4c8" : "#cfe0ff") + "</g></g>";
      }
      return s;
    },

    snow: function () {
      var rnd = seeded(4), s = "";
      for (var i = 0; i < 12; i++) {
        s += g((rnd() * 70 - 35).toFixed(1), (rnd() * 20 - 30).toFixed(1)) + '<g class="rx-fall"' + d((rnd() * 0.8).toFixed(2)) + ">" +
          '<path d="' + FLAKE + '" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g></g>';
      }
      return s;
    },

    embers: function () {
      return rising(function (i) {
        return '<circle r="' + (i % 2 ? 1.2 : 1.6) + '" fill="' + (i % 3 ? "#ffb347" : "#ffe08a") + '"/>';
      }, [[0, 0], [-6, 4], [5, 2], [-2, 8], [8, 6], [-9, 1], [3, 10]]) + sparks("#ffd36a", 6, 8, 16, 2);
    },

    glow: function (r) { return glow(r.color || "#fff1c0", 34) + sparks(r.color || "#fff1c0", 7, 16, 30, 5); },

    "flame-puff": function () {
      return '<g class="rx-burst"><path d="M0 -14 C6 -8 7 -2 4 2 C2 4 -2 4 -4 2 C-7 -2 -6 -8 0 -14Z" fill="#ff9a3a"/>' +
        '<path d="M0 -8 C3 -4 3.4 0 2 1.6 C1 2.4 -1 2.4 -2 1.6 C-3.4 0 -3 -4 0 -8Z" fill="#fff0b0"/></g>';
    },

    "launch-smoke": function () {
      var s = "";
      for (var i = 0; i < 8; i++) {
        var a = i < 4 ? 180 - i * 8 : i * 8 - 32;
        s += '<g transform="rotate(' + a + ')"><g class="rx-puff rx-slow"' + d((0.1 + i * 0.05).toFixed(2)) + ">" +
          '<circle cx="6" r="' + (4 + i % 3) + '" fill="#e6e8ec" opacity=".85"/></g></g>';
      }
      return s;
    }
  };

  /* -------------------------------------------------------- playing one */

  function reduced() {
    return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function stop(el) {
    var st = el._rx;
    if (!st) return;
    clearTimeout(st.timer);
    st.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    el.classList.remove.apply(el.classList, st.cls);
    el._rx = null;
  }

  /* Play kind's reaction on el (a decoration on the shelf, or the drawing
     on an item's page). Its parent must be positioned: the fx and the
     speech bubble go there, over el. Returns false if kind has none. */
  function play(el, kind) {
    var r = R[kind], art = SV.decor.get(kind);
    var host = el && el.parentElement;
    if (!r || !art || !host) return false;
    stop(el);
    void el.offsetWidth;   /* so a second tap starts the animation over */

    var k = (el.offsetWidth || art.w) / art.w;
    var x0 = el.offsetLeft, y0 = el.offsetTop;
    var st = el._rx = { nodes: [], cls: ["rx-on"], timer: 0 };
    var calm = reduced();

    if (!calm) {
      if (r.move) st.cls.push("rx-m-" + r.move);
      if (r.lift) st.cls.push("rx-lift");
      if (r.fx && FX[r.fx]) {
        var layer = document.createElement("div");
        layer.className = "rx";
        layer.setAttribute("aria-hidden", "true");
        layer.style.left = x0 + "px";
        layer.style.top = y0 + "px";
        layer.style.width = art.w * k + "px";
        layer.style.height = art.h * k + "px";
        var size = r.size || 1, dir = r.dir || 1;
        layer.innerHTML = '<svg viewBox="0 0 ' + art.w + " " + art.h + '" width="100%" height="100%" focusable="false">' +
          g(r.at[0], r.at[1], "scale(" + dir * size + " " + size + ") rotate(" + (r.angle || 0) + ")") +
          FX[r.fx](r) + "</g></svg>";
        host.appendChild(layer);
        st.nodes.push(layer);
      }
      el.classList.add.apply(el.classList, st.cls);
    } else {
      el.classList.add("rx-on");
    }

    var words = r.say || (calm ? cap(r.does) + "!" : "");
    if (words) {
      var b = document.createElement("div");
      b.className = "rx-say";
      b.setAttribute("role", "status");
      b.textContent = words;
      host.appendChild(b);
      var hx = x0 + (r.head ? r.head[0] : art.w / 2) * k;
      var hy = y0 + (r.head ? r.head[1] : 0) * k;
      var bw = b.offsetWidth, room = host.clientWidth;
      var left = bw + 8 > room ? hx - bw / 2 : Math.max(4, Math.min(hx - bw / 2, room - bw - 4));
      b.style.left = left + "px";
      b.style.top = hy - b.offsetHeight - 8 + "px";
      b.style.setProperty("--tail", Math.max(10, Math.min(bw - 10, hx - left)) + "px");
      st.nodes.push(b);
    }

    st.timer = setTimeout(function () { stop(el); }, r.dur || 1800);
    return true;
  }

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

  SV.react = { has: has, does: does, play: play, stop: stop, TABLE: R, FX: FX };
})(typeof window !== "undefined" ? window : globalThis);
