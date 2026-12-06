/* ==========================================================================
   shelf.js — the bookcase.

   Packs the year's spines onto shelves as wide as the screen, always shows
   at least three shelves (an empty bookcase still looks like a bookcase),
   ends the last shelf with a dashed slot for the next book, and puts a plant
   in the gap when there's room for one.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var S = SV.store;

  var GAP = 1;            /* px between neighbouring spines */
  var MIN_ROWS = 3;
  var SLOT_W = 30;
  var PLANT_W = 58;

  var PLANT = '<svg class="plant" viewBox="0 0 58 74" aria-hidden="true">' +
    '<path d="M29 40 C22 28 10 26 4 30 C12 31 20 36 27 44Z" fill="#4f7a45"/>' +
    '<path d="M29 40 C30 24 40 12 52 12 C44 18 37 28 31 42Z" fill="#5f8f52"/>' +
    '<path d="M29 42 C24 22 26 8 32 2 C33 14 33 28 31 42Z" fill="#6ea35e"/>' +
    '<path d="M30 42 C38 34 50 34 56 40 C47 39 39 41 32 46Z" fill="#4a7240"/>' +
    '<path d="M28 42 C20 38 9 40 2 47 C11 45 19 45 27 47Z" fill="#567f4a"/>' +
    '<path d="M14 46 H44 L40 74 H18 Z" fill="#b5653f"/>' +
    '<path d="M12 44 H46 V50 H12 Z" fill="#c97a51"/>' +
    '<path d="M18 74 H40 L41 68 H17Z" fill="#000" opacity=".18"/>' +
    "</svg>";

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

  /* opts:
       books     already arranged in shelf order
       addSlot   draw the dashed "add a book" slot after the last book
       fresh     id of a book that just arrived, to animate in
       empty     message for an empty shelf */
  function render(rootEl, opts) {
    var books = opts.books || [];
    rootEl.innerHTML = '<div class="case-crown"></div><div class="case-body"></div><div class="case-plinth"></div>';
    var body = rootEl.querySelector(".case-body");

    /* Measure how much room a shelf really has, padding and all. */
    var probe = rowEl();
    body.appendChild(probe);
    var cs = getComputedStyle(probe);
    var avail = probe.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    body.removeChild(probe);
    if (!(avail > 40)) avail = 300;

    var items = books.map(function (b) { return { book: b, d: S.dims(b) }; });
    var slotH = Math.round(S.FORMATS.paperback.h * S.SCALE);
    if (opts.addSlot) items.push({ slot: true, d: { w: SLOT_W, h: slotH } });

    var rows = S.pack(items.map(function (it) { return it.d.w; }), avail, GAP);
    while (rows.length < MIN_ROWS) rows.push([]);

    var plantPlaced = false;

    rows.forEach(function (idxs, r) {
      var row = rowEl();
      var used = 0;
      idxs.forEach(function (i) {
        var it = items[i];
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
          el = SV.spine.render(it.book, it.d, { cls: it.book.id === opts.fresh ? "arrive" : "" });
        }
        row.appendChild(el);
        used += it.d.w + GAP;
      });

      /* A plant in the first gap wide enough for one, on the last shelf with
         books or the first empty one after it. */
      var lastFilled = rows.length && r >= rows.filter(function (x) { return x.length; }).length - 1;
      if (!plantPlaced && lastFilled && avail - used >= PLANT_W + 18) {
        var p = document.createElement("div");
        p.className = "decor";
        p.innerHTML = PLANT;
        row.appendChild(p);
        plantPlaced = true;
      }

      if (r === 0 && !books.length && opts.empty) {
        var note = document.createElement("p");
        note.className = "shelf-empty";
        note.textContent = opts.empty;
        row.appendChild(note);
      }

      body.appendChild(row);
      body.appendChild(boardEl());
    });

    return { rows: rows.length, avail: avail };
  }

  function elFor(rootEl, id) {
    return rootEl.querySelector('.book[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
  }

  SV.shelf = { render: render, elFor: elFor };
})(typeof window !== "undefined" ? window : globalThis);
