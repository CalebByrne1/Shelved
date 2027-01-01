/* ==========================================================================
   app.js — boot, the events on the main screen, and the actions that span
   several pieces (removing a book, spine photos, backups, imports, fetching
   covers in the background).
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui, I = SV.images;
  var $ = function (id) { return document.getElementById(id); };

  var A = SV.app = {
    year: U.yearOf(U.today()),
    fresh: null,         /* id of a book that just arrived, to animate */
    pulled: null,        /* id of the book that's off the shelf (open) */
    month: -1,           /* month selected in the year-in-books chart */
    view: "all",         /* the year in books: all | read | listened | compare */
    cmp: "books",        /* what the compare chart measures: books | pages | time */
    cmpMonth: -1,        /* month picked in the compare chart */
    left: "pages",       /* units the compare view shows reading … */
    right: "hours"       /* … and listening in */
  };

  /* ------------------------------------------------------------ render */

  function nav() {
    var ys = S.years();
    return { prev: A.year > ys[0], next: A.year < ys[ys.length - 1] };
  }

  function arranged() { return S.arrange(S.inYear(A.year), S.state.sort); }

  /* Redraws everything. o.glide animates books and decorations from where
     they were to where they now are. Returns the shelf's layout. */
  A.refresh = function (o) {
    o = o || {};
    var s = S.stats(A.year);
    var D = SV.decorate, bookcase = S.bookcase(A.year);
    UI.renderTop(s, nav());
    UI.renderSort(S.state.sort);
    var t = U.yearOf(U.today());
    var info = SV.shelf.render($("case"), {
      books: arranged(),
      addSlot: A.year <= t,
      fresh: A.fresh,
      empty: A.year === t ? "Your " + A.year + " shelf is empty. Every book you finish this year goes here."
        : A.year < t ? "Nothing on the " + A.year + " shelf. Add the books you finished that year." : "",
      decor: bookcase.decor,
      look: bookcase.look,
      decorating: D.on,
      selected: D.selected,
      glide: !!o.glide
    });
    A.fresh = null;
    D.after(info);
    renderStats(s);
    if (A.pulled) A.pull(A.pulled);
    /* Anything that changes the books can earn a reward. */
    if (SV.pass) { SV.pass.pill(); SV.pass.soon(); }
    if (SV.tbr) SV.tbr.pill();
    return info;
  };

  /* The year in books, keeping the chosen view and month sensible: no
     read/listened split for a year with no audiobooks, and no month picked
     that the view has nothing in. */
  function renderStats(s) {
    s = s || S.stats(A.year);
    if (!s.listened.count) A.view = "all";
    var part = A.view === "read" ? s.read : A.view === "listened" ? s.listened : s;
    if (A.month >= 0 && !part.months[A.month].length) A.month = -1;
    UI.renderStats(s, { month: A.month, view: A.view, cmp: A.cmp, cmpMonth: A.cmpMonth, left: A.left, right: A.right });
  }
  A.renderStats = renderStats;

  /* Slide one book up out of its row, as if you'd taken hold of it. */
  A.pull = function (id) {
    var prev = document.querySelector("#case .book.pulled");
    if (prev) prev.classList.remove("pulled");
    A.pulled = id;
    if (!id) return;
    var el = SV.shelf.elFor($("case"), id);
    if (el) el.classList.add("pulled");
  };

  A.openBook = function (id) {
    SV.bookView.show(id, arranged().map(function (b) { return b.id; }));
  };

  A.setYear = function (y) {
    if (y === A.year) return;
    A.year = y;
    A.month = -1;
    A.cmpMonth = -1;
    var c = $("case");
    c.classList.remove("swap");
    void c.offsetWidth;
    c.classList.add("swap");
    A.refresh();
  };

  /* A new book is saved: show its year, drop it onto the shelf, say so
     (and anything else worth saying, like "One off your TBR!"). */
  A.shelved = function (b, more) {
    A.year = U.yearOf(b.finished);
    A.fresh = b.id;
    A.refresh();
    var n = S.inYear(A.year).indexOf(S.get(b.id)) + 1;
    var el = SV.shelf.elFor($("case"), b.id);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" });
    UI.toast("On the shelf — your " + UI.ordinal(n) + " book of " + A.year + "." + (more ? " " + more : ""));
  };

  /* ------------------------------------------------------------ actions */

  A.removeBook = function (id) {
    var b = S.get(id);
    if (!b) return;
    if (!confirm("Take “" + b.title + "” off your shelf?")) return;
    S.remove(id);
    UI.closeSheet();
    A.refresh();
    UI.toast("Removed “" + U.spineTitle(b.title) + "”.", {
      action: "Undo",
      onAction: function () {
        S.restore(b);
        A.fresh = b.id;
        A.refresh();
      },
      /* Only once undo is off the table do the images go. */
      onExpire: function () {
        if (S.get(id)) return;
        I.del(I.coverKey(id));
        I.del(I.spineKey(id));
        I.del(SV.spineart.key(id));
      }
    });
  };

  /* One hidden file input, reused. Must be called straight from a tap. */
  A.pickFile = function (accept, cb) {
    var input = $("filePick");
    input.value = "";
    input.accept = accept;
    input.onchange = function () {
      var f = input.files && input.files[0];
      input.onchange = null;
      if (f) cb(f);
    };
    input.click();
  };

  A.photographSpine = function (id, done) {
    A.pickFile("image/*", function (file) {
      SV.cropper.open(file).then(function (res) {
        if (!res) return;
        return I.put(I.spineKey(id), res.blob).then(function () {
          S.update(id, { spinePhoto: true, photoAspect: res.aspect, photoColor: res.color });
          A.refresh();
          if (done) done();
          UI.toast("That’s the real spine now.");
        });
      }).catch(function () { UI.toast("That photo couldn’t be used."); });
    });
  };

  A.dropSpinePhoto = function (id, done) {
    I.del(I.spineKey(id)).then(function () {
      S.update(id, { spinePhoto: false, photoAspect: null, photoColor: null });
      A.refresh();
      if (done) done();
    });
  };

  /* ---------------------------------------------------- backup & restore */

  function stamp() { return U.today(); }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  A.saveBackup = function (share) {
    UI.toast("Packing up your shelf…");
    SV.importer.backup().then(function (json) {
      var name = "shelf-esteem-backup-" + stamp() + ".json";
      if (SV.native) return SV.native.share(name, json).then(function (ok) { if (ok) UI.toast("Backup saved."); });
      if (share) return hand(false);
      download(name, json, "application/json");
      UI.toast("Backup downloaded.");

      function hand(again) {
        var file = new File([json], name, { type: "application/json" });
        return navigator.share({ files: [file], title: "Shelf Esteem backup" }).then(function () {
          UI.toast("Backup saved.");
        }, function (e) {
          if (e && e.name === "AbortError") return;
          /* Packing a big library takes longer than a phone lets a tap
             count for, and sharing has to follow one. */
          if (e && e.name === "NotAllowedError" && !again) {
            UI.toast("Your backup is ready.", { action: "Save it", ms: 30000, onAction: function () { hand(true); } });
            return;
          }
          download(name, json, "application/json");
          UI.toast("Backup downloaded.");
        });
      }
    }).catch(function () {
      UI.toast("Couldn’t make the backup.");
    });
  };

  A.restoreBackup = function (file) {
    file.text().then(function (text) {
      var data = SV.importer.readBackup(text);
      var n = data.state.books.length;
      var have = S.state.books.length;
      var nt = data.hasTbr ? data.state.tbr.length : 0;
      var msg = "Restore " + U.plural(n, "book") + (nt ? " and " + nt + " on your TBR" : "") + " from this backup" +
        (data.exported ? " (made " + U.fmtDate(data.exported.slice(0, 10)) + ")" : "") + "?" +
        (have ? "\n\nThis replaces the " + U.plural(have, "book") + " on this device." : "");
      if (!confirm(msg)) return;
      var before = JSON.parse(JSON.stringify(S.state));
      /* One from before shelf styles or decorations keeps yours, year by year. */
      Object.keys(data.state.shelves).forEach(function (y) {
        var mine = S.bookcase(y), c = data.state.shelves[y];
        if (!data.hasLook) c.look = mine.look;
        if (!data.hasDecor) c.decor = mine.decor;
      });
      /* A backup from before the Reading Pass keeps what you've earned. */
      if (!data.hasRewards) {
        data.state.coins = S.state.coins;
        data.state.owned = S.state.owned;
        data.state.claimed = S.state.claimed;
      }
      data.state.seen = S.state.seen;
      /* A backup from before the TBR keeps the one you have. */
      if (!data.hasTbr) data.state.tbr = S.state.tbr;
      /* The pictures it's about to replace, for undo: copies, since a
         picture read from storage can go when what's stored does. */
      var old = {};
      function putAll(images) {
        return Promise.all(Object.keys(images).map(function (k) {
          /* A spine made from the cover it's replacing is made again. */
          if (k.slice(0, 6) === "cover:") I.del(SV.spineart.key(k.slice(6)));
          return I.put(k, images[k]);
        }));
      }
      return Promise.all(Object.keys(data.images).map(function (k) {
        return I.get(k).then(function (blob) {
          return blob && blob.arrayBuffer().then(function (buf) { old[k] = new Blob([buf], { type: blob.type }); });
        });
      }))
        .then(function () { return putAll(data.images); })
        .then(function () {
          S.replace(data.state);
          A.year = U.yearOf(U.today());
          UI.closeSheet();
          A.refresh();
          UI.toast("Restored " + U.plural(n, "book") + ".", {
            action: "Undo",
            onAction: function () {
              putAll(old).catch(function () { /* the books come back all the same */ }).then(function () {
                S.replace(before);
                A.refresh();
              });
            }
          });
          A.queueCovers();
        });
    }).catch(function (e) {
      alert(e && e.message ? e.message : "That backup couldn’t be read.");
    });
  };

  A.importGoodreads = function (file) {
    file.text().then(function (text) {
      var r = SV.importer.goodreads(text, S.state.books, S.state.tbr);
      var room = Math.max(0, S.MAX_TBR - S.state.tbr.length);
      var tbr = r.tbr.slice(0, room);
      if (!r.books.length && !tbr.length) {
        alert("Nothing new to add." +
          (r.undated ? "\n\n" + U.plural(r.undated, "book") + " on your read shelf had no date read, so there was no year to put them in." : "") +
          (r.dupes ? "\n\n" + U.plural(r.dupes, "book") + " were already here." : "") +
          (r.tbrDupes ? "\n\n" + U.plural(r.tbrDupes, "book") + " from your want-to-read list were already on your TBR." : ""));
        return;
      }
      var years = {};
      r.books.forEach(function (b) { var y = U.yearOf(b.finished); years[y] = (years[y] || 0) + 1; });
      var summary = Object.keys(years).sort().reverse().map(function (y) { return y + ": " + years[y]; }).join(", ");
      var msg = (r.books.length ? "Add " + U.plural(r.books.length, "book") + " from Goodreads?\n\n" + summary
          : "Add your Goodreads want-to-read list to your TBR?") +
        (tbr.length ? (r.books.length ? "\n\nAnd " : "\n\n") + tbr.length + " from your want-to-read list go on your TBR (they don’t go on the shelf)." : "") +
        (r.undated ? "\n\n" + U.plural(r.undated, "book") + " with no date read will be left out." : "") +
        (r.dupes ? "\n" + U.plural(r.dupes, "book") + " already here will be skipped." : "") +
        (r.tbr.length > tbr.length ? "\n" + (r.tbr.length - tbr.length) + " won’t fit: a TBR holds " + S.MAX_TBR + "." : "") +
        "\n\nCovers download in the background — keep the app open for a minute.";
      if (!confirm(msg)) return;
      S.batch(function () {
        r.books.forEach(function (b) { S.add(b); });
        tbr.forEach(function (t) { S.addTbr(t); });
      });
      UI.closeSheet();
      A.refresh();
      UI.toast("Added " + (r.books.length ? U.plural(r.books.length, "book") : "") +
        (r.books.length && tbr.length ? " and " : "") + (tbr.length ? tbr.length + " to your TBR" : "") + ". Fetching covers…");
      A.queueCovers();
    }).catch(function (e) {
      alert(e && e.message ? e.message : "That file couldn’t be read.");
    });
  };

  A.eraseAll = function () {
    var n = S.state.books.length, nt = S.state.tbr.length;
    if (!n && !nt) { UI.toast("There’s nothing to erase."); return; }
    var what = n ? "all " + U.plural(n, "book") + (nt ? ", your TBR (" + nt + ")," : "") : "your TBR (" + nt + ")";
    if (!confirm("Erase " + what + " and every cover and spine photo from this device?\n\nThis can’t be undone. Save a backup first if you might want them. Your goals, shelf styles, decorations, coins and rewards stay.")) return;
    var st = S.state;
    S.replace({ goals: st.goals, sort: st.sort, shelves: st.shelves, coins: st.coins, owned: st.owned, claimed: st.claimed, seen: st.seen });
    I.clear();
    UI.closeSheet();
    A.month = -1;
    A.refresh();
    UI.toast(n ? "Every book erased." : "Your TBR is erased.");
  };

  /* ------------------------------------------------- covers in background */

  /* Books with no cover that haven't been looked up — imported ones, mostly.
     Two at a time, and gently: Open Library is a free service. */
  var queue = [], running = 0, queued = {};
  var refreshSoon = U.debounce(function () {
    if (SV.decorate.dragging()) refreshSoon();
    else A.refresh();
  }, 600);

  /* late (optional): a book saved before its cover came, { id, src }: src
     is where Apple Books has it, which isn't saved with the book. */
  var sources = {};
  A.queueCovers = function (late) {
    if (late && late.src) sources[late.id] = late.src;
    S.state.books.forEach(function (b) {
      if (!b.cover && !b.coverTried && !queued[b.id]) {
        queued[b.id] = true;
        queue.push(b.id);
      }
    });
    /* And the books on your TBR ("t:" + id), for their thumbnails. */
    S.state.tbr.forEach(function (t) {
      if (!t.cover && !t.coverTried && !queued["t:" + t.id]) {
        queued["t:" + t.id] = true;
        queue.push("t:" + t.id);
      }
    });
    pump();
  };

  function pump() {
    while (running < 2 && queue.length) {
      running++;
      findCover(queue.shift()).catch(function () { /* offline: next launch */ }).then(function () {
        running--;
        setTimeout(pump, 250);
      });
    }
  }

  function findCover(id) {
    if (id.slice(0, 2) === "t:") return findTbrCover(id.slice(2));
    var b = S.get(id);
    if (!b || b.cover) return Promise.resolve();
    var info = b.coverId ? Promise.resolve({ coverId: b.coverId, isbn: b.isbn })
      : SV.lookup.match(b.title, b.author).then(function (m) {
        return m ? { coverId: m.coverId, isbn: b.isbn || m.isbn, olKey: m.olKey, pages: m.pages } : { isbn: b.isbn };
      });
    return info.then(function (i) {
      return SV.lookup.fetchCover(Object.assign({ coverSrc: sources[id] }, i)).then(function (blob) {
        var cur = S.get(id);
        if (!cur || cur.cover) return;   /* removed, or you've given it one yourself */
        var patch = { coverTried: true, coverId: cur.coverId || i.coverId || null, olKey: cur.olKey || i.olKey || "" };
        if (!cur.pages && i.pages) patch.pages = i.pages;
        if (!blob) { S.update(id, patch); refreshSoon(); return; }
        return I.put(I.coverKey(id), blob).then(function () { return coverSpine(id, blob); }).then(function (spine) {
          if (!S.get(id)) return;
          patch.cover = true;
          if (spine) patch.spine = spine;
          S.update(id, patch);
          refreshSoon();
        });
      });
    });
  }

  /* The spine a book gets from its cover (spineart.js), its picture stored
     and ready. Null if you picked the spine's color yourself, or the cover
     can't be read. */
  function coverSpine(id, blob) {
    return Promise.all([SV.palette.ofBlob(blob), SV.spineart.make(blob)]).then(function (r) {
      var b = S.get(id);
      if (!b || !r[0] || b.spine.src === "custom") return null;
      /* You chose its design before the cover came: just the colors. */
      var art = b.spine.lay === "" ? null : r[1];
      return (art && art.blob ? I.put(SV.spineart.key(id), art.blob) : Promise.resolve()).then(function () {
        return SV.spineart.spine(b.spine, r[0], art);
      });
    }).catch(function () { return null; });
  }

  /* Give the books already on the shelf the spines new ones get: one after
     another, so a big library doesn't freeze the phone. Can be undone. */
  A.coverSpines = function () {
    var ids = SV.spineart.waiting().map(function (b) { return b.id; });
    if (!ids.length) { UI.toast("Your spines are all up to date."); return Promise.resolve(0); }
    UI.toast("Making " + U.plural(ids.length, "spine") + "…", { ms: 60000 });
    var before = {}, art = 0;
    return ids.reduce(function (p, id) {
      return p.then(function () { return I.get(I.coverKey(id)); }).then(function (blob) {
        return blob ? coverSpine(id, blob) : null;
      }).then(function (spine) {
        var b = S.get(id);
        if (!spine || !b) return;
        before[id] = b.spine;
        if (spine.style === SV.spineart.STYLE) art++;
        S.update(id, { spine: spine });
      }).catch(function () { /* that one keeps the spine it has */ });
    }, Promise.resolve()).then(function () {
      A.refresh();
      UI.toast(art ? U.plural(art, "spine") + " made from " + (art === 1 ? "its cover." : "their covers.") : "Those covers are all lettering, so your spines stay as they are.", art ? {
        action: "Undo",
        ms: 9000,
        onAction: function () {
          Object.keys(before).forEach(function (id) { if (S.get(id)) S.update(id, { spine: before[id] }); });
          A.refresh();
        }
      } : {});
      return art;
    });
  };

  /* A TBR book's cover: just the picture, no spine to make. */
  function findTbrCover(id) {
    var t = S.getTbr(id);
    if (!t || t.cover) return Promise.resolve();
    var info = t.coverId || t.coverSrc ? Promise.resolve({ coverId: t.coverId, coverSrc: t.coverSrc, isbn: t.isbn })
      : SV.lookup.match(t.title, t.author).then(function (m) {
        return m ? { coverId: m.coverId, isbn: t.isbn || m.isbn, olKey: m.olKey, pages: m.pages } : { isbn: t.isbn };
      });
    return info.then(function (i) {
      return SV.lookup.fetchCover(i).then(function (blob) {
        var cur = S.getTbr(id);
        if (!cur) return;
        var patch = { coverTried: true, coverId: cur.coverId || i.coverId || null, olKey: cur.olKey || i.olKey || "" };
        if (!cur.pages && i.pages) patch.pages = i.pages;
        if (!blob) { S.updateTbr(id, patch); SV.tbr.update(); return; }
        return I.put(I.coverKey(id), blob).then(function () {
          if (!S.getTbr(id)) return;
          patch.cover = true;
          S.updateTbr(id, patch);
          SV.tbr.update();
        });
      });
    });
  }
  A.queueTbrCover = function (id) {
    if (queued["t:" + id]) return;
    queued["t:" + id] = true;
    queue.push("t:" + id);
    pump();
  };

  /* ---------------------------------------------------------------- boot */

  function wire() {
    $("prevYear").addEventListener("click", function () {
      var ys = S.years();
      if (A.year > ys[0]) A.setYear(A.year - 1);
    });
    $("nextYear").addEventListener("click", function () {
      var ys = S.years();
      if (A.year < ys[ys.length - 1]) A.setYear(A.year + 1);
    });
    $("addBtn").addEventListener("click", function () { SV.form.search(); });
    $("settingsBtn").addEventListener("click", function () { UI.settings(A.year); });
    $("tbrBtn").addEventListener("click", function () { SV.tbr.open(); });

    $("sortbar").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-sort]");
      if (!b || b.dataset.sort === S.state.sort) return;
      S.setSort(b.dataset.sort);
      var c = $("case");
      c.classList.remove("swap");
      void c.offsetWidth;
      c.classList.add("swap");
      A.refresh();
    });

    $("case").addEventListener("click", function (ev) {
      var D = SV.decorate;
      /* The click that ends press-and-hold (which started decorating). */
      if (D.consumeHold()) return;
      var dm = ev.target.closest("[data-dm]");
      if (dm) { D.menu(dm.dataset.dm); return; }
      var dec = ev.target.closest(".decor");
      if (dec) {
        if (D.consumeDrag()) return;
        if (D.on) { D.select(dec.dataset.decor); return; }
        /* A creature does its thing; anything else starts decorating. */
        var rec = S.getDecor(A.year, dec.dataset.decor);
        if (rec && SV.react.has(rec.kind)) {
          SV.react.play(dec, rec.kind);
          D.holdHint();
        } else {
          D.start(dec.dataset.decor);
        }
        return;
      }
      if (D.on) { if (!ev.target.closest(".deco-menu")) D.select(null); return; }
      var book = ev.target.closest(".book");
      if (book) { A.openBook(book.dataset.id); return; }
      if (ev.target.closest(".add-slot")) SV.form.search();
    });

    $("tally").addEventListener("click", function (ev) {
      if (ev.target.closest("[data-act=goal]")) UI.settings(A.year);
    });

    $("stats").addEventListener("click", function (ev) {
      var open = ev.target.closest("[data-open]");
      if (open) { A.openBook(open.dataset.open); return; }
      var fix = ev.target.closest("[data-fix]");
      if (fix) { SV.form.edit(fix.dataset.fix); return; }
      var v = ev.target.closest("[data-view]");
      if (v) {
        if (v.dataset.view === A.view) return;
        A.view = v.dataset.view;
        A.month = -1;
        renderStats();
        return;
      }
      var cm = ev.target.closest("[data-cmp]");
      if (cm) { A.cmp = cm.dataset.cmp; renderStats(); return; }
      var cmo = ev.target.closest("[data-cmonth]");
      if (cmo) {
        var k = Number(cmo.dataset.cmonth);
        A.cmpMonth = A.cmpMonth === k ? -1 : k;
        renderStats();
        return;
      }
      var col = ev.target.closest("[data-month]");
      if (col) {
        var m = Number(col.dataset.month);
        A.month = A.month === m ? -1 : m;
        renderStats();
      }
    });

    $("stats").addEventListener("change", function (ev) {
      var u = ev.target.closest("select[data-unit]");
      if (!u) return;
      A[u.dataset.unit === "left" ? "left" : "right"] = u.value;
      renderStats();
      var again = document.querySelector('#stats select[data-unit="' + u.dataset.unit + '"]');
      if (again) again.focus({ preventScroll: true });
    });

    SV.decorate.wire();
    SV.pass.wire();

    $("scrim").addEventListener("click", UI.closeSheet);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && UI.sheetOpen() && !document.querySelector(".crop")) UI.closeSheet();
    });
    UI.wireSheetDrag();

    /* Re-pack the shelves when the width changes (rotation, desktop). */
    var lastW = 0;
    var repack = U.debounce(function () {
      var w = $("case").clientWidth;
      if (w && w !== lastW) { lastW = w; A.refresh(); }
    }, 120);
    if (root.ResizeObserver) new ResizeObserver(repack).observe($("case"));
    else root.addEventListener("resize", repack);

    /* Back online: finish any covers that failed for want of a signal. */
    root.addEventListener("online", function () { queued = {}; queue = []; A.queueCovers(); });
  }

  /* The spines are measured with the real fonts; wait briefly for them, then
     measure again whenever more arrive. */
  function fonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var want = ["600 20px Fraunces", "italic 500 20px Fraunces", "500 20px Oswald"];
    var all = Promise.all(want.map(function (f) { return document.fonts.load(f).catch(function () {}); }));
    var cap = new Promise(function (r) { setTimeout(r, 1800); });
    return Promise.race([all, cap]).then(function () {
      all.then(function () { SV.spine.resetMeasurements(); A.refresh(); });
    });
  }

  /* ----------------------------------------------------------- a new day */

  /* A home-screen app is mostly resumed, not relaunched, so it can be open
     from one day, or one year, into the next. On a new day, redraw (the pace
     and days left have moved on), and on January 1 turn from the year just
     ended to the new one. Last year's shelf is one tap back. If you were
     looking at some other year, you stay there.

     Returns false when it has to wait: a sheet is open, you're decorating,
     or a creature is mid-act. */
  var day = U.today();
  A.newDay = function () {
    var t = U.today();
    if (t === day) return true;
    if (UI.sheetOpen() || SV.decorate.on || document.querySelector(".crop, .rx")) return false;
    var was = U.yearOf(day), now = U.yearOf(t);
    day = t;
    if (now !== was && A.year === was) A.setYear(now);
    else A.refresh();
    return true;
  };

  /* Look at midnight (and every minute, since a sleeping phone's timers run
     late), and whenever the app comes back to the front. */
  function watchTheDay() {
    var timer = null;
    function look() {
      clearTimeout(timer);
      var wait = 1000;
      if (A.newDay()) {
        var n = new Date();
        wait = Math.min(60000, new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n + 50);
      }
      timer = setTimeout(look, wait);
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) look(); });
    root.addEventListener("pageshow", look);
    look();
  }

  /* ----------------------------------------------------------- updates */

  /* sw.js serves the saved copy at once and fetches any new version in the
     background. When a new version takes over, reload into it, so the update
     (and its What's new) shows now instead of at the next launch. It waits
     until nothing would be lost or interrupted: no sheet, reward or crop
     open, not decorating, no undo on offer, nothing being typed, no creature mid-act,
     and no touch for a few seconds (unless the app is in the background).
     The year and the scroll position come back after the reload. */
  var RESUME = "shelved.resume";
  var lastInput = 0, updateTimer = null, reloading = false;
  A.quiet = 3000;   /* ms without a touch before an update may reload */

  A.idle = function () {
    if (UI.sheetOpen() || SV.pass.revealOpen() || SV.decorate.on || document.querySelector(".crop, .rx")) return false;
    var t = $("toast");
    if (t.classList.contains("show") && t.querySelector("button")) return false;
    var f = document.activeElement;
    if (f && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) return false;
    return document.hidden || Date.now() - lastInput >= A.quiet;
  };

  A.reload = function () { root.location.reload(); };

  /* A new version has taken over: reload into it as soon as that's safe. */
  A.updateReady = function () {
    if (reloading || updateTimer) return;
    (function attempt() {
      updateTimer = null;
      if (!A.idle()) { updateTimer = setTimeout(attempt, 1000); return; }
      reloading = true;
      A.newDay();
      try { sessionStorage.setItem(RESUME, JSON.stringify({ year: A.year, day: day, y: Math.round(root.scrollY) })); } catch (e) { /* private mode */ }
      A.reload();
    })();
  };

  /* After an update's reload: back on the same year's shelf. Returns where
     the page was scrolled to, for boot to restore once the shelf is drawn.
     Only if it was left today: an older copy of the app didn't say when, and
     may have been sitting on last year's shelf since before January 1. */
  A.resume = function () {
    var r = null;
    try { r = JSON.parse(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); } catch (e) { /* none */ }
    if (!r || r.day !== U.today()) return 0;
    if (r.year === Math.floor(r.year) && r.year >= 1000 && r.year <= U.yearOf(U.today()) + 1) A.year = r.year;
    return r.y > 0 ? r.y : 0;
  };

  function watchForUpdates() {
    ["pointerdown", "keydown", "wheel", "touchmove"].forEach(function (t) {
      document.addEventListener(t, function () { lastInput = Date.now(); }, { capture: true, passive: true });
    });
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol) || root.SV_NO_SW) return;

    var sw = navigator.serviceWorker;
    var had = !!sw.controller;   /* the very first install isn't an update */
    sw.addEventListener("controllerchange", function () { if (had) A.updateReady(); });
    sw.register("sw.js").then(function (reg) {
      /* A home-screen app is mostly resumed, not relaunched, and only a
         launch looks for a new version: look on resuming too. */
      var looked = Date.now();
      document.addEventListener("visibilitychange", function () {
        if (document.hidden || Date.now() - looked < 10 * 60000) return;
        looked = Date.now();
        reg.update().catch(function () { /* offline: next time */ });
      });
    }).catch(function () { /* offline mode just won't engage */ });
  }

  function boot() {
    if (!SV.native) { start(); return; }
    S.setStorage(SV.native.storage);
    SV.native.open().then(start);
  }

  /* After whatever the change itself has to say ("On the shelf…"). */
  var cantSave = U.debounce(function () {
    UI.toast("That couldn’t be saved: this browser has no room for it. Save a backup from Settings to be safe.", { ms: 9000 });
  }, 400);

  function start() {
    S.onSaveFail(cantSave);
    S.load();
    var backTo = A.resume();
    wire();
    fonts().then(function () {
      SV.spine.resetMeasurements();
      A.refresh();
      if (backTo) root.scrollTo(0, backTo);
      document.body.classList.add("ready");
      A.queueCovers();
      /* What's new first; rewards wait for it to close. */
      if (!SV.news.check()) SV.pass.soon(700);
    });
    I.persist();
    watchTheDay();
    watchForUpdates();
  }

  A.boot = boot;
  if (!root.SV_NO_BOOT) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})(typeof window !== "undefined" ? window : globalThis);
