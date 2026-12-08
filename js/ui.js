/* ==========================================================================
   ui.js — the pieces every screen shares: the bottom sheet, toasts, the
   header (the year's running total and goal), the year-in-books section,
   and Settings. The book card is in view-book.js; adding and editing in
   view-form.js.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store;
  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------------- sheet */

  var view = null;     /* { onClose } for whatever the sheet is showing */

  function sheetOpen() { return !$("sheet").hidden; }

  /* While a sheet or the cropper is up, the page behind it stays where it
     was. iOS will still scroll the page to chase a text field it's putting
     the cursor in; this puts it straight back. */
  var restY = 0;
  if (root.addEventListener) {
    root.addEventListener("scroll", function () {
      if (!document.documentElement.classList.contains("locked")) restY = root.scrollY;
      else if (root.scrollY !== restY) root.scrollTo(0, restY);
    }, { passive: true });
  }

  /* Show html in the sheet — opening it, or swapping what's in it. Returns
     the sheet's body for the caller to wire up.

     opts.focus is a selector for a field to put the cursor in. A sheet
     that opens that way appears in place (a short rise) instead of sliding
     up from below the screen: focusing a field while it's still off the
     bottom makes iOS scroll everything to reach it, and the sheet ends up
     showing its bottom instead of its top. */
  function sheet(html, opts) {
    opts = opts || {};
    var el = $("sheet"), body = $("sheetBody"), scrim = $("scrim");
    if (view && view.onLeave) view.onLeave();
    view = { onClose: opts.onClose || null, onLeave: opts.onLeave || null };
    var opening = el.hidden || !el.classList.contains("open");
    el.className = "sheet" + (opts.cls ? " " + opts.cls : "");
    body.onclick = body.oninput = body.onchange = body.onsubmit = null;
    body.innerHTML = html;
    body.scrollTop = 0;
    var field = opts.focus ? body.querySelector(opts.focus) : null;

    el.hidden = false;
    scrim.hidden = false;
    el.style.transform = "";
    if (!document.documentElement.classList.contains("locked")) restY = root.scrollY;
    document.documentElement.classList.add("locked");
    if (!opening) {
      el.classList.add("open");
    } else if (field) {
      el.classList.add("open", "rise");
      requestAnimationFrame(function () { scrim.classList.add("open"); });
    } else {
      requestAnimationFrame(function () {
        el.classList.add("open");
        scrim.classList.add("open");
      });
    }

    /* Right away, not after the animation: on iPhone the keyboard only comes
       up for a focus that happens during the tap itself. */
    if (field) field.focus({ preventScroll: true });
    return body;
  }

  function closeSheet() {
    var el = $("sheet"), scrim = $("scrim");
    if (el.hidden) return;
    var v = view;
    view = null;
    if (v && v.onLeave) v.onLeave();
    if (v && v.onClose) v.onClose();
    el.classList.remove("open");
    scrim.classList.remove("open");
    el.style.transform = "";
    document.documentElement.classList.remove("locked");
    setTimeout(function () {
      if (!el.classList.contains("open")) {
        el.hidden = true;
        scrim.hidden = true;
        $("sheetBody").innerHTML = "";
      }
    }, 260);
  }

  /* Pull the sheet down by its handle to close it. */
  function wireSheetDrag() {
    var el = $("sheet"), start = null;
    el.addEventListener("pointerdown", function (ev) {
      if (!ev.target.closest(".sheet-grip, .sheet-head")) return;
      if (ev.target.closest("button, input, a")) return;
      start = { y: ev.clientY, id: ev.pointerId, dy: 0 };
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic pointer */ }
      el.classList.add("dragging");
    });
    el.addEventListener("pointermove", function (ev) {
      if (!start || ev.pointerId !== start.id) return;
      start.dy = Math.max(0, ev.clientY - start.y);
      el.style.transform = "translateY(" + start.dy + "px)";
    });
    function end(ev) {
      if (!start || ev.pointerId !== start.id) return;
      var dy = start.dy;
      start = null;
      el.classList.remove("dragging");
      if (dy > 110) closeSheet();
      else el.style.transform = "";
    }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  /* ------------------------------------------------------------- toast */

  var toastTimer = null, toastDone = null;

  function toast(msg, opts) {
    opts = opts || {};
    var el = $("toast");
    if (toastDone) { var d = toastDone; toastDone = null; d(); }
    clearTimeout(toastTimer);
    el.innerHTML = '<span>' + U.esc(msg) + "</span>" +
      (opts.action ? '<button type="button">' + U.esc(opts.action) + "</button>" : "");
    el.classList.add("show");
    var btn = el.querySelector("button");
    if (btn) btn.onclick = function () {
      toastDone = null;
      hide();
      opts.onAction();
    };
    toastDone = opts.onExpire || null;
    function hide() {
      el.classList.remove("show");
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(function () {
      hide();
      if (toastDone) { var d = toastDone; toastDone = null; d(); }
    }, opts.ms || (opts.action ? 6000 : 3200));
  }

  /* ------------------------------------------------------------ header */

  function paceText(s) {
    var p = s.pace;
    if (!s.goal) return "";
    if (p.state === "past") {
      return s.count >= s.goal ? "Goal met" + (s.count > s.goal ? " — " + (s.count - s.goal) + " over" : "")
        : (s.goal - s.count) + " short of the goal";
    }
    if (p.state === "future") return "";
    if (s.count >= s.goal) return "Goal met" + (s.count > s.goal ? " — " + (s.count - s.goal) + " over" : "");
    var d = Math.round(p.diff);
    if (d >= 1) return U.plural(d, "book") + " ahead of pace";
    if (d <= -1) return U.plural(-d, "book") + " behind pace";
    return "Right on pace";
  }

  /* The goal as a row of slots, one per book, each filled with that book's
     color in the order you read them — your year, lined up. */
  function meter(s) {
    var slots = Math.max(s.goal, s.count);
    if (slots > 160) {
      var pct = Math.min(100, s.count / s.goal * 100);
      return '<div class="meter solid"><i style="width:' + pct + '%"></i></div>';
    }
    var html = '<div class="meter' + (slots > 60 ? " dense" : "") + '">';
    for (var i = 0; i < slots; i++) {
      var b = s.books[i];
      html += b ? '<i class="read" style="background:' + S.colorOf(b) + '"></i>' : "<i></i>";
    }
    return html + "</div>";
  }

  function renderTop(s, nav) {
    $("yearLabel").textContent = s.year;
    $("prevYear").disabled = !nav.prev;
    $("nextYear").disabled = !nav.next;

    var now = s.pace.state === "now";
    var html =
      '<div class="hero">' +
        '<span class="hero-n">' + U.num(s.count) + "</span>" +
        '<span class="hero-l">' + (s.count === 1 ? "book" : "books") + " read<br>" +
          (now ? "so far this year" : "in " + s.year) + "</span>" +
        '<span class="hero-p"><b>' + U.num(s.pages) + "</b> pages</span>" +
      "</div>";

    if (s.goal) {
      html += meter(s) +
        '<div class="goal-cap"><span><b>' + s.count + "</b> of " + s.goal + "</span>" +
        "<span>" + U.esc(paceText(s)) + "</span></div>";
    } else if (s.pace.state !== "past") {
      html += '<button type="button" class="link-btn set-goal" data-act="goal">Set a reading goal for ' + s.year + "</button>";
    }
    $("tally").innerHTML = html;
  }

  function renderSort(mode) {
    Array.prototype.forEach.call(document.querySelectorAll("#sortbar [data-sort]"), function (b) {
      b.setAttribute("aria-pressed", b.dataset.sort === mode ? "true" : "false");
    });
  }

  /* ------------------------------------------------------ year in books */

  var STACK_MAX = 132;   /* px — tallest month stack */

  /* Each month is a stack of the books you finished in it, lying flat:
     thickness from the page count, length from the format, color from the
     spine. It's a count you can see — and which books made it. */
  function monthStacks(s, selected) {
    var thick = function (b) { return U.clamp(Math.round((b.pages || S.DEFAULT_PAGES) / 42), 4, 13); };

    /* Scale so the busiest month stands STACK_MAX tall — up as well as
       down, but never so far up that one book becomes a brick. The 2px gaps
       between books don't scale. */
    var k = 2.4;
    s.months.forEach(function (list) {
      if (!list.length) return;
      var sum = list.reduce(function (a, b) { return a + thick(b); }, 0);
      k = Math.min(k, (STACK_MAX - 2 * list.length) / sum);
    });
    var tallest = 0;
    s.months.forEach(function (list) {
      var h = list.reduce(function (a, b) { return a + Math.max(2, thick(b) * k) + 2; }, 0);
      tallest = Math.max(tallest, h);
    });
    var LEN = { hardcover: 100, paperback: 88, pocket: 76 };

    var html = '<div class="months" role="list" style="height:' + Math.round(tallest + 50) + 'px">';
    s.months.forEach(function (list, m) {
      var label = U.MONTHS[m] + ": " + U.plural(list.length, "book");
      var showN = list.length && (m === selected || (selected < 0 && m === s.busiest));
      html += '<button type="button" class="mcol' + (m === selected ? " sel" : "") + '" data-month="' + m +
        '" role="listitem" aria-label="' + U.esc(label) + '"' + (list.length ? "" : " disabled") + ">" +
        '<span class="mstack">' +
        (showN ? '<span class="mcount">' + list.length + "</span>" : "");
      /* Newest on top, so the stack reads like you set each one down. */
      list.slice().reverse().forEach(function (b) {
        var len = LEN[b.format] || 88;
        var off = ((U.hash(b.id + "s") % 9) - 4);
        html += '<i style="height:' + Math.max(2, thick(b) * k).toFixed(1) + "px;width:" + len + "%;margin-left:" +
          ((100 - len) / 2 + off) + "%;background-color:" + S.colorOf(b) + '"></i>';
      });
      html += '</span><span class="mlabel">' + U.MONTHS[m][0] + "</span></button>";
    });
    return html + "</div>";
  }

  function monthDetail(s, m) {
    if (m < 0 || !s.months[m] || !s.months[m].length) {
      return '<p class="mhint">Tap a month to see what you finished.</p>';
    }
    var list = s.months[m];
    return '<div class="mlist"><h3>' + U.MONTHS[m] + " · " + U.plural(list.length, "book") + "</h3>" +
      list.map(function (b) {
        return '<button type="button" class="mitem" data-open="' + U.esc(b.id) + '">' +
          '<i style="background:' + S.colorOf(b) + '"></i>' +
          "<span><b>" + U.esc(b.title) + "</b>" + (b.author ? " · " + U.esc(b.author) : "") + "</span>" +
          "<em>" + U.fmtDate(b.finished, "short") + "</em></button>";
      }).join("") + "</div>";
  }

  function tile(label, value, sub, cls) {
    return '<div class="tile"><span class="tl">' + label + '</span><span class="tv' + (cls ? " " + cls : "") + '">' + value + "</span>" +
      (sub ? '<span class="ts">' + sub + "</span>" : "") + "</div>";
  }

  function renderStats(s, selected) {
    var el = $("stats");
    if (!s.count) {
      el.innerHTML = "";
      el.hidden = true;
      return;
    }
    el.hidden = false;
    var tiles = "";
    if (s.pace.state === "now" && s.count) {
      tiles += tile("On pace for", U.num(s.pace.projected), "books by Dec 31");
    }
    tiles += tile("Pages read", U.num(s.pages), s.avgPages ? "about " + U.num(s.avgPages) + " a book" : "");
    if (s.longest) tiles += tile("Longest", U.esc(U.spineTitle(s.longest.title)), U.num(s.longest.pages) + " pages", "is-title");
    if (s.busiest >= 0) tiles += tile("Busiest month", U.MONTHS[s.busiest], U.plural(s.months[s.busiest].length, "book"));
    if (s.rated) {
      tiles += tile("Average rating", s.avgRating.toFixed(1) + ' <span class="star">★</span>',
        "across " + U.plural(s.rated, "rated book"));
    }
    if (s.favorite) {
      var top = s.books.filter(function (b) { return b.rating === s.favorite.rating; }).length;
      var stars = "★".repeat(s.favorite.rating);
      tiles += top === 1
        ? tile("Top rated", U.esc(U.spineTitle(s.favorite.title)), stars, "is-title")
        : tile(s.favorite.rating + "-star reads", U.num(top), "latest: " + U.esc(U.spineTitle(s.favorite.title)));
    }

    el.innerHTML =
      '<h2 class="sec-title">The year in books</h2>' +
      monthStacks(s, selected) +
      '<div id="monthDetail">' + monthDetail(s, selected) + "</div>" +
      '<div class="tiles">' + tiles + "</div>";
  }

  /* ---------------------------------------------------------- settings */

  function settings(year) {
    var all = S.state.books;
    var pages = all.reduce(function (a, b) { return a + (b.pages || 0); }, 0);
    var goal = S.goal(year);
    var canShare = !!(navigator.canShare && root.File &&
      navigator.canShare({ files: [new File(["x"], "x.json", { type: "application/json" })] }));

    var body = sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h2>Settings</h2><button type="button" class="text-btn" data-act="close">Done</button></div>' +

      '<section class="set-group">' +
        "<h3>Reading goal for " + year + "</h3>" +
        '<div class="stepper">' +
          '<button type="button" data-act="goal-dn" aria-label="Fewer">−</button>' +
          '<input id="goalIn" type="number" inputmode="numeric" min="0" max="1000" value="' + (goal || "") + '" placeholder="None" aria-label="Books">' +
          '<button type="button" data-act="goal-up" aria-label="More">+</button>' +
          "<span>books</span>" +
        "</div>" +
        '<p class="fine">Each year keeps its own goal. Clear it to have none.</p>' +
      "</section>" +

      '<section class="set-group">' +
        "<h3>Your books</h3>" +
        '<p class="fine">All time: <b>' + U.plural(all.length, "book") + "</b>, " + U.num(pages) + ' pages. <span id="persistNote"></span></p>' +
        '<div class="btn-col">' +
          '<button type="button" class="btn" data-act="backup">' + (canShare ? "Save a backup…" : "Download a backup") + "</button>" +
          (canShare ? '<button type="button" class="link-btn" data-act="download">Download the file instead</button>' : "") +
          '<button type="button" class="btn ghost" data-act="restore">Restore from a backup</button>' +
          '<button type="button" class="btn ghost" data-act="goodreads">Import from Goodreads</button>' +
        "</div>" +
        '<p class="fine">A backup is one file with every book, cover and spine photo in it. Your books live only on this device, so save one now and then — to Files, iCloud Drive, or an email to yourself.</p>' +
        '<p class="fine">Goodreads: My Books → Import and export → Export library. Books on your “read” shelf with a date read come in, each in its year.</p>' +
      "</section>" +

      '<section class="set-group">' +
        "<h3>Start over</h3>" +
        '<button type="button" class="btn danger" data-act="erase">Erase every book</button>' +
      "</section>" +

      '<p class="credit">Book details and covers from <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a> and Apple Books.</p>',
      { cls: "tall" }
    );

    SV.images.persisted().then(function (p) {
      var n = document.getElementById("persistNote");
      if (!n) return;
      n.textContent = p === true ? "Stored safely — the browser won't clear it to free up space."
        : p === false ? "Not yet protected from browser clean-up — adding Shelved to your Home Screen helps." : "";
    });

    var input = body.querySelector("#goalIn");
    function setGoal(v) {
      v = Math.max(0, Math.min(1000, Math.round(Number(v) || 0)));
      input.value = v || "";
      S.setGoal(year, v);
      SV.app.refresh();
    }
    input.addEventListener("change", function () { setGoal(input.value); });

    body.onclick = function (ev) {
      var b = ev.target.closest("[data-act]");
      if (!b) return;
      var act = b.dataset.act;
      if (act === "close") closeSheet();
      else if (act === "goal-up") setGoal((Number(input.value) || 0) + 1);
      else if (act === "goal-dn") setGoal((Number(input.value) || 0) - 1);
      else if (act === "backup") SV.app.saveBackup(canShare);
      else if (act === "download") SV.app.saveBackup(false);
      else if (act === "restore") SV.app.pickFile(".json,application/json", SV.app.restoreBackup);
      else if (act === "goodreads") SV.app.pickFile(".csv,text/csv", SV.app.importGoodreads);
      else if (act === "erase") SV.app.eraseAll();
    };
  }

  /* -------------------------------------------------- shared form bits */

  function stars(rating, name) {
    var html = '<div class="stars" role="radiogroup" aria-label="Rating" data-stars="' + (name || "") + '">';
    for (var i = 1; i <= 5; i++) {
      html += '<button type="button" role="radio" aria-checked="' + (i === rating) + '" aria-label="' + i +
        (i === 1 ? " star" : " stars") + '" data-star="' + i + '" class="' + (i <= rating ? "on" : "") + '">★</button>';
    }
    return html + "</div>";
  }

  function paintStars(container, rating) {
    Array.prototype.forEach.call(container.querySelectorAll("[data-star]"), function (b) {
      var i = Number(b.dataset.star);
      b.classList.toggle("on", i <= rating);
      b.setAttribute("aria-checked", i === rating ? "true" : "false");
    });
  }

  function ordinal(n) {
    var s = ["th", "st", "nd", "rd"], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  SV.ui = {
    sheet: sheet, closeSheet: closeSheet, sheetOpen: sheetOpen, wireSheetDrag: wireSheetDrag,
    toast: toast,
    renderTop: renderTop, renderSort: renderSort, renderStats: renderStats, monthDetail: monthDetail,
    paceText: paceText,
    settings: settings,
    stars: stars, paintStars: paintStars, ordinal: ordinal
  };
})(typeof window !== "undefined" ? window : globalThis);
