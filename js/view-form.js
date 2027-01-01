/* ==========================================================================
   view-form.js — adding a book and editing one.

   Adding: search Open Library → pick a result → the form, already filled
   in, with the cover downloading and the spine made from it (spineart.js).
   Or skip the search and type it in by hand.

   The same search adds to your TBR (search({ tbr: true })): a result goes
   on the list instead of into the form (tbr.js). Finishing a book on the
   TBR comes back here, to the form, with it filled in.

   The form edits a draft; nothing touches the shelf until you save. The
   spine preview at the top redraws as you change anything that shows on it.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui, L = SV.lookup, P = SV.palette;

  /* ------------------------------------------------------------ search */

  function search(o) {
    o = o || {};
    var ctl = null;
    var results = [];

    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      (o.tbr
        ? '<div class="sheet-head"><button type="button" class="text-btn" data-act="close">‹ TBR</button><h2>Add to your TBR</h2><span class="head-gap"></span></div>'
        : '<div class="sheet-head"><h2>Add a book</h2><button type="button" class="text-btn" data-act="close">Cancel</button></div>') +
      '<form class="searchbox" role="search" action="#">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        '<input id="q" type="search" placeholder="Title, author or ISBN" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search for a book">' +
      "</form>" +
      '<div id="results" class="results" aria-live="polite"><p class="hint">Search by title and author — “hail mary weir” finds it faster than the title alone.</p></div>' +
      '<button type="button" class="link-btn manual" data-act="manual">Can’t find it? Add it by hand</button>',
      { cls: "tall", focus: "#q", onLeave: function () { if (ctl) ctl.abort(); } }
    );

    var input = body.querySelector("#q");
    var out = body.querySelector("#results");

    var run = U.debounce(function () {
      var q = input.value.trim();
      if (ctl) ctl.abort();
      if (q.length < 2) {
        out.innerHTML = '<p class="hint">Search by title and author — “hail mary weir” finds it faster than the title alone.</p>';
        return;
      }
      ctl = new AbortController();
      var mine = ctl;
      out.innerHTML = skeleton();
      L.search(q, mine.signal).then(function (list) {
        if (mine.signal.aborted) return;
        results = list;
        out.innerHTML = list.length ? list.map(resultRow).join("")
          : '<p class="hint">Nothing matched “' + U.esc(q) + '”. Check the spelling, try the author too, or add it by hand.</p>';
      }).catch(function () {
        if (mine.signal.aborted) return;
        out.innerHTML = '<p class="hint">Couldn’t reach Open Library' + (navigator.onLine === false ? " — you’re offline" : "") +
          ". You can still add the book by hand.</p>";
      });
    }, 320);

    body.oninput = function (ev) { if (ev.target === input) run(); };
    body.onsubmit = function (ev) { ev.preventDefault(); run(); input.blur(); };

    body.onclick = function (ev) {
      var r = ev.target.closest("[data-result]");
      if (r) {
        var res = results[Number(r.dataset.result)];
        if (res) {
          if (o.tbr) SV.tbr.addResult(res);
          else form(fromResult(res), "add");
        }
        return;
      }
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      if (a.dataset.act === "close") { if (o.tbr) SV.tbr.open(); else UI.closeSheet(); }
      else if (a.dataset.act === "manual") {
        if (o.tbr) SV.tbr.manual(input.value.trim());
        else form(blankDraft(input.value.trim()), "add");
      }
    };
  }

  function skeleton() {
    var row = '<div class="result skel"><span class="r-cover"></span><span class="r-text"><b></b><span></span></span></div>';
    return row + row + row;
  }

  function resultRow(r, i) {
    var sp = S.autoSpine(r.title);
    var meta = [r.author, r.year].filter(Boolean).join(" · ");
    return '<button type="button" class="result" data-result="' + i + '">' +
      '<span class="r-cover" style="background:' + sp.bg + '">' +
        (r.thumb ? '<img alt="" loading="lazy" src="' + U.esc(r.thumb) + '">' : "") +
      "</span>" +
      '<span class="r-text"><b>' + U.esc(r.title) + "</b>" +
        (meta ? "<span>" + U.esc(meta) + "</span>" : "") +
        (r.pages ? "<span>" + U.num(r.pages) + " pages</span>" : "") +
      "</span></button>";
  }

  /* ------------------------------------------------------------ drafts */

  function defaultFinished() {
    var y = SV.app.year, t = U.today();
    return U.yearOf(t) === y ? t : y + "-12-31";
  }

  /* A new book starts the way your last one was finished — read or
     listened — since most people mostly do one or the other. */
  function lastWasAudio() {
    var last = null;
    S.state.books.forEach(function (b) { if (!last || (b.added || 0) > (last.added || 0)) last = b; });
    return !!(last && last.audio);
  }

  function blankDraft(title) {
    return {
      id: U.uid(), title: title || "", author: "", pages: null, format: "paperback",
      audio: lastWasAudio(), minutes: null,
      finished: defaultFinished(), rating: 0, notes: "",
      olKey: "", coverId: null, isbn: "",
      cover: false, spinePhoto: false, photoAspect: null, photoColor: null,
      spine: S.autoSpine(title || ""),
      added: Date.now()
    };
  }

  function fromResult(r) {
    var d = blankDraft(r.title);
    d.author = r.author;
    d.pages = r.pages;
    d.olKey = r.olKey;
    d.coverId = r.coverId;
    d.isbn = r.isbn;
    d.coverSrc = r.coverSrc;   /* an Apple Books cover; not saved with the book */
    d.pendingCover = !!(r.coverId || r.coverSrc || r.isbn);
    return d;
  }

  function fromBook(b) {
    var d = JSON.parse(JSON.stringify(b));
    d.spine = Object.assign({}, b.spine);
    return d;
  }

  /* -------------------------------------------------------------- form */

  function edit(id, order) {
    var b = S.get(id);
    if (b) form(fromBook(b), "edit", order);
  }

  /* opts (all optional): heading, back (what ‹ does), backLabel, and
     tbrId — the TBR entry this book comes off once it's on the shelf. */
  function form(draft, mode, order, opts) {
    opts = opts || {};
    var ctl = new AbortController();
    var urls = [];          /* object URLs made for this form, freed on leave */
    var coverUrl = null, photoUrl = null;
    var before = mode === "edit" ? S.get(draft.id) : null;
    var coverPal = null;    /* colors read off the cover, for its swatch */
    var coverArt = null;    /* and the piece of it that goes on the spine */
    var artUrl = null;
    var picked = false;     /* you've chosen a design: leave it alone */
    var ART = SV.spineart.STYLE;
    var dropPhoto = false;

    function track(u) { urls.push(u); return u; }

    var today = U.today();
    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head">' +
        '<button type="button" class="text-btn" data-act="back">' + (opts.backLabel || (mode === "add" ? "‹ Search" : "Cancel")) + "</button>" +
        "<h2>" + (opts.heading || (mode === "add" ? "New book" : "Edit")) + "</h2>" +
        '<button type="button" class="text-btn strong" data-act="save">Save</button>' +
      "</div>" +

      /* First thing on the form, since it changes the spine and which
         fields matter (length for an audiobook, pages for a book). */
      '<div class="seg seg-2 how" role="radiogroup" aria-label="How you finished it">' +
        '<button type="button" role="radio" data-how="read" aria-checked="' + !draft.audio + '">' + U.icon("book", 17) + "Read it</button>" +
        '<button type="button" role="radio" data-how="audio" aria-checked="' + !!draft.audio + '">' + U.icon("audio", 17) + "Listened</button>" +
      "</div>" +

      '<div class="pv">' +
        '<div class="pv-books">' +
          '<div class="pv-spine" id="pvSpine"></div>' +
          '<div class="pv-cover">' +
            '<div class="pv-cover-img" id="pvCover"></div>' +
            '<button type="button" class="link-btn small" data-act="cover" id="coverBtn"></button>' +
          "</div>" +
        "</div>" +
        '<div class="pv-tools" id="pvTools"></div>' +
      "</div>" +

      '<div class="fields">' +
        '<label class="field"><span>Title</span><input name="title" autocomplete="off" value="' + U.esc(draft.title) + '"></label>' +
        '<label class="field"><span>Author</span><input name="author" autocomplete="off" value="' + U.esc(draft.author) + '"></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>Finished</span><input name="finished" type="date" min="' + S.MIN_YEAR + '-01-01" max="' + today + '" value="' + draft.finished + '"></label>' +
          '<label class="field"><span id="pagesLbl">' + (draft.audio ? "Print pages" : "Pages") + '</span><input name="pages" type="number" inputmode="numeric" min="1" max="19999" placeholder="' +
            (draft.audio ? "optional" : "—") + '" value="' + (draft.pages || "") + '"></label>' +
        "</div>" +
        '<div class="field" id="lenField"' + (draft.audio ? "" : " hidden") + '><span>Length</span><div class="len">' +
          '<label><input name="hours" type="number" inputmode="numeric" min="0" max="999" placeholder="0" aria-label="Hours" value="' +
            (draft.minutes ? Math.floor(draft.minutes / 60) : "") + '"><span>hr</span></label>' +
          '<label><input name="mins" type="number" inputmode="numeric" min="0" max="59" placeholder="0" aria-label="Minutes" value="' +
            (draft.minutes ? draft.minutes % 60 : "") + '"><span>min</span></label>' +
        "</div>" +
        '<p class="fine">The running time your audiobook app shows. It adds up to your time listened.</p></div>' +
        '<div class="field" id="fmtField"' + (draft.audio ? " hidden" : "") + '><span>Format</span><div class="seg" role="radiogroup" aria-label="Format">' +
          S.FORMAT_KEYS.map(function (k) {
            return '<button type="button" role="radio" data-format="' + k + '" aria-checked="' + (draft.format === k) + '">' + S.FORMATS[k].label + "</button>";
          }).join("") +
        "</div></div>" +
        '<div class="field"><span>Your rating</span>' + UI.stars(draft.rating) + "</div>" +
        '<label class="field"><span>Notes</span><textarea name="notes" rows="3" placeholder="Anything you want to remember about it">' + U.esc(draft.notes) + "</textarea></label>" +
      "</div>" +
      '<button type="button" class="btn primary big" data-act="save">' + (mode === "add" ? "Put it on the shelf" : "Save changes") + "</button>",
      {
        cls: "tall",
        onLeave: function () {
          ctl.abort();
          urls.forEach(function (u) { URL.revokeObjectURL(u); });
        }
      }
    );

    /* ------------------------------------------------------ preview */

    function previewDims() {
      var d = S.dims(dropPhoto ? Object.assign({}, draft, { spinePhoto: false }) : draft);
      var k = 1.2;
      return { w: Math.round(d.w * k), h: Math.round(d.h * k) };
    }

    function showingPhoto() { return draft.spinePhoto && !dropPhoto; }

    function paintSpine() {
      var host = body.querySelector("#pvSpine");
      if (!host) return;
      var b = Object.assign({}, draft, {
        title: draft.title.trim() || "Untitled",
        spinePhoto: showingPhoto()
      });
      var d = previewDims();
      host.innerHTML = "";
      host.appendChild(SV.spine.render(b, d, { tag: "div", photo: photoUrl, art: artUrl, preview: true }));
      var cov = body.querySelector("#pvCover");
      cov.style.height = d.h + "px";
    }

    function paintCover() {
      var cov = body.querySelector("#pvCover");
      if (coverUrl) cov.innerHTML = '<img alt="Cover" src="' + coverUrl + '">';
      else if (draft.pendingCover) cov.innerHTML = '<span class="pv-loading">Finding the cover…</span>';
      else cov.innerHTML = SV.bookView.drawnCover(Object.assign({}, draft, { title: draft.title.trim() || "Untitled" }));
      body.querySelector("#coverBtn").textContent = coverUrl ? "Change cover" : "Add a cover photo";
    }

    function paintTools() {
      var t = body.querySelector("#pvTools");
      var html = "";
      if (showingPhoto()) {
        html += '<p class="pv-note">Your photo of the real spine.</p>' +
          '<button type="button" class="btn small" data-act="photo">Retake photo</button>' +
          '<button type="button" class="btn small ghost" data-act="drawn">Use drawn spine</button>';
      } else {
        html += '<p class="pv-label">Spine color</p><div class="swatches">';
        if (coverPal) {
          html += swatch("cover", coverPal, draft.spine.src === "cover", "From the cover");
        }
        S.CLOTH.forEach(function (c, i) {
          var on = draft.spine.src !== "cover" && draft.spine.bg === c.bg;
          html += swatch(String(i), c, on, c.name);
        });
        html += "</div>";
        var D = SV.spine.DESIGNS[draft.spine.style];
        html += '<p class="pv-label">Design</p><div class="design">' +
          '<button type="button" data-act="design-prev" aria-label="Previous design">‹</button>' +
          "<span>" + D.name + "</span>" +
          '<button type="button" data-act="design-next" aria-label="Next design">›</button></div>';
        html += '<button type="button" class="link-btn small pv-photo" data-act="photo">' + SV.bookView.camIcon() + "<span>Or photograph the real spine</span></button>";
      }
      t.innerHTML = html;
    }

    function swatch(key, c, on, label) {
      return '<button type="button" class="sw' + (on ? " on" : "") + (key === "cover" ? " sw-cover" : "") +
        '" data-swatch="' + key + '" aria-label="' + U.esc(label) + '" aria-pressed="' + on + '" style="background:' + c.bg +
        ";--accent:" + c.accent + '"></button>';
    }

    function paintAll() { paintSpine(); paintCover(); paintTools(); }

    /* The spine in the cover's colors, in this design. */
    function inCoverColors(style) {
      if (style === ART && coverArt && coverArt.lay) return SV.spineart.spine(draft.spine, coverPal, coverArt);
      return Object.assign({}, draft.spine, {
        bg: coverPal.bg, ink: coverPal.ink, accent: coverPal.accent, src: "cover",
        style: style === ART ? 0 : style, lay: coverArt && (picked || style === ART) ? coverArt.lay : draft.spine.lay
      });
    }

    /* Change design, keeping a color you picked. */
    function setDesign(style) {
      picked = true;
      if (draft.spine.src === "cover" && coverPal) draft.spine = inCoverColors(style);
      else draft.spine = Object.assign({}, draft.spine, { style: style, lay: coverArt ? coverArt.lay : "" });
    }

    /* A new book's spine is made from its cover, unless you've picked a
       color or a design yourself; the cover's colors are a swatch too. */
    function useCoverBlob(blob, isNew) {
      if (isNew) draft.coverBlob = blob;
      coverUrl = track(URL.createObjectURL(blob));
      draft.pendingCover = false;
      return Promise.all([P.ofBlob(blob), SV.spineart.make(blob)]).then(function (r) {
        if (!r[0]) return;
        coverPal = r[0];
        coverArt = r[1];
        artUrl = coverArt.blob ? track(URL.createObjectURL(coverArt.blob)) : null;
        if (draft.spine.src === "custom") {
          if (draft.spine.style === ART) setDesign(coverArt.lay ? ART : 0);
        } else if (isNew || draft.spine.src === "cover") {
          var fresh = !picked && (isNew || mode === "add");
          draft.spine = inCoverColors(fresh || draft.spine.style === ART ? ART : draft.spine.style);
          if (fresh && !coverArt.lay) draft.spine.style = S.autoSpine(draft.title).style;
        }
      }).catch(function () { /* the cover still shows; colors stay */ }).then(function () {
        if (!ctl.signal.aborted) paintAll();
      });
    }

    paintAll();

    if (draft.pendingCover) {
      L.fetchCover({ coverId: draft.coverId, coverSrc: draft.coverSrc, isbn: draft.isbn }, ctl.signal).then(function (blob) {
        if (ctl.signal.aborted) return;
        if (blob) return useCoverBlob(blob, true);
        draft.pendingCover = false;
        paintAll();
      }).catch(function () {
        if (ctl.signal.aborted) return;
        draft.pendingCover = false;
        paintAll();
      });
    } else if (draft.cover) {
      SV.images.get(SV.images.coverKey(draft.id)).then(function (blob) {
        if (blob && !ctl.signal.aborted) useCoverBlob(blob, false);
      });
    }
    if (draft.spinePhoto) {
      SV.images.url(SV.images.spineKey(draft.id)).then(function (u) {
        if (u && !ctl.signal.aborted) { photoUrl = u; paintSpine(); }
      });
    }

    /* ------------------------------------------------------- events */

    body.oninput = function (ev) {
      var t = ev.target;
      if (t.name === "title") { draft.title = t.value; paintSpine(); if (!coverUrl) paintCover(); }
      else if (t.name === "author") { draft.author = t.value; paintSpine(); if (!coverUrl) paintCover(); }
      else if (t.name === "pages") { draft.pages = Number(t.value) || null; paintSpine(); }
      else if (t.name === "hours" || t.name === "mins") {
        var h = Math.max(0, Math.floor(Number(body.querySelector("input[name=hours]").value) || 0));
        var m = Math.max(0, Math.floor(Number(body.querySelector("input[name=mins]").value) || 0));
        draft.minutes = Math.min(59999, h * 60 + m) || null;
        paintSpine();
      }
      else if (t.name === "notes") draft.notes = t.value;
      else if (t.name === "finished") draft.finished = t.value;
    };

    function setHow(audio) {
      draft.audio = audio;
      Array.prototype.forEach.call(body.querySelectorAll("[data-how]"), function (x) {
        x.setAttribute("aria-checked", (x.dataset.how === "audio") === audio ? "true" : "false");
      });
      body.querySelector("#lenField").hidden = !audio;
      body.querySelector("#fmtField").hidden = audio;
      body.querySelector("#pagesLbl").textContent = audio ? "Print pages" : "Pages";
      body.querySelector("input[name=pages]").placeholder = audio ? "optional" : "—";
      paintSpine();
      if (!coverUrl) paintCover();
    }

    body.onclick = function (ev) {
      var how = ev.target.closest("[data-how]");
      if (how) { setHow(how.dataset.how === "audio"); return; }
      var f = ev.target.closest("[data-format]");
      if (f) {
        draft.format = f.dataset.format;
        Array.prototype.forEach.call(body.querySelectorAll("[data-format]"), function (x) {
          x.setAttribute("aria-checked", x === f ? "true" : "false");
        });
        paintSpine();
        return;
      }
      var star = ev.target.closest("[data-star]");
      if (star) {
        var r = Number(star.dataset.star);
        draft.rating = draft.rating === r ? 0 : r;
        UI.paintStars(body.querySelector(".fields .stars"), draft.rating);
        return;
      }
      var sw = ev.target.closest("[data-swatch]");
      if (sw) {
        var k = sw.dataset.swatch;
        if (k === "cover" && coverPal) {
          draft.spine = inCoverColors(draft.spine.style);
        } else {
          var c = S.CLOTH[Number(k)];
          draft.spine = Object.assign({}, draft.spine, { bg: c.bg, ink: c.ink, accent: c.accent, src: "custom" });
        }
        paintSpine(); paintTools();
        if (!coverUrl) paintCover();
        return;
      }
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      var act = a.dataset.act;
      if (act === "back") {
        if (opts.back) opts.back();
        else if (mode === "add") search();
        else SV.bookView.show(draft.id, order);
      } else if (act === "save") save();
      else if (act === "design-next" || act === "design-prev") {
        /* "Cover art" is last, and only there when the cover has some. */
        var n = SV.spine.DESIGNS.length - (coverArt && coverArt.lay ? 0 : 1);
        setDesign((draft.spine.style + (act === "design-next" ? 1 : n - 1)) % n);
        paintSpine(); paintTools();
      } else if (act === "photo") {
        SV.app.pickFile("image/*", function (file) {
          SV.cropper.open(file).then(function (res) {
            if (!res || ctl.signal.aborted) return;
            draft.photoBlob = res.blob;
            draft.spinePhoto = true;
            draft.photoAspect = res.aspect;
            draft.photoColor = res.color;
            dropPhoto = false;
            photoUrl = track(URL.createObjectURL(res.blob));
            paintSpine(); paintTools();
          }).catch(function () { UI.toast("That photo couldn’t be opened."); });
        });
      } else if (act === "drawn") {
        dropPhoto = true;
        draft.photoBlob = null;
        paintSpine(); paintTools();
      } else if (act === "cover") {
        SV.app.pickFile("image/*", function (file) {
          P.downscale(file, 480, 760, 0.86).then(function (blob) {
            if (!ctl.signal.aborted) useCoverBlob(blob, true);
          }).catch(function () { UI.toast("That photo couldn’t be opened."); });
        });
      }
    };

    /* --------------------------------------------------------- save */

    function save() {
      var title = (draft.title || "").trim();
      if (!title) {
        var ti = body.querySelector("input[name=title]");
        ti.focus();
        ti.classList.add("invalid");
        UI.toast("A book needs a title.");
        return;
      }
      if (!U.isDate(draft.finished)) {
        UI.toast("Pick the day you finished it.");
        return;
      }
      if (draft.finished > U.today()) {
        UI.toast("That date hasn’t happened yet.");
        return;
      }
      if (U.yearOf(draft.finished) < S.MIN_YEAR) {
        UI.toast("Check the year you finished it: that one says " + U.yearOf(draft.finished) + ".");
        return;
      }

      var id = draft.id;
      var jobs = [];
      var record = {
        title: title,
        author: (draft.author || "").trim(),
        pages: draft.pages,
        format: draft.format,
        audio: !!draft.audio,
        minutes: draft.audio ? draft.minutes || null : null,
        finished: draft.finished,
        rating: draft.rating,
        notes: draft.notes,
        olKey: draft.olKey, coverId: draft.coverId, isbn: draft.isbn,
        spine: draft.spine,
        cover: !!(draft.cover || draft.coverBlob),
        /* Saved before its cover came, or was looked for: the shelf goes
           on looking. */
        coverTried: !!draft.coverBlob || (!draft.pendingCover && draft.coverTried !== false)
      };

      /* A picture that can't be stored isn't written down as if it were. */
      var lost = false;
      if (draft.coverBlob) jobs.push(SV.images.put(SV.images.coverKey(id), draft.coverBlob).catch(function () {
        lost = true;
        record.cover = !!draft.cover;
        record.coverTried = record.cover;
      }));
      if (coverArt) {
        /* Made again from the cover if it's missing (spineart.js). */
        jobs.push((coverArt.blob ? SV.images.put(SV.spineart.key(id), coverArt.blob) : SV.images.del(SV.spineart.key(id))).catch(function () {}));
      }
      if (dropPhoto) {
        jobs.push(SV.images.del(SV.images.spineKey(id)).catch(function () {}));
        record.spinePhoto = false; record.photoAspect = null; record.photoColor = null;
      } else if (draft.photoBlob) {
        jobs.push(SV.images.put(SV.images.spineKey(id), draft.photoBlob).then(function () {
          record.spinePhoto = true; record.photoAspect = draft.photoAspect; record.photoColor = draft.photoColor;
        }, function () { lost = true; }));
      }

      body.querySelectorAll("[data-act=save]").forEach(function (b) { b.disabled = true; });

      Promise.all(jobs).then(function () {
        if (mode === "add") {
          record.id = id;
          record.added = draft.added;
          var b = S.add(record);
          UI.closeSheet();
          if (opts.tbrId && b) SV.tbr.shelvedFrom(opts.tbrId);
          SV.app.shelved(b, opts.tbrId ? "One off your TBR!" : "");
          SV.app.queueCovers(draft.pendingCover ? { id: id, src: draft.coverSrc } : null);
        } else {
          /* Only what was changed here: a cover (and the spine made from it)
             may have arrived while this was open. */
          Object.keys(record).forEach(function (k) {
            if (before && JSON.stringify(record[k]) === JSON.stringify(before[k])) delete record[k];
          });
          S.update(id, record);
          SV.app.refresh();
          SV.bookView.show(id, order);
          UI.toast("Saved.");
        }
        if (lost) UI.toast("The book is saved, but its picture couldn’t be. Your phone may be out of space.", { ms: 6000 });
      });
    }
  }

  SV.form = { search: search, edit: edit, form: form, blankDraft: blankDraft, fromResult: fromResult };
})(typeof window !== "undefined" ? window : globalThis);
