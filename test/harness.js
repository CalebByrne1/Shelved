/* ==========================================================================
   test/harness.js — the in-page half of the browser tests.

   test/browser.mjs injects this after the app's scripts. It swaps
   Open Library for a fake (so the run needs no network and always gets the
   same books), drives the real screens the way a thumb would — taps, typing,
   dragging the crop frame — and writes the results into #testout for
   browser.mjs to read back.
   ========================================================================== */
(function () {
  window.SV_NO_SW = true;

  var passed = 0, failed = 0, lines = [];
  function check(name, cond, detail) {
    if (cond) { passed++; return; }
    failed++;
    lines.push("  ✗ " + name + (detail !== undefined ? "  → " + safe(detail) : ""));
  }
  function safe(v) { try { return JSON.stringify(v); } catch (e) { return String(v); } }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* Poll until fn() is truthy; resolves its value, or null after ms. */
  function until(fn, ms) {
    var start = Date.now();
    return new Promise(function (resolve) {
      function next() {
        if (Date.now() - start > (ms || 6000)) resolve(null);
        else setTimeout(poll, 60);
      }
      function poll() {
        var v;
        try { v = fn(); } catch (e) { v = null; }
        Promise.resolve(v).then(function (x) { x ? resolve(x) : next(); }, next);
      }
      poll();
    });
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function tap(target) {
    var el = typeof target === "string" ? $(target) : target;
    if (!el) throw new Error("nothing to tap: " + target);
    el.click();
  }
  function type(el, value) {
    if (typeof el === "string") el = $(el);
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function sheetOpen() { return !$("#sheet").hidden && $("#sheet").classList.contains("open"); }
  function sheetClosed() { return $("#sheet").hidden; }
  function toastText() { return $("#toast").textContent; }

  /* Anything sticking out past the screen's sides, unless an ancestor that
     clips sideways (and fits on screen itself) hides it. The page must only
     ever scroll up and down. */
  function tooWide() {
    var vw = document.documentElement.clientWidth, out = [];
    $$("body *").forEach(function (el) {
      if (el.closest("[hidden]") || el.id === "testout") return;
      var r = el.getBoundingClientRect();
      if (!r.width || (r.right <= vw + 0.5 && r.left >= -0.5)) return;
      if (r.right < 0) return; /* parked off to the left on purpose, like the text-measuring probe */
      for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        var pr = p.getBoundingClientRect();
        if (getComputedStyle(p).overflowX !== "visible" && pr.right <= vw + 0.5 && pr.left >= -0.5) return;
      }
      out.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0]) +
        " " + Math.round(r.left) + "→" + Math.round(r.right));
    });
    return out;
  }

  /* ------------------------------------------------- fake Open Library */

  var DOCS = [
    { key: "/works/OL1W", title: "The Overstory", author_name: ["Richard Powers", "Richard Powers"], cover_i: 101, number_of_pages_median: 502, first_publish_year: 2018, isbn: ["9780393635522"] },
    { key: "/works/OL2W", title: "Piranesi", author_name: ["Susanna Clarke"], cover_i: 102, number_of_pages_median: 272, first_publish_year: 2020, isbn: [] },
    { key: "/works/OL3W", title: "Leviathan Wakes", author_name: ["James S. A. Corey"], cover_i: 103, number_of_pages_median: 561, first_publish_year: 2011 },
    { key: "/works/OL4W", title: "Nocover Book", author_name: ["Anon Ymous"], cover_i: 404, number_of_pages_median: 120 }
  ];
  var COLORS = { 101: "#2e6b3a", 102: "#1f2e4a", 103: "#b5553a" };
  var calls = { search: 0, cover: 0, apple: 0 };

  /* ------------------------------------------------- fake Apple Books */

  /* One book Open Library also has, one it hasn't. */
  var ART = "https://is1-ssl.mzstatic.com/image/thumb/Fake/v4/";
  var APPLE_DOCS = [
    { kind: "ebook", trackName: "The Overstory: A Novel", artistName: "Richard Powers", releaseDate: "2018-04-03T07:00:00Z", artworkUrl100: ART + "overstory.jpg/100x100bb.jpg" },
    { kind: "ebook", trackName: "Lakeside Letters", artistName: "June Indie & Ann Other", releaseDate: "2025-05-01T07:00:00Z", artworkUrl100: ART + "lakeside.jpg/100x100bb.jpg" }
  ];
  var APPLE_COLOR = "#7a3b6e";

  function image(w, h, edge, field) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var x = c.getContext("2d");
    x.fillStyle = field; x.fillRect(0, 0, w, h);
    x.fillStyle = edge; x.fillRect(0, 0, Math.round(w * 0.1), h);
    x.fillStyle = "#d4a85a"; x.fillRect(0, h * 0.4, w, h * 0.12);
    return new Promise(function (r) { c.toBlob(r, "image/jpeg", 0.92); });
  }

  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, opts) {
    var url = String(input && input.url || input);
    if (/openlibrary\.org\/search\.json/.test(url)) {
      calls.search++;
      var u = new URL(url);
      var q = (u.searchParams.get("q") || u.searchParams.get("title") || u.searchParams.get("isbn") || "").toLowerCase();
      var words = q.split(/\s+/).filter(Boolean);
      var docs = DOCS.filter(function (d) {
        var hay = (d.title + " " + d.author_name.join(" ") + " " + (d.isbn || []).join(" ")).toLowerCase();
        return words.some(function (w) { return hay.indexOf(w) >= 0; });
      });
      return sleep(40).then(function () {
        return new Response(JSON.stringify({ docs: docs }), { status: 200, headers: { "content-type": "application/json" } });
      });
    }
    if (/covers\.openlibrary\.org/.test(url)) {
      calls.cover++;
      var id = (/\/b\/id\/(\d+)-/.exec(url) || [])[1];
      if (id === "404") return Promise.resolve(new Response("", { status: 404 }));
      var edge = COLORS[id] || "#6b1f24";
      return image(400, 600, edge, "#efe6d0").then(function (b) {
        return new Response(b, { status: 200, headers: { "content-type": "image/jpeg" } });
      });
    }
    if (/itunes\.apple\.com/.test(url)) {
      calls.apple++;
      var term = (new URL(url).searchParams.get("term") || "").toLowerCase().split(/\s+/).filter(Boolean);
      var results = APPLE_DOCS.filter(function (d) {
        var hay = (d.trackName + " " + d.artistName).toLowerCase();
        return term.some(function (w) { return hay.indexOf(w) >= 0; });
      });
      return sleep(40).then(function () {
        return new Response(JSON.stringify({ resultCount: results.length, results: results }), { status: 200, headers: { "content-type": "text/javascript" } });
      });
    }
    if (/mzstatic\.com/.test(url)) {
      window.__appleCoverUrl = url;
      return image(400, 600, APPLE_COLOR, "#efe6d0").then(function (b) {
        return new Response(b, { status: 200, headers: { "content-type": "image/jpeg" } });
      });
    }
    if (/^https?:\/\/(?!127\.0\.0\.1|localhost)/.test(url) && !/fonts\.(googleapis|gstatic)\.com/.test(url)) {
      window.__strayFetch = url;   /* nothing in a test run should reach the real web */
    }
    return realFetch(input, opts);
  };

  /* No real dialogs in a headless run. */
  window.confirm = function () { return true; };
  window.alert = function (m) { window.__lastAlert = m; };

  /* --------------------------------------------------------- the run */

  var U, S, I, A, Y;

  function steps() {
    U = SV.util; S = SV.store; I = SV.images; A = SV.app;
    Y = U.yearOf(U.today());
    var id = null, spineBefore = 0;

    return Promise.resolve()

    /* ---- an empty first visit */
    .then(function () {
      check("starts on this year", $("#yearLabel").textContent === String(Y));
      check("an empty case still has three shelves", $$("#case .row").length >= 3);
      check("the empty shelf offers a slot for the first book", !!$("#case .add-slot"));
      check("the count starts at zero", $("#tally .hero-n").textContent === "0");
      check("no year-in-books yet", $("#stats").hidden);
      check("offers a goal", !!$("#tally [data-act=goal]"));
    })

    /* ---- add a book through search */
    .then(function () {
      tap("#addBtn");
      /* Measured in the same moment as the tap: iOS scrolls to reach a field
         that gets the cursor while it's still off the screen. */
      var q = $("#q"), r = q.getBoundingClientRect();
      check("search puts the cursor in the box straight away", document.activeElement === q);
      check("while the box is already on screen", r.top >= 0 && r.bottom <= innerHeight, Math.round(r.top) + " of " + innerHeight);
      return until(sheetOpen);
    })
    .then(function () {
      check("search focuses the box", document.activeElement === $("#q"));
      type("#q", "overstory");
      return until(function () { return $("[data-result]"); });
    })
    .then(function (row) {
      check("search shows the match", row && /The Overstory/.test(row.textContent), row && row.textContent);
      check("search shows one author, not a duplicate", row && !/Powers &/.test(row.textContent));
      check("search asks Apple Books too", calls.apple > 0);
      check("a book in both catalogues is listed once", $$("[data-result]").length === 1, $$("[data-result]").length);
      tap(row);
      return until(function () { return $("#pvCover img"); }, 8000);
    })
    .then(function (img) {
      check("the cover downloads into the form", !!img);
      var spine = $("#pvSpine .book");
      var bg = spine && spine.style.getPropertyValue("--bg");
      check("the drawn spine takes the cover's edge color", bg && U.dist(bg, "#2e6b3a") < 40, bg);
      check("the form is filled in", $("input[name=title]").value === "The Overstory" && $("input[name=pages]").value === "502");
      tap(".fields [data-star='4']");
      tap("[data-format=hardcover]");
      check("format picked", $("[data-format=hardcover]").getAttribute("aria-checked") === "true");
      tap(".btn.big[data-act=save]");
      return until(function () { return S.state.books.length === 1 && sheetClosed(); });
    })
    .then(function (ok) {
      check("saving puts it on the shelf", ok);
      var b = S.state.books[0];
      id = b.id;
      check("saved fields", b.title === "The Overstory" && b.author === "Richard Powers" && b.pages === 502 &&
        b.format === "hardcover" && b.rating === 4 && b.finished === U.today(), b);
      check("saved with its cover and cover colors", b.cover && b.spine.src === "cover");
      check("the shelf shows it", !!SV.shelf.elFor($("#case"), id));
      check("it drops in", SV.shelf.elFor($("#case"), id).classList.contains("arrive"));
      check("the running total counts it", $("#tally .hero-n").textContent === "1");
      check("toast says which book of the year", /1st book of/.test(toastText()), toastText());
      return I.get(I.coverKey(id));
    })
    .then(function (blob) {
      check("the cover is stored on the device", blob && blob.size > 1000);
    })

    /* ---- open it */
    .then(function () {
      tap(SV.shelf.elFor($("#case"), id));
      return until(function () { return sheetOpen() && $(".card-title"); });
    })
    .then(function (t) {
      check("the card shows the book", t && t.textContent === "The Overstory");
      check("the book is pulled from the shelf", SV.shelf.elFor($("#case"), id).classList.contains("pulled"));
      check("the 3D book has its spine", !!$(".b3-spine .book"));
      check("it says which book of the year", /1st book/.test($(".card-nth").textContent));
      check("only one book: no arrows", $("[data-act=prev]").disabled && $("[data-act=next]").disabled);
      tap(".card [data-star='5']");
      check("rating from the card", S.get(id).rating === 5);
      return until(function () { var i = $(".b3-img"); return i && i.src; });
    })
    .then(function (src) {
      check("the cover shows on the 3D book", !!src);
    })

    /* ---- photograph the real spine */
    .then(function () {
      return image(600, 800, "#8b1e1e", "#777").then(function (blob) {
        A.pickFile = function (accept, cb) { cb(new File([blob], "spine.jpg", { type: "image/jpeg" })); };
        tap(".spine-note [data-act=photo]");
        return until(function () { return $(".crop .crop-box") && $(".crop-box").offsetWidth > 0 && $(".crop-box"); });
      });
    })
    .then(function (box) {
      check("the cropper opens", !!box);
      var before = box.offsetWidth;
      var h = $("[data-h=e]", box).getBoundingClientRect();
      var x = h.left + h.width / 2, y = h.top + h.height / 2;
      function pe(type, dx) {
        return new PointerEvent(type, { pointerId: 7, bubbles: true, clientX: x + dx, clientY: y, pointerType: "touch" });
      }
      $("[data-h=e]", box).dispatchEvent(pe("pointerdown", 0));
      box.dispatchEvent(pe("pointermove", 24));
      box.dispatchEvent(pe("pointerup", 24));
      check("dragging an edge resizes the frame", box.offsetWidth >= before + 20, [before, box.offsetWidth]);

      var cw = $(".crop-canvas").width, ch = $(".crop-canvas").height;
      tap(".crop [data-act=rotate]");
      check("turn swaps the photo's sides", $(".crop-canvas").width === ch && $(".crop-canvas").height === cw);
      tap(".crop [data-act=rotate]");
      tap(".crop [data-act=rotate]");
      tap(".crop [data-act=rotate]");
      tap(".crop [data-act=done]");
      return until(function () { return S.get(id).spinePhoto; }, 8000);
    })
    .then(function (ok) {
      var b = S.get(id);
      check("the photo becomes the spine", ok);
      check("its proportions are kept", b.photoAspect > 0.05 && b.photoAspect < 0.6, b.photoAspect);
      check("its color is kept, for arranging", U.isHex(b.photoColor));
      return until(function () { var el = SV.shelf.elFor($("#case"), id); return el && el.classList.contains("is-photo") && $(".sp-photo[src]", el); });
    })
    .then(function (img) {
      check("the shelf shows the photo", !!img);
      return until(function () { return /your photo of the real one/.test($("#sheetBody").textContent); });
    })
    .then(function (ok) {
      check("the card says it's a photo", ok);
      return I.get(I.spineKey(id));
    })
    .then(function (blob) {
      check("the spine photo is stored", blob && blob.size > 500);
      tap(".spine-note [data-act=drawn]");
      return until(function () { return !S.get(id).spinePhoto; });
    })
    .then(function (ok) {
      check("back to the drawn spine", ok);
      return until(function () { return I.get(I.spineKey(id)).then(function (b) { return b === null ? "gone" : null; }); });
    })
    .then(function (gone) {
      check("the photo is deleted", gone === "gone");
    })

    /* ---- edit */
    .then(function () {
      tap(".foot [data-act=edit]");
      /* The cover's swatch arrives once the stored cover has been read back. */
      return until(function () { return $(".sw-cover") && $("input[name=title]"); });
    })
    .then(function (input) {
      type(input, "The Overstory: A Novel");
      check("the preview keeps the spine title short", !/Novel/.test($("#pvSpine").textContent));

      var cloth = S.CLOTH[0];
      check("the cover's own colors are offered first", $(".swatches .sw").classList.contains("sw-cover") && $(".sw-cover").classList.contains("on"));
      tap('[data-swatch="0"]');
      check("a cloth color repaints the preview",
        $("#pvSpine .book").style.getPropertyValue("--bg") === cloth.bg && $('[data-swatch="0"]').classList.contains("on"),
        $("#pvSpine .book").style.getPropertyValue("--bg"));

      var before = spineBefore = S.get(id).spine.style;
      var name = $(".design span").textContent;
      tap("[data-act=design-next]");
      check("the design picker moves on", $(".design span").textContent !== name, $(".design span").textContent);
      tap("[data-act=design-prev]");
      tap("[data-act=design-prev]");
      var n = SV.spine.DESIGNS.length;
      check("and wraps round backwards", $(".design span").textContent === SV.spine.DESIGNS[(before + n - 1) % n].name, $(".design span").textContent);

      tap(".btn.big[data-act=save]");
      return until(function () { return S.get(id).title === "The Overstory: A Novel" && $(".card-title"); });
    })
    .then(function (t) {
      var sp = S.get(id).spine, n = SV.spine.DESIGNS.length;
      check("edits are saved and the card comes back", t && /A Novel/.test(t.textContent));
      check("the color and design are saved with it",
        sp.src === "custom" && sp.bg === S.CLOTH[0].bg && sp.style === (spineBefore + n - 1) % n, JSON.stringify(sp));
      check("and the shelf shows them", SV.shelf.elFor($("#case"), id).style.getPropertyValue("--bg") === S.CLOTH[0].bg);
      check("editing keeps the cover", S.get(id).cover);
      tap("[data-act=close]");
      return until(sheetClosed);
    })
    .then(function () {
      check("closing puts the book back", !$("#case .book.pulled"));
    })

    /* ---- add one by hand, for last year */
    .then(function () {
      tap("#addBtn");
      return until(function () { return $("[data-act=manual]"); });
    })
    .then(function () {
      tap("[data-act=manual]");
      return until(function () { return $("input[name=title]"); });
    })
    .then(function () {
      type("input[name=title]", "Handmade");
      type("input[name=author]", "Me Myself");
      type("input[name=finished]", (Y - 1) + "-06-15");
      type("input[name=pages]", "150");
      tap(".btn.big[data-act=save]");
      return until(function () { return S.state.books.length === 2 && sheetClosed(); });
    })
    .then(function () {
      var h = S.state.books.filter(function (b) { return b.title === "Handmade"; })[0];
      check("a hand-added book is saved", !!h && h.finished === (Y - 1) + "-06-15" && h.pages === 150 && !h.cover && h.spine.src === "auto");
      check("the shelf jumps to that book's year", A.year === Y - 1 && $("#yearLabel").textContent === String(Y - 1));
      check("and counts it in that year", toastText().indexOf("1st book of " + (Y - 1)) >= 0, toastText());
      check("you can page back a year further", !$("#prevYear").disabled);
      tap("#nextYear");
      check("and forward again", A.year === Y && $("#nextYear").disabled);
    })

    /* ---- arrange */
    .then(function () {
      tap("[data-sort=color]");
      check("arrange by color", S.state.sort === "color" && $("[data-sort=color]").getAttribute("aria-pressed") === "true");
      tap("[data-sort=date]");
      check("back to date", S.state.sort === "date");
    })

    /* ---- goal */
    .then(function () {
      tap("#settingsBtn");
      return until(function () { return $("#goalIn"); });
    })
    .then(function () {
      tap("[data-act=goal-up]"); tap("[data-act=goal-up]"); tap("[data-act=goal-up]");
      check("goal steps up", S.goal(Y) === 3 && $("#goalIn").value === "3");
      tap("[data-act=close]");
      return until(sheetClosed);
    })
    .then(function () {
      check("the meter has a slot per book in the goal", $$("#tally .meter i").length === 3);
      check("read books fill their slots", $$("#tally .meter i.read").length === 1);
      check("the caption counts toward the goal", /1 of 3/.test($("#tally .goal-cap").textContent));
    })

    /* ---- the year in books */
    .then(function () {
      check("the year in books appears", !$("#stats").hidden);
      var m = U.monthOf(U.today());
      tap(".mcol[data-month='" + m + "']");
      check("a month lists its books", /The Overstory/.test($("#monthDetail").textContent));
      check("other months with nothing can't be picked", $(".mcol[data-month='" + ((m + 1) % 12) + "']").disabled || m === 11);

      var wide = tooWide();
      check("nothing on the page is wider than the screen", !wide.length, wide.slice(0, 4).join(", "));
      var ox = getComputedStyle(document.documentElement).overflowX;
      check("and the page is locked to scrolling up and down", ox === "clip" || ox === "hidden", ox);

      scrollTo(0, 120);
      return until(function () { return scrollY === 120 ? "scrolled" : null; });
    })
    .then(function (ready) {
      check("(the page is long enough to scroll)", ready === "scrolled", "at " + scrollY);
      tap("#addBtn");
      scrollTo(0, 400);   /* what iOS does to chase a focused field */
      var moved = scrollY;
      return until(function () { return scrollY === 120 ? "back" : null; }, 1500)
        .then(function (back) { return { back: back, moved: moved }; });
    })
    .then(function (r) {
      check("the page behind a sheet stays put", r.moved === 400 && r.back === "back", "pushed to " + r.moved + ", now at " + scrollY);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })
    .then(function () {
      scrollTo(0, 0);
      return until(function () { return scrollY === 0 ? "top" : null; });
    })
    .then(function (top) {
      check("and scrolls again once the sheet is gone", top === "top");
      A.openBook(id);
      return until(function () { return $(".foot [data-act=edit]"); });
    })
    .then(function () {
      var wide = tooWide();
      check("a book's card fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap(".foot [data-act=edit]");
      return until(function () { return $("input[name=title]") && $(".swatches"); });
    })
    .then(function () {
      var wide = tooWide();
      check("the edit form fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      var sb = $("#sheetBody");
      check("and can't be dragged sideways", sb.scrollWidth <= sb.clientWidth || getComputedStyle(sb).overflowX === "hidden", sb.scrollWidth + " > " + sb.clientWidth);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })

    /* ---- remove, and undo */
    .then(function () {
      A.openBook(id);
      return until(function () { return $(".foot [data-act=remove]"); });
    })
    .then(function () {
      tap(".foot [data-act=remove]");
      check("remove takes it off", !S.get(id) && sheetClosed() !== null);
      var undo = $("#toast button");
      check("and offers undo", undo && undo.textContent === "Undo");
      tap(undo);
      check("undo puts it back", !!S.get(id));
      return I.get(I.coverKey(id));
    })
    .then(function (blob) {
      check("with its cover", !!blob);
    })

    /* ---- backup and restore */
    .then(function () { return SV.importer.backup(); })
    .then(function (json) {
      var j = JSON.parse(json);
      check("the backup has every book", j.state.books.length === 2);
      check("and the cover", !!j.images[I.coverKey(id)] && /^data:image\/jpeg;base64,/.test(j.images[I.coverKey(id)]));
      A.eraseAll();
      return until(function () { return S.state.books.length === 0; }).then(function () { return I.keys(); }).then(function (keys) {
        check("erase empties the shelf and the images", keys.length === 0);
        A.restoreBackup(new File([json], "backup.json", { type: "application/json" }));
        return until(function () { return S.state.books.length === 2; });
      });
    })
    .then(function (ok) {
      check("restore brings the books back", ok);
      return until(function () { return I.get(I.coverKey(id)); });
    })
    .then(function (blob) {
      check("and their covers", !!blob);
      check("and the goal", S.goal(Y) === 3);
    })

    /* ---- Goodreads */
    .then(function () {
      var head = "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies";
      var csv = [head,
        '1,Piranesi,Susanna Clarke,,,"=""""","=""""",5,4,P,Hardcover,,2020,2020,' + Y + '/02/01,' + Y + '/01/01,,,read,,,,1,0',
        '2,Leviathan Wakes (The Expanse #1),James S. A. Corey,,,"=""""","=""9780316129084""",4,4,P,Paperback,561,2011,2011,' + (Y - 2) + '/08/09,' + Y + '/01/01,,,read,,,,1,0',
        '3,Nocover Book,Anon Ymous,,,"=""""","=""""",3,4,P,Paperback,120,2011,2011,' + Y + '/03/09,' + Y + '/01/01,,,read,,,,1,0',
        '4,Not Yet,Someone,,,"=""""","=""""",0,4,P,Paperback,100,2011,2011,,' + Y + '/01/01,,,to-read,,,,0,0'
      ].join("\n");
      A.importGoodreads(new File([csv], "goodreads_library_export.csv", { type: "text/csv" }));
      return until(function () { return S.state.books.length === 5; });
    })
    .then(function (ok) {
      check("Goodreads books come in", ok);
      var by = function (t) { return S.state.books.filter(function (b) { return b.title.indexOf(t) === 0; })[0]; };
      check("each in its own year", by("Leviathan").finished === (Y - 2) + "-08-09" && by("Piranesi").finished === Y + "-02-01");
      check("the to-read shelf stays out", !by("Not Yet"));
      return until(function () {
        var p = by("Piranesi"), l = by("Leviathan"), n = by("Nocover");
        return p && p.cover && l && l.cover && n && n.coverTried;
      }, 10000);
    })
    .then(function (ok) {
      var by = function (t) { return S.state.books.filter(function (b) { return b.title.indexOf(t) === 0; })[0]; };
      check("their covers are found in the background", ok);
      check("by title when there's no ISBN", by("Piranesi").coverId === 102 && by("Piranesi").spine.src === "cover");
      check("pages filled in from Open Library", by("Piranesi").pages === 272);
      check("no cover to be had is settled, not retried", by("Nocover").coverTried && !by("Nocover").cover);
    })

    /* ---- removal really deletes once undo has passed */
    .then(function () {
      var pid = S.state.books.filter(function (b) { return b.title === "Piranesi"; })[0].id;
      A.openBook(pid);
      return until(function () { return $(".foot [data-act=remove]"); }).then(function () {
        tap(".foot [data-act=remove]");
        SV.ui.toast("Something else");     /* the undo toast is replaced, so it expires */
        return until(function () { return I.get(I.coverKey(pid)).then(function (b) { return b === null ? "gone" : null; }); });
      });
    })
    .then(function (gone) {
      check("a removed book's cover goes once undo is gone", gone === "gone");
    })

    /* ---- a book only Apple Books has */
    .then(function () {
      A.setYear(Y);
      tap("#addBtn");
      return until(function () { return $("#q"); });
    })
    .then(function () {
      type("#q", "lakeside letters");
      return until(function () { var r = $("[data-result]"); return r && /Lakeside/.test(r.textContent) && r; });
    })
    .then(function (row) {
      check("search finds a book Open Library hasn't got", !!row);
      check("with its first author and year", row && /June Indie · 2025/.test(row.textContent) && !/Ann Other/.test(row.textContent), row && row.textContent);
      var img = row && $("img", row);
      check("and a small cover in the results", img && /200x200bb\.jpg$/.test(img.getAttribute("src")), img && img.getAttribute("src"));
      tap(row);
      return until(function () { return $("#pvCover img"); }, 8000);
    })
    .then(function (img) {
      check("its large cover downloads into the form", !!img && /1000x1000bb\.jpg$/.test(window.__appleCoverUrl || ""), window.__appleCoverUrl);
      var bg = $("#pvSpine .book") && $("#pvSpine .book").style.getPropertyValue("--bg");
      check("the spine takes that cover's color", bg && U.dist(bg, APPLE_COLOR) < 40, bg);
      check("the form is filled in, pages left to you",
        $("input[name=title]").value === "Lakeside Letters" && $("input[name=author]").value === "June Indie" && $("input[name=pages]").value === "");
      tap(".btn.big[data-act=save]");
      return until(function () { var b = S.state.books.filter(function (x) { return x.title === "Lakeside Letters"; })[0]; return sheetClosed() && b; });
    })
    .then(function (b) {
      check("it goes on the shelf with its cover", b && b.cover && b.spine.src === "cover" && b.pages === null, b);
      check("the Apple cover address isn't saved with it", b && !("coverSrc" in b));
      check("nothing reached the real web", !window.__strayFetch, window.__strayFetch);
    });
  }

  function report(extra) {
    var out = document.createElement("pre");
    out.id = "testout";
    out.textContent = "@@RESULTS@@\n" + lines.join("\n") + (extra ? "\n" + extra : "") +
      (lines.length || extra ? "\n" : "") + "browser: " + passed + " passed, " + failed + " failed\n@@END@@";
    document.body.appendChild(out);
  }

  window.addEventListener("load", function () {
    until(function () { return document.body.classList.contains("ready"); }, 15000)
      .then(function (ready) {
        if (!ready) throw new Error("the app never finished booting");
        localStorage.clear();
        SV.store.load();
        return SV.images.clear().then(function () { SV.app.refresh(); });
      })
      .then(steps)
      .then(function () { report(); }, function (e) {
        failed++;
        report("  ✗ the run stopped: " + (e && e.stack || e));
      });
  });
})();
