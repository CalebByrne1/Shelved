/* ==========================================================================
   spectacle.js — the reactions that take over the whole screen: fire from
   edge to edge, a wave that fills it, the lights going out.

   Each one is drawn on a canvas as big as the screen (react.js lays it over
   everything, and takes it away again), so nothing can cut it off but the
   edge of the phone. An effect is

     name: { dur: ms, res: 1|2, make: function (v) { … return draw; } }

   make() sets it up; draw(t, dt) paints one frame, t running 0 → 1 over
   dur and dt in seconds. v is what it has to work with:

     c, W, H     the canvas's 2D context, and the screen's size in px
     at()        where it starts (the dragon's mouth), wherever that is now
     at2()       a second start, for a dragon with two heads
     dir, k      1 facing right or -1; px on screen per px of the drawing
     box()       the decoration on screen: { x, y, w, h }
     actor       a copy of the drawing to move about, if it asked for one
     r           the reaction itself (react.js), for its colors

   Soft things (fire, steam, light) are glow() pictures drawn small and
   stretched, which is far cheaper than a gradient each. res 1 is plenty
   for those; anything with an outline wants 2.

   No effect flashes the whole screen brightly, or more than three times a
   second: some people can't safely look at that.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var TAU = Math.PI * 2;

  /* hottest first */
  var PAL = {
    fire: ["#fff3cf", "#ffc850", "#ff7a1c", "#b3260a"],
    shadow: ["#f2e2ff", "#b27cff", "#6a2ad8", "#26085c"],
    frost: ["#ffffff", "#d4f1ff", "#7cc4ff", "#2a62b4"],
    soul: ["#f0fff8", "#9affd8", "#2fd098", "#0a5a48"]
  };

  /* ------------------------------------------------------------- tools */

  function rand(a, b) { return a + Math.random() * (b - a); }
  function any(list) { return list[Math.floor(Math.random() * list.length)]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  /* 0 → 1 → 1 → 0: up by a, down from b. */
  function swell(t, a, b) { return t < a ? ease(t / a) : t > b ? 1 - ease((t - b) / (1 - b)) : 1; }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }

  var glows = {};
  function glow(hex) {
    if (glows[hex]) return glows[hex];
    var s = document.createElement("canvas"), c = s.getContext("2d");
    s.width = s.height = 64;
    var g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgba(hex, 1)); g.addColorStop(0.35, rgba(hex, 0.62)); g.addColorStop(0.7, rgba(hex, 0.16)); g.addColorStop(1, rgba(hex, 0));
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    return (glows[hex] = s);
  }
  function soft(c, hex, x, y, r, a) {
    if (a <= 0.004 || r <= 0) return;
    c.globalAlpha = a > 1 ? 1 : a;
    c.drawImage(glow(hex), x - r, y - r, r * 2, r * 2);
  }
  /* The same, but billowy: flames and smoke, in a few shapes each. */
  var lumps = {};
  function lump(hex, i) {
    var key = hex + i;
    if (lumps[key]) return lumps[key];
    var s = document.createElement("canvas"), c = s.getContext("2d");
    s.width = s.height = 96;
    for (var n = 0; n < 15; n++) {
      var a = rand(0, TAU), d = rand(0, 25) , r = rand(9, 21);
      c.globalAlpha = rand(0.24, 0.6);
      c.drawImage(glow(hex), 48 + Math.cos(a) * d - r, 48 + Math.sin(a) * d - r, r * 2, r * 2);
    }
    return (lumps[key] = s);
  }
  function billow(c, hex, p, r, a) {
    if (a <= 0.004 || r <= 0) return;
    r *= 1.25;
    c.globalAlpha = a > 1 ? 1 : a;
    c.save(); c.translate(p.x, p.y); c.rotate(p.w + p.age * p.spin);
    c.drawImage(lump(hex, p.i), -r, -r, r * 2, r * 2);
    c.restore();
  }
  function light(c) { c.globalCompositeOperation = "lighter"; }
  function plain(c) { c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; }
  /* The whole screen, tinted. */
  function wash(v, hex, a) {
    if (a <= 0.004) return;
    v.c.globalAlpha = a; v.c.fillStyle = hex; v.c.fillRect(0, 0, v.W, v.H);
  }
  /* Run every item; drop the ones whose step says false. */
  function each(list, step) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (step(list[i], i) !== false) list[n++] = list[i];
    list.length = n;
  }
  /* How many to make this frame, at so many a second. */
  function meter() {
    var owed = 0;
    return function (rate, dt) { owed += rate * dt; var n = Math.floor(owed); owed -= n; return n; };
  }
  function many(n, fn) { var a = []; for (var i = 0; i < n; i++) a.push(fn(i)); return a; }
  function shape(c, x, y, rot, sx, sy, fn) { c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); fn(); c.restore(); }
  function p2(d) { return new Path2D(d); }
  function fill(c, path, color) { c.fillStyle = color; c.fill(path); }
  function reach(v) { return Math.hypot(v.W, v.H); }

  /* How strong each shade is. The two hot ones add up, as light does; the
     body of the flame is painted, or it would all burn out to white. */
  var HEAT = [0.2, 0.24, 0.62, 0.55];

  /* Fire, or anything that burns: soft puffs that swell, cool through the
     palette and lift. They come back off the sides and the floor, so a
     flame that hits the edge of the screen rolls along it. */
  function blaze(v, pal, max) {
    var list = [], c = v.c;
    return {
      list: list,
      add: function (x, y, a, speed, size, life, lift) {
        if (list.length >= (max || 420)) return;
        list.push({ x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, s: size, age: 0, life: life, lift: lift == null ? 260 : lift, w: rand(0, TAU), spin: rand(-2.4, 2.4), i: Math.floor(rand(0, 4)) });
      },
      step: function (dt, dim) {
        var hot = [];
        each(list, function (p) {
          p.age += dt;
          var u = p.age / p.life;
          if (u >= 1) return false;
          var drag = 1 - 1.5 * dt;
          p.vx = p.vx * drag + Math.sin(p.age * 9 + p.w) * 160 * dt; p.vy = p.vy * drag - p.lift * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x > v.W && p.vx > 0 || p.x < 0 && p.vx < 0) { p.vx *= -0.55; p.vy -= rand(40, 260); }
          if (p.y > v.H && p.vy > 0) { p.vy *= -0.5; p.vx *= 1.1; }
          var r = p.s * (0.25 + 0.95 * Math.sqrt(u)), h = u < 0.09 ? 0 : u < 0.27 ? 1 : u < 0.66 ? 2 : 3;
          var a = Math.min(1, u * 9) * Math.pow(1 - u, 0.7) * HEAT[h] * (dim || 1);
          if (h < 2) hot.push(p, r, a, pal[h]); else billow(c, pal[h], p, r, a);
        });
        light(c);
        for (var i = 0; i < hot.length; i += 4) billow(c, hot[i + 3], hot[i], hot[i + 1], hot[i + 2]);
        plain(c);
      }
    };
  }

  /* Sparks that drift up and wink out. */
  function embers(v, colors, n, from) {
    var list = many(n, function () { return { x: rand(0, v.W), y: rand(v.H * 0.3, v.H * 1.1), vy: rand(60, 220), r: rand(1.4, 3.6), w: rand(0, TAU), t0: from + rand(0, 0.3), col: any(colors) }; });
    return function (t, dt) {
      light(v.c);
      list.forEach(function (p) {
        if (t < p.t0) return;
        p.y -= p.vy * dt; p.x += Math.sin(t * 14 + p.w) * 26 * dt;
        var a = (1 - ease((t - p.t0) / (1 - p.t0))) * (0.65 + 0.35 * Math.sin(t * 60 + p.w));
        soft(v.c, p.col, p.x, p.y, p.r * 3, a);
        v.c.globalAlpha = Math.max(0, a); v.c.fillStyle = "#fff6dc"; v.c.fillRect(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.7, p.r * 0.7);
      });
      plain(v.c);
    };
  }

  /* A lightning bolt from one point to another, with a few forks. */
  function bolt(x0, y0, x1, y1, wild, forks) {
    var pts = [[x0, y0], [x1, y1]], amp = Math.hypot(x1 - x0, y1 - y0) * wild;
    for (var n = 0; n < 6; n++) {
      var next = [pts[0]];
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, o = rand(-amp, amp);
        next.push([(a[0] + b[0]) / 2 - dy / l * o, (a[1] + b[1]) / 2 + dx / l * o], b);
      }
      pts = next; amp *= 0.54;
    }
    var out = [{ pts: pts, w: 1 }];
    for (var k = 0; k < (forks || 0); k++) {
      var s = pts[Math.floor(rand(0.15, 0.75) * pts.length)], L = rand(0.18, 0.4) * Math.hypot(x1 - x0, y1 - y0), g = Math.atan2(y1 - y0, x1 - x0) + rand(-0.9, 0.9);
      out.push({ pts: bolt(s[0], s[1], s[0] + Math.cos(g) * L, s[1] + Math.sin(g) * L, wild, 0)[0].pts, w: 0.45 });
    }
    return out;
  }
  function strike(c, b, hue, a, w) {
    c.lineJoin = c.lineCap = "round";
    b.forEach(function (s) {
      c.beginPath();
      s.pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); });
      c.globalAlpha = a * 0.22; c.strokeStyle = hue; c.lineWidth = w * 5 * s.w; c.stroke();
      c.globalAlpha = a * 0.6; c.lineWidth = w * 2.2 * s.w; c.stroke();
      c.globalAlpha = a; c.strokeStyle = "#fff"; c.lineWidth = Math.max(0.8, w * 0.8 * s.w); c.stroke();
    });
    c.globalAlpha = 1;
  }

  function puffs(v, color, max) {
    var list = [];
    return {
      add: function (x, y, vx, vy, s, life, a) { if (list.length < (max || 160)) list.push({ x: x, y: y, vx: vx, vy: vy, s: s, life: life, age: 0, a: a || 0.5, w: rand(0, TAU), spin: rand(-0.7, 0.7), i: Math.floor(rand(0, 4)) }); },
      step: function (dt) {
        plain(v.c);
        each(list, function (p) {
          p.age += dt; var u = p.age / p.life; if (u >= 1) return false;
          p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 1.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          billow(v.c, color, p, p.s * (0.4 + 1.1 * Math.sqrt(u)), Math.min(1, u * 6) * (1 - u) * p.a * 1.5);
        });
        plain(v.c);
      }
    };
  }

  /* A smooth path through points, looked up by distance along it. */
  function track(pts) {
    var out = [], len = 0;
    function g(i) { return pts[clamp(i, 0, pts.length - 1)]; }
    for (var i = 0; i < pts.length - 1; i++) {
      for (var k = 0; k < 40; k++) {
        var t = k / 40, a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2), p = [];
        for (var j = 0; j < 2; j++) p.push(0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t));
        if (out.length) len += Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]);
        out.push([p[0], p[1], len]);
      }
    }
    return {
      length: len,
      at: function (s) {
        s = clamp(s, 0, len);
        var lo = 0, hi = out.length - 1;
        while (lo < hi - 1) { var m = lo + hi >> 1; if (out[m][2] <= s) lo = m; else hi = m; }
        var a = out[lo], b = out[hi], u = (s - a[2]) / (b[2] - a[2] || 1);
        return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      }
    };
  }

  var BUTTERFLY = null, CROW = null, HEART = "M0 6 C-9 -1 -11 -7 -6 -10 C-3 -11.6 -.8 -9.6 0 -7.4 C.8 -9.6 3 -11.6 6 -10 C11 -7 9 -1 0 6Z";

  /* ----------------------------------------------------------- effects */

  var E = {

    /* Breath that sweeps from the floor to the ceiling, hits the walls and
       rolls back, until the whole screen's alight. With r.front it comes
       straight out at you instead. */
    inferno: { dur: 3000, res: 1, make: function (v) {
      var pal = PAL.fire, b = blaze(v, pal, 460), n1 = meter(), n2 = meter(), em = embers(v, ["#ffb347", "#ff7a1c", "#ffd98a"], 60, 0.5), far = reach(v);
      return function (t, dt) {
        var o = v.at(), i;
        light(v.c);
        soft(v.c, "#ff6a1c", o[0], o[1], far * 0.9, 0.5 * swell(t, 0.12, 0.55));
        plain(v.c);
        if (t < 0.56) {
          for (i = n1(230, dt); i > 0; i--) {
            if (v.r.front) b.add(o[0], o[1], rand(0, TAU), rand(200, far * 1.5), rand(60, far * 0.3), rand(0.5, 0.95), 60);
            else {
              var aim = 0.55 - 1.75 * ease(t / 0.5) + rand(-0.16, 0.16);
              b.add(o[0], o[1], v.dir > 0 ? aim : Math.PI - aim, rand(0.75, 1.5) * far * 1.5, rand(40, far * 0.19), rand(0.6, 1.15));
            }
          }
        }
        /* and it catches along the floor */
        if (t > 0.14 && t < 0.64) for (i = n2(210, dt); i > 0; i--) b.add(rand(-0.05, 1.05) * v.W, v.H + 30, -Math.PI / 2 + rand(-0.3, 0.3), rand(0.5, 2.3) * v.H, rand(70, far * 0.17), rand(0.7, 1.25), 200);
        b.step(dt);
        em(t, dt);
      };
    } },

    /* The dark comes up through the floor and burns. */
    shadowfire: { dur: 3200, res: 1, make: function (v) {
      var b = blaze(v, PAL.shadow, 440), n1 = meter(), n2 = meter(), em = embers(v, ["#c08cff", "#8a4cff", "#f0dcff"], 46, 0.35), far = reach(v);
      return function (t, dt) {
        var o = v.at(), i, on = swell(t, 0.14, 0.62);
        plain(v.c); wash(v, "#07020f", 0.62 * on); plain(v.c);
        if (t < 0.2) for (i = n1(170, dt); i > 0; i--) b.add(o[0], o[1], (v.dir > 0 ? 0.9 : Math.PI - 0.9) + rand(-0.2, 0.2), rand(500, 1000), rand(24, 70), rand(0.4, 0.8));
        if (t > 0.1 && t < 0.62) {
          for (i = n2(210, dt); i > 0; i--) {
            var x = rand(-0.05, 1.05), tall = 0.55 + 0.45 * Math.sin(x * 9 + t * 13);
            b.add(x * v.W, v.H + 30, -Math.PI / 2 + rand(-0.14, 0.14), tall * v.H * rand(0.8, 2.3), rand(50, far * 0.14), rand(0.7, 1.25), 320);
          }
        }
        b.step(dt, 1.15); em(t, dt);
      };
    } },

    /* A volley, each one bursting somewhere else. */
    fireballs: { dur: 3200, res: 1, make: function (v) {
      var b = blaze(v, PAL.fire, 460), balls = [], rings = [], spots = [[0.8, 0.22], [0.2, 0.3], [0.62, 0.55], [0.12, 0.7], [0.88, 0.76], [0.45, 0.14]], sent = 0;
      return function (t, dt) {
        var o = v.at(), i, c = v.c;
        while (sent < spots.length && t > 0.03 + sent * 0.075) {
          var s = spots[sent++];
          balls.push({ x0: o[0], y0: o[1], x1: s[0] * v.W, y1: s[1] * v.H, u: 0, arc: rand(60, 170) });
        }
        each(balls, function (p) {
          p.u += dt / 0.72;
          var u = Math.min(1, p.u), x = p.x0 + (p.x1 - p.x0) * u, y = p.y0 + (p.y1 - p.y0) * u - Math.sin(u * Math.PI) * p.arc;
          for (i = 0; i < 2; i++) b.add(x + rand(-4, 4), y + rand(-4, 4), rand(0, TAU), rand(10, 60), rand(16, 34), rand(0.25, 0.5), 60);
          light(c); soft(c, "#ff8a24", x, y, 40, 0.8); soft(c, "#fff3cf", x, y, 17, 1); plain(c);
          if (p.u < 1) return true;
          for (i = 0; i < 46; i++) b.add(x, y, rand(0, TAU), rand(60, 620), rand(30, 92), rand(0.4, 0.95), 120);
          rings.push({ x: x, y: y, u: 0 });
          return false;
        });
        b.step(dt);
        light(c);
        each(rings, function (r) {
          r.u += dt / 0.5; if (r.u >= 1) return false;
          c.globalAlpha = (1 - r.u) * 0.7; c.strokeStyle = "#ffd98a"; c.lineWidth = 5 * (1 - r.u) + 1; c.beginPath(); c.arc(r.x, r.y, 20 + 150 * Math.sqrt(r.u), 0, TAU); c.stroke();
        });
        plain(c);
      };
    } },

    /* A twister of green flame walks the width of the screen. */
    vortex: { dur: 3400, res: 1, make: function (v) {
      var c = v.c, cols = ["#b4f5a0", "#4fdc96", "#22b48a", "#128a70"];
      var bits = many(300, function () { return { h: Math.random(), a: rand(0, TAU), w: rand(5, 11), s: rand(16, 42), col: any(cols), o: rand(0.7, 1.2), age: 0, spin: 1, i: Math.floor(rand(0, 4)) }; });
      var leaves = many(34, function () { return { h: Math.random(), a: rand(0, TAU), w: rand(4, 8), o: rand(1.1, 2), s: rand(4, 9), col: any(["#c98a4a", "#5fc4a4", "#e8c06a"]) }; });
      return function (t, dt) {
        var o = v.at(), on = swell(t, 0.16, 0.8), go = ease((t - 0.1) / 0.8);
        var side = o[0] < v.W / 2 ? 1 : -1;
        var cx = o[0] + (side > 0 ? v.W * 0.92 - o[0] : v.W * 0.08 - o[0]) * Math.sin(go * Math.PI * 1.5) * (go > 0.67 ? 1 : 1);
        if (go > 0.667) cx = (side > 0 ? v.W * 0.08 : v.W * 0.92) + ((o[0]) - (side > 0 ? v.W * 0.08 : v.W * 0.92)) * ease((go - 0.667) / 0.333);
        else if (go > 0.333) cx = (side > 0 ? v.W * 0.92 : v.W * 0.08) + (side > 0 ? -0.84 : 0.84) * v.W * ease((go - 0.333) / 0.334);
        else cx = o[0] + ((side > 0 ? v.W * 0.92 : v.W * 0.08) - o[0]) * ease(go / 0.333);
        function where(p, dt2) {
          p.a += p.w * dt2; p.h = (p.h + dt2 * 0.22) % 1;
          var R = (16 + Math.pow(p.h, 1.35) * v.W * 0.44) * p.o * on;
          return { x: cx + Math.sin(p.h * 5 + t * 16) * 26 * p.h + Math.cos(p.a) * R, y: v.H * (1.02 - p.h * 1.08) + Math.sin(p.a) * R * 0.2, z: Math.sin(p.a) };
        }
        light(c); soft(c, "#1fa080", cx, v.H * 0.5, v.H * 0.62, 0.32 * on);
        bits.forEach(function (p) { var q = where(p, dt); q.age = p.a; q.spin = 0.3; q.w = p.o * 9; q.i = p.i; billow(c, p.col, q, p.s * (0.8 + 1.7 * p.h) * (1.1 + q.z * 0.3), on * (0.1 + 0.17 * p.h) * (1 + 0.8 * q.z)); });
        plain(c);
        leaves.forEach(function (p) {
          var q = where(p, dt);
          shape(c, q.x, q.y, p.a * 1.7, p.s, p.s * Math.cos(p.a * 2.3), function () { c.globalAlpha = on; c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, 1, 0.45, 0, 0, TAU); c.fill(); });
        });
        plain(c);
      };
    } },

    /* Snow, sideways. */
    blizzard: { dur: 3200, res: 1, make: function (v) {
      var c = v.c, b = blaze(v, PAL.frost, 260), n = meter(), fog = puffs(v, "#dff2ff", 120), nf = meter();
      var snow = many(300, function () { return { x: rand(-0.2, 1.2) * v.W, y: rand(-0.1, 1) * v.H, z: rand(0.35, 1.4), w: rand(0, TAU) }; });
      return function (t, dt) {
        var o = v.at(), on = swell(t, 0.2, 0.68), i;
        wash(v, "#7fb8e8", 0.24 * on); plain(c);
        if (t < 0.4) for (i = n(170, dt); i > 0; i--) b.add(o[0], o[1], (v.dir > 0 ? 0 : Math.PI) + rand(-0.4, 0.4), rand(500, 1500), rand(26, 90), rand(0.4, 0.8), 40);
        b.step(dt, 0.9);
        if (t < 0.72) for (i = nf(34, dt); i > 0; i--) fog.add(v.dir > 0 ? -60 : v.W + 60, rand(0, v.H), v.dir * rand(600, 1300), rand(-60, 60), rand(120, 260), rand(0.8, 1.5), 0.42);
        fog.step(dt);
        c.fillStyle = c.strokeStyle = "#fff"; c.lineCap = "round";
        snow.forEach(function (p) {
          var vx = v.dir * (420 + 720 * p.z) * (0.4 + on), vy = 90 + 110 * p.z + Math.sin(t * 20 + p.w) * 120;
          p.x += vx * dt; p.y += vy * dt;
          if (p.x > v.W * 1.1) p.x -= v.W * 1.2; if (p.x < -v.W * 0.1) p.x += v.W * 1.2; if (p.y > v.H * 1.04) p.y -= v.H * 1.1;
          c.globalAlpha = on * Math.min(1, 0.45 + 0.4 * p.z); c.lineWidth = 2.6 * p.z;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - vx * 0.014, p.y - vy * 0.014); c.stroke();
        });
        plain(c);
      };
    } },

    /* Ice ferns grow in from the edges, hold, then shatter. */
    freeze: { dur: 3800, res: 2, make: function (v) {
      var c = v.c, segs = [], far = Math.min(v.W, v.H), b = blaze(v, PAL.frost, 160), n = meter();
      function grow(x, y, a, len, deep, t0) {
        var steps = Math.max(3, Math.round(len / (deep ? 7 : 10))), l = len / steps, bend = deep ? rand(-0.03, 0.03) : rand(0.02, 0.07) * any([-1, 1]);
        for (var i = 0; i < steps; i++) {
          var x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, at = t0 + i * 0.011;
          segs.push([x, y, x2, y2, at, deep === 0 ? 2.6 * (1 - i / steps) + 0.7 : deep === 1 ? 1.7 * (1 - i / steps) + 0.4 : 0.8]);
          /* fronds shorten toward the tip, like a fern's */
          var q = len * (deep ? 0.3 : 0.36) * Math.pow(1 - i / steps, 0.8) * rand(0.75, 1.15);
          if (deep < 2 && i > 0 && q > 4) { grow(x2, y2, a + rand(0.7, 0.95), q, deep + 1, at + 0.01); grow(x2, y2, a - rand(0.7, 0.95), q, deep + 1, at + 0.01); }
          x = x2; y = y2; a += bend;
        }
      }
      var cx = v.W / 2, cy = v.H / 2, N = 22;
      for (var i = 0; i < N; i++) {
        var p = (i + rand(0.1, 0.9)) / N * (2 * v.W + 2 * v.H), x, y;
        if (p < v.W) { x = p; y = 0; } else if (p < v.W + v.H) { x = v.W; y = p - v.W; } else if (p < 2 * v.W + v.H) { x = p - v.W - v.H; y = v.H; } else { x = 0; y = p - 2 * v.W - v.H; }
        grow(x, y, Math.atan2(cy - y, cx - x) + rand(-0.7, 0.7), far * rand(0.3, 0.62), 0, rand(0.05, 0.16));
      }
      segs.sort(function (a, b) { return a[4] - b[4]; });
      /* drawn once, onto a sheet of its own */
      var ice = document.createElement("canvas"), k = 1.5, ic = ice.getContext("2d"), done = 0;
      ice.width = v.W * k; ice.height = v.H * k; ic.scale(k, k); ic.strokeStyle = "#f4fcff"; ic.lineCap = "round";
      var shards = many(70, function () { return { x: rand(0, v.W), y: rand(-0.1, 0.9) * v.H, vy: rand(-160, 60), vx: rand(-90, 90), a: rand(0, TAU), w: rand(-7, 7), s: rand(8, 34) }; });
      var frame = c.createRadialGradient(cx, cy, far * 0.28, cx, cy, reach(v) * 0.56);
      frame.addColorStop(0, "rgba(190,232,255,0.05)"); frame.addColorStop(0.6, "rgba(190,232,255,.34)"); frame.addColorStop(1, "rgba(236,249,255,.86)");
      return function (t, dt) {
        var o = v.at(), hold = 0.7, i;
        while (done < segs.length && segs[done][4] < t) { var s = segs[done++]; ic.lineWidth = s[5]; ic.beginPath(); ic.moveTo(s[0], s[1]); ic.lineTo(s[2], s[3]); ic.stroke(); }
        var gone = clamp((t - hold) / 0.1, 0, 1);
        c.globalAlpha = ease(t / 0.4) * (1 - gone); c.fillStyle = frame; c.fillRect(0, 0, v.W, v.H);
        c.globalAlpha = 0.95 * (1 - gone); c.drawImage(ice, 0, 0, v.W, v.H); plain(c);
        if (t < 0.24) for (i = n(200, dt); i > 0; i--) b.add(o[0], o[1], (v.dir > 0 ? 0 : Math.PI) + rand(-0.6, 0.5), rand(300, 1100), rand(16, 60), rand(0.35, 0.7), 20);
        b.step(dt);
        if (t > hold) {
          var a = 1 - ease((t - hold) / (1 - hold));
          shards.forEach(function (q) {
            q.vy += 1500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.w * dt;
            shape(c, q.x, q.y, q.a, q.s, q.s, function () { c.globalAlpha = a * 0.8; c.fillStyle = "#d8f3ff"; c.beginPath(); c.moveTo(0, -0.7); c.lineTo(0.5, 0.4); c.lineTo(-0.45, 0.5); c.closePath(); c.fill(); c.globalAlpha = a; c.strokeStyle = "#fff"; c.lineWidth = 1.4 / q.s; c.stroke(); });
          });
          plain(c);
        }
      };
    } },

    /* The sky goes dark, it rains, and lightning comes down all over. */
    storm: { dur: 3400, res: 2, make: function (v) {
      var c = v.c, live = [], hits = [[0.07, 0.5, 0], [0.26, 0.16, 0.9], [0.4, 0.84, 0.72], [0.55, 0.42, 1], [0.68, 0.72, 0.95]], next = 0;
      var rain = many(150, function () { return { x: rand(-0.1, 1.2) * v.W, y: rand(0, 1) * v.H, z: rand(0.5, 1.2) }; });
      return function (t, dt) {
        var o = v.at(), on = swell(t, 0.12, 0.76);
        wash(v, "#060a1c", 0.66 * on); plain(c);
        if (next < hits.length && t > hits[next][0]) {
          var h = hits[next];
          live.push(next === 0 ? { b: bolt(o[0], o[1], h[1] * v.W, -20, 0.1, 5), age: 0 }
            : { b: bolt(rand(0.2, 0.8) * v.W, -20, h[1] * v.W, h[2] * v.H, 0.11, 6), age: 0, x: h[1] * v.W, y: h[2] * v.H });
          next++;
        }
        c.strokeStyle = "#a8c8ff"; c.lineWidth = 1.2; c.globalAlpha = 0.34 * on; c.beginPath();
        rain.forEach(function (p) { p.y += 1300 * p.z * dt; p.x -= 210 * p.z * dt; if (p.y > v.H) { p.y = -30; p.x = rand(-0.1, 1.2) * v.W; } c.moveTo(p.x, p.y); c.lineTo(p.x + 5 * p.z, p.y - 30 * p.z); });
        c.stroke();
        light(c);
        each(live, function (s) {
          s.age += dt; var a = 1 - s.age / 0.5; if (a <= 0) return false;
          /* a soft glow in the clouds, not a flash */
          soft(c, "#5a86ff", s.b[0].pts[0][0], 0, v.W * 0.8, 0.34 * a);
          strike(c, s.b, "#7fb0ff", s.age < 0.07 ? 1 : a * a, 3.4);
          if (s.y) soft(c, "#dfeaff", s.x, s.y, 90, a * a * 0.8);
        });
        plain(c);
      };
    } },

    /* A roar you can see. */
    roar: { dur: 2400, res: 2, make: function (v) {
      var c = v.c, far = reach(v), dust = puffs(v, "#cdb99a", 90), n = meter();
      var grit = many(90, function () { return { x: rand(0, v.W), y: rand(-0.5, 0.05) * v.H, vy: rand(0, 90), s: rand(1.5, 5), t0: rand(0.05, 0.45), col: any(["#cbb894", "#8d7b60", "#e8dcc0"]) }; });
      var rays = many(46, function (i) { return { a: i / 46 * TAU + rand(-0.05, 0.05), r: rand(0.1, 0.5), l: rand(0.08, 0.24), t: rand(0, 0.25) }; });
      return function (t, dt) {
        var o = v.at(), i;
        for (i = 0; i < 6; i++) {
          var u = (t - i * 0.075) / 0.5; if (u <= 0 || u >= 1) continue;
          var r = 14 + far * u;
          c.globalAlpha = (1 - u) * 0.55; c.strokeStyle = i % 2 ? "#bfe6ff" : "#fff"; c.lineWidth = 3 + 26 * u * (1 - u) * 2; c.beginPath(); c.arc(o[0], o[1], r, 0, TAU); c.stroke();
          c.globalAlpha = (1 - u) * 0.14; c.lineWidth = 60 * u + 10; c.beginPath(); c.arc(o[0], o[1], r * 0.94, 0, TAU); c.stroke();
        }
        c.strokeStyle = "#fff"; c.lineCap = "round";
        rays.forEach(function (q) {
          var u = ((t * 1.9 + q.t) % 0.6) / 0.6, a = swell(t, 0.08, 0.5); if (t > 0.72) return;
          var r0 = (q.r + u * 0.9) * far * 0.8, r1 = r0 + q.l * far * 0.5;
          c.globalAlpha = a * (1 - u) * 0.4; c.lineWidth = 2; c.beginPath(); c.moveTo(o[0] + Math.cos(q.a) * r0, o[1] + Math.sin(q.a) * r0); c.lineTo(o[0] + Math.cos(q.a) * r1, o[1] + Math.sin(q.a) * r1); c.stroke();
        });
        plain(c);
        if (t < 0.5) for (i = n(46, dt); i > 0; i--) dust.add(rand(0, v.W), rand(-30, 10), rand(-40, 40), rand(120, 520), rand(30, 90), rand(0.7, 1.2), 0.4);
        dust.step(dt);
        grit.forEach(function (g) { if (t < g.t0) return; g.vy += 1100 * dt; g.y += g.vy * dt; c.globalAlpha = 1 - ease((t - 0.7) / 0.3); c.fillStyle = g.col; c.fillRect(g.x, g.y, g.s, g.s); });
        plain(c);
      };
    } },

    /* Two stomps, and everything loose jumps. */
    stomp: { dur: 2600, res: 2, make: function (v) {
      var c = v.c, dust = puffs(v, "#d2b98f", 150), rocks = [], waves = [], hit = 0;
      return function (t, dt) {
        var b = v.box(), fx = b.x + b.w / 2, fy = b.y + b.h, i;
        if (hit < 2 && t > (hit ? 0.42 : 0.12)) {
          hit++;
          waves.push(0);
          for (i = 0; i < 34; i++) dust.add(fx + rand(-30, 30), fy, rand(-900, 900), rand(-160, 10), rand(26, 80), rand(0.6, 1.3), 0.6);
          for (i = 0; i < 26; i++) dust.add(rand(0, v.W), v.H + 10, rand(-60, 60), rand(-620, -120), rand(40, 110), rand(0.7, 1.3), 0.5);
          for (i = 0; i < 34; i++) rocks.push({ x: rand(0, v.W), y: v.H + 10, vx: rand(-80, 80), vy: -rand(500, 1500), a: rand(0, TAU), w: rand(-9, 9), s: rand(4, 15), n: 5 + i % 3, col: any(["#8f7350", "#6b5438", "#b3946a"]) });
        }
        for (i = 0; i < waves.length; i++) {
          waves[i] += dt / 0.6; var u = waves[i]; if (u >= 1) continue;
          c.globalAlpha = (1 - u) * 0.6; c.strokeStyle = "#f0dcb4"; c.lineWidth = 7 * (1 - u) + 1; c.beginPath(); c.ellipse(fx, fy, v.W * 1.1 * u, v.W * 0.22 * u, 0, 0, TAU); c.stroke();
        }
        dust.step(dt);
        each(rocks, function (r) {
          r.vy += 2300 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.w * dt;
          if (r.y > v.H + 40) return false;
          shape(c, r.x, r.y, r.a, r.s, r.s, function () { c.fillStyle = r.col; c.beginPath(); for (var j = 0; j < r.n; j++) { var q = j / r.n * TAU, m = j % 2 ? 0.8 : 1; c.lineTo(Math.cos(q) * m, Math.sin(q) * m); } c.closePath(); c.fill(); c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(-0.5, -0.6, 0.6, 0.3); });
        });
        plain(c);
      };
    } },

    /* The sea comes in, with fish in it, and goes out again. */
    wave: { dur: 3800, res: 1.5, make: function (v) {
      var c = v.c;
      var bub = many(70, function () { return { x: rand(0, v.W), y: rand(0, 1.4) * v.H, r: rand(2, 9), vy: rand(70, 230), w: rand(0, TAU) }; });
      var fish = many(9, function (i) { return { d: i % 2 ? 1 : -1, x: rand(-0.3, 1.1), y: rand(0.28, 0.92), s: rand(9, 22), v: rand(0.22, 0.5), col: any(["#ff9a4a", "#ffd45a", "#ff7a8a", "#9af0d8", "#c8a0ff"]), w: rand(0, TAU) }; });
      var drops = many(60, function () { return { x: rand(0, v.W), y: rand(-0.1, 0.9) * v.H, vy: 0, r: rand(1.5, 4.5) }; });
      return function (t, dt) {
        var lvl = t < 0.32 ? ease(t / 0.32) : t > 0.66 ? 1 - ease((t - 0.66) / 0.3) : 1, top = v.H * (1.08 - lvl * 1.2) + Math.sin(t * 26) * 9 * lvl;
        function surface(off, amp, len, sp, line) {
          c.beginPath(); if (!line) c.moveTo(0, v.H);
          for (var x = 0; x <= v.W + 12; x += 12) c.lineTo(x, top + off + Math.sin(x / len + t * sp) * amp + Math.sin(x / len * 2.3 - t * sp * 0.7) * amp * 0.4);
          if (!line) { c.lineTo(v.W, v.H); c.closePath(); }
        }
        c.globalAlpha = 0.55; c.fillStyle = "#1a6f9e"; surface(-16, 20, 62, 24); c.fill();
        var g = c.createLinearGradient(0, top, 0, v.H); g.addColorStop(0, "rgba(64,190,214,.8)"); g.addColorStop(0.5, "rgba(24,118,170,.8)"); g.addColorStop(1, "rgba(8,50,100,.86)");
        c.globalAlpha = 0.86; c.fillStyle = g; surface(4, 15, 48, -30); c.fill();
        c.globalAlpha = 0.9; c.strokeStyle = "#f2fdff"; c.lineWidth = 5; surface(4, 15, 48, -30, true); c.stroke();
        fish.forEach(function (f) {
          f.x += f.d * f.v * dt; if (f.x > 1.3) f.x = -0.3; if (f.x < -0.3) f.x = 1.3;
          var y = f.y * v.H + Math.sin(t * 12 + f.w) * 14; if (y < top + 26) return;
          shape(c, f.x * v.W, y, 0, f.s * f.d, f.s, function () {
            c.globalAlpha = 0.95; c.fillStyle = f.col; c.beginPath(); c.ellipse(0, 0, 1, 0.55, 0, 0, TAU); c.fill();
            var q = Math.sin(t * 60 + f.w) * 0.2; c.beginPath(); c.moveTo(-0.8, 0); c.lineTo(-1.6, -0.55 + q); c.lineTo(-1.6, 0.55 + q); c.closePath(); c.fill();
            c.fillStyle = "#fff"; c.beginPath(); c.arc(0.5, -0.12, 0.17, 0, TAU); c.fill(); c.fillStyle = "#12202c"; c.beginPath(); c.arc(0.54, -0.12, 0.09, 0, TAU); c.fill();
          });
        });
        bub.forEach(function (p) {
          p.y -= p.vy * dt; p.x += Math.sin(t * 18 + p.w) * 20 * dt; if (p.y < -20) p.y = v.H + 20; if (p.y < top + 8) return;
          c.globalAlpha = 0.6; c.strokeStyle = "#e8fbff"; c.lineWidth = 1.3; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.22, 0, TAU); c.fill();
        });
        if (t > 0.7) drops.forEach(function (d) { d.vy += 240 * dt; d.y += d.vy * dt; if (d.y > top) return; c.globalAlpha = 0.7 * (1 - ease((t - 0.8) / 0.2)); c.fillStyle = "#c8f0ff"; c.beginPath(); c.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.4, 0, 0, TAU); c.fill(); });
        plain(c);
      };
    } },

    /* Brambles climb the whole screen and flower. */
    bloom: { dur: 4000, res: 2, make: function (v) {
      var c = v.c, o = v.at(), vines = [], step = 17, cols = [["#f4879f", "#b83a5c"], ["#fbb6c4", "#c44a6a"], ["#fff0f3", "#e08aa0"], ["#ffc46a", "#d07a2a"]];
      var flowers = [], leaves = [], N = 9;
      for (var i = 0; i < N; i++) {
        var a = i / N * TAU + rand(-0.2, 0.2), x = o[0], y = o[1], pts = [[x, y]], turn = 0;
        for (var j = 0; j < Math.round(reach(v) / step * 0.95); j++) {
          turn = clamp(turn + rand(-0.09, 0.09), -0.16, 0.16); a += turn;
          if (x < 16 && Math.cos(a) < 0 || x > v.W - 16 && Math.cos(a) > 0) a = Math.PI - a;
          if (y < 16 && Math.sin(a) < 0 || y > v.H - 16 && Math.sin(a) > 0) a = -a;
          x += Math.cos(a) * step; y += Math.sin(a) * step; pts.push([x, y]);
          var when = 0.04 + j * 0.0088;
          if (j > 1 && j % 2) leaves.push({ x: x, y: y, a: a + (j % 4 === 1 ? 1 : -1) * 1.1, s: rand(8, 15), t: when + 0.02, col: any(["#5e8f42", "#7fb054", "#466f30"]) });
          if (j > 3 && j % 7 === 3) flowers.push({ x: x, y: y, s: rand(10, 21), t: when + 0.06, col: any(cols), a: rand(0, TAU) });
        }
        vines.push(pts);
      }
      var petals = many(80, function () { var f = any(flowers); return { x: f.x, y: f.y, vx: rand(-60, 60), vy: rand(-70, 30), a: rand(0, TAU), w: rand(-4, 4), s: rand(4, 9), col: f.col[0], p: rand(0, TAU) }; });
      return function (t, dt) {
        var gone = ease((t - 0.7) / 0.2);
        c.globalAlpha = 1 - gone; c.lineCap = c.lineJoin = "round";
        vines.forEach(function (pts) {
          var n = clamp((t - 0.04) / 0.0088, 0, pts.length - 1), m = Math.floor(n); if (m < 1) return;
          c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i <= m; i++) c.lineTo(pts[i][0], pts[i][1]);
          c.strokeStyle = "#3f2f1a"; c.lineWidth = 5; c.stroke(); c.strokeStyle = "#6b5230"; c.lineWidth = 2.4; c.stroke();
        });
        leaves.forEach(function (l) { if (t < l.t) return; var g = ease((t - l.t) / 0.06) * l.s; shape(c, l.x, l.y, l.a, g, g, function () { c.fillStyle = l.col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.8, -0.7, 1.8, 0); c.quadraticCurveTo(0.8, 0.7, 0, 0); c.fill(); }); });
        flowers.forEach(function (f) {
          if (t < f.t) return; var u = (t - f.t) / 0.09, g = f.s * (u < 1 ? 1.25 * ease(u) : 1 + 0.25 * Math.max(0, 1 - (u - 1) * 2));
          shape(c, f.x, f.y, f.a, g, g, function () {
            c.fillStyle = f.col[0]; for (var i = 0; i < 5; i++) { var q = i / 5 * TAU; c.beginPath(); c.arc(Math.cos(q) * 0.55, Math.sin(q) * 0.55, 0.52, 0, TAU); c.fill(); }
            c.fillStyle = f.col[1]; c.beginPath(); c.arc(0, 0, 0.42, 0, TAU); c.fill(); c.fillStyle = "#ffe08a"; c.beginPath(); c.arc(0, 0, 0.2, 0, TAU); c.fill();
          });
        });
        if (t > 0.62) petals.forEach(function (p) {
          p.vy += 130 * dt; p.x += (p.vx + Math.sin(t * 16 + p.p) * 60) * dt; p.y += p.vy * dt; p.a += p.w * dt;
          shape(c, p.x, p.y, p.a, p.s, p.s * (0.4 + 0.6 * Math.abs(Math.cos(t * 14 + p.p))), function () { c.globalAlpha = swell((t - 0.62) / 0.38, 0.1, 0.6); c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, 1, 0.65, 0, 0, TAU); c.fill(); });
        });
        plain(c);
      };
    } },

    /* It lets go of its bow and takes a lap of the screen. */
    skydance: { dur: 4600, res: 2, away: [0.03, 0.965], make: function (v) {
      var c = v.c, o = v.at(), W = v.W, H = v.H, L = v.dir;
      var path = track([[o[0] - 20 * L, o[1] + 30], [o[0], o[1]], [W * 0.86, H * 0.2], [W * 0.5, H * 0.07], [W * 0.13, H * 0.24], [W * 0.3, H * 0.46], [W * 0.78, H * 0.44], [W * 0.88, H * 0.68], [W * 0.5, H * 0.86], [W * 0.12, H * 0.72], [W * 0.2, H * 0.5], [o[0] - 60 * L, o[1] + 40], [o[0], o[1]]]);
      var N = 64, long = Math.min(560, path.length * 0.24), fluff = puffs(v, "#eef4fa", 70), n = meter();
      var P = { up: p2("M-8 5 C-11 -2 -7 -9 1 -9.4 C6 -9.4 9 -6.6 13 -5.8 C18 -5.2 24 -4.6 25.6 -1 C26.4 1.6 24.6 3 22 3 C14 3 7 2.6 1 5 C-2 6.6 -6 7.4 -8 5Z"), jaw: p2("M-3 5 C5 6.4 14 9 22 9 C20 12 14 12.6 9 11 C3 10 -2 9 -5 7Z"),
        horn: p2("M-2 -8 C-6 -14 -11 -17 -17 -18 M-7 -13.6 C-7 -17 -8 -20 -10 -22 M3 -8.6 C2 -14 0 -18 -3 -21"), mane: p2("M-2 -8 C-12 -13 -20 -11 -26 -16 C-24 -9 -30 -7 -33 -3 C-26 -3 -26 2 -29 7 C-20 5 -18 9 -15 14 C-12 8 -8 8 -4 7Z"), wh: p2("M23 0 C32 0 34 -7 42 -5 M22 2 C30 8 34 5 40 12") };
      return function (t, dt) {
        var go = ease(t), head = go * path.length, grow = 1 + 1.15 * Math.sin(Math.PI * clamp(t, 0, 1)), R = 6.8 * v.k * grow, seg = [], i;
        for (i = 0; i < N; i++) { var p = path.at(head - i / N * long * (0.35 + 0.65 * swell(t, 0.2, 0.8))); var th = i / N; p.r = R * (th < 0.1 ? 0.82 + th * 1.8 : th < 0.55 ? 1 : 1 - (th - 0.55) / 0.47); seg.push(p); }
        if (t > 0.08 && t < 0.86) for (i = n(20, dt); i > 0; i--) { var q = seg[N - 6]; fluff.add(q.x, q.y, rand(-30, 30), rand(-20, 30), rand(18, 44), rand(0.6, 1.1), 0.4); }
        fluff.step(dt);
        for (i = N - 1; i >= 0; i--) {
          var s = seg[i], flip = Math.cos(s.a) < 0 ? -1 : 1;
          if (s.r < 0.5) continue;
          if (i % 2 === 0) shape(c, s.x, s.y, s.a, s.r, s.r * flip, function () { c.fillStyle = "#f07a4a"; c.beginPath(); c.moveTo(0.7, -0.75); c.lineTo(-0.9, -2); c.lineTo(-0.7, -0.6); c.closePath(); c.fill(); });
          if (i === 14 || i === 40) shape(c, s.x, s.y, s.a, s.r, s.r * flip, function () { c.strokeStyle = "#2f9c86"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0, 0.6); c.quadraticCurveTo(-0.6, 1.8, -1.6, 1.9); c.stroke(); c.strokeStyle = "#fff1d0"; c.lineWidth = 0.2; c.beginPath(); c.moveTo(-1.5, 1.9); c.lineTo(-2.2, 2.3); c.moveTo(-1.5, 1.9); c.lineTo(-2.3, 1.7); c.stroke(); });
          c.fillStyle = "#1f7a68"; c.beginPath(); c.arc(s.x, s.y, s.r * 1.04, 0, TAU); c.fill();
        }
        for (i = N - 1; i >= 0; i--) { s = seg[i]; if (s.r < 0.5) continue; flip = Math.cos(s.a) < 0 ? -1 : 1; var nx = -Math.sin(s.a) * flip, ny = Math.cos(s.a) * flip;
          c.fillStyle = "#2f9c86"; c.beginPath(); c.arc(s.x - nx * s.r * 0.06, s.y - ny * s.r * 0.06, s.r * 0.95, 0, TAU); c.fill();
          c.fillStyle = i % 2 ? "#fbe6b4" : "#ecd092"; c.beginPath(); c.arc(s.x + nx * s.r * 0.5, s.y + ny * s.r * 0.5, s.r * 0.46, 0, TAU); c.fill();
          c.fillStyle = "rgba(255,255,255,.16)"; c.beginPath(); c.arc(s.x - nx * s.r * 0.5, s.y - ny * s.r * 0.5, s.r * 0.26, 0, TAU); c.fill(); }
        var h = seg[0], k = R / 6.6; flip = Math.cos(h.a) < 0 ? -1 : 1;
        shape(c, h.x, h.y, h.a, k, k * flip, function () {
          fill(c, P.mane, "#f07a4a"); c.lineCap = "round"; c.strokeStyle = "#e8c98a"; c.lineWidth = 1.8; c.stroke(P.horn); fill(c, P.jaw, "#14594c"); fill(c, P.up, "#2f9c86"); c.strokeStyle = "#f7c08a"; c.lineWidth = 1.2; c.stroke(P.wh);
          c.fillStyle = "#fff0a0"; c.beginPath(); c.arc(6, -3.6, 2.4, 0, TAU); c.fill(); c.fillStyle = "#120d0a"; c.fillRect(5.5, -5.4, 1.1, 3.6); c.strokeStyle = "#14594c"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(1.4, -6.6); c.lineTo(10, -5.6); c.stroke();
        });
        plain(c);
      };
    } },

    /* Lights out. Something's looking at you. */
    nightfall: { dur: 4200, res: 2, make: function (v) {
      var c = v.c, W = v.W, H = v.H, stars = many(150, function () { return { x: rand(0, W), y: rand(0, H), r: rand(0.6, 2.2), w: rand(0, TAU), t: rand(0.1, 0.35) }; });
      var falls = many(4, function (i) { return { x: rand(0.1, 0.9) * W, y: rand(0.02, 0.3) * H, t: 0.3 + i * 0.13 }; });
      return function (t) {
        var o = v.at(), on = swell(t, 0.17, 0.84), r = ease(t / 0.18) * reach(v) * 1.15;
        c.save(); c.beginPath(); c.arc(o[0], o[1], Math.max(1, r), 0, TAU); c.clip(); wash(v, "#070516", 0.95 * on);
        c.fillStyle = "#fff";
        stars.forEach(function (s) { c.globalAlpha = on * ease((t - s.t) / 0.1) * (0.6 + 0.4 * Math.sin(t * 24 + s.w)); c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); });
        c.lineCap = "round";
        falls.forEach(function (f) { var u = (t - f.t) / 0.09; if (u < 0 || u > 1) return; c.globalAlpha = Math.sin(u * Math.PI); c.strokeStyle = "#dfe8ff"; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x + u * 190, f.y + u * 80); c.lineTo(f.x + u * 190 - 70, f.y + u * 80 - 30); c.stroke(); });
        c.restore();
        /* open, look left, look right, blink, close */
        var lid = t < 0.3 ? 0 : t < 0.38 ? ease((t - 0.3) / 0.08) : t < 0.62 ? 1 : t < 0.655 ? 1 - ease((t - 0.62) / 0.035) : t < 0.69 ? ease((t - 0.655) / 0.035) : t < 0.78 ? 1 : 1 - ease((t - 0.78) / 0.06);
        if (lid <= 0.01) return;
        var look = t < 0.44 ? 0 : t < 0.5 ? -ease((t - 0.44) / 0.06) : t < 0.55 ? -1 : t < 0.6 ? -1 + 2 * ease((t - 0.55) / 0.05) : 1 - ease((t - 0.66) / 0.06);
        var e = Math.min(W * 0.17, 120), gap = Math.min(W * 0.24, 170);
        [-1, 1].forEach(function (s) {
          var x = W / 2 + s * gap, y = H * 0.42;
          light(c); soft(c, "#6a50e0", x, y, e * 2.1, 0.5 * lid); plain(c);
          c.save(); c.beginPath(); c.ellipse(x, y, e, Math.max(0.5, e * 1.08 * lid), s * 0.08, 0, TAU); c.clip();
          var g = c.createRadialGradient(x, y, e * 0.1, x, y, e * 1.1); g.addColorStop(0, "#fff"); g.addColorStop(0.6, "#d9ccff"); g.addColorStop(1, "#7a62e8"); c.fillStyle = g; c.fillRect(x - e * 1.2, y - e * 1.2, e * 2.4, e * 2.4);
          c.fillStyle = "#0a0618"; c.beginPath(); c.ellipse(x + look * e * 0.3, y + e * 0.05, e * 0.52, e * 0.74, 0, 0, TAU); c.fill();
          c.fillStyle = "#fff"; c.beginPath(); c.arc(x + look * e * 0.3 - e * 0.18, y - e * 0.3, e * 0.17, 0, TAU); c.arc(x + look * e * 0.3 + e * 0.2, y + e * 0.28, e * 0.08, 0, TAU); c.fill();
          c.restore();
        });
        plain(c);
      };
    } },

    /* Every page of the book at once. */
    pages: { dur: 4000, res: 2, make: function (v) {
      var c = v.c, o = v.at(), far = reach(v);
      var list = many(64, function (i) { var a = rand(-Math.PI, 0) * 1.1 + 0.15, s = rand(0.35, 1.15) * far; return { x: o[0], y: o[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s * 1.9, a: rand(0, TAU), w: rand(-3, 3), f: rand(0, TAU), fw: rand(3, 8), s: rand(13, 27), t: i / 64 * 0.24, lines: 3 + i % 4 }; });
      var letters = many(46, function () { return { ch: any("ABCDEFGHIKLMNOPRSTUWY&?!".split("")), a: rand(0, TAU), r: rand(0.12, 0.62), s: rand(15, 40), w: rand(0.6, 1.6), t: rand(0.05, 0.3), col: any(["#f3cf6a", "#f6ecd6", "#d8a8cc"]) }; });
      return function (t, dt) {
        c.textAlign = "center"; c.textBaseline = "middle";
        letters.forEach(function (l) {
          if (t < l.t) return; var u = (t - l.t) / (1 - l.t), a = l.a + t * l.w * 5, r = ease(u * 2.4) * l.r * far;
          var x = v.W / 2 + (o[0] - v.W / 2) * (1 - ease(u * 2.4)) + Math.cos(a) * r * 0.72, y = v.H / 2 + (o[1] - v.H / 2) * (1 - ease(u * 2.4)) + Math.sin(a) * r;
          c.globalAlpha = swell(u, 0.12, 0.7) * 0.95; c.fillStyle = l.col; c.font = "600 " + Math.round(l.s) + "px Fraunces, Georgia, serif"; c.fillText(l.ch, x, y);
        });
        list.forEach(function (p) {
          if (t < p.t) return;
          var d = 1 - 1.9 * dt; p.vx = p.vx * d + Math.sin(t * 9 + p.f) * 240 * dt; p.vy = p.vy * d + 170 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; p.f += p.fw * dt;
          var fl = Math.cos(p.f);
          shape(c, p.x, p.y, p.a, p.s * (Math.abs(fl) < 0.08 ? 0.08 : fl), p.s, function () {
            c.globalAlpha = 1 - ease((t - 0.8) / 0.2); c.fillStyle = fl > 0 ? "#fbf3e0" : "#e6d8bc"; c.beginPath(); c.moveTo(-0.72, -1); c.quadraticCurveTo(0, -0.86, 0.72, -1); c.lineTo(0.72, 1); c.quadraticCurveTo(0, 1.14, -0.72, 1); c.closePath(); c.fill();
            c.fillStyle = "#b39f7c"; for (var i = 0; i < p.lines + 2; i++) c.fillRect(-0.5, -0.66 + i * 0.24, i === p.lines + 1 ? 0.55 : 1, 0.07);
          });
        });
        plain(c);
      };
    } },

    /* Payday. */
    coins: { dur: 3800, res: 2, make: function (v) {
      var c = v.c, list = many(130, function (i) {
        var gem = i % 11 === 0; return { x: rand(0, v.W), y: -rand(20, v.H * 0.9), vx: rand(-50, 50), vy: rand(100, 500), f: rand(0, TAU), w: rand(6, 14), r: rand(9, 17), n: 0, gem: gem && any(["#5ac8a8", "#e0506a", "#5a9af0"]), t: rand(0, 0.36) };
      });
      return function (t, dt) {
        var fade = 1 - ease((t - 0.86) / 0.14);
        list.forEach(function (p) {
          if (t < p.t) return;
          p.vy += 1700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.f += p.w * dt;
          var floor = v.H - p.r * 0.8 - (p.t * 60);
          if (p.y > floor) { p.y = floor; p.vy *= -0.46; p.vx += rand(-60, 60); p.w *= 0.72; if (Math.abs(p.vy) < 60) { p.vy = 0; p.vx *= 0.9; } }
          c.globalAlpha = fade;
          if (p.gem) { shape(c, p.x, p.y, Math.sin(p.f * 0.3) * 0.4, p.r, p.r, function () { c.fillStyle = p.gem; c.beginPath(); c.moveTo(0, -0.9); c.lineTo(0.8, -0.2); c.lineTo(0, 1); c.lineTo(-0.8, -0.2); c.closePath(); c.fill(); c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.moveTo(0, -0.9); c.lineTo(0.8, -0.2); c.lineTo(0, -0.2); c.closePath(); c.fill(); }); return; }
          var q = Math.abs(Math.cos(p.f)), w = Math.max(0.16, q);
          shape(c, p.x, p.y, 0, p.r, p.r, function () {
            c.fillStyle = "#a87414"; c.beginPath(); c.ellipse(0.1, 0.06, w, 1, 0, 0, TAU); c.fill(); c.fillStyle = q > 0.92 ? "#fff0b4" : "#f3c84a"; c.beginPath(); c.ellipse(0, 0, w, 1, 0, 0, TAU); c.fill();
            if (w > 0.3) { c.strokeStyle = "#b5861e"; c.lineWidth = 0.12; c.beginPath(); c.ellipse(0, 0, w * 0.7, 0.7, 0, 0, TAU); c.stroke(); }
          });
        });
        plain(c);
      };
    } },

    /* A volcano, doing what they do. */
    eruption: { dur: 3600, res: 1.5, make: function (v) {
      var c = v.c, b = blaze(v, PAL.fire, 420), n = meter(), nb = meter(), ns = meter(), bombs = [], pools = [], smoke = puffs(v, "#3a302c", 120);
      return function (t, dt) {
        var o = v.at(), i;
        light(c); soft(c, "#ff5a14", o[0], o[1], v.H * 0.7, 0.42 * swell(t, 0.12, 0.6)); plain(c);
        if (t < 0.66) for (i = ns(26, dt); i > 0; i--) smoke.add(o[0] + rand(-10, 10), o[1] - 20, rand(-190, 190), -rand(400, 1000), rand(70, 180), rand(1, 1.8), 0.6);
        smoke.step(dt);
        if (t < 0.56) {
          for (i = n(150, dt); i > 0; i--) b.add(o[0] + rand(-6, 6), o[1], -Math.PI / 2 + rand(-0.26, 0.26), rand(500, 1300), rand(20, 62), rand(0.4, 0.85), -900);
          for (i = nb(24, dt); i > 0; i--) bombs.push({ x: o[0], y: o[1], vx: rand(-1, 1) * v.W * 0.62, vy: -rand(0.75, 1.45) * Math.max(520, o[1] + 260), r: rand(5, 14) });
        }
        each(bombs, function (p) {
          p.vy += 1450 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (Math.random() < 0.7) b.add(p.x, p.y, rand(0, TAU), 20, p.r * 2.2, 0.4, 0);
          c.fillStyle = "#4a1a0c"; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); c.fillStyle = "#ff8a2a"; c.beginPath(); c.arc(p.x - p.r * 0.15, p.y - p.r * 0.15, p.r * 0.72, 0, TAU); c.fill(); c.fillStyle = "#ffe9a0"; c.beginPath(); c.arc(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.34, 0, TAU); c.fill();
          if (p.y < v.H - 6) return true;
          pools.push({ x: p.x, r: p.r * rand(2.4, 4), u: 0 }); for (var j = 0; j < 9; j++) b.add(p.x, v.H - 8, -Math.PI / 2 + rand(-1.1, 1.1), rand(100, 460), rand(14, 34), rand(0.3, 0.6), -200);
          return false;
        });
        b.step(dt);
        each(pools, function (p) { p.u += dt / 1.7; if (p.u >= 1) return false; var a = 1 - p.u; c.globalAlpha = a; c.fillStyle = "#d8400e"; c.beginPath(); c.ellipse(p.x, v.H, p.r * 1.5, p.r * 0.6, 0, 0, TAU); c.fill(); c.fillStyle = "#ffb84a"; c.beginPath(); c.ellipse(p.x, v.H, p.r * a, p.r * 0.36 * a, 0, 0, TAU); c.fill(); });
        plain(c);
      };
    } },

    /* Old friends drop by. */
    souls: { dur: 3800, res: 1.5, make: function (v) {
      var c = v.c, list = many(26, function (i) { return { x: rand(0.04, 0.96) * v.W, y: v.H * rand(1.04, 1.5), vy: rand(0.4, 0.8) * v.H * 0.62, r: rand(9, 24), w: rand(0, TAU), f: rand(2.4, 5), amp: rand(16, 60), tail: [], big: i % 3 === 0 }; });
      return function (t, dt) {
        var on = swell(t, 0.14, 0.78);
        wash(v, "#04120e", 0.6 * on);
        light(c);
        list.forEach(function (p) {
          p.y -= p.vy * dt; var x = p.x + Math.sin(t * p.f * 3.8 + p.w) * p.amp; p.tail.unshift([x, p.y]); if (p.tail.length > 24) p.tail.pop();
          p.tail.forEach(function (q, i) { if (i % 2) return; var u = i / 24; soft(c, u < 0.2 ? PAL.soul[1] : PAL.soul[2], q[0], q[1] + i * 1.6, p.r * (1.9 - u * 1.6), on * (1 - u) * 0.34); });
          soft(c, PAL.soul[0], x, p.y, p.r * 1.3, on * 0.75);
        });
        plain(c);
        list.forEach(function (p) {
          if (!p.big || !p.tail.length) return; var x = p.tail[0][0], y = p.y, r = p.r; c.globalAlpha = on * 0.85; c.fillStyle = "#06281e";
          c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.12, r * 0.15, r * 0.22, 0, 0, TAU); c.ellipse(x + r * 0.3, y - r * 0.12, r * 0.15, r * 0.22, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x, y + r * 0.34, r * 0.14, r * 0.2, 0, 0, TAU); c.fill();
        });
        plain(c);
      };
    } },

    /* A small dragon with a great many friends. */
    butterflies: { dur: 4000, res: 2, make: function (v) {
      var c = v.c, o = v.at(), far = reach(v);
      BUTTERFLY = BUTTERFLY || [p2("M0 0 C4 -10 14 -13 17 -7 C19 -1 10 3 0 1Z"), p2("M0 1 C8 2 14 6 11 11 C8 15 2 9 0 3Z")];
      var list = many(90, function (i) { var a = rand(0, TAU), d = rand(0.12, 0.8) * far; return { tx: o[0] + Math.cos(a) * d, ty: o[1] + Math.sin(a) * d, w: rand(0, TAU), f: rand(15, 26), s: rand(0.8, 2.3), t: i / 90 * 0.3, col: any(["#7fd4e8", "#f4a6d0", "#ffd36a", "#b8a0f4", "#9ae8c0", "#ff9a7a"]), x: o[0], y: o[1] }; });
      var dust = [], n = meter();
      return function (t, dt) {
        light(c);
        for (var i = n(110, dt); i > 0; i--) { var q = any(list); if (t > q.t && t < 0.86) dust.push({ x: q.x, y: q.y, vy: rand(10, 60), u: 0, col: q.col }); }
        each(dust, function (p) { p.u += dt / 0.9; if (p.u >= 1) return false; p.y += p.vy * dt; soft(c, p.col, p.x, p.y, 7 * (1 - p.u) + 2, 0.8 * (1 - p.u)); });
        plain(c);
        list.forEach(function (p) {
          if (t < p.t) return;
          var u = (t - p.t) / (1 - p.t), e = ease(u * 1.5), x = o[0] + (p.tx - o[0]) * e + Math.sin(t * 17 + p.w) * 26 * e, y = o[1] + (p.ty - o[1]) * e + Math.cos(t * 21 + p.w) * 20 * e - u * u * 170, lean = clamp((x - p.x) * 0.06, -0.6, 0.6);
          p.x = x; p.y = y; var flap = 0.25 + 0.75 * Math.abs(Math.sin(t * p.f * 3 + p.w));
          [-1, 1].forEach(function (s) { shape(c, x, y, lean, s * p.s * flap, p.s, function () { c.globalAlpha = 1 - ease((u - 0.8) / 0.2); fill(c, BUTTERFLY[1], p.col); fill(c, BUTTERFLY[0], p.col); c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(11, -6, 2.2, 0, TAU); c.fill(); c.strokeStyle = "rgba(40,20,60,.55)"; c.lineWidth = 1; c.stroke(BUTTERFLY[0]); }); });
          c.globalAlpha = 1 - ease((u - 0.8) / 0.2); c.fillStyle = "#3a2440"; c.beginPath(); c.ellipse(x, y, 1.2 * p.s, 5 * p.s, lean, 0, TAU); c.fill();
        });
        plain(c);
      };
    } },

    /* Up, out of sight, and then right over your head, enormous. */
    flyover: { dur: 4400, res: 1, actor: true, make: function (v) {
      var c = v.c, dust = puffs(v, "#d8cbb4", 90), done = 0, i;
      var body = p2("M0 -150 C10 -140 14 -120 12 -100 C22 -86 26 -60 24 -30 C22 10 14 40 8 80 C6 110 4 140 0 176 L-14 200 L0 190 L14 200 L0 176 C-4 140 -6 110 -8 80 C-14 40 -22 10 -24 -30 C-26 -60 -22 -86 -12 -100 C-14 -120 -10 -140 0 -150Z");
      var wing = p2("M14 -70 C60 -120 130 -140 210 -110 C196 -94 192 -78 196 -58 C172 -68 154 -60 146 -36 C126 -50 106 -44 98 -16 C78 -30 54 -22 44 6 C36 -6 26 -10 18 -10Z");
      var arm = p2("M14 -66 C60 -112 130 -134 210 -110"), bones = p2("M112 -124 L146 -36 M112 -124 L196 -58 M72 -104 L98 -16 M40 -88 L44 6"), legs = p2("M14 44 C26 50 34 64 34 82 L40 92 L32 88 L30 96 L26 87 L18 90 L24 80 C22 70 16 64 10 62Z");
      var belly = p2("M0 -112 C7 -108 9 -98 9 -88 C14 -62 14 -30 11 0 C8 40 5 80 0 112 C-5 80 -8 40 -11 0 C-14 -30 -14 -62 -9 -88 C-9 -98 -7 -108 0 -112Z"), horns = p2("M8 -118 L19 -100 L11 -106Z M-8 -118 L-19 -100 L-11 -106Z");
      var wind = many(44, function () { return { x: rand(-0.2, 1.2), y: rand(0, 1), l: rand(50, 190), s: rand(1.2, 2.4), t: rand(0, 0.4) }; });
      return function (t, dt) {
        var b = v.box(), a = v.actor;
        if (done === 0 && t > 0.09) { done = 1; for (i = 0; i < 30; i++) dust.add(b.x + b.w / 2 + rand(-20, 20), b.y + b.h, rand(-620, 620), rand(-120, 20), rand(24, 66), rand(0.5, 1), 0.5); }
        if (done === 1 && t > 0.93) { done = 2; for (i = 0; i < 26; i++) dust.add(b.x + b.w / 2 + rand(-20, 20), b.y + b.h, rand(-480, 480), rand(-90, 10), rand(20, 54), rand(0.3, 0.6), 0.5); }
        dust.step(dt);
        if (a) {
          var up = -(b.y + b.h + 80), y, x = 0, r = 0, s = 1;
          if (t < 0.09) { y = Math.sin(t / 0.09 * Math.PI) * 6; } else if (t < 0.3) { var u = ease((t - 0.09) / 0.21); y = up * u * u; x = v.dir * v.W * 0.3 * u; r = -v.dir * 24 * Math.sin(u * 2.2); s = 1 + u * 0.7; }
          else if (t < 0.72) y = up * 1.4; else { var d = ease((t - 0.72) / 0.21); y = up * (1 - d); x = -v.dir * v.W * 0.26 * (1 - d); r = v.dir * 16 * (1 - d); s = 1 + (1 - d) * 0.6; if (t > 0.93) y = Math.sin((t - 0.93) / 0.07 * Math.PI) * 4; }
          a.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + r.toFixed(1) + "deg) scale(" + s.toFixed(3) + ")";
        }
        if (t > 0.28 && t < 0.78) {
          var g = (t - 0.28) / 0.5, k = v.W / 235, flap = 0.86 + 0.2 * Math.sin(g * 20);
          shape(c, v.W * (v.dir > 0 ? -0.15 + 1.3 * g : 1.15 - 1.3 * g), v.H * (1.42 - 1.84 * g), v.dir * 0.5, k, k, function () {
            c.globalAlpha = 0.3; c.fillStyle = "#050302"; c.save(); c.translate(16, 26); c.fill(body);
            [-1, 1].forEach(function (s) { c.save(); c.scale(s * flap, 1); c.fill(wing); c.restore(); });
            c.restore(); c.globalAlpha = 1; c.lineCap = c.lineJoin = "round";
            [-1, 1].forEach(function (s) {
              c.save(); c.scale(s * flap, 1);
              fill(c, wing, "#7f9db4"); c.strokeStyle = "#2c4152"; c.lineWidth = 2; c.stroke(wing);
              c.lineWidth = 5; c.stroke(arm); c.lineWidth = 2.4; c.stroke(bones);
              fill(c, legs, "#48667c"); c.restore();
            });
            fill(c, body, "#54748c"); c.strokeStyle = "#2c4152"; c.lineWidth = 2; c.stroke(body); fill(c, belly, "#e6dfc4");
            c.strokeStyle = "rgba(60,50,30,.3)"; c.lineWidth = 1.6; c.beginPath();
            for (var i = -92; i < 96; i += 12) { c.moveTo(-10, i); c.lineTo(10, i); }
            c.stroke();
            /* the girth of its saddle, and the horns past its jaw */
            c.strokeStyle = "#7a3a1c"; c.lineWidth = 6; c.beginPath(); c.moveTo(-24, -34); c.quadraticCurveTo(0, -26, 24, -34); c.stroke();
            fill(c, horns, "#f6ecd2");
          });
          plain(c); c.strokeStyle = "#fff"; c.lineCap = "round"; c.lineWidth = 2;
          wind.forEach(function (w) { var u2 = (g * w.s + w.t) % 1.2, x2 = (v.dir > 0 ? u2 * 1.5 - 0.3 : 1.3 - u2 * 1.5) * v.W; c.globalAlpha = 0.34 * Math.sin(Math.PI * clamp(g, 0, 1)); c.beginPath(); c.moveTo(x2, (w.y - u2 * 0.25) * v.H); c.lineTo(x2 - v.dir * w.l, (w.y - u2 * 0.25) * v.H + w.l * 0.24); c.stroke(); });
        }
        plain(c);
      };
    } },

    /* Full steam. */
    steam: { dur: 3800, res: 1.5, make: function (v) {
      var c = v.c, fog = puffs(v, "#f0f2f4", 230), n = meter(), n2 = meter();
      function gear(R, teeth) { var p = new Path2D(); for (var i = 0; i < teeth * 2; i++) { var a = i / teeth * Math.PI, q = a + Math.PI / teeth * 0.72, r = i % 2 ? R * 0.84 : R; p.lineTo(Math.cos(a) * r, Math.sin(a) * r); p.lineTo(Math.cos(q) * r, Math.sin(q) * r); } p.closePath(); p.moveTo(R * 0.4, 0); p.arc(0, 0, R * 0.4, 0, TAU, true); return p; }
      var m = Math.min(v.W, v.H), gears = [[0.16, 0.2, 0.36, 14, "#c8923e", 1], [0.86, 0.36, 0.3, 11, "#b0603a", -1.3], [0.24, 0.66, 0.24, 9, "#8f98a3", 1.6], [0.8, 0.82, 0.38, 15, "#c8923e", -1], [0.5, 0.48, 0.17, 7, "#f2cf86", 2.2]].map(function (g) { return { x: g[0] * v.W, y: g[1] * v.H, p: gear(g[2] * m, g[3]), R: g[2] * m, col: g[4], w: g[5] }; });
      return function (t, dt) {
        var o = v.at(), i, on = swell(t, 0.2, 0.74);
        gears.forEach(function (g, j) { shape(c, g.x, g.y, g.w * t * 9, on, on, function () { c.globalAlpha = 0.8 * on; c.fillStyle = g.col; c.fill(g.p); c.globalAlpha = 0.3 * on; c.strokeStyle = "#2a1a08"; c.lineWidth = 3; c.stroke(g.p); c.globalAlpha = 0.24 * on; c.strokeStyle = "#fff"; c.lineWidth = g.R * 0.05; c.beginPath(); c.arc(0, 0, g.R * 0.62, 0, TAU); c.stroke(); }); });
        plain(c);
        var toot = t < 0.18 || t > 0.26 && t < 0.52;
        if (toot) for (i = n(130, dt); i > 0; i--) fog.add(o[0], o[1], v.dir * rand(500, 1700), rand(-620, 300), rand(50, 150), rand(0.8, 1.7), 0.5);
        if (t > 0.06 && t < 0.56) for (i = n2(56, dt); i > 0; i--) { var s = Math.random() < 0.5; fog.add(s ? -40 : v.W + 40, rand(0.1, 1) * v.H, (s ? 1 : -1) * rand(300, 1000), rand(-240, 0), rand(90, 210), rand(0.9, 1.8), 0.46); }
        fog.step(dt);
      };
    } },

    /* The eggs were nearly ready anyway. */
    hatchlings: { dur: 4400, res: 2, make: function (v) {
      var c = v.c, o = v.at(), W = v.W, H = v.H, cols = [["#e8b070", "#b5763a"], ["#7fd0b8", "#3f8f7a"], ["#b89ae0", "#7a58b0"]], b = blaze(v, PAL.fire, 160);
      var P = { body: p2("M-9 2 C-10 -5 -3 -8 3 -6 C8 -5 9 1 6 5 C2 9 -7 8 -9 2Z"), head: p2("M3 -5 C3 -12 11 -14 15 -10 C19 -9 20 -5 17 -4 C13 -1 5 -1 3 -5Z"), tail: p2("M-8 2 C-14 4 -17 0 -20 3 C-17 7 -11 8 -6 5Z"), wing: p2("M0 -4 L-4 -20 L-15 -19 L-12 -12 L-17 -8 L-9 -5Z"), horn: p2("M6 -11 L3 -16 L9 -12Z") };
      var list = many(21, function (i) { return { t: 0.09 + i * 0.012, col: cols[i % 3], s: rand(0.9, 1.7), w: rand(0, TAU), path: track([[o[0], o[1]], [rand(0.05, 0.95) * W, rand(0.05, 0.4) * H], [rand(0.05, 0.95) * W, rand(0.4, 0.95) * H], [rand(0.05, 0.95) * W, rand(0.1, 0.6) * H], [i % 2 ? W * 1.2 : -W * 0.2, rand(0, 0.8) * H]]), puff: rand(0.3, 0.8) }; });
      return function (t, dt) {
        list.forEach(function (p) {
          var u = (t - p.t) / (0.98 - p.t); if (u <= 0 || u >= 1) return;
          var q = p.path.at(u * p.path.length), f = Math.cos(q.a) < 0 ? -1 : 1, s = p.s * Math.min(1, u * 12), tilt = clamp(Math.sin(q.a) * 0.5, -0.6, 0.6) * f;
          if (Math.abs(u - p.puff) < 0.03) b.add(q.x + f * 20 * s, q.y - 6 * s, f > 0 ? 0 : Math.PI, 260, 26, 0.4, 40);
          shape(c, q.x, q.y + Math.sin(t * 44 + p.w) * 5, tilt, f * s, s, function () {
            var flap = Math.sin(t * 110 + p.w); fill(c, P.tail, p.col[1]); c.save(); c.scale(1, 0.3 + 0.7 * flap); fill(c, P.wing, p.col[1]); c.restore(); fill(c, P.body, p.col[0]); fill(c, P.horn, "#fff1d0"); fill(c, P.head, p.col[0]);
            c.save(); c.translate(3, 1); c.scale(1, 0.25 + 0.75 * flap); fill(c, P.wing, p.col[0]); c.strokeStyle = p.col[1]; c.lineWidth = 0.8; c.stroke(P.wing); c.restore();
            c.fillStyle = "#fff"; c.beginPath(); c.arc(11, -8, 2.3, 0, TAU); c.fill(); c.fillStyle = "#1e1610"; c.beginPath(); c.arc(11.7, -7.8, 1.3, 0, TAU); c.fill();
          });
        });
        plain(c); b.step(dt);
      };
    } },

    /* One wants fire, one wants ice. They meet in the middle. */
    duel: { dur: 3400, res: 1, make: function (v) {
      var f = blaze(v, PAL.fire, 260), i2 = blaze(v, PAL.frost, 260), n = meter(), m = meter(), st = puffs(v, "#eef2f6", 130), ns = meter(), far = reach(v);
      return function (t, dt) {
        var a = v.at(), b = v.at2(), i, up = 0.5 - 1.5 * ease(t / 0.5);
        light(v.c); soft(v.c, "#ff6a1c", v.W, v.H * 0.5, far * 0.6, 0.34 * swell(t, 0.14, 0.55)); soft(v.c, "#3f90ff", 0, v.H * 0.5, far * 0.6, 0.34 * swell(t, 0.14, 0.55)); plain(v.c);
        if (t < 0.55) {
          for (i = n(130, dt); i > 0; i--) f.add(a[0], a[1], up + rand(-0.18, 0.18), rand(0.6, 1.3) * far, rand(34, far * 0.13), rand(0.5, 1));
          for (i = m(130, dt); i > 0; i--) i2.add(b[0], b[1], Math.PI - up + rand(-0.18, 0.18), rand(0.6, 1.3) * far, rand(34, far * 0.13), rand(0.5, 1));
        }
        if (t > 0.12 && t < 0.6) for (i = n(60, dt); i > 0; i--) { f.add(rand(0.5, 1.05) * v.W, v.H + 20, -Math.PI / 2 - rand(0, 0.3), rand(0.4, 1.2) * v.H, rand(50, far * 0.13), rand(0.6, 1), 200); i2.add(rand(-0.05, 0.5) * v.W, v.H + 20, -Math.PI / 2 + rand(0, 0.3), rand(0.4, 1.2) * v.H, rand(50, far * 0.13), rand(0.6, 1), 200); }
        f.step(dt); i2.step(dt);
        if (t > 0.26 && t < 0.72) for (i = ns(60, dt); i > 0; i--) st.add(v.W * 0.5 + rand(-40, 40), rand(0, 1) * v.H, rand(-190, 190), -rand(60, 420), rand(50, 130), rand(0.6, 1.2), 0.5);
        st.step(dt);
      };
    } },

    /* A bird made of fire goes up the screen. */
    rebirth: { dur: 3600, res: 1.5, away: [0.07, 0.76], make: function (v) {
      var WING = p2("M2 -8 C18 -26 44 -40 78 -38 C92 -37 102 -32 110 -24 C100 -24 96 -22 92 -18 C100 -16 102 -12 104 -6 C94 -10 88 -9 82 -6 C88 -2 90 3 90 9 C80 3 74 3 68 5 C73 10 74 15 73 21 C63 13 56 12 50 13 C53 18 53 23 51 28 C40 18 26 12 2 12Z");
      var TAIL = p2("M-5 10 C-9 32 -8 52 -22 80 C-8 68 -3 52 -2 40 C-3 60 -3 80 0 104 C3 80 3 60 2 40 C3 52 8 68 22 80 C8 52 9 32 5 10Z");
      var BODY = p2("M0 -42 L3 -33 C7 -31 8 -27 7 -23 C11 -17 11 2 0 22 C-11 2 -11 -17 -7 -23 C-8 -27 -7 -31 -3 -33Z");
      var c = v.c, b = blaze(v, PAL.fire, 520), n = meter(), em = embers(v, ["#ffb347", "#ff7a1c", "#ffe08a"], 80, 0.3), burst = false, far = reach(v);
      return function (t, dt) {
        var o = v.at(), i, g = clamp((t - 0.12) / 0.6, 0, 1), x = o[0] + (v.W / 2 - o[0]) * ease(g * 1.5), y = o[1] + (-v.H * 0.3 - o[1]) * g * g * (1.5 - 0.5 * g), span = v.W * (0.12 + 0.46 * ease(g * 2)), flap = Math.sin(g * 19);
        light(c); soft(c, "#ff6a1c", x, y, far * 0.6, 0.5 * swell(t, 0.1, 0.55)); plain(c);
        if (!burst && t > 0.06) { burst = true; for (i = 0; i < 110; i++) b.add(o[0], o[1], rand(0, TAU), rand(80, 900), rand(30, 110), rand(0.4, 0.9), 200); }
        if (g > 0 && g < 1) for (i = n(430, dt); i > 0; i--) {
          var w = rand(-1, 1), q = Math.abs(w);
          if (i % 4 === 0) b.add(x + rand(-0.05, 0.05) * span, y + rand(-0.1, 0.5) * span, Math.PI / 2 + rand(-0.3, 0.3), rand(60, 420), rand(20, 60), rand(0.3, 0.8), -60);
          else b.add(x + w * span, y - Math.sin(q * 2.3) * span * 0.34 * flap - q * span * 0.12, Math.PI / 2 + rand(-0.5, 0.5), rand(30, 240), (1.15 - q) * span * rand(0.16, 0.3) + 8, rand(0.24, 0.55), -40);
        }
        b.step(dt);
        if (g > 0 && g < 1) {
          light(c); soft(c, "#ff8a2a", x, y, span * 1.15, 0.6); plain(c);
          var s = span / 110 * ease(g * 7);
          [["#d8360f", 1], ["#ff7a1c", 0.86], ["#ffc23c", 0.62], ["#fff3cf", 0.34]].forEach(function (q, j) {
            c.fillStyle = q[0];
            [-1, 1].forEach(function (f) {
              shape(c, x, y, -f * flap * 0.34, f * s, s * (0.9 + 0.22 * flap), function () { c.globalAlpha = 0.94; c.translate(2, -4 + j * 1.5); c.scale(q[1], q[1]); c.fill(WING); });
            });
            shape(c, x, y, Math.sin(g * 11) * 0.06, s, s, function () { c.globalAlpha = 0.94; c.scale(q[1], q[1]); c.fill(TAIL); c.fill(BODY); });
          });
          plain(c);
        }
        em(t, dt);
      };
    } },

    /* Off the top of the screen, and home again. */
    launch: { dur: 4400, res: 1, actor: true, make: function (v) {
      var c = v.c, smoke = puffs(v, "#e9ebee", 230), b = blaze(v, PAL.fire, 200), n = meter(), m = meter();
      return function (t, dt) {
        var x = v.box(), up = -(x.y + x.h + 160), y = 0, j = 0, on = false, i;
        if (t < 0.18) { j = Math.sin(t * 700) * 1.6; on = true; } else if (t < 0.46) { var u = (t - 0.18) / 0.28; y = up * u * u; on = true; } else if (t < 0.6) y = up; else if (t < 0.9) { var d = (t - 0.6) / 0.3; y = up * (1 - d) * (1 - d); on = true; } else { on = t < 0.93; }
        if (v.actor) v.actor.style.transform = "translate(" + j.toFixed(1) + "px," + y.toFixed(1) + "px)";
        var o = v.at(), tx = o[0] + j, ty = o[1] + y;
        if (on) {
          for (i = n(t < 0.46 ? 130 : 70, dt); i > 0; i--) b.add(tx + rand(-4, 4) * v.k, ty, Math.PI / 2 + rand(-0.2, 0.2), rand(200, 620), rand(12, 34) * v.k, rand(0.16, 0.36), 0);
          for (i = m(t < 0.46 ? 95 : 50, dt); i > 0; i--) { var low = y > -60; smoke.add(tx, low ? x.y + x.h : ty + 26, low ? rand(-1, 1) * v.W * 1.5 : rand(-70, 70), low ? rand(-200, 20) : rand(40, 260), rand(26, low ? 120 : 60), rand(0.8, 1.8), 0.5); }
        }
        smoke.step(dt); b.step(dt, 1.2);
      };
    } },

    /* BOO — from edge to edge. */
    haunt: { dur: 3400, res: 1, actor: true, make: function (v) {
      var c = v.c;
      return function (t) {
        var b = v.box(), a = v.actor, on = swell(t, 0.16, 0.8), cx = v.W / 2 - (b.x + b.w / 2), cy = v.H * 0.44 - (b.y + b.h / 2), big = Math.min(v.W * 0.92 / b.w, v.H * 0.62 / b.h);
        plain(c); wash(v, "#060814", 0.62 * on); light(c); soft(c, "#a8c0ff", v.W / 2, v.H * 0.44, v.W * 0.95, 0.24 * on); plain(c);
        if (!a) return;
        var u = t < 0.24 ? ease(t / 0.24) : t < 0.6 ? 1 : 1 - ease((t - 0.6) / 0.36), sway = Math.sin(t * 17) * u, s = 1 + (big - 1) * u;
        a.style.opacity = (1 - 0.12 * u).toFixed(2);
        a.style.transform = "translate(" + (cx * u + sway * v.W * 0.05).toFixed(1) + "px," + (cy * u + Math.cos(t * 21) * 12 * u).toFixed(1) + "px) rotate(" + (sway * 7).toFixed(1) + "deg) scale(" + s.toFixed(3) + ")";
      };
    } },

    /* Flakes as big as your thumb. */
    snowfall: { dur: 4200, res: 2, make: function (v) {
      var c = v.c, list = many(110, function (i) { var z = rand(0.4, 1.5); return { x: rand(0, v.W), y: -rand(0, 1.15) * v.H, z: z, w: rand(0, TAU), a: rand(0, TAU), star: z > 0.95 }; });
      return function (t, dt) {
        var on = swell(t, 0.08, 0.8); wash(v, "#9cc4e8", 0.1 * on); c.strokeStyle = c.fillStyle = "#fff"; c.lineCap = "round";
        list.forEach(function (p) {
          p.y += (200 + 190 * p.z) * dt; p.x += Math.sin(t * 9 + p.w) * 34 * dt; p.a += dt * 0.8;
          if (p.y < -20 || p.y > v.H + 20) return; c.globalAlpha = on * Math.min(1, 0.5 + p.z * 0.4);
          if (!p.star) { c.beginPath(); c.arc(p.x, p.y, 2.6 * p.z, 0, TAU); c.fill(); return; }
          shape(c, p.x, p.y, p.a, 8 * p.z, 8 * p.z, function () { c.lineWidth = 0.15; c.beginPath(); for (var i = 0; i < 6; i++) { var q = i / 6 * TAU, x = Math.cos(q), y = Math.sin(q); c.moveTo(0, 0); c.lineTo(x, y); [-0.6, 0.6].forEach(function (d) { c.moveTo(x * 0.6, y * 0.6); c.lineTo(x * 0.6 + Math.cos(q + d) * 0.3, y * 0.6 + Math.sin(q + d) * 0.3); }); } c.stroke(); });
        });
        plain(c);
      };
    } },

    /* Somebody left the lid off. */
    fireflies: { dur: 4600, res: 1, make: function (v) {
      var c = v.c, o = v.at(), list = many(74, function (i) { return { t: i / 74 * 0.22, tx: rand(0.03, 0.97) * v.W, ty: rand(0.03, 0.97) * v.H, w: rand(0, TAU), f: rand(2, 6), b: rand(5, 13), r: rand(9, 19) }; });
      return function (t) {
        wash(v, "#05080a", 0.52 * swell(t, 0.16, 0.8)); light(c);
        var home = v.at();
        list.forEach(function (p) {
          var u = t < p.t ? 0 : t < 0.72 ? ease((t - p.t) / 0.26) : 1 - ease((t - 0.72) / 0.25);
          var x = home[0] + (p.tx - o[0]) * u + Math.sin(t * p.f * 5 + p.w) * 46 * u, y = home[1] + (p.ty - o[1]) * u + Math.cos(t * p.f * 4 + p.w * 2) * 40 * u, a = u * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * p.b * 5 + p.w), 2));
          soft(c, "#c8f04a", x, y, p.r * 2.1, a * 0.55); soft(c, "#fbffd0", x, y, p.r * 0.42, a);
        });
        plain(c);
      };
    } },

    /* A sky's worth of shooting stars. */
    meteors: { dur: 4000, res: 1.5, make: function (v) {
      var c = v.c, stars = many(110, function () { return { x: rand(0, v.W), y: rand(0, v.H), r: rand(0.7, 2.2), w: rand(0, TAU) }; });
      var list = many(24, function (i) { return { x: rand(-0.1, 1.1) * v.W, y: -40 - rand(0, 80), a: rand(0.95, 1.25), s: rand(700, 1300), t: 0.08 + i * 0.03, l: rand(90, 220), col: any(["#fff4c8", "#cfe0ff", "#ffd0ea"]) }; });
      return function (t, dt) {
        var o = v.at(), on = swell(t, 0.14, 0.82), i; wash(v, "#080a24", 0.72 * on); c.fillStyle = "#fff";
        stars.forEach(function (s) { c.globalAlpha = on * (0.5 + 0.5 * Math.sin(t * 22 + s.w)); c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); });
        light(c); c.lineCap = "round";
        for (i = 0; i < 16; i++) { var u = (t * 3.4 + i / 16) % 1; if (t > 0.62) break; var a = -Math.PI / 2 + (i % 8 - 3.5) * 0.17, d = u * v.H * 0.34; soft(c, "#fff4c8", o[0] + Math.cos(a) * d, o[1] + Math.sin(a) * d + u * u * 90, 9, 1 - u); }
        list.forEach(function (m) {
          if (t < m.t) return; m.x -= Math.cos(m.a) * m.s * dt; m.y += Math.sin(m.a) * m.s * dt; if (m.y > v.H + 240) return;
          var x2 = m.x + Math.cos(m.a) * m.l, y2 = m.y - Math.sin(m.a) * m.l, g = c.createLinearGradient(m.x, m.y, x2, y2); g.addColorStop(0, rgba(m.col, 0.95)); g.addColorStop(1, rgba(m.col, 0));
          c.globalAlpha = on; c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(x2, y2); c.stroke(); soft(c, "#ffffff", m.x, m.y, 11, on);
        });
        plain(c);
      };
    } },

    /* The jar was holding a whole one. */
    galaxy: { dur: 4200, res: 1, make: function (v) {
      var c = v.c, far = Math.min(reach(v) * 0.62, 900), list = many(760, function (i) { var r = Math.pow(Math.random(), 0.72); return { r: r, a: i % 2 * Math.PI + r * 5.4 + (rand(-0.5, 0.5) + rand(-0.5, 0.5)) * (i % 4 ? 1 : 3), s: rand(1.2, 5.4) * (1.3 - r * 0.6) * (i % 9 ? 1 : 1.7), col: any(r < 0.25 ? ["#fff6dc", "#ffe0a8"] : ["#b9a6ff", "#7fd0ff", "#ff9ad8", "#ffffff"]) }; });
      return function (t) {
        var o = v.at(), u = t < 0.36 ? ease(t / 0.36) : t > 0.76 ? 1 - ease((t - 0.76) / 0.22) : 1, x = o[0] + (v.W / 2 - o[0]) * u, y = o[1] + (v.H * 0.46 - o[1]) * u;
        wash(v, "#070418", 0.8 * u); light(c); soft(c, "#6a4ae0", x, y, far * u, 0.4 * u); soft(c, "#ffe9c0", x, y, far * 0.26 * u, 0.8 * u);
        list.forEach(function (p) { var a = p.a + t * 5.4 * (1.5 - p.r), r = p.r * far * u, dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.62; soft(c, p.col, x + dx * 0.94 + dy * 0.3, y + dy - dx * 0.24, p.s * 1.5, u * 0.85); });
        plain(c);
      };
    } },

    /* All over you, and your phone. */
    soak: { dur: 3600, res: 2, make: function (v) {
      var c = v.c, jet = [], n = meter(), far = reach(v);
      var drops = many(90, function () { return { x: rand(0, v.W), y: rand(0, 1) * v.H, r: rand(3, 13), t: rand(0.14, 0.44), vy: 0, slide: Math.random() < 0.45 ? rand(30, 300) : 0 }; });
      return function (t, dt) {
        var o = v.at(), i;
        if (t < 0.44) for (i = n(260, dt); i > 0; i--) { var a = (v.dir > 0 ? -0.2 : -Math.PI + 0.2) + v.dir * -(0.3 + 0.9 * Math.abs(Math.sin(t * 15))) + rand(-0.12, 0.12); jet.push({ x: o[0], y: o[1], vx: Math.cos(a) * rand(0.6, 1.25) * far, vy: Math.sin(a) * rand(0.6, 1.25) * far, r: rand(2, 6.5) }); }
        c.lineCap = "round"; c.strokeStyle = "#bfe9ff";
        each(jet, function (p) { p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > v.H + 40) return false; c.globalAlpha = 0.8; c.lineWidth = p.r; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.016, p.y - p.vy * 0.016); c.stroke(); });
        drops.forEach(function (d) {
          if (t < d.t) return; var u = ease((t - d.t) / 0.03), a = 1 - ease((t - 0.8) / 0.2); if (d.slide && t > d.t + 0.1) { d.vy = Math.min(d.slide, d.vy + 260 * dt); d.y += d.vy * dt; }
          var r = d.r * u, tall = 1 + d.vy / 300; c.globalAlpha = a * 0.5; c.fillStyle = "#7cc8f0"; c.beginPath(); c.ellipse(d.x, d.y, r, r * tall, 0, 0, TAU); c.fill(); c.globalAlpha = a * 0.4; c.strokeStyle = "#e8f9ff"; c.lineWidth = 1; c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(d.x - r * 0.3, d.y - r * 0.4 * tall, r * 0.24, 0, TAU); c.fill();
        });
        plain(c);
      };
    } },

    /* The whole murder. */
    crows: { dur: 3800, res: 2, make: function (v) {
      var c = v.c, o = v.at(); CROW = CROW || [p2("M-13 1 C-6 -4 4 -5 10 -3 L17 -1 L10 1.6 C4 5 -5 4 -13 1Z M-12 1 L-21 -2 L-20 4Z"), p2("M-5 -2 C-7 -12 -3 -20 4 -26 C3 -20 6 -18 5 -14 C8 -12 7 -7 5 -2Z")];
      var list = many(46, function (i) { var L = v.dir * (i % 3 ? 1 : -1); return { t: i * 0.0075, dir: L, vx: rand(0.25, 1), vy: rand(-0.75, 0.2), s: rand(1.1, 3.2), w: rand(0, TAU), f: rand(26, 40), y0: rand(-0.2, 0.3) }; });
      var fall = many(22, function () { return { x: rand(0, v.W), y: rand(-0.6, 0.2) * v.H, w: rand(0, TAU), s: rand(7, 14) }; });
      return function (t, dt) {
        /* a pale evening sky, for them to be black against */
        wash(v, "#a9b4cc", 0.36 * swell(t, 0.14, 0.76)); plain(c);
        list.forEach(function (p) {
          var u = (t - p.t) / 0.66; if (u <= 0 || u >= 1) return; var g = Math.min(1, u * 5), x = o[0] + p.dir * p.vx * v.W * 1.7 * u, y = o[1] + (p.vy * u * 1.1 + p.y0 * Math.sin(u * 3)) * v.H + Math.sin(t * 20 + p.w) * 10;
          shape(c, x, y, p.dir * p.vy * 0.4, p.dir * p.s * g, p.s * g, function () { var q = Math.sin(t * p.f * 3 + p.w); c.fillStyle = "#0b0a10"; c.fill(CROW[0]); c.save(); c.scale(1, q); c.fillStyle = "#1b1924"; c.fill(CROW[1]); c.restore(); c.fillStyle = "#e8e4f0"; c.beginPath(); c.arc(9, -1.6, 0.9, 0, TAU); c.fill(); });
        });
        fall.forEach(function (p) { p.y += 170 * dt; if (p.y < 0) return; shape(c, p.x + Math.sin(t * 13 + p.w) * 28, p.y, Math.sin(t * 13 + p.w) * 0.8 + 0.7, p.s, p.s, function () { c.globalAlpha = 0.9 * (1 - ease((t - 0.8) / 0.2)); c.fillStyle = "#17151f"; c.beginPath(); c.moveTo(-1, 0); c.quadraticCurveTo(0, -0.5, 1, 0); c.quadraticCurveTo(0, 0.4, -1, 0); c.fill(); c.strokeStyle = "#4a4658"; c.lineWidth = 0.08; c.beginPath(); c.moveTo(-1.2, 0); c.lineTo(1, 0); c.stroke(); }); });
        plain(c);
      };
    } },

    /* Hic! Hic! HIC! */
    hiccup: { dur: 3200, res: 1.5, make: function (v) {
      var c = v.c, cols = ["#ff8aa8", "#ffc46a", "#fff08a", "#9af0a8", "#8ad8ff", "#c0a4ff"], list = [], hits = [[0.04, 26, 0.3], [0.26, 46, 0.55], [0.5, 130, 1.15]], next = 0, far = reach(v);
      return function (t, dt) {
        var o = v.at();
        if (next < hits.length && t > hits[next][0]) { var h = hits[next++]; for (var i = 0; i < h[1]; i++) { var a = (v.dir > 0 ? -0.5 : Math.PI + 0.5) + rand(-1.5, 1.5) * (next === 3 ? 1.7 : 0.6), s = rand(0.2, 1) * far * h[2] * 1.5; list.push({ x: o[0], y: o[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: rand(0, TAU), w: rand(-6, 6), s: rand(5, 13), col: any(cols), age: 0, life: rand(0.9, 1.7) }); } }
        light(c);
        each(list, function (p) { p.age += dt; var u = p.age / p.life; if (u >= 1) return false; var d = 1 - 1.8 * dt; p.vx *= d; p.vy = p.vy * d + 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; var q = (1 - u) * (0.7 + 0.3 * Math.sin(p.age * 26));
          soft(c, p.col, p.x, p.y, p.s * 2.2, q * 0.6); shape(c, p.x, p.y, p.a, p.s, p.s, function () { c.globalAlpha = q; c.fillStyle = p.col; c.beginPath(); for (var j = 0; j < 8; j++) { var e = j / 8 * TAU, r = j % 2 ? 0.26 : 1; c.lineTo(Math.cos(e) * r, Math.sin(e) * r); } c.closePath(); c.fill(); }); });
        plain(c);
      };
    } },

    /* One little fireball that thinks it's a firework. */
    fireworks: { dur: 3800, res: 1.5, make: function (v) {
      var c = v.c, W = v.W, H = v.H, sparks = [], shots = [[0.02, 0.5, 0.27, "heart", ["#ff6a8a", "#ffb0c0"]], [0.24, 0.2, 0.46, "ring", ["#8ad8ff", "#e0f4ff"]], [0.32, 0.82, 0.4, "ring", ["#ffd36a", "#fff3c8"]], [0.42, 0.5, 0.62, "ring", ["#b8a0f4", "#ece4ff"]]], fly = [];
      return function (t, dt) {
        var o = v.at(); while (shots.length && t > shots[0][0]) { var s = shots.shift(); fly.push({ u: 0, s: s, x0: o[0], y0: o[1] }); }
        light(c);
        each(fly, function (p) {
          p.u += dt / 0.66; var u = Math.min(1, p.u), x = p.x0 + (p.s[1] * W - p.x0) * u, y = p.y0 + (p.s[2] * H - p.y0) * (1 - (1 - u) * (1 - u)); soft(c, "#ff9a3a", x, y, 24, 0.8); soft(c, "#fff4cf", x, y, 10, 1); sparks.push({ x: x, y: y, vx: rand(-20, 20), vy: rand(0, 60), age: 0, life: 0.4, col: "#ffb347", s: 5 });
          if (p.u < 1) return true;
          var heart = p.s[3] === "heart", n = heart ? 120 : 84;
          for (var i = 0; i < n; i++) { var a = i / n * TAU, k = heart ? W * 0.075 : rand(0.75, 1) * W * 1.05, vx, vy; if (heart) { vx = 16 * Math.pow(Math.sin(a), 3) * k / 4.6; vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k / 4.6; } else { vx = Math.cos(a) * k * (i % 2 ? 1 : 0.6); vy = Math.sin(a) * k * (i % 2 ? 1 : 0.6); }
            sparks.push({ x: x, y: y, vx: vx * 1.5, vy: vy * 1.5, age: 0, life: rand(1, 1.5), col: p.s[4][i % 2], s: rand(6, 10) }); }
          return false;
        });
        each(sparks, function (p) { p.age += dt; var u = p.age / p.life; if (u >= 1) return false; var d = 1 - 2.5 * dt; p.vx *= d; p.vy = p.vy * d + 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; soft(c, p.col, p.x, p.y, p.s * 1.5, (1 - u) * 0.9); soft(c, "#ffffff", p.x, p.y, p.s * 0.5, 1 - u); });
        plain(c);
      };
    } },

    /* Bubbles all the way up, and the fish get out for a bit. */
    bubbles: { dur: 4000, res: 2, make: function (v) {
      var c = v.c, o = v.at(), list = many(90, function (i) { return { x: rand(0, v.W), y: v.H + rand(0, 0.9) * v.H, r: rand(4, 24), vy: rand(260, 560), w: rand(0, TAU) }; });
      var fish = many(7, function (i) { return { t: 0.05 + i * 0.05, d: i % 2 ? 1 : -1, y: rand(0.12, 0.88), s: rand(14, 30), col: [["#ff8a3d", "#fff"], ["#ffd23f", "#4a7bd0"], ["#4aa3ff", "#cfe8ff"]][i % 3], w: rand(0, TAU) }; });
      return function (t, dt) {
        wash(v, "#1a7ab0", 0.3 * swell(t, 0.14, 0.78));
        fish.forEach(function (f) { var u = (t - f.t) / 0.62; if (u <= 0 || u >= 1) return; var x = o[0] + (f.d > 0 ? v.W * 1.15 - o[0] : -v.W * 0.15 - o[0]) * u, y = o[1] + (f.y * v.H - o[1]) * ease(u * 1.8) + Math.sin(t * 22 + f.w) * 16, s = f.s * Math.min(1, u * 6);
          shape(c, x, y, Math.cos(t * 22 + f.w) * 0.16, s * f.d, s, function () { c.globalAlpha = 1; var q = Math.sin(t * 80 + f.w) * 0.25; c.fillStyle = f.col[0]; c.beginPath(); c.moveTo(-0.7, 0); c.lineTo(-1.6, -0.6 + q); c.lineTo(-1.35, q * 0.5); c.lineTo(-1.6, 0.6 + q); c.closePath(); c.fill(); c.beginPath(); c.ellipse(0, 0, 1, 0.6, 0, 0, TAU); c.fill(); c.fillStyle = f.col[1]; c.fillRect(-0.22, -0.56, 0.2, 1.12); c.fillRect(0.22, -0.54, 0.12, 1.08); c.fillStyle = "#fff"; c.beginPath(); c.arc(0.58, -0.14, 0.19, 0, TAU); c.fill(); c.fillStyle = "#12202c"; c.beginPath(); c.arc(0.63, -0.14, 0.1, 0, TAU); c.fill(); }); });
        list.forEach(function (p) { p.y -= p.vy * dt; var x = p.x + Math.sin(t * 14 + p.w) * 16; if (p.y < -30 || p.y > v.H + 30) return; c.globalAlpha = 0.16; c.fillStyle = "#dff4ff"; c.beginPath(); c.arc(x, p.y, p.r, 0, TAU); c.fill(); c.globalAlpha = 0.85; c.strokeStyle = "#eefaff"; c.lineWidth = 1.5; c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x - p.r * 0.38, p.y - p.r * 0.4, p.r * 0.26, p.r * 0.15, -0.7, 0, TAU); c.fill(); });
        plain(c);
      };
    } },

    /* The fire pops, and the sparks go up and up. */
    sparks: { dur: 3600, res: 1, make: function (v) {
      var c = v.c, b = blaze(v, PAL.fire, 160), n = meter(), m = meter(), list = [];
      return function (t, dt) {
        var o = v.at(), i; light(c); soft(c, "#ff8a2a", o[0], o[1], v.H * 0.55, 0.36 * swell(t, 0.1, 0.7) * (0.9 + 0.1 * Math.sin(t * 70))); plain(c);
        if (t < 0.4) for (i = n(120, dt); i > 0; i--) b.add(o[0] + rand(-12, 12), o[1] + 10, -Math.PI / 2 + rand(-0.3, 0.3), rand(120, 460), rand(18, 46), rand(0.3, 0.6));
        b.step(dt);
        if (t < 0.55) for (i = m(120, dt); i > 0; i--) list.push({ x: o[0], y: o[1], vx: rand(-1, 1) * v.W * 0.55, vy: -rand(0.35, 1.05) * v.H, w: rand(0, TAU), s: rand(3, 7), age: 0, life: rand(0.8, 1.7) });
        light(c); each(list, function (p) { p.age += dt; var u = p.age / p.life; if (u >= 1) return false; p.vx *= 1 - 0.9 * dt; p.vy *= 1 - 0.6 * dt; p.x += (p.vx + Math.sin(p.age * 8 + p.w) * 80) * dt; p.y += p.vy * dt; soft(c, "#ff9a3a", p.x, p.y, p.s * 2, (1 - u) * 0.8); soft(c, "#fff0b0", p.x, p.y, p.s * 0.8, 1 - u); }); plain(c);
      };
    } }
  };

  /* ----------------------------------------------------------- playing */

  /* Run an effect on a canvas laid in `stage`. o has at/at2/box (functions),
     dir, k, actor and r. Calls frame() before each frame — false stops it.
     Returns { stop, dur }. */
  function play(name, stage, o) {
    var e = E[name];
    if (!e) return null;
    var cv = document.createElement("canvas"), c = cv.getContext("2d");
    var W = stage.clientWidth, H = stage.clientHeight;
    var d = Math.min(e.res || 1, root.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(W * d)); cv.height = Math.max(1, Math.round(H * d));
    stage.insertBefore(cv, stage.firstChild);
    var v = { c: c, W: W, H: H, at: o.at, at2: o.at2 || o.at, box: o.box, dir: o.dir || 1, k: o.k || 1, actor: o.actor || null, r: o.r || {} };
    var draw = e.make(v), t = 0, last = 0, raf = 0, off = false;
    function frame(now) {
      if (off) return;
      /* A slow frame, or the app in the background, doesn't skip ahead. */
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now; t += dt * 1000 / e.dur;
      if (t >= 1 || o.frame && o.frame(Math.min(1, t)) === false) { c.clearRect(0, 0, cv.width, cv.height); if (o.done) o.done(); return; }
      c.setTransform(d, 0, 0, d, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.clearRect(0, 0, W, H);
      draw(t, dt);
      raf = root.requestAnimationFrame(frame);
    }
    raf = root.requestAnimationFrame(frame);
    return { dur: e.dur, stop: function () { off = true; root.cancelAnimationFrame(raf); cv.width = cv.height = 0; } };
  }

  SV.spectacle = { EFFECTS: E, play: play, has: function (n) { return Object.prototype.hasOwnProperty.call(E, n); } };
})(typeof window !== "undefined" ? window : globalThis);
