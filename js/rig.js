/* ==========================================================================
   rig.js — what makes a drawing a puppet: joints for the dragons, animals
   and everything else on the shelf that moves.

   A drawing is a string of SVG (decor.js). part() wraps a piece of it in a
   group that turns about a joint, and says how: an `m-*` class (style.css,
   "living things") is the kind of movement, and the amount, the length of
   one cycle and where in it to start go along as --a, --t and --d.

   Three things make it look alive rather than wound up:

     chains     a neck or a tail is cut into a few lengths, each hanging off
                the one before (chain). They all swing the same way, each a
                little later than the last, so a wave runs out to the tip.
     lag        whatever hangs off something else moves after it.
     odd times  breathing, looking round, blinking and a flick of the tail
                each have their own length of cycle, so the same moment never
                quite comes round again.

   At rest (Reduce Motion, or a browser without animation) every joint is at
   zero and the drawing is exactly as drawn.

   watch() stops whatever has scrolled out of sight, so a long shelf or the
   whole catalogue costs no more than what you can see.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};

  function n2(v) { return String(Math.round(v * 100) / 100); }

  /* A spread of starting points, the same every time the app loads, so no
     two things on the shelf move in step. */
  var turn = 0;
  function stagger(t) {
    turn = (turn + 0.618034) % 1;
    return -turn * t;
  }

  /* kind   the movement: "sway", "look", "blink", "breathe" … (m-*)
     x, y   the joint it turns about
     o      a    how much: degrees for a turn, px for a slide, a fraction
                 for breathing
            t    seconds a cycle takes
            d    seconds into the cycle it starts (negative; by default,
                 somewhere of its own)
            cls  more classes
            css  more style */
  function part(kind, x, y, o, inner) {
    var t = o.t || 5;
    var d = o.d == null ? stagger(t) : o.d;
    return '<g class="m m-' + kind + (o.cls ? " " + o.cls : "") + '" style="transform-origin:' + n2(x) + "px " + n2(y) + "px;--a:" +
      n2(o.a || 0) + (UNIT[kind] == null ? "deg" : UNIT[kind]) + ";--t:" + n2(t) + "s;--d:" + n2(d) + "s" + (o.css ? ";" + o.css : "") + '">' + inner + "</g>";
  }
  var UNIT = { breathe: "", bob: "px", slide: "px", lift: "px", blink: "", puff: "", pop: "", spin: "", fade: "", glare: "px", read: "px", doze: "", page: "", glow: "", fin: "", flap: "", fan: "", hop: "px", roam: "px", drift: "px", bubble: "", drain: "", fill: "", flip: "", front: "", tumble: "" };

  /* A limb of several joints, root first. Each link is { x, y, a, art };
     every one carries all those after it. o.t is the cycle, o.lag how long
     the wave takes from one joint to the next, o.kind the movement. */
  function chain(links, o) {
    var t = o.t || 5, lag = o.lag == null ? t * 0.09 : o.lag;
    var d = o.d == null ? stagger(t) : o.d;
    d -= Math.ceil(links.length * lag / t) * t;      /* under way from the start */
    var html = "";
    for (var i = links.length - 1; i >= 0; i--) {
      var l = links[i];
      html = part(o.kind || "sway", l.x, l.y, { a: l.a, t: t, d: d + i * lag, cls: o.cls }, l.art + html);
    }
    return html;
  }

  /* A wing: mostly folded back and shifting with the breath, and every so
     often shaken out with a couple of beats. */
  function wing(x, y, o, inner) {
    var t = o.t || 11, d = o.d == null ? -(t * 0.12 + ((turn * 7) % 1) * t * 0.4) : o.d;
    return part("wing", x, y, { a: o.a || 12, t: t, d: d, cls: o.cls },
      part("sway", x, y, { a: o.b || 4, t: o.bt || 4.8, d: o.bd }, inner));
  }

  /* An eye that blinks: it closes to a line about its middle. */
  function blink(x, y, inner, t) { return part("blink", x, y, { t: t || 5.5 + ((turn * 5) % 1) * 2.4 }, inner); }

  /* A puff of smoke, breath or steam, now and then, drifting off by (dx, dy). */
  function puff(x, y, r, fill, dx, dy, o) {
    o = o || {};
    return '<g transform="translate(' + x + " " + y + ')">' +
      part("puff", 0, 0, { t: o.t || 7, d: o.d, css: "--x:" + dx + "px;--y:" + dy + "px" }, '<circle r="' + r + '" fill="' + fill + '"/>') + "</g>";
  }

  /* ------------------------------------------------------------ ribbons */

  /* A limb drawn between two edges, each a run of curves given as plain
     numbers: start, then (control, control, end) as often as it takes.
     strip() cuts out the piece from v0 to v1 along it (0 is the root; each
     curve is 1 long) and lo to hi across it (0 is edge A, 1 is edge B).
     knuckle() is a round end at v: a link finishes in one, under whatever
     is painted on it, and the next link starts on top of it, so that the
     outline stays whole when the joint bends. */
  function curve(nums) {
    var p = nums.trim().split(/[\s,]+/).map(Number), segs = [];
    for (var i = 0; i + 8 <= p.length; i += 6) segs.push(p.slice(i, i + 8));
    return segs;
  }
  function along(segs, v) {
    var i = Math.max(0, Math.min(segs.length - 1, Math.floor(v))), t = Math.max(0, Math.min(1, v - i)), s = segs[i], u = 1 - t;
    var a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * s[0] + b * s[2] + c * s[4] + d * s[6], a * s[1] + b * s[3] + c * s[5] + d * s[7]];
  }
  function ribbon(a, b) {
    var A = curve(a), B = curve(b), L = A.length;
    function at(v, k) { var p = along(A, v), q = along(B, v); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }
    function strip(v0, v1, lo, hi) {
      v0 = Math.max(0, v0); v1 = Math.min(L, v1);
      var n = Math.max(2, Math.ceil((v1 - v0) * 12)), up = [], down = [];
      for (var i = 0; i <= n; i++) {
        var v = v0 + (v1 - v0) * i / n;
        up.push(at(v, lo || 0).map(n2).join(" "));
        down.unshift(at(v, hi == null ? 1 : hi).map(n2).join(" "));
      }
      return "M" + up.concat(down).join("L") + "Z";
    }
    function knuckle(v, fill) {
      /* half as wide as the limb is thick, measured square to the way it runs */
      var c = at(v, 0.5), a = at(Math.max(0, v - 0.05), 0.5), b = at(Math.min(L, v + 0.05), 0.5), p = at(v, 0), q = at(v, 1);
      var dx = b[0] - a[0], dy = b[1] - a[1], thick = Math.abs((p[0] - q[0]) * dy - (p[1] - q[1]) * dx) / (Math.hypot(dx, dy) || 1);
      return '<circle cx="' + n2(c[0]) + '" cy="' + n2(c[1]) + '" r="' + n2(thick * 0.47) + '" fill="' + fill + '"/>';
    }
    /* One length of it, from the joint at v0 to the one at v1. */
    function link(v0, v1, fill) { return '<path d="' + strip(v0 - 0.03, v1) + '" fill="' + fill + '"/>' + (v1 < L ? knuckle(v1, fill) : ""); }
    return { at: at, strip: strip, knuckle: knuckle, link: link, length: L };
  }

  /* ------------------------------------------------------- out of sight */

  var eye = null;
  function watch(el) {
    if (!el || !root.IntersectionObserver) return;
    if (!eye) {
      eye = new IntersectionObserver(function (list) {
        list.forEach(function (e) {
          if (!e.target.isConnected) { eye.unobserve(e.target); return; }
          e.target.classList.toggle("resting", !e.isIntersecting);
        });
      }, { rootMargin: "60px" });
    }
    Array.prototype.forEach.call(el.querySelectorAll("svg"), function (s) {
      if (s.querySelector(".m, [class*='a-'], [class*='e-'], .flame")) eye.observe(s);
    });
  }

  SV.rig = { part: part, chain: chain, wing: wing, blink: blink, puff: puff, ribbon: ribbon, watch: watch, stagger: stagger };
})(typeof window !== "undefined" ? window : globalThis);
