/* ==========================================================================
   shelf.js — the bookcase.

   Lays the year's spines onto shelves as wide as the screen, always shows
   at least three shelves (an empty bookcase still looks like a bookcase),
   ends the last shelf with a dashed slot for the next book, and stands the
   decorations where they belong: a locked one stays on its spot and the
   books step around it; an unlocked one sits in the space after the books.
   store.layout does the arithmetic; this turns it into elements, each
   placed at its own x along its shelf.

   The bookcase's material is a data-look attribute; style.css does the rest.
   A theme also stands its topper on the crown and drifts its fx across
   the back of each shelf (themes.js).
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var S = SV.store;

  var GAP = 1;            /* px between neighbouring spines */
  var MIN_ROWS = 3;
  var SLOT_W = 30;

  function rowEl() {
    var r = document.createElement("div");
    r.className = "row";
    return r;
  }

  function boardEl() {
    var b = document.createElement("div");
    b.className = "board";
    return b;
  }

  /* Where every book and decoration is on screen now, to animate from. */
  function positions(rootEl) {
    var map = {};
    Array.prototype.forEach.call(rootEl.querySelectorAll(".book[data-id], .decor[data-decor]"), function (el) {
      var k = el.dataset.id ? "b:" + el.dataset.id : "d:" + el.dataset.decor;
      map[k] = el.getBoundingClientRect();
    });
    return map;
  }

  /* Slide everything that moved from where it was to where it is now. */
  function glide(rootEl, before) {
    var moved = [];
    Array.prototype.forEach.call(rootEl.querySelectorAll(".book[data-id], .decor[data-decor]"), function (el) {
      var k = el.dataset.id ? "b:" + el.dataset.id : "d:" + el.dataset.decor;
      var was = before[k];
      if (!was) return;
      var now = el.getBoundingClientRect();
      var dx = was.left - now.left, dy = was.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.style.transition = "none";
      el.style.transform = "translate(" + dx + "px," + dy + "px)";
      moved.push(el);
    });
    if (!moved.length) return;
    void rootEl.offsetWidth;
    moved.forEach(function (el) {
      el.classList.add("gliding");
      el.style.transition = "";
      el.style.transform = "";
    });
    setTimeout(function () { moved.forEach(function (el) { el.classList.remove("gliding"); }); }, 600);
  }

  function decorEl(d, art, opts) {
    var el = document.createElement("button");
    el.type = "button";
    el.className = "decor" + (d.locked ? " locked" : "") + (opts.selected === d.id ? " sel" : "");
    el.dataset.decor = d.id;
    el.style.width = art.w + "px";
    el.style.height = art.h + "px";
    var state = d.locked ? "locked in place" : "moves along after your books";
    var does = SV.react && SV.react.does(art.id);
    el.setAttribute("aria-label", opts.decorating
      ? art.name + ", " + state + ". Drag to move it, or arrow keys; tap for options."
      : does ? art.name + ". Tap and it " + does + ". Press and hold to decorate your shelf."
      : art.name + ". Tap to decorate your shelf.");
    var html = SV.decor.svg(art.id);
    if (opts.decorating) {
      html += '<span class="d-badge' + (d.locked ? "" : " open") + '" aria-hidden="true">' +
        SV.util.icon(d.locked ? "lock" : "unlock", 12) + "</span>";
    }
    el.innerHTML = html;
    return el;
  }

  /* A pool of light from a lamp or candle, laid over the shadow on the
     shelf (so it isn't inside the decoration, which sits under it). */
  function glowEl(art, left) {
    var g = document.createElement("i");
    var r = art.glow[2];
    g.className = "d-glow";
    g.setAttribute("aria-hidden", "true");
    if (art.glowColor) g.style.setProperty("--g", art.glowColor);
    g.style.width = g.style.height = r * 2 + "px";
    g.style.left = left + art.glow[0] - r + "px";
    g.style.bottom = 5 + art.h - art.glow[1] - r + "px";
    return g;
  }

  /* opts:
       books       already arranged in shelf order
       addSlot     draw the dashed "add a book" slot after the last book
       fresh       id of a book that just arrived, to animate in
       empty       message for an empty shelf
       decor       the decorations (store state.decor)
       look        what the bookcase is made of
       decorating  the shelf is being decorated
       selected    id of the decoration picked while decorating
       glide       animate what moved since the last render */
  function render(rootEl, opts) {
    var books = opts.books || [];
    var before = opts.glide ? positions(rootEl) : null;

    var look = S.look(opts.look);
    var topper = SV.themes ? SV.themes.topper(look.id) : "";
    rootEl.setAttribute("data-look", look.id);
    rootEl.classList.toggle("decorating", !!opts.decorating);
    rootEl.classList.toggle("topped", !!topper);
    rootEl.innerHTML = (topper ? '<div class="case-topper" aria-hidden="true">' + topper + "</div>" : "") +
      '<div class="case-crown"></div><div class="case-body"></div><div class="case-plinth"></div>';
    var body = rootEl.querySelector(".case-body");

    /* Measure how much room a shelf really has, padding and all. */
    var probe = rowEl();
    body.appendChild(probe);
    var cs = getComputedStyle(probe);
    var padL = parseFloat(cs.paddingLeft) || 0;
    var avail = probe.clientWidth - padL - (parseFloat(cs.paddingRight) || 0);
    body.removeChild(probe);
    if (!(avail > 40)) avail = 300;

    var items = books.map(function (b) { return { book: b, d: S.shelfDims(b) }; });
    var slotH = Math.round(S.FORMATS.paperback.h * S.SCALE);
    if (opts.addSlot) items.push({ slot: true, d: { w: SLOT_W, h: slotH } });

    var decor = [];
    (opts.decor || []).forEach(function (d) {
      var art = SV.decor.get(d.kind);
      if (art) decor.push({ rec: d, art: art });
    });
    var L = S.layout(items.map(function (it) { return it.d.w; }), avail, {
      gap: GAP,
      minRows: MIN_ROWS,
      locked: decor.filter(function (d) { return d.rec.locked; }).map(function (d) {
        return { key: d.rec.id, row: d.rec.row, x: d.rec.x * Math.max(0, avail - d.art.w), w: d.art.w };
      }),
      floating: decor.filter(function (d) { return !d.rec.locked; }).map(function (d) {
        return { key: d.rec.id, w: d.art.w };
      })
    });

    var rows = [];
    for (var r = 0; r < L.rows; r++) {
      var rr = rowEl();
      if (look.fx && SV.themes) rr.innerHTML = SV.themes.fx(look.fx, r);
      rows.push(rr);
    }

    items.forEach(function (it, i) {
      var p = L.items[i];
      var el;
      if (it.slot) {
        el = document.createElement("button");
        el.type = "button";
        el.className = "add-slot";
        el.style.width = it.d.w + "px";
        el.style.height = it.d.h + "px";
        el.setAttribute("aria-label", "Add a book");
        el.innerHTML = "<span>+</span>";
      } else {
        el = SV.spine[it.book.faceOut ? "face" : "render"](it.book, it.d, { cls: it.book.id === opts.fresh ? "arrive" : "" });
      }
      el.style.left = padL + p.x + "px";
      rows[p.row].appendChild(el);
    });

    decor.forEach(function (d) {
      var p = L.decor[d.rec.id];
      if (!p) return;
      var el = decorEl(d.rec, d.art, opts);
      el.style.left = padL + p.x + "px";
      rows[p.row].appendChild(el);
      if (d.art.glow) {
        var g = glowEl(d.art, padL + p.x);
        g.dataset.for = d.rec.id;
        rows[p.row].appendChild(g);
      }
    });

    if (!books.length && opts.empty) {
      var note = document.createElement("p");
      note.className = "shelf-empty";
      note.textContent = opts.empty;
      rows[0].appendChild(note);
    }

    rows.forEach(function (row) {
      body.appendChild(row);
      body.appendChild(boardEl());
    });

    if (before) glide(rootEl, before);
    SV.rig.watch(rootEl);

    return { rows: L.rows, avail: avail, padL: padL, decor: L.decor };
  }

  function elFor(rootEl, id) {
    return rootEl.querySelector('.book[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
  }

  function decorFor(rootEl, id) {
    return rootEl.querySelector('.decor[data-decor="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
  }

  SV.shelf = { render: render, elFor: elFor, decorFor: decorFor, SLOT_W: SLOT_W };
})(typeof window !== "undefined" ? window : globalThis);
