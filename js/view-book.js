/* ==========================================================================
   view-book.js — the book you tapped.

   The book comes off the shelf spine-first and turns to show its cover: a
   real 3D object (spine, cover, page edges) built from the same spine the
   shelf draws and the stored cover. Drag it to turn it yourself. Below it, a
   library card: title, author, when you finished it, your rating and notes.
   And how it stands on the shelf: spine out, or cover out for a favorite.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui;

  var BOOK_H = 210;
  var RATIO = S.COVER_RATIO;
  var REST_ANGLE = 30;

  /* A cover for a book with no cover image: its spine colors, set like a
     plain cloth edition. */
  function drawnCover(b) {
    var sp = b.spine;
    return '<div class="dc" style="background:' + sp.bg + ";color:" + sp.ink + ";--accent:" + sp.accent + '">' +
      '<span class="dc-frame"></span>' +
      '<span class="dc-title">' + U.esc(U.spineTitle(b.title)) + "</span>" +
      (b.author ? '<span class="dc-author">' + U.esc(b.author) + "</span>" : "") +
      "</div>";
  }

  function book3d(b) {
    var d = S.dims(b);
    var h = BOOK_H;
    var t = Math.max(8, Math.round(d.w * h / d.h));
    var kind = b.audio ? "audio" : b.format;
    var w = Math.round(h * (RATIO[kind] || 0.65));
    return '<div class="stage3d" data-turn>' +
      '<div class="book3d fmt-' + kind + '" style="--w:' + w + "px;--h:" + h + "px;--t:" + t + 'px">' +
        '<div class="b3" style="--a:' + REST_ANGLE + 'deg">' +
          '<div class="b3-face b3-front">' + (b.cover ? '<img alt="" class="b3-img">' : drawnCover(b)) + "</div>" +
          '<div class="b3-face b3-spine"></div>' +
          '<div class="b3-face b3-pages"></div>' +
          '<div class="b3-face b3-back" style="background:' + S.colorOf(b) + '"></div>' +
        "</div>" +
      "</div>" +
      '<div class="b3-shadow"></div>' +
    "</div>";
  }

  /* id: the book. order: ids in shelf order, for the arrows. */
  function show(id, order) {
    var b = S.get(id);
    if (!b) return;
    order = order || [id];
    var pos = order.indexOf(id);
    var yearList = S.inYear(U.yearOf(b.finished));
    var nth = yearList.indexOf(b) + 1;
    var F = S.FORMATS[b.format];

    SV.app.pull(id);

    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head book-head">' +
        '<button type="button" class="nav-btn" data-act="prev" aria-label="Previous book"' + (pos > 0 ? "" : " disabled") + ">‹</button>" +
        '<span class="nav-pos">' + (pos + 1) + " of " + order.length + "</span>" +
        '<button type="button" class="nav-btn" data-act="next" aria-label="Next book"' + (pos < order.length - 1 ? "" : " disabled") + ">›</button>" +
        '<button type="button" class="text-btn" data-act="close">Done</button>' +
      "</div>" +
      book3d(b) +
      '<article class="card">' +
        '<h2 class="card-title">' + U.esc(b.title) + "</h2>" +
        (b.author ? '<p class="card-author">' + U.esc(b.author) + "</p>" : "") +
        (b.audio ? '<p class="card-how">' + U.icon("audio", 15) + "Listened" + (b.minutes ? " · " + U.hmLong(b.minutes) : "") + "</p>" : "") +
        UI.stars(b.rating) +
        '<div class="card-stamp-row">' +
          '<span class="stamp"><small>Finished</small>' + U.fmtDate(b.finished, "stamp") + "</span>" +
          '<span class="card-nth">The ' + UI.ordinal(nth) + " book<br>of " + U.yearOf(b.finished) + "</span>" +
        "</div>" +
        '<dl class="card-facts">' +
          (b.audio
            ? "<div><dt>Length</dt><dd>" + (b.minutes ? U.hm(b.minutes) : '<button type="button" class="link-btn small" data-act="edit">Add it</button>') + "</dd></div>" +
              "<div><dt>Format</dt><dd>" + S.AUDIO.label + "</dd></div>" +
              (b.pages ? "<div><dt>Print pages</dt><dd>" + U.num(b.pages) + "</dd></div>" : "")
            : "<div><dt>Pages</dt><dd>" + (b.pages ? U.num(b.pages) : "—") + "</dd></div>" +
              "<div><dt>Format</dt><dd>" + F.label + "</dd></div>") +
        "</dl>" +
        (b.notes ? '<p class="card-notes">' + U.esc(b.notes).replace(/\n/g, "<br>") + "</p>" : "") +
      "</article>" +
      '<section class="shelf-way">' +
        '<p class="pv-label" id="wayLabel">On your shelf</p>' +
        '<div class="seg seg-2" role="radiogroup" aria-labelledby="wayLabel">' +
          wayBtn(false, b.faceOut, spineIcon() + "Spine out") +
          wayBtn(true, b.faceOut, coverIcon() + "Cover out") +
        "</div>" +
        '<p class="fine">Cover out stands it facing the room, the way you’d show off a favorite. It takes up more of the shelf.</p>' +
      "</section>" +
      '<section class="spine-note">' +
        (b.spinePhoto
          ? "<p><b>Spine:</b> your photo of the real one.</p>" +
            '<div class="btn-row"><button type="button" class="btn ghost" data-act="photo">Retake photo</button>' +
            '<button type="button" class="btn ghost" data-act="drawn">Use the drawn spine</button></div>'
          : "<p><b>Spine:</b> " + (b.spine.style === SV.spineart.STYLE ? "made from the cover" : "drawn in " + (b.spine.src === "cover" ? "the cover’s colors" : "a cloth color")) +
            ". If you have the book to hand, you can use a photo of the real one.</p>" +
            '<button type="button" class="btn ghost" data-act="photo">' + camIcon() + " Photograph the real spine</button>") +
      "</section>" +
      '<div class="btn-row foot">' +
        '<button type="button" class="btn ghost" data-act="edit">Edit details</button>' +
        '<button type="button" class="btn ghost danger" data-act="remove">Remove</button>' +
      "</div>",
      { cls: "tall book-sheet" }
    );

    /* The spine and cover, from IndexedDB. */
    var spineFace = body.querySelector(".b3-spine");
    var faceDims = { w: parseInt(body.querySelector(".book3d").style.getPropertyValue("--t"), 10), h: BOOK_H };
    spineFace.appendChild(SV.spine.render(b, faceDims, { tag: "div" }));
    if (b.cover) {
      SV.images.url(SV.images.coverKey(b.id)).then(function (u) {
        var img = body.querySelector(".b3-img");
        if (!img) return;
        if (u) img.src = u;
        else img.parentNode.innerHTML = drawnCover(b);
      });
    }

    wireTurn(body.querySelector("[data-turn]"));

    body.onclick = function (ev) {
      var star = ev.target.closest("[data-star]");
      if (star) {
        var r = Number(star.dataset.star);
        var cur = S.get(id);
        if (!cur) return;   /* just removed, and the card is still sliding away */
        var next = cur.rating === r ? 0 : r;
        S.update(id, { rating: next });
        UI.paintStars(body.querySelector(".stars"), next);
        SV.app.refresh({ keepSheet: true });
        return;
      }
      var way = ev.target.closest("[data-face]");
      if (way) { setFace(body, id, way.dataset.face === "1"); return; }
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      var act = a.dataset.act;
      if (act === "close") UI.closeSheet();
      else if (act === "prev" && pos > 0) show(order[pos - 1], order);
      else if (act === "next" && pos < order.length - 1) show(order[pos + 1], order);
      else if (act === "edit") SV.form.edit(id, order);
      else if (act === "remove") SV.app.removeBook(id);
      else if (act === "photo") SV.app.photographSpine(id, function () { show(id, order); });
      else if (act === "drawn") SV.app.dropSpinePhoto(id, function () { show(id, order); });
    };
  }

  function wayBtn(face, cur, label) {
    return '<button type="button" role="radio" data-face="' + (face ? 1 : 0) + '" aria-checked="' + (face === !!cur) + '">' + label + "</button>";
  }
  function spineIcon() {
    return '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><rect x="3" y="3" width="4" height="14" rx="1" fill="currentColor"/><rect x="8.5" y="5" width="3.5" height="12" rx="1" fill="currentColor" opacity=".6"/><rect x="13.5" y="2" width="4" height="15" rx="1" fill="currentColor"/></svg>';
  }
  function coverIcon() {
    return '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><rect x="4" y="2" width="12" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 7 H13 M7 10 H11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }

  /* Turn it round on the shelf — and turn the book in your hand to match
     for a moment, cover or spine to the front. */
  function setFace(body, id, face) {
    var b = S.get(id);
    if (!b || b.faceOut === face) return;
    S.update(id, { faceOut: face });
    Array.prototype.forEach.call(body.querySelectorAll("[data-face]"), function (btn) {
      btn.setAttribute("aria-checked", String((btn.dataset.face === "1") === face));
    });
    SV.app.refresh({ keepSheet: true, glide: true });
    var b3 = body.querySelector(".b3");
    if (b3) {
      b3.style.setProperty("--a", (face ? 0 : 90) + "deg");
      clearTimeout(b3._settle);
      b3._settle = setTimeout(function () { b3.style.setProperty("--a", REST_ANGLE + "deg"); }, 1100);
    }
    UI.toast(face ? "Standing cover out on your shelf." : "Back to spine out.");
  }

  /* Drag sideways to turn the book; it settles back when you let go. */
  function wireTurn(stage) {
    var b3 = stage.querySelector(".b3");
    var start = null;
    stage.addEventListener("pointerdown", function (ev) {
      start = { x: ev.clientX, id: ev.pointerId, a: REST_ANGLE };
      try { stage.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic pointer */ }
      b3.classList.add("turning");
    });
    stage.addEventListener("pointermove", function (ev) {
      if (!start || ev.pointerId !== start.id) return;
      var a = U.clamp(REST_ANGLE + (ev.clientX - start.x) * 0.6, -100, 140);
      b3.style.setProperty("--a", a + "deg");
    });
    function end(ev) {
      if (!start || ev.pointerId !== start.id) return;
      start = null;
      b3.classList.remove("turning");
      b3.style.setProperty("--a", REST_ANGLE + "deg");
    }
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
  }

  function camIcon() {
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  }

  SV.bookView = { show: show, drawnCover: drawnCover, camIcon: camIcon };
})(typeof window !== "undefined" ? window : globalThis);
