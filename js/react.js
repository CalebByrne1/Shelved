/* ==========================================================================
   react.js — tap a creature on the shelf and it does something: a dragon
   sets the whole screen on fire, a cat meows, the rocket blasts off, the
   mimic bites.

   A reaction is up to four things at once, all gone again in a few seconds:
     big    something that takes over the whole screen (spectacle.js)
     fx     something small drawn over the creature — hearts, bubbles,
            notes — in the drawing's own coordinates
     move   a class on the decoration that makes the whole drawing hop,
            shake or tilt (rx-m-*), or a part of it move (mimic, wheel…).
            A dragon's jaw (d-jaw) drops open by itself.
     say    a speech bubble over its head

   big and fx are drawn on a stage as big as the screen, laid over the
   whole app, never inside the bookcase or a page: nothing there can cut
   them off. The stage follows the creature if you scroll.

   With Reduce Motion on, nothing moves: it just says what it does.

   Holding a decoration down still starts decorating (decorate.js), and a
   decoration with no reaction starts decorating on a tap, as before.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  /* kind → reaction. In the drawing's own coordinates, `at` is where big
     and fx start (a dragon's mouth) and `head` where the speech bubble
     points. `dir` is -1 if it faces left; `does` finishes "Tap and it …"
     (and is said aloud with Reduce Motion).
       rattle   "shake" the bookcase, or make everything on it "jump"
       part     only this part of the drawing goes off across the screen,
                for a big effect that sends it (rocket, sky dragon)
       at2      a second place to start: a dragon with two heads
       front    it breathes straight out at you                            */
  var SAT = { at: [89, 19], head: [74, 4] };
  function sat(more) { return Object.assign({}, SAT, more); }

  var R = {
    /* ---- dragons: no two alike */
    "red-dragon":     sat({ big: "inferno", move: "breath", does: "breathes fire across the whole screen" }),
    "orange-dragon":  sat({ big: "fireballs", move: "volley", does: "fires off a volley of fireballs" }),
    "black-dragon":   sat({ big: "shadowfire", move: "breath", does: "calls up a wall of shadow-fire" }),
    "navy-dragon":    sat({ big: "blizzard", move: "breath", does: "breathes a blizzard" }),
    "emerald-dragon": sat({ big: "vortex", move: "volley", does: "whips up a green whirlwind" }),
    "brown-dragon":   sat({ big: "stomp", say: "STOMP!", move: "stomp", rattle: "jump", does: "stomps, and your books jump" }),
    "storm-dragon":   { big: "storm", at: [95, 31], head: [80, 14], move: "breath", does: "calls down a thunderstorm" },
    "golden-hatchling": { big: "hiccup", at: [62, 13.5], head: [52, 2], say: "Hic!", move: "hiccup", does: "hiccups rainbow sparks" },
    "baby-dragon":    { big: "fireworks", at: [63, 31], head: [44, 8], move: "hop", does: "puffs a fireball that goes bang" },
    "sleeping-dragon": { fx: "zzz", at: [84, 26], head: [84, 20], move: "breathe", dur: 2600, does: "snores" },
    "library-dragon": { big: "pages", at: [44, 52], head: [56, 6], say: "Once upon a time…", move: "read", does: "lets the pages out of its book" },
    "volcano-dragon": { big: "eruption", at: [58, 10], head: [104, 22], say: "Oh dear.", move: "quake", rattle: "shake", does: "erupts" },
    "bramble-dragon": { big: "bloom", at: [122, 28], head: [106, 14], move: "breath", does: "covers the screen in flowers" },
    "tide-dragon":    { big: "wave", at: [98, 24], head: [84, 10], say: "Splash!", move: "float", does: "brings the sea in" },
    "pixie-dragon":   { big: "butterflies", at: [32, 28], head: [40, 8], say: "Tee-hee!", move: "zip", does: "lets out a cloud of butterflies" },
    "hoard-dragon":   { big: "coins", at: [58, 50], head: [96, 26], say: "MINE!", move: "shake", does: "makes it rain gold" },
    "ice-dragon":     { big: "freeze", at: [88, 27], head: [74, 12], move: "breath", does: "freezes your screen" },
    "nest-dragon":    { big: "hatchlings", at: [71, 58], head: [108, 12], say: "Go on, then!", move: "hatch", does: "lets the hatchlings out to play" },
    "sky-dragon":     { big: "skydance", at: [96, 21], head: [80, 4], part: "d-self", does: "goes for a fly around your screen" },
    "bone-dragon":    { big: "souls", at: [115, 25], head: [98, 10], say: "Rattle, rattle…", move: "rattle", does: "calls up a few old friends" },
    "clockwork-dragon": { big: "steam", at: [120, 21], head: [102, 8], say: "WHEEEE!", move: "quake", does: "blows its whistle, full steam" },
    "twin-dragon":    { big: "duel", at: [120, 23], at2: [8, 23], head: [64, 30], say: "I’m first! No, ME!", move: "quake", does: "has an argument: fire or ice" },
    "night-dragon":   { big: "nightfall", at: [92, 42], head: [92, 6], move: "breathe", does: "turns out the lights" },
    "saddle-dragon":  { big: "flyover", at: [133, 26], head: [112, 8], say: "Hold on!", does: "takes off and flies over you" },
    "mountain-dragon": { big: "roar", at: [119, 50], head: [100, 30], say: "ROOOAR!", move: "breath", rattle: "shake", does: "roars until the shelves shake" },
    "inferno-dragon": { big: "inferno", front: true, at: [70, 48], head: [70, 2], move: "quake", rattle: "shake", does: "breathes fire right at you" },
    "dragon-egg":     { fx: "embers", at: [22, 12], head: [22, 6], move: "shake", say: "Crack?", does: "wobbles" },
    "hatching-egg":   { fx: "embers", at: [23, 12], head: [23, 6], move: "shake", say: "Crack!", does: "cracks a little more" },

    /* ---- others with something big in them */
    "phoenix":        { big: "rebirth", at: [33, 34], head: [33, 8], move: "rear", does: "bursts into flame and takes off" },
    "dinosaur":       { big: "roar", at: [72, 12], head: [66, 0], say: "RAWR!", move: "shake", rattle: "shake", does: "roars" },
    "elephant":       { big: "soak", at: [6, 46], head: [22, 14], dir: -1, say: "Toot!", move: "tilt", does: "sprays water everywhere" },
    "snowman":        { big: "snowfall", at: [22, 6], head: [22, 0], say: "Brrr!", move: "shake", does: "makes it snow" },
    "crow-cane":      { big: "crows", at: [22, 12], head: [20, 4], say: "Caw!", move: "tilt", does: "calls the rest of the flock" },
    "firefly-jar":    { big: "fireflies", at: [19, 34], head: [19, 8], move: "glow", does: "lets the fireflies out" },
    "galaxy-jar":     { big: "galaxy", at: [20, 40], head: [20, 6], move: "glow", does: "lets the galaxy out" },
    "campfire":       { big: "sparks", at: [32, 30], head: [32, 10], say: "Crackle!", move: "glow", does: "sends sparks up into the dark" },
    "rocket":         { big: "launch", at: [20, 92], head: [20, 4], say: "3… 2… 1…", part: "rk-body", does: "blasts off" },
    "ghost":          { big: "haunt", at: [20, 26], head: [20, 2], say: "Boo!", does: "says boo" },
    "star-whale":     { big: "meteors", at: [30, 12], head: [30, 6], move: "float", does: "spouts shooting stars" },
    "aquarium":       { big: "bubbles", at: [46, 30], head: [46, 6], say: "Blub!", move: "dart", does: "lets the fish out for a swim" },

    /* ---- small ones */
    "sleeping-cat":   { fx: "hearts", at: [22, 16], head: [20, 14], say: "Prrr…", move: "breathe", does: "purrs" },
    "black-cat":      { say: "Meow!", head: [25, 6], move: "hop", does: "meows" },
    "owl":            { say: "Hoo-hoo!", head: [22, 2], move: "tilt", does: "hoots" },
    "owl-letter":     { say: "Hoo!", head: [23, 8], move: "tilt", does: "hoots" },
    "duck":           { say: "Squeak!", head: [28, 2], move: "squash", does: "squeaks" },
    "teddy":          { fx: "hearts", at: [28, 14], head: [28, 2], move: "wiggle", does: "sends hearts" },
    "fishbowl":       { fx: "bubbles", at: [40, 34], head: [32, 28], say: "Blub!", does: "blows bubbles" },
    "bunny":          { head: [28, 0], move: "bighop", does: "hops" },
    "pegasus":        { fx: "sparks", at: [20, 20], head: [60, 4], say: "Neigh!", move: "rear", does: "neighs" },
    "winged-ball":    { fx: "sparks", at: [25, 19], head: [25, 6], say: "Bzzz!", move: "zip", does: "buzzes about" },
    "cauldron":       { fx: "bubbles", at: [30, 26], head: [30, 18], say: "Blorp!", move: "squash", does: "bubbles over" },
    "crystal-ball":   { fx: "glow", at: [25, 25], head: [25, 2], color: "#b9a6ff", move: "glow", does: "glows" },
    "lightning-jar":  { fx: "lightning-up", at: [19, 36], head: [19, 3], move: "shake", does: "crackles" },
    "lava-lamp":      { fx: "glow", at: [17, 44], head: [17, 4], color: "#ff8a5a", move: "glow", does: "glows" },
    "hot-air-balloon": { fx: "flame-puff", at: [28, 58], head: [28, 2], move: "float", does: "fires its burner" },
    "plasma-globe":   { fx: "glow", at: [27, 31], head: [27, 4], color: "#d39bff", move: "glow", say: "Bzzt!", does: "crackles" },
    "portal":         { fx: "glow", at: [35, 55], head: [35, 2], color: "#a98bff", move: "glow", say: "Whoosh!", does: "whooshes" },
    "music-box":      { fx: "notes", at: [30, 22], head: [26, 14], move: "tune", dur: 2400, does: "plays a tune" },
    "floating-island": { fx: "sparks", at: [37, 44], head: [37, 18], color: "#bff0ff", move: "float", does: "floats up" },
    "mimic":          { say: "CHOMP!", head: [28, 6], move: "chomp", does: "chomps" },
    "jellyfish":      { fx: "glow", at: [22, 34], head: [22, 6], color: "#ff9ad8", move: "glow", does: "glows" },
    "puppy":          { say: "Woof!", head: [18, 6], move: "hop", does: "barks" },
    "hamster":        { say: "Squeak!", head: [26, 40], move: "fast", dur: 2200, does: "runs faster" }
  };

  function has(kind) { return Object.prototype.hasOwnProperty.call(R, kind); }
  function does(kind) { return has(kind) ? R[kind].does : ""; }

  /* -------------------------------------------------- the small drawings */

  function d(s) { return s ? ' style="animation-delay:' + s + 's"' : ""; }
  function g(x, y, extra) { return '<g transform="translate(' + x + " " + y + ")" + (extra ? " " + extra : "") + '">'; }

  var HEART = "M0 3 C-4 0 -6 -2 -6 -4.4 C-6 -6.4 -4.4 -7.6 -3 -7.6 C-1.6 -7.6 -.6 -6.8 0 -5.6 C.6 -6.8 1.6 -7.6 3 -7.6 C4.4 -7.6 6 -6.4 6 -4.4 C6 -2 4 0 0 3Z";
  var GLINT = "M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2Z";

  function seeded(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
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

  var FX = {
    "lightning-up": function () {
      var rnd = seeded(5), s = "";
      for (var i = 0; i < 4; i++) {
        var p = zigzag(rnd, 30, 5, 4);
        s += '<g transform="rotate(' + (-150 + i * 40) + ')"><g class="rx-zap"' + d(i * 0.12) + ">" +
          '<path d="' + p + '" stroke="#cfeaff" stroke-width="1.6" fill="none" stroke-linejoin="round"/></g></g>';
      }
      return glow("#9fd8ff", 22) + s;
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

    embers: function () {
      return rising(function (i) {
        return '<circle r="' + (i % 2 ? 1.2 : 1.6) + '" fill="' + (i % 3 ? "#ffb347" : "#ffe08a") + '"/>';
      }, [[0, 0], [-6, 4], [5, 2], [-2, 8], [8, 6], [-9, 1], [3, 10]]) + sparks("#ffd36a", 6, 8, 16, 2);
    },

    glow: function (r) { return glow(r.color || "#fff1c0", 34) + sparks(r.color || "#fff1c0", 7, 16, 30, 5); },

    "flame-puff": function () {
      return '<g class="rx-burst"><path d="M0 -14 C6 -8 7 -2 4 2 C2 4 -2 4 -4 2 C-7 -2 -6 -8 0 -14Z" fill="#ff9a3a"/>' +
        '<path d="M0 -8 C3 -4 3.4 0 2 1.6 C1 2.4 -1 2.4 -2 1.6 C-3.4 0 -3 -4 0 -8Z" fill="#fff0b0"/></g>';
    }
  };

  /* -------------------------------------------------------- playing one */

  var SVGNS = "http://www.w3.org/2000/svg";
  var live = [];   /* what's playing now, oldest first */

  function reduced() {
    return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function stop(el) {
    var st = el && el._rx;
    if (!st) return;
    clearTimeout(st.timer);
    root.cancelAnimationFrame(st.raf);
    if (st.show) st.show.stop();
    st.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    undress(st, el);
    if (st.held) hold(el, false);
    if (st.shook) st.shook.classList.remove(st.shake);
    live = live.filter(function (x) { return x !== st; });
  }
  function stopAll() { live.slice().forEach(function (st) { stop(st.el); }); }

  function dress(st, el) {
    st.el = el;
    el._rx = st;
    el.classList.add.apply(el.classList, st.cls);
    st.gone = st.r.part ? el.querySelector("." + st.r.part) : el.querySelector("svg");
  }
  function undress(st, el) {
    el.classList.remove.apply(el.classList, st.cls);
    if (st.gone) st.gone.style.visibility = "";
    el._rx = null;
  }

  /* Fire comes from where the mouth is drawn, so a creature that's been
     looking about (rig.js) brings its head back there first, and goes on
     looking about afterward. Each way it eases, from wherever it is. */
  function hold(el, on) {
    Array.prototype.forEach.call(el.querySelectorAll(".m-neck"), function (n) {
      if (!n.animate) return;
      var was = n._held;
      n._held = on ? n.animate([{ transform: "none", offset: 1 }], { duration: 240, easing: "ease-out", fill: "forwards" }) : null;
      if (!on) n.animate([{ transform: "none", offset: 0 }], { duration: 500, easing: "ease-in-out" });
      if (was) was.cancel();
    });
  }
  /* A copy of a drawing, caught in the same pose: every part of it as far
     through its movement as the one it was copied from. */
  function inStep(from, to) {
    var a = from.querySelectorAll(".m"), b = to.querySelectorAll(".m");
    for (var i = 0; i < a.length && i < b.length; i++) {
      var x = a[i].getAnimations && a[i].getAnimations()[0], y = x && b[i].getAnimations()[0];
      if (y && x.animationName === y.animationName) y.currentTime = x.currentTime;
    }
  }

  /* Where the drawing is on the screen right now. */
  function look(st) {
    var b = st.el.getBoundingClientRect();
    st.x = b.left; st.y = b.top;
    st.k = b.width / st.art.w || 1;
  }

  /* The shelf was drawn again under a reaction (a cover turned up, say):
     carry on with the new copy of the creature. False if it's gone, or
     something has opened over it. */
  function still(st) {
    var on = st.id && SV.decorate && SV.decorate.on;
    if (on) return false;
    if (!st.el.isConnected) {
      var c = document.getElementById("case");
      var el = st.id && c && SV.shelf && SV.shelf.decorFor(c, st.id);
      if (!el || el._rx) return false;
      var hid = st.gone && st.gone.style.visibility;
      st.el._rx = null;
      dress(st, el);
      if (st.held) hold(el, true);
      if (st.gone && hid) st.gone.style.visibility = hid;
    }
    if (st.id) {
      var sheet = document.getElementById("sheet");
      if (sheet && !sheet.hidden && sheet.classList.contains("open")) return false;
    }
    return true;
  }

  /* Keep everything over the creature, wherever it's scrolled to. */
  function follow(st) {
    var x = st.x, y = st.y, k = st.k;
    look(st);
    if (st.placed && x === st.x && y === st.y && k === st.k) return;
    st.placed = true;
    var r = st.r, size = (r.size || 1) * st.k;
    if (st.pin) {
      st.pin.setAttribute("transform", "translate(" + (st.x + r.at[0] * st.k).toFixed(2) + " " + (st.y + r.at[1] * st.k).toFixed(2) + ") scale(" +
        ((r.dir || 1) * size).toFixed(3) + " " + size.toFixed(3) + ") rotate(" + (r.angle || 0) + ")");
    }
    if (st.actor) {
      st.actor.style.left = st.x + "px"; st.actor.style.top = st.y + "px";
      st.actor.style.width = st.art.w * st.k + "px"; st.actor.style.height = st.art.h * st.k + "px";
    }
    if (st.bubble) {
      var W = document.documentElement.clientWidth, bw = st.bubble.offsetWidth, bh = st.bubble.offsetHeight;
      var hx = st.x + (r.head ? r.head[0] : st.art.w / 2) * st.k, hy = st.y + (r.head ? r.head[1] : 0) * st.k;
      var left = Math.max(6, Math.min(hx - bw / 2, W - bw - 6));
      st.bubble.style.left = left + "px";
      st.bubble.style.top = hy - bh - 8 + "px";
      st.bubble.style.setProperty("--tail", Math.max(12, Math.min(bw - 12, hx - left)) + "px");
    }
  }

  function div(cls) { var n = document.createElement("div"); n.className = cls; return n; }

  /* Play kind's reaction on el (a decoration on the shelf, or the drawing
     on an item's page). Returns false if kind has none. */
  function play(el, kind) {
    var r = has(kind) && R[kind], art = SV.decor.get(kind);
    if (!r || !art || !el || !el.isConnected) return false;
    stop(el);
    void el.offsetWidth;   /* so a second tap starts the animation over */

    var calm = reduced(), big = !calm && r.big && SV.spectacle && SV.spectacle.has(r.big) ? SV.spectacle.EFFECTS[r.big] : null;
    var st = { r: r, art: art, id: el.dataset.decor || "", nodes: [], cls: ["rx-on"], timer: 0, raf: 0, big: !!big };
    if (!calm && r.move) st.cls.push("rx-m-" + r.move);
    dress(st, el);
    look(st);
    live.push(st);
    if (!calm && !(big && big.actor)) { st.held = true; hold(el, true); }

    if (big || !calm && r.fx) {
      var stage = div("rx-stage");
      stage.setAttribute("aria-hidden", "true");
      document.body.appendChild(stage);
      st.nodes.push(stage);

      if (r.fx && !calm) {
        var svg = document.createElementNS(SVGNS, "svg");
        svg.setAttribute("class", "rx");
        svg.innerHTML = "<g>" + FX[r.fx](r) + "</g>";
        st.pin = svg.firstChild;
        stage.appendChild(svg);
      }
      if (big) {
        /* Two at once is a party; three is a slow phone. */
        var others = live.filter(function (x) { return x.big && x !== st; });
        if (others.length > 1) stop(others[0].el);
        if (big.actor) {
          st.actor = div("rx-actor");
          var pic = el.querySelector("svg").cloneNode(true), only = r.part && pic.querySelector("." + r.part);
          if (only) { while (pic.firstChild) pic.removeChild(pic.firstChild); pic.appendChild(only); }
          st.actor.appendChild(pic);
          stage.appendChild(st.actor);
          if (st.gone) inStep(st.gone, only || pic);
          if (st.gone) st.gone.style.visibility = "hidden";
        }
        var spot = function (p) { return function () { return [st.x + p[0] * st.k, st.y + p[1] * st.k]; }; };
        st.show = SV.spectacle.play(r.big, stage, {
          at: spot(r.at), at2: spot(r.at2 || r.at), dir: r.dir || 1, k: st.k, actor: st.actor, r: r,
          box: function () { return { x: st.x, y: st.y, w: art.w * st.k, h: art.h * st.k }; },
          frame: big.away ? function (t) {
            if (st.gone) st.gone.style.visibility = t > big.away[0] && t < big.away[1] ? "hidden" : "";
          } : null,
          done: function () { stop(st.el); }
        });
      }
    }

    if (!calm && r.rattle) {
      st.shook = el.closest("#case") || el.closest(".it-stage");
      st.shake = "rx-" + r.rattle;
      if (st.shook) { st.shook.classList.remove(st.shake); void st.shook.offsetWidth; st.shook.classList.add(st.shake); }
    }

    var words = r.say || (calm ? cap(r.does) + "!" : "");
    if (words) {
      st.bubble = div("rx-say");
      st.bubble.setAttribute("role", "status");
      st.bubble.textContent = words;
      document.body.appendChild(st.bubble);
      st.nodes.push(st.bubble);
    }

    follow(st);
    (function tick() {
      st.raf = root.requestAnimationFrame(function () {
        if (!still(st)) { stop(st.el); return; }
        follow(st);
        tick();
      });
    })();

    /* A big one ends itself (done, above); this is in case it never gets
       the frames to, as in the background. */
    st.timer = setTimeout(function () { stop(st.el); }, big ? big.dur * 2 + 1500 : r.dur || 1800);
    return true;
  }

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

  SV.react = { has: has, does: does, play: play, stop: stop, stopAll: stopAll, TABLE: R, FX: FX };
})(typeof window !== "undefined" ? window : globalThis);
