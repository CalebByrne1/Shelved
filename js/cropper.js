/* ==========================================================================
   cropper.js — turn a photo of a book into a photo of its spine.

   Full-screen: the photo, a frame shaped like a spine to drag into place
   (edges and corners resize it, the middle moves it), a quarter-turn button
   for a book photographed lying down, and a straighten slider for one held
   a little crooked.

   open(file) resolves { blob, aspect, color } — a JPEG at most 900px tall,
   its width ÷ height, and its main color — or null when cancelled.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, P = SV.palette;

  var MAX_SRC = 2000;   /* longest side we work at; phone photos are huge */
  var OUT_H = 900;
  var MIN_BOX = 16;     /* px on screen */

  function open(file) {
    return P.loadImage(file).then(function (img) {
      return run(P.drawScaled(img, MAX_SRC, MAX_SRC));
    });
  }

  function run(base) {
    return new Promise(function (resolve) {
      var quarter = 0, fine = 0;
      var rot = null;                 /* the rotated working canvas */
      var rect = null;                /* the frame, 0–1 of rot's size */
      var disp = { x: 0, y: 0, w: 1, h: 1 };

      var el = document.createElement("div");
      el.className = "crop";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-label", "Frame the spine");
      el.innerHTML =
        '<div class="crop-top">' +
          '<button type="button" class="crop-btn" data-act="cancel">Cancel</button>' +
          "<strong>Frame the spine</strong>" +
          '<button type="button" class="crop-btn primary" data-act="done">Use spine</button>' +
        "</div>" +
        '<div class="crop-stage">' +
          '<canvas class="crop-canvas"></canvas>' +
          '<div class="crop-box">' +
            '<i data-h="n"></i><i data-h="s"></i><i data-h="e"></i><i data-h="w"></i>' +
            '<i data-h="ne"></i><i data-h="nw"></i><i data-h="se"></i><i data-h="sw"></i>' +
          "</div>" +
        "</div>" +
        '<div class="crop-tools">' +
          '<button type="button" class="crop-btn" data-act="rotate" aria-label="Turn a quarter">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v7h-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Turn</button>' +
          '<label class="crop-straighten"><span>Straighten</span>' +
            '<input type="range" min="-20" max="20" step="0.5" value="0" aria-label="Straighten"></label>' +
        "</div>" +
        '<p class="crop-hint">Stand the book up so the title reads top to bottom, then drag the frame to fit just the spine.</p>';

      document.body.appendChild(el);
      document.documentElement.classList.add("locked");

      var stage = el.querySelector(".crop-stage");
      var canvas = el.querySelector(".crop-canvas");
      var box = el.querySelector(".crop-box");
      var slider = el.querySelector("input[type=range]");

      function renderRotated() {
        var a = (quarter * 90 + fine) * Math.PI / 180;
        var w = base.width, h = base.height;
        var cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
        var W = Math.round(w * cos + h * sin), H = Math.round(w * sin + h * cos);
        rot = document.createElement("canvas");
        rot.width = W; rot.height = H;
        var c = rot.getContext("2d");
        c.fillStyle = "#000";
        c.fillRect(0, 0, W, H);
        c.translate(W / 2, H / 2);
        c.rotate(a);
        c.drawImage(base, -w / 2, -h / 2);

        canvas.width = W; canvas.height = H;
        canvas.getContext("2d").drawImage(rot, 0, 0);
        layout();
      }

      /* Fit the canvas in the stage, and work out where it landed. */
      function layout() {
        if (!rot) return;
        var sw = stage.clientWidth, sh = stage.clientHeight;
        var k = Math.min(sw / rot.width, sh / rot.height);
        disp.w = rot.width * k; disp.h = rot.height * k;
        disp.x = (sw - disp.w) / 2; disp.y = (sh - disp.h) / 2;
        canvas.style.width = disp.w + "px";
        canvas.style.height = disp.h + "px";
        canvas.style.left = disp.x + "px";
        canvas.style.top = disp.y + "px";
        if (!rect) defaultRect();
        clampRect();
        place();
      }

      /* A spine-shaped frame in the middle: tall, about a seventh as wide. */
      function defaultRect() {
        var hPx = disp.h * 0.9;
        var wPx = U.clamp(hPx * 0.15, MIN_BOX * 2, disp.w * 0.9);
        rect = { x: (1 - wPx / disp.w) / 2, y: 0.05, w: wPx / disp.w, h: 0.9 };
      }

      function clampRect() {
        var minW = MIN_BOX / disp.w, minH = MIN_BOX / disp.h;
        rect.w = U.clamp(rect.w, minW, 1);
        rect.h = U.clamp(rect.h, minH, 1);
        rect.x = U.clamp(rect.x, 0, 1 - rect.w);
        rect.y = U.clamp(rect.y, 0, 1 - rect.h);
      }

      function place() {
        box.style.left = (disp.x + rect.x * disp.w) + "px";
        box.style.top = (disp.y + rect.y * disp.h) + "px";
        box.style.width = (rect.w * disp.w) + "px";
        box.style.height = (rect.h * disp.h) + "px";
      }

      /* ------------------------------------------------------ dragging */

      var drag = null;

      box.addEventListener("pointerdown", function (ev) {
        ev.preventDefault();
        drag = {
          id: ev.pointerId,
          handle: ev.target.dataset.h || "move",
          x: ev.clientX, y: ev.clientY,
          start: { x: rect.x, y: rect.y, w: rect.w, h: rect.h }
        };
        try { box.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic pointer */ }
        box.classList.add("dragging");
      });

      box.addEventListener("pointermove", function (ev) {
        if (!drag || ev.pointerId !== drag.id) return;
        var dx = (ev.clientX - drag.x) / disp.w, dy = (ev.clientY - drag.y) / disp.h;
        var s = drag.start, h = drag.handle;
        var minW = MIN_BOX / disp.w, minH = MIN_BOX / disp.h;
        var x0 = s.x, y0 = s.y, x1 = s.x + s.w, y1 = s.y + s.h;

        if (h === "move") {
          rect.x = U.clamp(s.x + dx, 0, 1 - s.w);
          rect.y = U.clamp(s.y + dy, 0, 1 - s.h);
        } else {
          if (h.indexOf("w") >= 0) x0 = U.clamp(s.x + dx, 0, x1 - minW);
          if (h.indexOf("e") >= 0) x1 = U.clamp(x1 + dx, x0 + minW, 1);
          if (h.indexOf("n") >= 0) y0 = U.clamp(s.y + dy, 0, y1 - minH);
          if (h.indexOf("s") >= 0) y1 = U.clamp(y1 + dy, y0 + minH, 1);
          rect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
        }
        place();
      });

      function endDrag(ev) {
        if (!drag || ev.pointerId !== drag.id) return;
        drag = null;
        box.classList.remove("dragging");
      }
      box.addEventListener("pointerup", endDrag);
      box.addEventListener("pointercancel", endDrag);

      /* -------------------------------------------------------- tools */

      slider.addEventListener("input", function () {
        fine = Number(slider.value);
        renderRotated();
      });

      function onResize() { layout(); }
      window.addEventListener("resize", onResize);

      function finish(result) {
        window.removeEventListener("resize", onResize);
        document.removeEventListener("keydown", onKey);
        el.classList.add("closing");
        setTimeout(function () { el.remove(); }, 180);
        if (!document.querySelector(".sheet:not([hidden])")) document.documentElement.classList.remove("locked");
        resolve(result);
      }

      function onKey(ev) { if (ev.key === "Escape") finish(null); }
      document.addEventListener("keydown", onKey);

      el.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "cancel") finish(null);
        else if (act === "rotate") {
          quarter = (quarter + 1) % 4;
          rect = null;
          renderRotated();
        } else if (act === "done" && rect) {
          b.disabled = true;
          crop().then(finish, function () { finish(null); });
        }
      });

      function crop() {
        var sx = rect.x * rot.width, sy = rect.y * rot.height;
        var sw = rect.w * rot.width, sh = rect.h * rot.height;
        var outH = Math.round(Math.min(OUT_H, sh));
        var outW = Math.max(1, Math.round(sw * outH / sh));
        var out = document.createElement("canvas");
        out.width = outW; out.height = outH;
        var c = out.getContext("2d");
        c.imageSmoothingQuality = "high";
        c.drawImage(rot, sx, sy, sw, sh, 0, 0, outW, outH);
        var pal = P.ofCanvas(out);
        return P.canvasBlob(out, 0.88).then(function (blob) {
          return { blob: blob, aspect: sw / sh, color: pal ? pal.dominant : null };
        });
      }

      requestAnimationFrame(renderRotated);
    });
  }

  SV.cropper = { open: open };
})(typeof window !== "undefined" ? window : globalThis);
