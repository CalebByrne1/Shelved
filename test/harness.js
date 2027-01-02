/* ==========================================================================
   test/harness.js — the in-page half of the browser tests.

   test/browser.mjs injects this after the app's scripts. It swaps
   Open Library for a fake (so the run needs no network and always gets the
   same books), drives the real screens the way a thumb would — taps, typing,
   dragging the crop frame and the decorations, earning and buying in the
   Reading Pass, What's new — and writes the results into #testout for
   browser.mjs to read back.
   ========================================================================== */
(function () {
  window.SV_NO_SW = true;

  var passed = 0, failed = 0, lines = [];
  function check(name, cond, detail) {
    window.SV_AT = name;   /* how far it's got, in case it never finishes */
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
        if (Date.now() - start > (ms || 20000)) resolve(null);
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

  /* Two screen refreshes. Safari measures an element that's about to animate in
     as if it weren't moving yet, until it has drawn it once; and says a
     movement has finished just before it draws the end of it. Doesn't wait for
     ever: a simulated iPhone sometimes stops drawing. */
  function drawn() {
    return Promise.race([sleep(10000), new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); })]);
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
  /* How much of a canvas has been painted on, 0 to 1. */
  function lit(cv) {
    if (!cv.width) return 0;
    var s = document.createElement("canvas"), c = s.getContext("2d");
    s.width = 24; s.height = 48;
    c.drawImage(cv, 0, 0, 24, 48);
    var p = c.getImageData(0, 0, 24, 48).data, n = 0;
    for (var i = 3; i < p.length; i += 4) if (p[i] > 40) n++;
    return n / (24 * 48);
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
  var coverWait = 0;   /* ms a cover takes to come */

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
      return sleep(coverWait).then(function () { return image(400, 600, edge, "#efe6d0"); }).then(function (b) {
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

  var U, S, I, A, Y, D;

  /* Books (or the add slot) on the same shelf as a decoration that overlap
     it, by layout position — not mid-animation. */
  function overlaps(decorEl) {
    var a = decorEl.offsetLeft, b = a + decorEl.offsetWidth;
    return $$(".book, .add-slot", decorEl.parentElement).filter(function (el) {
      var l = el.offsetLeft;
      return l + el.offsetWidth > a + 0.5 && l < b - 0.5;
    }).length;
  }

  function pointer(el, kind, x, y) {
    el.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: 0 }));
  }

  /* The run is in parts that don't need each other, so browser.mjs can do
     them at the same time, each in a browser of its own. SV_PART says which. */
  function steps() {
    U = SV.util; S = SV.store; I = SV.images; A = SV.app;
    Y = U.yearOf(U.today());
    /* Rewards are handed out quietly until the Reading Pass steps, so a
       celebration doesn't pop up in the middle of something else. */
    SV.pass.quiet = true;
    D = SV.decorate;
    return PARTS[window.SV_PART]();
  }

  function books() {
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
      check("the spine is made from the cover, with nothing to do", spine && !!$(".sp-art img", spine) && $(".design span").textContent === "Cover art", $(".design span") && $(".design span").textContent);
      tap("[data-act=design-next]");
      bg = $("#pvSpine .book").style.getPropertyValue("--bg");
      check("a drawn one takes the cover's edge color", !$("#pvSpine .sp-art") && bg && U.dist(bg, "#2e6b3a") < 40, bg);
      tap("[data-act=design-prev]");
      check("and it can go back to the cover", !!$("#pvSpine .sp-art img"));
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
      return until(function () { var im = $(".sp-art img", SV.shelf.elFor($("#case"), id)); return im && im.complete && im.naturalWidth > 0; });
    })
    .then(function (ok) {
      check("wearing its cover's picture", ok);
      return I.get(SV.spineart.key(id));
    })
    .then(function (blob) {
      check("which is kept small", blob && blob.size > 200 && blob.size < 40000, blob && blob.size);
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
      check("spines made from covers aren't in it: they're made again", !Object.keys(j.images).some(function (k) { return /^art:/.test(k); }));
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
      check("and their spines are made from them", by("Piranesi").spine.style === SV.spineart.STYLE && by("Leviathan").spine.style === SV.spineart.STYLE, by("Piranesi").spine);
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
        return until(function () {
          return Promise.all([I.get(I.coverKey(pid)), I.get(SV.spineart.key(pid))]).then(function (r) { return r[0] === null && r[1] === null ? "gone" : null; });
        });
      });
    })
    .then(function (gone) {
      check("a removed book's cover and spine go once undo is gone", gone === "gone");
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
      check("and so does its spine", !!$("#pvSpine .sp-art img") && !!bg, bg);
      check("the form is filled in, pages left to you",
        $("input[name=title]").value === "Lakeside Letters" && $("input[name=author]").value === "June Indie" && $("input[name=pages]").value === "");
      tap(".btn.big[data-act=save]");
      return until(function () { var b = S.state.books.filter(function (x) { return x.title === "Lakeside Letters"; })[0]; return sheetClosed() && b; });
    })
    .then(function (b) {
      check("it goes on the shelf with its cover", b && b.cover && b.spine.src === "cover" && b.pages === null, b);
      check("the Apple cover address isn't saved with it", b && !("coverSrc" in b));
      check("nothing reached the real web", !window.__strayFetch, window.__strayFetch);
    })

    /* ---- saved before its cover came */
    .then(function () {
      SV.form.form(SV.form.fromResult({ title: "Hasty", author: "June Indie", pages: 300, olKey: "", coverId: null, isbn: "", coverSrc: ART + "hasty.jpg/1000x1000bb.jpg" }), "add");
      tap("[data-act=design-next]");
      var style = $(".design span").textContent;
      tap(".btn.big[data-act=save]");
      return until(function () { var b = S.state.books.filter(function (x) { return x.title === "Hasty"; })[0]; return b && b.cover && { b: b, style: style }; }, 8000);
    })
    .then(function (r) {
      check("a book saved before its cover came still gets it", !!r);
      check("and keeps the design you chose", r && SV.spine.DESIGNS[r.b.spine.style].name === r.style && r.b.spine.src === "cover", r && [r.b.spine, r.style]);
      if (r) S.remove(r.b.id);
      A.refresh();
      return until(sheetClosed);
    })

    /* ---- spines for the books that were here before */
    .then(function () {
      var bk = S.state.books.filter(function (x) { return x.title === "Lakeside Letters"; })[0];
      S.update(bk.id, { spine: { bg: "#112233", ink: "#ffffff", accent: "#ddaa33", style: 2, src: "cover" } });
      A.refresh();
      tap("#settingsBtn");
      return until(function () { return $("[data-act=spines]") && bk.id; });
    })
    .then(function (bid) {
      check("settings offers older books a spine from their cover", !!bid && /1 older book/.test($("[data-act=spines]").textContent));
      tap("[data-act=spines]");
      return until(function () { return S.get(bid).spine.style === SV.spineart.STYLE && /made from its cover/.test(toastText()) && bid; });
    })
    .then(function (bid) {
      check("one tap makes them", !!bid, toastText());
      tap("#toast button");
      check("and one undoes it", !!bid && S.get(bid).spine.style === 2 && S.get(bid).spine.bg === "#112233" && SV.spineart.waiting().length === 1);
      return SV.app.coverSpines().then(function () { return until(sheetClosed); });
    })

    /* ---- a spine color, changed, and changed again later */
    .then(function () {
      var bk = S.state.books.filter(function (x) { return x.title === "Lakeside Letters"; })[0];
      SV.form.edit(bk.id);
      return until(function () { return $("[data-swatch='0']") && bk.id; });
    })
    .then(function (bid) {
      tap("[data-swatch='0']");
      tap("[data-swatch='3']");
      check("a spine color can be picked, then another", $("[data-swatch='3']").classList.contains("on") && !$("[data-swatch='0']").classList.contains("on"));
      tap(".btn.big[data-act=save]");
      return until(function () { return S.get(bid).spine.bg === S.CLOTH[3].bg && $(".card-title") && bid; });
    })
    .then(function (bid) {
      check("and it saves", !!bid);
      SV.form.edit(bid);
      return until(function () { return $("[data-swatch='5']") && bid; });
    })
    .then(function (bid) {
      tap("[data-swatch='5']");
      tap(".btn.big[data-act=save]");
      return until(function () { return S.get(bid).spine.bg === S.CLOTH[5].bg && bid; });
    })
    .then(function (bid) {
      check("and can be changed again later", !!bid);
      var el = SV.shelf.elFor($("#case"), bid);
      check("the shelf shows the new color", el && U.dist(el.style.getPropertyValue("--bg"), S.CLOTH[5].bg) < 2, el && el.style.getPropertyValue("--bg"));
      SV.ui.closeSheet();
      return until(sheetClosed);
    })

    /* ---- an audiobook */
    .then(function () {
      A.setYear(Y);
      tap("#addBtn");
      return until(function () { return $("[data-act=manual]"); });
    })
    .then(function () {
      tap("[data-act=manual]");
      return until(function () { return $("[data-how=audio]"); });
    })
    .then(function () {
      check("a new book starts as read, like the last one", $("[data-how=read]").getAttribute("aria-checked") === "true" && $("#lenField").hidden);
      check("read or listened is the first choice on the form, above the preview",
        $("[data-how=read]").getBoundingClientRect().bottom <= $("#pvSpine").getBoundingClientRect().top);
      type("input[name=title]", "Heard It");
      type("input[name=author]", "A. Narrator");
      tap("[data-how=audio]");
      check("listened asks for the length instead of the format", !$("#lenField").hidden && $("#fmtField").hidden);
      check("and pages become the print edition's, optional", $("#pagesLbl").textContent === "Print pages");
      check("the preview spine wears the headphones label", !!$("#pvSpine .sp-audio"));
      var w0 = $("#pvSpine .book").offsetWidth;
      type("input[name=hours]", "12");
      type("input[name=mins]", "30");
      check("a longer listen makes a thicker case", $("#pvSpine .book").offsetWidth > w0, w0 + " → " + $("#pvSpine .book").offsetWidth);
      var wide = tooWide();
      check("the form still fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap(".btn.big[data-act=save]");
      return until(function () { var b = S.state.books.filter(function (x) { return x.title === "Heard It"; })[0]; return sheetClosed() && b; });
    })
    .then(function (b) {
      check("an audiobook is saved as one, with its length", b && b.audio === true && b.minutes === 750 && b.pages === null, b);
      var el = SV.shelf.elFor($("#case"), b.id);
      check("on the shelf it wears the headphones label", el && el.classList.contains("is-audio") && !!$(".sp-audio", el));
      check("and says so to a screen reader", el && /audiobook/.test(el.getAttribute("aria-label")));
      var read = S.state.books.filter(function (x) { return !x.audio && U.yearOf(x.finished) === Y; })[0];
      check("a book you read has no label", !$(".sp-audio", SV.shelf.elFor($("#case"), read.id)));
      check("the header counts time listened", /12h 30m/.test($("#tally").textContent) && /books finished/.test($("#tally").textContent), $("#tally").textContent);

      check("the year in books offers all, read, listened and compare", $$("#stats [data-view]").length === 4);
      tap("#stats [data-view=listened]");
      check("listened: audiobooks only, with the time", /Time listened/.test($("#stats").textContent) && /12h 30m/.test($("#stats .tiles").textContent) && $$("#stats .mstack i").length === 1);
      tap("#stats [data-view=read]");
      check("read: leaves them out", /Books read/.test($("#stats").textContent) && !/Time listened/.test($("#stats .tiles").textContent));
      tap("#stats [data-view=compare]");
      check("compare: the two side by side", !!$("#stats .duel") && $$("#stats .vs-row").length >= 4);
      var sel = $("#stats select[data-unit=right]");
      sel.value = "minutes";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      check("compare: in whatever units you pick", A.right === "minutes" && /750/.test($("#stats .duel-side.ls .duel-n").textContent), $("#stats .duel-side.ls").textContent);
      check("compare: and they stay picked", $("#stats select[data-unit=right]").value === "minutes");
      tap("#stats [data-cmp=time]");
      check("compare: month by month, by time", $("#stats [data-cmp=time]").getAttribute("aria-checked") === "true");
      tap("#stats [data-cmonth='" + U.monthOf(U.today()) + "']");
      var det = $("#stats .mm-detail");
      check("compare: a month shows its two", det && /12h 30m/.test(det.textContent), det && det.textContent);
      var wide = tooWide();
      check("compare fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap("#stats [data-view=all]");
      check("all: back to everything", !$("#stats .duel") && !!$("#stats .mstack i.au"));
      A.openBook(b.id);
      return until(function () { return $(".card-how") && b; });
    })
    .then(function (b) {
      check("its card says it was listened to, and for how long", /Listened · 12 hours 30 minutes/.test($(".card-how").textContent), $(".card-how").textContent);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })
    .then(function () {
      tap("#addBtn");
      return until(function () { return $("[data-act=manual]"); });
    })
    .then(function () {
      tap("[data-act=manual]");
      return until(function () { return $("[data-how=audio]"); });
    })
    .then(function () {
      check("the next book starts as listened, like the last", $("[data-how=audio]").getAttribute("aria-checked") === "true" && !$("#lenField").hidden);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })

;
  }

  /* A year with some books in it already, and one on the TBR. */
  function shelf() {
    ["The Overstory", "Piranesi", "Leviathan Wakes", "Lakeside Letters"].forEach(function (t, i) {
      S.add({ title: t, author: "Author " + i, pages: 250 + i * 90, finished: U.today(), coverTried: true });
    });
    S.add({ title: "Heard It", author: "Ann Other", audio: true, minutes: 600, finished: U.today(), coverTried: true });
    S.addTbr({ title: "Someday", author: "Ann Other", coverTried: true });
    A.refresh();

    return Promise.resolve()

    /* ---- decorating */
    .then(function () {
      check("the fern is on the shelf", $$("#case .decor").length === 1 && !!$("#case .decor svg"));
      tap("#decorateBtn");
      return until(function () { return document.body.classList.contains("decorating") && !$("#decoBar").hidden; }).then(drawn);
    })
    .then(function () {
      check("decorate mode shows its bar and tools, not the add button", !$("#decoTools").hidden && $("#addBtn").offsetParent === null);
      check("every decoration shows whether it's locked", $$("#case .decor .d-badge").length === $$("#case .decor").length);
      var wide = tooWide();
      check("decorate mode fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap("#decoAdd");
      return until(function () { return $$(".cat-tile").length >= 50; });
    })
    .then(function (ok) {
      check("there are 50-odd decorations to choose from", !!ok, $$(".cat-tile").length);
      var wide = tooWide();
      check("the catalog fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap(".cat-tile[data-kind=lamp]");
      return until(function () {
        var d = S.bookcase(A.year).decor.filter(function (x) { return x.kind === "lamp"; })[0], el = d && SV.shelf.decorFor($("#case"), d.id);
        /* It pops as it lands, and can't be dragged until that's done. */
        return sheetClosed() && el && el.getAnimations().every(function (n) { return n.playState === "finished"; }) && d;
      }).then(function (d) { return drawn().then(function () { return d; }); });
    })
    .then(function (lamp) {
      check("a new decoration is locked where it lands", lamp.locked === true);
      check("and picked, with its menu up", D.selected === lamp.id && !!$("#case .deco-menu"));
      var el = SV.shelf.decorFor($("#case"), lamp.id);
      check("books don't overlap it", el && !overlaps(el));

      /* Drag it to the left end of the top shelf. */
      var row0 = $$("#case .row")[0], rr = row0.getBoundingClientRect(), r = el.getBoundingClientRect();
      var info = D.info;
      var dx = rr.left + info.padL + 4 - r.left, dy = rr.bottom - 5 - r.bottom;
      var x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
      pointer(el, "pointerdown", x0, y0);
      pointer(el, "pointermove", x0 + 3, y0 + 3);
      pointer(el, "pointermove", x0 + dx / 2, y0 + dy / 2);
      check("dragging lifts it", el.classList.contains("lifted"));
      pointer(el, "pointermove", x0 + dx, y0 + dy);
      check("and shows the shelf it's over", $$("#case .row")[0].classList.contains("drop-to"));
      pointer(el, "pointerup", x0 + dx, y0 + dy);
      return until(function () { var d = S.getDecor(A.year, lamp.id); return d.row === 0 && d.x < 0.05 && d; })
        .then(function (d) { return sleep(500).then(function () { return d; }); });   /* the tap that ends a drag is ignored for a moment */
    })
    .then(function (lamp) {
      check("dropping it puts it there, locked", lamp && lamp.locked, lamp);
      var el = SV.shelf.decorFor($("#case"), lamp.id);
      check("it's at the left end of the top shelf", el && el.parentElement === $$("#case .row")[0] && el.offsetLeft < 30, el && el.offsetLeft);
      check("and the books moved out of its way", !overlaps(el));
      tap("#decoDone");
      check("done ends decorate mode", !D.on && $("#decoBar").hidden && !document.body.classList.contains("decorating"));
      el = SV.shelf.decorFor($("#case"), lamp.id);

      /* More books: the lamp stays, they go around it. */
      var at = { left: el.offsetLeft, row: $$("#case .row").indexOf(el.parentElement) };
      var fern = SV.shelf.decorFor($("#case"), "plant");
      var fernAt = fern && fern.offsetLeft + "/" + $$("#case .row").indexOf(fern.parentElement);
      for (var i = 0; i < 8; i++) S.add({ title: "Filler " + i, pages: 300 + i * 40, finished: U.today() });
      A.refresh();
      el = SV.shelf.decorFor($("#case"), lamp.id);
      check("adding books doesn't move a locked decoration", el.offsetLeft === at.left && $$("#case .row").indexOf(el.parentElement) === at.row, at.left + " → " + el.offsetLeft);
      check("the new books fill in around it", !overlaps(el) && $$("#case .book").length >= 12);
      fern = SV.shelf.decorFor($("#case"), "plant");
      check("an unlocked one moves along after the books", fern && fern.offsetLeft + "/" + $$("#case .row").indexOf(fern.parentElement) !== fernAt);
      check("…and never sits on a book either", fern && !overlaps(fern));

      /* Tapping a decoration starts decorating with it picked. */
      tap(el);
      check("tapping a decoration starts decorating, with it picked", D.on && D.selected === lamp.id && !!$("#case .deco-menu"));
      tap("#case [data-dm=lock]");
      check("the menu unlocks it", S.getDecor(A.year, lamp.id).locked === false && /Unlocked/.test(toastText()));
      var loose = SV.shelf.decorFor($("#case"), lamp.id);
      var slot = $("#case .add-slot"), shelves = $$("#case .row");
      var lr = loose ? shelves.indexOf(loose.parentElement) : -1, sr = shelves.indexOf(slot.parentElement);
      check("…and an unlocked one goes back to after the books", loose && !overlaps(loose) && (lr > sr || (lr === sr && loose.offsetLeft > slot.offsetLeft)), [lr, sr]);
      tap("#case [data-dm=lock]");
      check("and locks it again", S.getDecor(A.year, lamp.id).locked === true && /Locked in place/.test(toastText()));

      /* Arrow keys nudge it. */
      var before = S.getDecor(A.year, lamp.id).x;
      el = SV.shelf.decorFor($("#case"), lamp.id);
      el.focus();
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      check("the arrow keys nudge it", S.getDecor(A.year, lamp.id).x > before, before + " → " + S.getDecor(A.year, lamp.id).x);

      var spot = JSON.stringify(S.getDecor(A.year, lamp.id));
      tap("#case [data-dm=remove]");
      check("remove takes it off the shelf", !S.getDecor(A.year, lamp.id) && !SV.shelf.decorFor($("#case"), lamp.id));
      var undo = $("#toast button");
      check("with undo", undo && undo.textContent === "Undo");
      tap(undo);
      check("undo puts it back where it was", JSON.stringify(S.getDecor(A.year, lamp.id)) === spot && !!SV.shelf.decorFor($("#case"), lamp.id),
        [spot, S.getDecor(A.year, lamp.id)]);

      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      check("escape lets go of it first", D.on && !D.selected);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      check("then leaves decorate mode", !D.on);
    })

    /* ---- the shelf style, as often as you like */
    .then(function () {
      tap("#decorateBtn");
      tap("#decoLook");
      return until(function () { return $$(".look-tile").length >= 20; });
    })
    .then(function () {
      var board = function () { return getComputedStyle($("#case .board")).backgroundColor; };
      var walnut = board();
      tap(".look-tile[data-pick=marble]");
      check("pick a shelf style", S.bookcase(A.year).look === "marble" && $("#case").getAttribute("data-look") === "marble");
      check("the case takes on its material", board() !== walnut, walnut + " / " + board());
      check("the sheet marks it", $(".look-tile[data-pick=marble]").getAttribute("aria-checked") === "true" && $("#lookNow").textContent === "Marble");
      var marble = board();
      tap(".look-tile[data-pick=steel]");
      tap(".look-tile[data-pick=loft]");
      check("and change it again, and again", S.bookcase(A.year).look === "loft" && $("#case").getAttribute("data-look") === "loft" && board() !== marble);
      check("only one is ever marked", $$(".look-tile[aria-checked=true]").length === 1);
      check("and it's saved", JSON.parse(localStorage.getItem(S.KEY)).look === "loft");
      return drawn();
    })
    .then(function () {
      var wide = tooWide();
      check("the style sheet fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      SV.ui.closeSheet();
      D.stop();
      return until(sheetClosed);
    })
    .then(function () {
      tap("#settingsBtn");
      return until(function () { return $("[data-act=look]"); });
    })
    .then(function () {
      check("settings shows the shelf style", /Brick & iron/.test($("[data-act=look]").textContent));
      check("and how many decorations", /2 on the shelf/.test($("[data-act=decorate]").textContent), $("[data-act=decorate]").textContent);
      tap("[data-act=look]");
      return until(function () { return $(".look-tile[data-pick=walnut]"); });
    })
    .then(function () {
      tap(".look-tile[data-pick=walnut]");
      check("it can be changed from settings too", S.bookcase(A.year).look === "walnut" && $("#case").getAttribute("data-look") === "walnut");
      SV.ui.closeSheet();
      return until(sheetClosed);
    })

    /* ---- the Reading Pass: rewards for finishing books */
    .then(function () {
      var R = SV.rewards;
      SV.pass.check();   /* catch up: every refresh restarts its countdown */
      check("rewards were handed out along the way", S.state.coins > 0 && S.isClaimed(Y + ":t:1"), S.state.coins);
      check("the coin button shows them", $("#coinCount").textContent === U.num(S.state.coins), $("#coinCount").textContent);
      SV.pass.quiet = false;
      $("#banner").hidden = true;   /* on a slow machine the welcome banner is still up: wait for this one */
      var s0 = R.season(Y), coins0 = S.state.coins;
      S.add({ title: "Up a Tier", author: "Ann Author", pages: Math.max(1, 1000 - s0.into + 20 - R.BOOK_XP), finished: U.today() });
      A.refresh();
      return until(function () { return (!$("#banner").hidden || SV.pass.revealOpen()) && { s0: s0, coins0: coins0, seen: true }; })
        .then(function (st) { return st || { s0: s0, coins0: coins0 }; });
    })
    .then(function (st) {
      var R = SV.rewards;
      check("finishing a book celebrates what it earned", st.seen, { tier: [st.s0.tier, R.season(Y).tier], coins: [st.coins0, S.state.coins], sheet: SV.ui.sheetOpen(),
        quiet: SV.pass.quiet, which: $("#sheet").className + " " + ($("#sheetBody h2") || {}).textContent + " hidden=" + $("#sheet").hidden, crop: !!document.querySelector(".crop"), dragging: $("#case").classList.contains("dragging"), banner: $("#banner").hidden });
      var t1 = st.s0.tier + 1, r = R.tierReward(t1);
      check("and moves you up the pass", R.season(Y).tier >= t1 && S.isClaimed(Y + ":t:" + t1));
      if (r.item) check("an item tier unlocks it", SV.pass.revealOpen() && S.owns(r.item) && $(".rv-name").textContent === R.item(r.item).name);
      else check("a coins tier pays them", S.state.coins >= st.coins0 + r.coins, [st.coins0, S.state.coins]);
      check("the coin button keeps up", $("#coinCount").textContent === U.num(S.state.coins));
      var n = S.state.coins;
      A.refresh();
      return sleep(1300).then(function () {
        check("and nothing is paid twice", S.state.coins === n);
        if (SV.pass.revealOpen()) tap("#reveal [data-rv=later]");
        return until(function () { return !SV.pass.revealOpen(); });
      });
    })
    .then(function () {
      tap("#passBtn");
      return until(function () { return sheetOpen() && $("#sheet").classList.contains("pass-sheet") && $("#tiers"); });
    })
    .then(function (ok) {
      var R = SV.rewards, s = R.season(Y);
      check("the coin button opens the Reading Pass", !!ok);
      check("it shows your tier", $(".rp-badge b").textContent === String(Math.min(s.tier, R.TIERS)));
      check("thirty tiers, the ones you've earned ticked", $$("#tiers .tier").length === 30 && $$("#tiers .tier.got").length === Math.min(s.tier, 30));
      check("and the next one marked", s.tier >= 30 || $$("#tiers .tier.next").length === 1);
      var wide = tooWide();
      check("the pass fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap("[data-tab=challenges]");
      check("challenges: all nine", $$("#rpBody .ch").length === 9 && $("[data-tab=challenges]").getAttribute("aria-selected") === "true");
      wide = tooWide();
      check("the challenges fit the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap("[data-tab=shop]");
      var sh = R.shop();
      check("shop: everything for sale", $$("#rpBody .shop-tile").length === sh.themes.length + sh.finishes.length + sh.decor.length);
      wide = tooWide();
      check("the shop fits the screen", !wide.length, wide.slice(0, 4).join(", "));

      /* Buy a decoration. */
      S.addCoins(3000);
      S.save();
      SV.pass.open("shop");
      tap(".shop-tile[data-item=black-dragon]");
      return until(function () { return $(".it-name") && /Black Scythetail/.test($(".it-name").textContent) && $("[data-act=buy]"); });
    })
    .then(function (buy) {
      check("a shop item opens its page", !!buy && !buy.disabled);
      tap(buy);
      return until(function () { return $("[data-act=yesbuy]"); });
    })
    .then(function (yes) {
      check("buying asks first", !!yes && /Spend 300 coins/.test($(".it-confirm").textContent));
      var coins0 = S.state.coins;
      tap(yes);
      return until(function () { return SV.pass.revealOpen() && coins0; });
    })
    .then(function (coins0) {
      check("buying it shows it off", !!coins0 && /From the shop/.test($("#reveal .rv-kicker").textContent));
      check("it's yours, for its price", S.owns("black-dragon") && S.state.coins === coins0 - 300 && $("#coinCount").textContent === U.num(S.state.coins));
      tap("#reveal [data-rv=use]");
      return until(function () { return D.on && S.bookcase(A.year).decor.filter(function (d) { return d.kind === "black-dragon"; })[0]; });
    })
    .then(function (rec) {
      check("and it goes straight onto the shelf", !!rec && !!SV.shelf.decorFor($("#case"), rec.id));
      D.stop();

      /* Something you haven't got, in the catalog. */
      D.catalog();
      return until(function () { return $(".cat-tile[data-kind=phoenix]"); });
    })
    .then(function (tile) {
      check("an earned-only decoration is locked, and says where it comes from", tile.classList.contains("locked") && /Tier 22/.test($(".cat-price", tile).textContent));
      check("a shop one shows its price", /250/.test($(".cat-tile[data-kind=navy-dragon] .cat-price").textContent));
      var n = S.bookcase(A.year).decor.length;
      tap(tile);
      return until(function () { return $(".it-name") && $(".it-name").textContent === "Phoenix" && n; });
    })
    .then(function (n) {
      check("tapping it shows how to get it, instead of adding it", !!n && S.bookcase(A.year).decor.length === n && /tier 22/.test($(".it-how").textContent));
      tap("[data-act=back]");
      return until(function () { return $(".cat-tile[data-kind=phoenix]"); });
    })
    .then(function (ok) {
      check("and back goes back to the catalog", !!ok);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })
    .then(function () {
      D.looks();
      return until(function () { return $(".look-tile[data-pick=rosethorn]"); });
    })
    .then(function (tile) {
      var look0 = S.bookcase(A.year).look;
      check("a theme for sale is locked", tile.classList.contains("locked") && /1,200/.test($(".lt-price", tile).textContent));
      tap(tile);
      check("tapping it previews it, without changing your bookcase", S.bookcase(A.year).look === look0 && $("#case").getAttribute("data-look") === look0 && !!$("#lookHero [data-look=rosethorn]"));
      check("the preview is marked, not the one in use", tile.classList.contains("previewing") && tile.getAttribute("aria-checked") === "false");
      var get = $("#lookGet [data-act=get]");
      check("with a way to buy it", !!get && /Buy it/.test(get.textContent));
      var wide = tooWide();
      check("the style sheet still fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap(get);
      return until(function () { return $(".it-name") && $(".it-name").textContent === "Rose & Thorn" && $("[data-act=buy]"); });
    })
    .then(function (buy) {
      tap(buy);
      return until(function () { return $("[data-act=yesbuy]"); });
    })
    .then(function (yes) {
      tap(yes);
      return until(function () { return SV.pass.revealOpen() && /theme/.test($("#rvTitle").textContent); });
    })
    .then(function (ok) {
      check("a bought theme is shown off as a theme", !!ok);
      tap("#reveal [data-rv=use]");
      return until(function () { return S.bookcase(A.year).look === "rosethorn" && $("#case").getAttribute("data-look") === "rosethorn"; });
    })
    .then(function (ok) {
      check("and goes on the bookcase", !!ok);
      check("with its topper over the crown", $("#case").classList.contains("topped") && !!$("#case .case-topper svg"));
      check("and petals in every row", $$("#case .row").length > 0 && $$("#case .row").every(function (r) { return !!$(".fx-petals", r); }));
      check("the books still stand in front", getComputedStyle($("#case .fx")).zIndex === "0");
      check("the toast says so", /Rose & Thorn/.test(toastText()), toastText());
      var wide = tooWide();
      check("a themed bookcase fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      return until(sheetClosed);
    })

    /* ---- one sheet straight after another, on a phone that's slow to draw */
    .then(function () {
      var raf = window.requestAnimationFrame;
      SV.ui.sheet("<p>one</p>");
      return until(sheetOpen).then(function () {
        window.requestAnimationFrame = function (f) { return raf(function () { setTimeout(function () { raf(f); }, 400); }); };
        SV.ui.closeSheet();
        SV.ui.sheet("<p>two</p>");
        window.requestAnimationFrame = raf;
        return until(sheetOpen, 2500);
      }).then(function (ok) {
        check("a sheet opened as another closes stays open", !!ok && $("#sheetBody").textContent === "two");
        SV.ui.closeSheet();
        return until(sheetClosed);
      });
    })

    /* ---- what's new */
    .then(function () {
      var latest = SV.news.latest();
      check("someone new isn't shown what's new", SV.news.check() === false && sheetClosed() && S.state.seen === latest.id, [S.existed, S.state.seen, sheetClosed()]);
      /* Someone who had the app before this release. */
      var raw = JSON.parse(localStorage.getItem(S.KEY));
      delete raw.seen;
      localStorage.setItem(S.KEY, JSON.stringify(raw));
      S.load();
      A.refresh();
      check("someone who had the app is", SV.news.check() === true, [S.existed, S.state.seen, SV.ui.sheetOpen()]);
      return until(function () { return sheetOpen() && $("#sheet").classList.contains("news-sheet") && latest; });
    })
    .then(function (latest) {
      check("it lists what's new, briefly", $$(".news-list li").length === latest.items.length && $(".news h2").textContent === latest.title);
      var wide = tooWide();
      check("what's new fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      tap(".news [data-act=close]");
      return until(function () { return sheetClosed() && latest; });
    })
    .then(function (latest) {
      check("once seen, it's remembered", S.state.seen === latest.id && JSON.parse(localStorage.getItem(S.KEY)).seen === latest.id);
      check("and not shown again", SV.news.check() === false && sheetClosed());
      tap("#settingsBtn");
      return until(function () { return $("[data-act=news]"); });
    })
    .then(function (row) {
      check("settings can show it again", row.textContent.indexOf(SV.news.latest().title) >= 0, row.textContent);
      tap(row);
      return until(function () { return $("#sheet").classList.contains("news-sheet") && $(".news [data-act=go]"); });
    })
    .then(function (go) {
      check("its button is for what's new to you", /See the dragons/.test(go.textContent) && !SV.spineart.waiting().length, go.textContent);
      tap(go);
      return until(function () { var s = $("#sheetBody [data-group=Dragons]"); return sheetOpen() && s && s.getBoundingClientRect().top < innerHeight * 0.6 && s.getBoundingClientRect().top > 0; });
    })
    .then(function (ok) {
      check("and opens them", !!ok);
      SV.ui.closeSheet();
      SV.pass.quiet = true;
      S.bookcase(A.year).decor.filter(function (d) { return d.kind === "black-dragon"; }).forEach(function (d) { S.removeDecor(A.year, d.id); });
      return until(sheetClosed);
    })

    /* ---- they're kept: in a backup, and through erasing the books */
    .then(function () {
      S.setLook(A.year, "navy");
      return SV.importer.backup();
    })
    .then(function (json) {
      var st = JSON.parse(json).state;
      check("a backup keeps the shelf style and decorations", st.look === "navy" && st.decor.length === 2);
      check("and coins, and everything collected", st.coins === S.state.coins && st.owned.rosethorn === 1 && st.owned["black-dragon"] === 1 && st.claimed[Y + ":t:1"] === 1);
      var decor = JSON.stringify(S.bookcase(A.year).decor), coins = S.state.coins;
      A.eraseAll();
      return until(function () { return S.state.books.length === 0 && { decor: decor, coins: coins }; });
    })
    .then(function (was) {
      var decor = was.decor;
      check("erasing the books keeps the shelf style and decorations", S.bookcase(A.year).look === "navy" && JSON.stringify(S.bookcase(A.year).decor) === decor);
      check("and coins, and everything collected", S.state.coins === was.coins && S.owns("rosethorn") && S.owns("black-dragon") && S.isClaimed(Y + ":t:1"));
      check("and the TBR is emptied too", S.state.tbr.length === 0);
      check("and the empty shelf still shows them", $$("#case .decor").length === 2 && $("#case").getAttribute("data-look") === "navy");
    })

;
  }

  /* An empty shelf that's been dressed. */
  function after() {
    S.addDecor(Y, { kind: "lamp", locked: true, row: 0, x: 0.1 });
    S.setLook(Y, "navy");
    A.refresh();

    return Promise.resolve()

    /* ---- the TBR */
    .then(function () {
      check("the TBR pill is by the year", !!$(".year-row #tbrBtn") && /TBR/.test($("#tbrBtn").textContent));
      check("erasing everything empties the TBR too", S.state.tbr.length === 0 && !$("#tbrBtn .tbr-count"));
      tap("#tbrBtn");
      return until(function () { return sheetOpen() && $("#sheet").classList.contains("tbr-sheet") && $(".tbr-empty"); });
    })
    .then(function (ok) {
      check("it opens a list, labelled TBR, empty to start", !!ok && $(".tbr-h").textContent === "TBR" && /To be read/.test($(".tbr-sub").textContent));
      tap(".tbr-sheet [data-act=add]");
      return until(function () { return $("#q") && /Add to your TBR/.test($(".sheet-head h2").textContent); });
    })
    .then(function (ok) {
      check("adding to it uses the book search", !!ok);
      type("#q", "overstory");
      return until(function () { return $("[data-result]"); });
    })
    .then(function (row) {
      tap(row);
      return until(function () { return $("#sheet").classList.contains("tbr-sheet") && S.state.tbr.length === 1 && $(".tbr-row"); });
    })
    .then(function (ok) {
      var t = S.state.tbr[0];
      check("a search result goes on the TBR", !!ok && t.title === "The Overstory" && t.coverId === 101 && t.pages === 502, t);
      check("not on the shelf", S.state.books.length === 0 && !$("#case .book"));
      check("it's up next", /Up next/.test($(".tbr-row").textContent));
      check("the pill counts it", $("#tbrBtn .tbr-count") && $("#tbrBtn .tbr-count").textContent === "1" && /1 book/.test($("#tbrBtn").getAttribute("aria-label")));
      return until(function () { return S.state.tbr[0] && S.state.tbr[0].cover && $(".tbr-row .tbr-img:not([hidden])"); }, 8000);
    })
    .then(function (ok) {
      check("its cover is fetched for the list", !!ok);
      SV.tbr.manual("Hand Written");
      return until(function () { return $("input[name=author]"); });
    })
    .then(function () {
      type("input[name=author]", "Ann Author");
      type("input[name=pages]", "210");
      tap(".btn.primary[data-act=save]");
      return until(function () { return S.state.tbr.length === 2 && $$(".tbr-row").length === 2; });
    })
    .then(function (ok) {
      check("one can be added by hand, to the bottom", !!ok && S.state.tbr[1].title === "Hand Written" && S.state.tbr[1].pages === 210);
      var wide = tooWide();
      check("the TBR fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      SV.tbr.addResult({ title: "Hand Written", author: "Ann Author" });
      check("the same book isn't added twice", S.state.tbr.length === 2 && /already on your TBR/.test(toastText()), toastText());
      var id2 = S.state.tbr[1].id;
      tap('.tbr-row [data-act=more][data-id="' + id2 + '"]');
      tap('[data-act=top][data-id="' + id2 + '"]');
      check("one can be moved up next", S.state.tbr[0].id === id2 && /up next/.test(toastText()));
      tap('.tbr-row [data-act=more][data-id="' + id2 + '"]');
      tap('[data-act=remove][data-id="' + id2 + '"]');
      check("and removed", S.state.tbr.length === 1 && $$(".tbr-row").length === 1);
      tap("#toast button");
      check("with undo, back where it was", S.state.tbr.length === 2 && S.state.tbr[0].id === id2);
      var over = S.state.tbr.filter(function (t) { return t.title === "The Overstory"; })[0];
      tap('[data-act=finish][data-id="' + over.id + '"]');
      return until(function () { return $("input[name=title]") && over; });
    })
    .then(function (over) {
      check("finishing one opens the new-book form, filled in", $(".sheet-head h2").textContent === "Finished it!" &&
        $("input[name=title]").value === "The Overstory" && $("input[name=pages]").value === "502" && $("input[name=finished]").value === U.today());
      return until(function () { return $("#pvCover img") && over; });
    })
    .then(function (over) {
      check("with its cover", !!over);
      tap(".btn.primary[data-act=save]");
      return until(function () { return S.get(over.id) && over; });
    })
    .then(function (over) {
      var b = S.get(over.id);
      check("saving puts it on the shelf, cover and all", b && b.cover && b.spine.src === "cover" && b.finished === U.today() && !!SV.shelf.elFor($("#case"), b.id));
      check("and takes it off the TBR", !S.getTbr(over.id) && S.state.tbr.length === 1 && $("#tbrBtn .tbr-count").textContent === "1");
      check("the toast says so", /One off your TBR/.test(toastText()), toastText());

      /* ---- cover out */
      A.openBook(b.id);
      return until(function () { return $(".shelf-way [data-face='1']") && b; });
    })
    .then(function (b) {
      check("a book's card offers spine out or cover out", $(".shelf-way [data-face='0']").getAttribute("aria-checked") === "true");
      var w0 = SV.shelf.elFor($("#case"), b.id).offsetWidth;
      tap(".shelf-way [data-face='1']");
      var el = SV.shelf.elFor($("#case"), b.id);
      check("cover out turns it round on the shelf", S.get(b.id).faceOut === true && el.classList.contains("face") && $(".shelf-way [data-face='1']").getAttribute("aria-checked") === "true");
      check("showing its cover, wider than its spine", el.offsetWidth > w0 * 2 && el.offsetWidth === S.shelfDims(S.get(b.id)).w, [w0, el.offsetWidth]);
      check("and says so to a screen reader", /cover out/.test(el.getAttribute("aria-label")));
      return until(function () { var img = $(".fo-img", SV.shelf.elFor($("#case"), b.id)); return img && img.complete && img.naturalWidth > 0 && b; });
    })
    .then(function (b) {
      check("the cover picture is on the shelf", !!b);
      SV.ui.closeSheet();
      for (var i = 0; i < 6; i++) S.add({ title: "More " + i, pages: 280 + i * 30, finished: U.today() });
      A.refresh();
      var el = SV.shelf.elFor($("#case"), b.id);
      var crowd = $$(".book", el.parentElement).filter(function (o) {
        return o !== el && o.offsetLeft + o.offsetWidth > el.offsetLeft + 0.5 && o.offsetLeft < el.offsetLeft + el.offsetWidth - 0.5;
      });
      check("the books beside it make room", !crowd.length);
      var wide = tooWide();
      check("a cover-out book fits the screen", !wide.length, wide.slice(0, 4).join(", "));
      S.update(b.id, { faceOut: false });
      A.refresh();
      check("and it can stand spine out again", !SV.shelf.elFor($("#case"), b.id).classList.contains("face"));
      return until(sheetClosed);
    })

    /* ---- tap a creature */
    .then(function () {
      D = SV.decorate;
      var dragon = S.addDecor(A.year, { kind: "red-dragon", locked: true, row: 1, x: 0.95 });
      var cat = S.addDecor(A.year, { kind: "black-cat", locked: true, row: 1, x: 0 });
      A.refresh();
      var del = SV.shelf.decorFor($("#case"), dragon.id);
      check("a creature says what a tap does", /breathes fire/.test(del.getAttribute("aria-label")) && /hold/.test(del.getAttribute("aria-label")), del.getAttribute("aria-label"));
      tap(del);
      check("tapping a dragon doesn't start decorating", !D.on);
      var st = $("body > .rx-stage"), cv = st && $("canvas", st), r = st && st.getBoundingClientRect();
      check("its fire has the whole screen to itself, outside the bookcase", !!cv && r.left === 0 && r.top === 0 && r.width === innerWidth && r.height === innerHeight && cv.width >= innerWidth && getComputedStyle(st).pointerEvents === "none", r && [r.left, r.top, r.width, r.height, innerWidth, innerHeight, cv && cv.width]);
      var wide = tooWide();
      check("fire past the end of the shelf doesn't widen the page", !wide.length, wide.slice(0, 4).join(", "));
      return until(function () { return lit(cv) > 0.25 && { dragon: dragon, cat: cat, del: del }; }, 6000);
    })
    .then(function (d) {
      check("and it spreads across it", !!d);
      A.refresh();
      var now = SV.shelf.decorFor($("#case"), d.dragon.id);
      return until(function () { return now !== d.del && now.classList.contains("rx-on") && d; }, 2000);
    })
    .then(function (d) {
      check("the shelf being drawn again doesn't put it out", !!d && $$(".rx-stage").length === 1);
      /* Its head comes back to where it's drawn, so the fire leaves its mouth. */
      var necks = function () { return $$(".m-neck", SV.shelf.decorFor($("#case"), d.dragon.id)); };
      var held = function (n) { return n._held && n._held.playState === "finished"; };
      return until(function () { var l = necks(); return l.length && l.every(held) && l; }, 2000).then(function (l) { return drawn().then(function () { return l; }); }).then(function (l) {
        check("and its head is still while it breathes fire", !!l && l.every(function (n) { return /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(getComputedStyle(n).transform); }));
        SV.react.stopAll();
        check("it can be stopped", !$(".rx-stage") && !$(".rx-on"));
        check("and then it looks about again", necks().length > 0 && necks().every(function (n) { return !n._held && n.getAnimations().some(function (a) { return a.animationName && a.playState === "running"; }); }));
        return d;
      });
    })
    .then(function (d) {
      /* What's out of sight doesn't move. */
      var far = S.addDecor(A.year, { kind: "teddy", locked: true, row: 14, x: 0.5 });
      A.refresh();
      var svg = function () { var e = SV.shelf.decorFor($("#case"), far.id); return e && $("svg", e); };
      var going = function () { return svg().getAnimations({ subtree: true }).some(function (a) { return a.playState === "running"; }); };
      return until(function () { return svg().classList.contains("resting"); }, 2000).then(function (off) {
        check("a creature below the screen waits, still", !!off && !going());
        svg().scrollIntoView({ block: "center" });
        return until(function () { return !svg().classList.contains("resting"); }, 2000);
      }).then(function (on) {
        check("and moves once you scroll to it", !!on && going());
        S.removeDecor(A.year, far.id);
        A.refresh();
        window.scrollTo(0, 0);
        return d;
      });
    })
    .then(function (d) {

      /* One that leaves the shelf altogether. */
      S.state.owned.rocket = 1;
      var ro = S.addDecor(A.year, { kind: "rocket", locked: true, row: 0, x: 0.5 });
      A.refresh();
      var rel = SV.shelf.decorFor($("#case"), ro.id);
      SV.react.play(rel, "rocket");
      check("the rocket flies on the stage, and leaves its pad behind", !!$(".rx-stage .rx-actor .rk-body") && $(".rk-body", rel).style.visibility === "hidden" && !!$(".a-twinkle", rel));
      SV.react.stop(rel);
      check("and is back on it afterwards", $(".rk-body", rel).style.visibility === "" && !$(".rx-actor"));
      S.removeDecor(A.year, ro.id);
      delete S.state.owned.rocket;
      A.refresh();

      var cel = SV.shelf.decorFor($("#case"), d.cat.id);
      tap(cel);
      var say = $("body > .rx-say");
      check("the cat meows", !!say && say.textContent === "Meow!" && cel.classList.contains("rx-m-hop"));
      check("in a bubble that fits on the screen", !!say && parseFloat(say.style.left) >= 0 && parseFloat(say.style.left) + say.offsetWidth <= innerWidth, say && [say.style.left, say.offsetWidth]);
      tap(cel);
      check("tapping again starts it over, not twice", $$(".rx-say").length === 1);
      return until(function () { return !$(".rx-stage") && !$(".rx-say") && !cel.classList.contains("rx-on") && d; }, 4000);
    })
    .then(function (d) {
      check("and then it's all tidied away", !!d);
      var goes = 0;
      /* Scrolling calls off a press, as it should. On a slow machine word of an
         earlier scroll can come this late: press again, as you would. */
      return (function press() {
        var cel = SV.shelf.decorFor($("#case"), d.cat.id), r = cel.getBoundingClientRect();
        var scrolls = 0, count = function () { scrolls++; };
        addEventListener("scroll", count);
        pointer(cel, "pointerdown", r.left + 10, r.top + 10);
        return sleep(700).then(function () {
          removeEventListener("scroll", count);
          d.press = { on: D.on, picked: D.selected, scrolls: scrolls, goes: ++goes };
          if (D.on || !scrolls || goes === 3) return d;
          pointer(cel, "pointerup", r.left + 10, r.top + 10);
          return press();
        });
      })();
    })
    .then(function (d) {
      check("press and hold starts decorating, with it picked", D.on && D.selected === d.cat.id, d.press);
      var cel = SV.shelf.decorFor($("#case"), d.cat.id), r = cel.getBoundingClientRect();
      pointer(cel, "pointerup", r.left + 10, r.top + 10);
      tap(cel.parentElement);
      check("letting go doesn't drop it again", D.on && D.selected === d.cat.id);
      tap("#decoDone");
      var lamp = S.bookcase(A.year).decor.filter(function (x) { return x.kind === "lamp"; })[0];
      var lel = lamp && SV.shelf.decorFor($("#case"), lamp.id);
      if (lel) { tap(lel); check("a decoration that doesn't react still starts decorating", D.on && D.selected === lamp.id); tap("#decoDone"); }

      /* On an item's page, it can be tried out. */
      SV.pass.item("red-dragon");
      return until(function () { return $(".it-stage .rx-host") && d; });
    })
    .then(function (d) {
      check("an item's page says what it does", /breathes fire/.test($(".it-hint").textContent));
      tap(".it-stage .rx-host");
      check("and tapping it there shows you, over the page", !!$("body > .rx-stage canvas") && $("#sheet .rx-host").classList.contains("rx-on"));
      SV.react.stopAll();
      SV.ui.closeSheet();
      S.removeDecor(A.year, d.dragon.id);
      S.removeDecor(A.year, d.cat.id);
      A.refresh();
      return until(sheetClosed);
    })

    /* ---- a new version: the app reloads into it, at a quiet moment ---- */
    .then(function () {
      var real = A.reload, quiet = A.quiet, u = { reloads: 0, real: real, quiet: quiet };
      A.reload = function () { u.reloads++; };
      A.quiet = 0;
      check("with nothing going on, an update may reload", A.idle() === true);
      SV.decorate.start();
      check("not while decorating", A.idle() === false);
      SV.decorate.stop();
      SV.ui.toast("Removed.", { action: "Undo", onAction: function () {} });
      check("not while an undo is on offer", A.idle() === false);
      SV.ui.toast("Saved.");
      check("a plain message doesn't hold it up", A.idle() === true);
      var field = document.createElement("input");
      document.body.appendChild(field);
      field.focus();
      check("not while typing", A.idle() === false);
      field.remove();
      A.quiet = 60000;
      document.dispatchEvent(new PointerEvent("pointerdown"));
      check("not right after a touch", A.idle() === false);
      A.quiet = 0;
      SV.ui.sheet("<p>Busy</p>");
      check("not with a sheet open", A.idle() === false);
      A.updateReady();
      return sleep(1300).then(function () { return u; });
    })
    .then(function (u) {
      check("so an update waits while a sheet is open", u.reloads === 0, u.reloads);
      SV.ui.closeSheet();
      return until(function () { return u.reloads > 0 && u; }, 4000);
    })
    .then(function (u) {
      check("and reloads once it's closed", u && u.reloads === 1, u && u.reloads);
      var saved = JSON.parse(sessionStorage.getItem("shelved.resume") || "null");
      check("remembering the year and the scroll", !!saved && saved.year === A.year && typeof saved.y === "number", saved);
      A.updateReady();
      check("only once", u.reloads === 1);
      A.reload = u.real;
      A.quiet = u.quiet;

      var now = A.year;
      sessionStorage.setItem("shelved.resume", JSON.stringify({ year: now - 3, day: U.today(), y: 240 }));
      var y = A.resume();
      check("after the reload it's back on that year, at that place", A.year === now - 3 && y === 240, [A.year, y]);
      check("just the once", sessionStorage.getItem("shelved.resume") === null && A.resume() === 0);
      A.year = now;
      sessionStorage.setItem("shelved.resume", JSON.stringify({ year: 99999, day: U.today(), y: -5 }));
      check("a nonsense year or place is ignored", A.resume() === 0 && A.year === now, A.year);
      sessionStorage.setItem("shelved.resume", "{oops");
      check("and so is a garbled one", A.resume() === 0 && A.year === now);
      sessionStorage.setItem("shelved.resume", JSON.stringify({ year: now - 1, y: 240 }));
      check("and one that doesn't say it's from today", A.resume() === 0 && A.year === now, A.year);
      A.refresh();
      return until(sheetClosed);
    })

    /* ---- left open into the new year ---- */
    .then(function () {
      var realToday = U.today, before = JSON.stringify(S.state.books), kept = S.inYear(Y).length;
      U.today = function () { return (Y + 1) + "-01-01"; };
      SV.ui.sheet("<p>Busy</p>");
      check("at midnight on December 31 an open sheet is left alone", A.newDay() === false && A.year === Y);
      SV.ui.closeSheet();
      return until(function () { return sheetClosed() && A.newDay() && A.year === Y + 1; }).then(function (ok) {
        check("then the shelf turns to the new year", ok && $("#yearLabel").textContent === String(Y + 1) && $$("#case .book").length === 0, $("#yearLabel").textContent);
        check("with a slot for its first book, and a goal to set", !!$("#case .add-slot") && !!$("#tally [data-act=goal]"));
        check("a new book starts on today's date, not last year's", SV.form.blankDraft("X").finished === (Y + 1) + "-01-01");
        tap("#prevYear");
        check("last year's shelf is one tap back, every book on it", kept > 0 && A.year === Y && $$("#case .book").length === kept, [kept, $$("#case .book").length]);
        check("and no book was touched", JSON.stringify(S.state.books) === before);
        U.today = function () { return (Y + 1) + "-01-02"; };
        check("looking back at a year, a new day doesn't move you", A.newDay() === true && A.year === Y);
        U.today = realToday;
        A.newDay();
        A.year = Y;
        A.refresh();
      });
    })
;
  }

  /* Every year's bookcase is its own. */
  function years() {
    var at = function (y) { A.setYear(y); return $$("#case .decor").map(function (e) { return S.getDecor(y, e.dataset.decor).kind; }).sort().join(); };
    S.add({ title: "This Year's", finished: U.today(), coverTried: true });
    S.add({ title: "Last Year's", finished: (Y - 1) + "-06-01", coverTried: true });
    [Y, Y - 1].forEach(function (y) { S.addDecor(y, { kind: "lamp", locked: true, row: 1, x: 0.2 }); });
    A.refresh();

    return Promise.resolve()
    .then(function () {
      check("both years start with the same things", at(Y) === "fern,lamp" && at(Y - 1) === "fern,lamp", [at(Y), at(Y - 1)]);
      A.setYear(Y);
      tap("#decorateBtn");
      check("the bar says whose shelf you're decorating", $("#decoTitle").textContent === "Decorating " + Y, $("#decoTitle").textContent);
      S.bookcase(Y).decor.slice().forEach(function (d) { D.select(d.id); D.menu("remove"); });
      check("this year's can be cleared", $$("#case .decor").length === 0 && !S.bookcase(Y).decor.length);
      tap("#decoDone");
      tap("#prevYear");
      check("and last year's still has everything", A.year === Y - 1 && $$("#case .decor").length === 2, $$("#case .decor").length);
      tap("#toast button");
      check("undo, from there, puts it back on the year it came from", S.bookcase(Y).decor.length === 1 && $$("#case .decor").length === 2 && at(Y).length > 0);
      A.setYear(Y - 1);
      D.looks();
      return until(function () { return $(".look-tile[data-pick=marble]"); });
    })
    .then(function (t) {
      check("shelf style says which year it's for", $(".look-lead").textContent.indexOf("your " + (Y - 1) + " bookcase") >= 0, $(".look-lead").textContent);
      tap(t);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })
    .then(function () {
      check("last year's style changes", $("#case").getAttribute("data-look") === "marble");
      A.setYear(Y);
      check("and this year's doesn't", $("#case").getAttribute("data-look") === "walnut", $("#case").getAttribute("data-look"));
      tap("#settingsBtn");
      return until(function () { return $("[data-act=look]"); });
    })
    .then(function (row) {
      check("settings show this year's", /Walnut/.test(row.textContent) && $("#sheetBody").textContent.indexOf("Your " + Y + " shelf") >= 0, row.textContent);
      SV.ui.closeSheet();
      return until(sheetClosed);
    })
    /* ---- a backup, old and new */
    .then(function () { return SV.importer.backup(); })
    .then(function (json) {
      var was = JSON.stringify(S.state.shelves);
      S.setLook(Y, "navy");
      S.setLook(Y - 1, "sage");
      var conf = window.confirm;
      window.confirm = function () { return true; };
      A.restoreBackup(new File([json], "b.json"));
      return until(function () { return JSON.stringify(S.state.shelves) === was; }).then(function (ok) {
        check("a backup brings back every year's", !!ok);
        var j = JSON.parse(json);
        delete j.state.shelves;
        j.state.look = "oak";
        A.restoreBackup(new File([JSON.stringify(j)], "old.json"));
        return until(function () { return S.bookcase(Y).look === "oak" && S.bookcase(Y - 1).look === "oak"; });
      }).then(function (ok) {
        check("one from before years had their own gives it to them all", !!ok);
        var j = JSON.parse(json);
        ["shelves", "look", "decor"].forEach(function (k) { delete j.state[k]; });
        S.setLook(Y, "navy");
        j.state.books.pop();
        A.restoreBackup(new File([JSON.stringify(j)], "older.json"));
        return until(function () { return S.state.books.length === 1; });
      }).then(function () {
        check("one from before decorations leaves yours alone", S.bookcase(Y).look === "navy" && S.bookcase(Y - 1).look === "oak");
        window.confirm = conf;
      });
    });
  }

  /* Things that happen at a bad moment: a cover that turns up while you're
     busy, storage that gives out, a tap a little too early. */
  function races() {
    var sum = function (key) {
      return I.get(key).then(function (b) { return b ? b.arrayBuffer() : null; }).then(function (a) {
        return a && Array.prototype.reduce.call(new Uint8Array(a), function (h, x) { return (h * 31 + x) >>> 0; }, 7);
      });
    };
    var add = function (id, more) { return S.add(Object.assign({ id: id, title: "Book " + id, finished: U.today(), coverTried: true }, more)); };
    var save = function () { tap("#sheetBody [data-act=save]"); };
    var closed = function () { SV.ui.closeSheet(); return until(sheetClosed); };

    return Promise.resolve()

    /* ---- a cover arriving */
    .then(function () {
      coverWait = 500;
      add("a", { coverId: 101, coverTried: false });
      A.queueCovers();
      SV.form.edit("a");
      type("textarea[name=notes]", "Loved it");
      return until(function () { return S.get("a").cover; });
    })
    .then(function () {
      save();
      return until(function () { return $(".card-title"); });
    })
    .then(function () {
      var b = S.get("a");
      check("a cover that comes while you're editing is kept", b.notes === "Loved it" && b.cover && b.spine.src === "cover", [b.cover, b.spine.src]);
      tap(".foot [data-act=edit]");
      return until(function () { return $("textarea[name=notes]"); });
    })
    .then(function () {
      check("editing takes the book off the shelf", !!$("#case .pulled"));
      tap("#scrim");
      return until(sheetClosed);
    })
    .then(function () {
      check("and tapping outside puts it back", !$("#case .pulled"));
      add("b", { coverTried: false });
      SV.form.edit("b");
      save();
      return until(function () { return $(".card-title"); });
    })
    .then(function () {
      check("editing a book before its cover's been looked for doesn't call off the search", S.get("b").coverTried === false);
      return closed();
    })
    .then(function () {
      add("c", { coverId: 103, coverTried: false });
      A.queueCovers();
      return sleep(120).then(function () { return image(200, 300, "#aa00aa", "#aa00aa"); });
    })
    .then(function (mine) {
      return I.put(I.coverKey("c"), mine).then(function () {
        S.update("c", { cover: true, coverTried: true });
        return sum(I.coverKey("c"));
      });
    })
    .then(function (was) {
      return sleep(1200).then(function () { return sum(I.coverKey("c")); }).then(function (now) {
        check("a cover you chose isn't replaced by one still on its way", was && was === now);
      });
    })
    .then(function () {
      var lamp = S.addDecor(Y, { kind: "lamp", locked: true, row: 1, x: 0.5 });
      D.start(lamp.id);
      add("d", { coverId: 102, coverTried: false });
      var el = SV.shelf.decorFor($("#case"), lamp.id);
      /* Away from the edges: held near one, the page scrolls under it. */
      el.scrollIntoView({ block: "center", behavior: "instant" });
      var r = el.getBoundingClientRect(), x = r.left + 9, y = r.top + 9;
      pointer(el, "pointerdown", x, y);
      pointer(el, "pointermove", x + 60, y);
      check("a decoration in your hand counts as busy", D.dragging());
      coverWait = 50;
      A.queueCovers();
      return until(function () { return S.get("d").cover; }).then(function () { return sleep(900); }).then(function () {
        check("a cover that comes while you're dragging doesn't redraw the shelf", el.isConnected);
        pointer(el, "pointermove", x + 61, y);
        pointer(el, "pointerup", x + 61, y);
        var now = S.getDecor(Y, lamp.id), moved = SV.shelf.decorFor($("#case"), lamp.id).offsetLeft;
        check("and it lands where you let go", now.row === 1 && now.x > 0.5, [now, moved]);
        return until(function () { var b = SV.shelf.elFor($("#case"), "d"); return b && /cover|art/.test(b.innerHTML + b.style.cssText) && !D.dragging(); });
      }).then(function () { D.stop(); });
    })

    /* ---- a tap too early, or too late */
    .then(function () {
      add("gone");
      A.openBook("gone");
      return until(sheetOpen).then(function () {
        var star = $("#sheetBody [data-star='4']");
        S.remove("gone");
        star.click();
        check("rating a book that's just been removed does nothing", S.get("gone") === null);
        return closed();
      });
    })
    .then(function () {
      SV.form.form(SV.form.blankDraft(""), "add");
      type("input[name=title]", "   ");
      check("a title of spaces previews as Untitled", /Untitled/i.test($("#pvSpine").textContent), $("#pvSpine").textContent);
      type("input[name=title]", "Long ago");
      type("input[name=finished]", "0202-03-04");
      save();
      check("a year that can't be right is asked about, not shelved", /Check the year/.test(toastText()) && !S.state.books.some(function (b) { return b.title === "Long ago"; }), toastText());
      return closed();
    })
    .then(function () {
      SV.ui.settings(Y);
      var el = $("#goalIn");
      el.value = "24";
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return closed();
    })
    .then(function () {
      check("a goal typed and closed on is kept, and shown", S.goal(Y) === 24 && /of 24/.test($("#tally").textContent), [S.goal(Y), $("#tally").textContent]);
      SV.pass.reveal({ kicker: "x", items: ["opal"], coins: 0 });
      var q = A.quiet;
      A.quiet = 0;
      $("#toast").classList.remove("show");
      document.activeElement.blur();
      check("an update waits while a reward is showing", A.idle() === false);
      SV.pass.closeReveal("later");
      return until(function () { return !SV.pass.revealOpen() && A.idle(); }).then(function (ok) {
        check("and comes after it", !!ok);
        A.quiet = q;
      });
    })

    /* ---- storage that gives out */
    .then(function () {
      S.setStorage({ getItem: function () { return null; }, setItem: function () { throw new DOMException("full", "QuotaExceededError"); } });
      A.shelved(add("full"));
      return until(function () { return /couldn’t be saved/.test(toastText()); });
    })
    .then(function (ok) {
      check("a save that fails is owned up to", !!ok, toastText());
      S.setStorage(localStorage);
      check("and the next one goes through", S.save() && JSON.parse(localStorage.getItem(S.KEY)).books.some(function (b) { return b.id === "full"; }));
      /* What an iPhone does to a page that's been in the background. */
      var real = IDBDatabase.prototype.transaction, dead = null;
      IDBDatabase.prototype.transaction = function () {
        dead = dead || this;
        if (this === dead) throw new DOMException("Connection to Indexed Database server lost.", "UnknownError");
        return real.apply(this, arguments);
      };
      return image(60, 90, "#123456", "#654321").then(function (b) { return I.put("cover:lost", b); }).then(function () { return I.get("cover:lost"); })
        .catch(function (e) { return e.message; }).then(function (got) {
          IDBDatabase.prototype.transaction = real;
          check("pictures come back when the phone drops the connection to them", got instanceof Blob, got);
          return I.del("cover:lost");
        });
    })
    .then(function () {
      var real = I.put, d = SV.form.blankDraft("No Room");
      I.put = function () { return Promise.reject(new Error("full")); };
      d.coverId = 101;
      d.pendingCover = true;
      SV.form.form(d, "add");
      return until(function () { return $("#pvCover img") && $(".sw-cover"); }).then(function () {
        save();
        return until(function () { return S.state.books.filter(function (b) { return b.title === "No Room"; })[0]; });
      }).then(function (b) {
        I.put = real;
        check("a picture there's no room for isn't written down as there", b.cover === false && b.coverTried === false, b);
        check("and you're told", /picture couldn’t be/.test(toastText()), toastText());
        S.remove(b.id);
        return until(sheetClosed);
      });
    })

    /* ---- backups */
    .then(function () {
      var mine;
      return SV.importer.backup().then(function (json) {
        return image(200, 300, "#22bbbb", "#bb2222").then(function (b) { return I.put(I.coverKey("a"), b); })
          .then(function () { return sum(I.coverKey("a")); })
          .then(function (s) { mine = s; A.restoreBackup(new File([json], "b.json")); });
      }).then(function () {
        return until(function () { return /^Restored/.test(toastText()) && $("#toast button"); });
      }).then(function (undo) {
        return sum(I.coverKey("a")).then(function (s) {
          check("a restore brings the backup's pictures", s !== mine);
          tap(undo);
          return until(function () { return !/^Restored/.test(toastText()) || !$("#toast").classList.contains("show"); }).then(function () { return sleep(300); });
        });
      }).then(function () { return sum(I.coverKey("a")); }).then(function (s) {
        check("and undoing it brings yours back", s === mine);
      });
    })
    .then(function () {
      var had = Object.getOwnPropertyDescriptor(navigator, "share"), asked = 0;
      Object.defineProperty(navigator, "share", { configurable: true, value: function (o) {
        asked++;
        return asked === 1 ? Promise.reject(new DOMException("too late", "NotAllowedError")) : Promise.resolve(o);
      } });
      A.saveBackup(true);
      return until(function () { return /ready/.test(toastText()) && $("#toast button"); }).then(function (b) {
        check("a backup that took too long to pack asks for one more tap", !!b && asked === 1);
        tap(b);
        return until(function () { return /Backup saved/.test(toastText()); });
      }).then(function (ok) {
        check("and then it's shared", !!ok && asked === 2);
        if (had) Object.defineProperty(navigator, "share", had); else delete navigator.share;
      });
    })

    /* ---- a big import */
    .then(function () {
      var rows = ["Title,Author,Number of Pages,Binding,Date Read,My Rating,Exclusive Shelf,Date Added"], saves = 0;
      for (var i = 0; i < 300; i++) rows.push("Import " + i + ",Author " + i + ",200,Paperback," + (Y - 1) + "/01/05,4,read,2020/01/01");
      var fetchCovers = A.queueCovers;
      A.queueCovers = function () {};
      S.setStorage({ getItem: function (k) { return localStorage.getItem(k); }, setItem: function (k, v) { saves++; localStorage.setItem(k, v); } });
      var n = S.state.books.length;
      A.importGoodreads(new File([rows.join("\n")], "g.csv"));
      return until(function () { return S.state.books.length === n + 300; }).then(function (ok) {
        check("a big import is saved once, not once a book", ok && saves === 1, saves);
        check("and all of it is there", JSON.parse(localStorage.getItem(S.KEY)).books.length === n + 300);
        S.setStorage(localStorage);
        A.queueCovers = fetchCovers;
      });
    });
  }

  var PARTS = { books: books, shelf: shelf, after: after, years: years, races: races };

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
