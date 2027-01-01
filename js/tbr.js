/* ==========================================================================
   tbr.js — your TBR: the books To Be Read.

   A list, not a shelf: these books aren't on any shelf until you finish
   one. The top of the list is up next. Add from the same search as a new
   book (or by hand); tap Finished when you've read one, and it goes
   through the usual new-book form — already filled in, cover and all —
   and onto the shelf, and off the list.

   The pill by the year opens it and shows how many are waiting.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui;
  var $ = function (id) { return document.getElementById(id); };

  var T = SV.tbr = {};

  /* ---------------------------------------------------------- the pill */

  T.pill = function () {
    var b = $("tbrBtn");
    if (!b) return;
    var n = S.state.tbr.length;
    b.innerHTML = U.icon("stack", 15) + '<span class="tbr-word">TBR</span>' + (n ? '<span class="tbr-count">' + (n > 999 ? "999+" : n) + "</span>" : "");
    b.setAttribute("aria-label", "TBR, your To Be Read list" + (n ? ": " + U.plural(n, "book") : ", empty"));
  };

  /* ---------------------------------------------------------- the list */

  var openId = null;      /* the row whose extra buttons are showing */
  var sheetBody = null;   /* the open TBR sheet, to repaint when covers arrive */

  T.open = function (flash) {
    openId = null;
    var body = sheetBody = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h2 class="tbr-h">TBR</h2><button type="button" class="text-btn" data-act="close">Done</button></div>' +
      '<p class="tbr-sub" id="tbrSub"></p>' +
      '<button type="button" class="btn primary tbr-add" data-act="add">' + U.icon("plus", 17) + " Add to your TBR</button>" +
      '<div id="tbrList"></div>',
      { cls: "tall tbr-sheet", onLeave: function () { if (sheetBody === body) sheetBody = null; } }
    );
    paint(body, flash);

    body.onclick = function (ev) {
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      var act = a.dataset.act, id = a.dataset.id;
      if (act === "close") UI.closeSheet();
      else if (act === "add") SV.form.search({ tbr: true });
      else if (act === "finish") T.finish(id);
      else if (act === "more") { openId = openId === id ? null : id; paint(body); focusRow(body, id, "more"); }
      else if (act === "top") moveTop(body, id);
      else if (act === "remove") remove(body, id);
    };
  };

  /* Repaint the open list, if it is open — say when a cover comes in. */
  T.update = function () {
    T.pill();
    if (sheetBody && sheetBody.isConnected) paint(sheetBody);
  };

  function paint(body, flash) {
    var list = S.state.tbr;
    body.querySelector("#tbrSub").textContent = list.length
      ? "To be read · " + U.plural(list.length, "book")
      : "To be read";
    var host = body.querySelector("#tbrList");
    if (!list.length) {
      host.innerHTML = '<div class="tbr-empty">' + U.icon("stack", 34) +
        "<p><b>Nothing on your TBR yet.</b></p>" +
        "<p>Add the books you mean to read next. They wait here, off your shelf, until you finish one — then a tap puts it on the shelf.</p></div>";
      return;
    }
    host.innerHTML = '<ol class="tbr-list">' + list.map(function (t, i) { return row(t, i, flash); }).join("") + "</ol>";
    list.forEach(function (t) {
      if (!t.cover) return;
      var key = SV.images.coverKey(t.id);
      var put = function (u) {
        var img = host.querySelector('.tbr-row[data-id="' + cssId(t.id) + '"] .tbr-img');
        if (img && u) { img.src = u; img.hidden = false; }
      };
      var c = SV.images.cached(key);
      if (c) put(c); else SV.images.url(key).then(put);
    });
  }

  function cssId(id) { return root.CSS && CSS.escape ? CSS.escape(id) : id; }

  function row(t, i, flash) {
    var sp = S.autoSpine(t.title);
    var more = openId === t.id;
    var meta = [t.author, t.pages ? U.num(t.pages) + " pages" : ""].filter(Boolean).join(" · ");
    return '<li class="tbr-row' + (t.id === flash ? " flash" : "") + '" data-id="' + U.esc(t.id) + '">' +
      '<span class="tbr-thumb" style="background:' + sp.bg + ";color:" + sp.ink + '">' +
        '<span class="tbr-letter" aria-hidden="true">' + U.esc(U.spineTitle(t.title).charAt(0).toUpperCase()) + "</span>" +
        '<img class="tbr-img" alt="" hidden>' +
      "</span>" +
      '<span class="tbr-text">' +
        (i === 0 ? '<span class="tbr-next">Up next</span>' : "") +
        "<b>" + U.esc(t.title) + "</b>" +
        (meta ? "<span>" + U.esc(meta) + "</span>" : "") +
      "</span>" +
      '<span class="tbr-acts">' +
        '<button type="button" class="tbr-done" data-act="finish" data-id="' + U.esc(t.id) + '" aria-label="Finished ' + U.esc(t.title) + '">' +
          U.icon("check", 16) + "<span>Finished</span></button>" +
        '<button type="button" class="tbr-more-btn" data-act="more" data-id="' + U.esc(t.id) + '" aria-expanded="' + more + '" aria-label="More for ' + U.esc(t.title) + '">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>' +
        "</button>" +
      "</span>" +
      (more ? '<span class="tbr-more">' +
        (i > 0 ? '<button type="button" class="btn small ghost" data-act="top" data-id="' + U.esc(t.id) + '">Read it next</button>' : "") +
        '<button type="button" class="btn small ghost danger" data-act="remove" data-id="' + U.esc(t.id) + '">Remove from TBR</button>' +
      "</span>" : "") +
    "</li>";
  }

  function focusRow(body, id, act) {
    var el = body.querySelector('[data-act="' + act + '"][data-id="' + cssId(id) + '"]');
    if (el) el.focus();
  }

  function moveTop(body, id) {
    S.moveTbr(id, 0);
    openId = null;
    paint(body, id);
    T.pill();
    var t = S.getTbr(id);
    if (t) UI.toast("“" + U.spineTitle(t.title) + "” is up next.");
  }

  function remove(body, id) {
    var gone = S.removeTbr(id);
    if (!gone) return;
    openId = null;
    paint(body);
    T.pill();
    UI.toast("Took “" + U.spineTitle(gone.item.title) + "” off your TBR.", {
      action: "Undo",
      onAction: function () {
        S.restoreTbr(gone);
        T.update();
      },
      /* Its cover goes too, unless it was put back (or is on a shelf). */
      onExpire: function () {
        if (gone.item.cover && !S.getTbr(id) && !S.get(id)) SV.images.del(SV.images.coverKey(id));
      }
    });
  }

  /* ------------------------------------------------------------ adding */

  function added(t, note) {
    T.open(t.id);
    T.pill();
    UI.toast(note || "Added to your TBR.");
    if (!t.cover && !t.coverTried) SV.app.queueTbrCover(t.id);
  }

  function full() { UI.toast("Your TBR is full — it holds " + S.MAX_TBR + " books."); }

  /* A search result, picked from the search sheet opened from the TBR. */
  T.addResult = function (res) {
    var dup = S.findTbr(res.title, res.author);
    if (dup) { T.open(dup.id); UI.toast("That one’s already on your TBR."); return; }
    var t = S.addTbr({
      title: res.title, author: res.author, pages: res.pages, olKey: res.olKey,
      coverId: res.coverId, isbn: res.isbn, coverSrc: res.coverSrc
    });
    if (!t) { full(); return; }
    var readBefore = S.state.books.some(function (b) { return S.sameBook(b, t); });
    added(t, readBefore ? "Added to your TBR — a reread!" : "");
  };

  /* No search result: type it in. */
  T.manual = function (title) {
    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head">' +
        '<button type="button" class="text-btn" data-act="back">‹ Search</button>' +
        "<h2>Add to your TBR</h2>" +
        '<button type="button" class="text-btn strong" data-act="save">Add</button>' +
      "</div>" +
      '<div class="fields">' +
        '<label class="field"><span>Title</span><input name="title" autocomplete="off" value="' + U.esc(title || "") + '"></label>' +
        '<label class="field"><span>Author</span><input name="author" autocomplete="off"></label>' +
        '<label class="field"><span>Pages</span><input name="pages" type="number" inputmode="numeric" min="1" max="19999" placeholder="optional"></label>' +
      "</div>" +
      '<button type="button" class="btn primary big" data-act="save">Add to your TBR</button>',
      { cls: "tall", focus: title ? "input[name=author]" : "input[name=title]" }
    );
    function val(n) { return body.querySelector("input[name=" + n + "]").value.trim(); }
    body.onclick = function (ev) {
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      if (a.dataset.act === "back") { SV.form.search({ tbr: true }); return; }
      if (a.dataset.act !== "save") return;
      var t = val("title");
      if (!t) {
        var ti = body.querySelector("input[name=title]");
        ti.focus();
        ti.classList.add("invalid");
        UI.toast("A book needs a title.");
        return;
      }
      var dup = S.findTbr(t, val("author"));
      if (dup) { T.open(dup.id); UI.toast("That one’s already on your TBR."); return; }
      var rec = S.addTbr({ title: t, author: val("author"), pages: Number(val("pages")) || null });
      if (!rec) { full(); return; }
      added(rec);
    };
  };

  /* ---------------------------------------------------------- finishing */

  /* Read it: the new-book form, filled in from the list. It keeps the TBR
     entry's id, so a cover already found is the book's cover. Saving puts
     it on the shelf and takes it off the list; backing out changes nothing. */
  T.finish = function (id) {
    var t = S.getTbr(id);
    if (!t) return;
    var d = SV.form.blankDraft(t.title);
    d.id = t.id;
    d.author = t.author;
    d.pages = t.pages;
    d.olKey = t.olKey;
    d.coverId = t.coverId;
    d.isbn = t.isbn;
    d.coverSrc = t.coverSrc;
    d.finished = U.today();
    if (t.cover) {
      d.cover = true;
      d.spine = Object.assign({}, d.spine, { src: "cover" });
    } else {
      d.pendingCover = !!(t.coverId || t.coverSrc || t.isbn);
      d.coverTried = t.coverTried;
    }
    SV.form.form(d, "add", null, {
      heading: "Finished it!",
      back: function () { T.open(id); },
      backLabel: "‹ TBR",
      tbrId: id
    });
  };

  /* Called by the form once the book is on the shelf. */
  T.shelvedFrom = function (id) {
    S.removeTbr(id);
    T.pill();
  };
})(typeof window !== "undefined" ? window : globalThis);
