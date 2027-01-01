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
  var opener = 0;      /* the frame that will slide a new sheet in */
  var closer = 0;      /* the timer that will put a closed one away */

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
    /* One sheet replacing another before it had opened: only the newest
       may open, or a stale one could reopen it after it's closed. */
    if (opener) { cancelAnimationFrame(opener); opener = 0; }
    /* One still sliding away mustn't take this one with it. */
    clearTimeout(closer);
    if (view && view.onLeave) view.onLeave();
    view = { onClose: opts.onClose || null, onLeave: opts.onLeave || null };
    var opening = el.hidden || !el.classList.contains("open");
    el.className = "sheet" + (opts.cls ? " " + opts.cls : "");
    body.onclick = body.oninput = body.onchange = body.onsubmit = null;
    body.innerHTML = html;
    SV.rig.watch(body);
    var field = opts.focus ? body.querySelector(opts.focus) : null;

    el.hidden = false;
    scrim.hidden = false;
    /* After it's shown: a hidden sheet can't scroll, and would otherwise
       open where the last long sheet was left. */
    body.scrollTop = 0;
    el.style.transform = "";
    if (!document.documentElement.classList.contains("locked")) restY = root.scrollY;
    document.documentElement.classList.add("locked");
    if (!opening) {
      el.classList.add("open");
    } else if (field) {
      el.classList.add("open", "rise");
      opener = requestAnimationFrame(function () { opener = 0; scrim.classList.add("open"); });
    } else {
      opener = requestAnimationFrame(function () {
        opener = 0;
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
    /* Closed before it finished opening: don't let it open after all. */
    if (opener) { cancelAnimationFrame(opener); opener = 0; }
    var v = view;
    view = null;
    if (v && v.onLeave) v.onLeave();
    if (v && v.onClose) v.onClose();
    /* The book you had off the shelf goes back, whichever sheet its card
       had turned into. */
    SV.app.pull(null);
    el.classList.remove("open");
    scrim.classList.remove("open");
    el.style.transform = "";
    document.documentElement.classList.remove("locked");
    clearTimeout(closer);
    closer = setTimeout(function () {
      if (!el.classList.contains("open")) {
        el.hidden = true;
        scrim.hidden = true;
        $("sheetBody").innerHTML = "";
      }
    }, 260);
    /* A reward that waited for the sheet can show now. */
    if (SV.pass) SV.pass.soon(450);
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
    var heard = s.listened.count > 0;
    var side;
    if (!heard) {
      side = '<span class="hero-p"><b>' + U.num(s.pages) + "</b> pages</span>";
    } else {
      side = '<span class="hero-p two">' +
        (s.read.count ? '<span><b>' + U.num(s.pages) + "</b> pages</span>" : "") +
        (s.listened.minutes
          ? '<span><b>' + U.hm(s.listened.minutes) + "</b> listened</span>"
          : '<span><b>' + s.listened.count + "</b> " + (s.listened.count === 1 ? "audiobook" : "audiobooks") + "</span>") +
        "</span>";
    }
    var html =
      '<div class="hero">' +
        '<span class="hero-n">' + U.num(s.count) + "</span>" +
        '<span class="hero-l">' + (s.count === 1 ? "book" : "books") + (heard ? " finished" : " read") + "<br>" +
          (now ? "so far this year" : "in " + s.year) + "</span>" +
        side +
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
     thickness from the page count (or an audiobook's length), length from
     the format, color from the spine. It's a count you can see — and which
     books made it. An audiobook shows a blue end where a book shows pages. */
  function monthStacks(s, selected) {
    var thick = function (b) { return U.clamp(Math.round(S.pagesEq(b) / 42), 4, 13); };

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
        var len = b.audio ? 80 : LEN[b.format] || 88;
        var off = ((U.hash(b.id + "s") % 9) - 4);
        html += "<i" + (b.audio ? ' class="au"' : "") + ' style="height:' + Math.max(2, thick(b) * k).toFixed(1) +
          "px;width:" + len + "%;margin-left:" + ((100 - len) / 2 + off) + "%;background-color:" + S.colorOf(b) + '"></i>';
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
          "<span>" + (b.audio ? '<span class="mi-au" title="Audiobook">' + U.icon("audio", 13) + "</span>" : "") +
          "<b>" + U.esc(b.title) + "</b>" + (b.author ? " · " + U.esc(b.author) : "") + "</span>" +
          "<em>" + (b.audio && b.minutes ? U.hm(b.minutes) + " · " : "") + U.fmtDate(b.finished, "short") + "</em></button>";
      }).join("") + "</div>";
  }

  function tile(label, value, sub, cls) {
    return '<div class="tile"><span class="tl">' + label + '</span><span class="tv' + (cls ? " " + cls : "") + '">' + value + "</span>" +
      (sub ? '<span class="ts">' + sub + "</span>" : "") + "</div>";
  }

  /* The tiles that every view shares: its busiest month and its ratings. */
  function commonTiles(p) {
    var t = "";
    /* Not when every month with books ties at one: there's no busiest. */
    if (p.busiest >= 0 && (p.months[p.busiest].length > 1 || p.count === 1)) t += tile("Busiest month", U.MONTHS[p.busiest], U.plural(p.months[p.busiest].length, "book"));
    if (p.rated) {
      t += tile("Average rating", p.avgRating.toFixed(1) + ' <span class="star">★</span>',
        "across " + U.plural(p.rated, "rated book"));
    }
    if (p.favorite) {
      var top = p.books.filter(function (b) { return b.rating === p.favorite.rating; }).length;
      var stars = "★".repeat(p.favorite.rating);
      t += top === 1
        ? tile("Top rated", U.esc(U.spineTitle(p.favorite.title)), stars, "is-title")
        : tile(p.favorite.rating + "-star books", U.num(top), "latest: " + U.esc(U.spineTitle(p.favorite.title)));
    }
    return t;
  }

  function pagesTile(p) {
    return tile("Pages read", U.num(p.pages), p.avgPages ? "about " + U.num(p.avgPages) + " a book" : "");
  }

  function timeTile(p) {
    if (!p.minutes) return tile("Time listened", "—", "add lengths to see it");
    return tile("Time listened", U.hm(p.minutes),
      p.avgMinutes ? "about " + U.hm(p.avgMinutes) + " a book" : "");
  }

  function tilesFor(s, view) {
    var t = "";
    if (view === "read") {
      var r = s.read;
      t += tile("Books read", U.num(r.count), "of " + U.plural(s.count, "book") + " finished");
      t += pagesTile(r);
      if (r.longest) t += tile("Longest", U.esc(U.spineTitle(r.longest.title)), U.num(r.longest.pages) + " pages", "is-title");
      if (r.shortest && r.known > 1) t += tile("Shortest", U.esc(U.spineTitle(r.shortest.title)), U.num(r.shortest.pages) + " pages", "is-title");
      return t + commonTiles(r);
    }
    if (view === "listened") {
      var l = s.listened;
      t += tile("Audiobooks", U.num(l.count), "of " + U.plural(s.count, "book") + " finished");
      t += l.minutes ? tile("Time listened", U.hm(l.minutes), U.num(l.minutes) + " minutes") : timeTile(l);
      if (l.avgMinutes && l.timed > 1) t += tile("Average listen", U.hm(l.avgMinutes), "per audiobook");
      if (l.longestListen) t += tile("Longest listen", U.esc(U.spineTitle(l.longestListen.title)), U.hm(l.longestListen.minutes), "is-title");
      return t + commonTiles(l);
    }
    if (s.pace.state === "now" && s.count) {
      t += tile("On pace for", U.num(s.pace.projected), "books by Dec 31");
    }
    if (s.read.count || !s.listened.count) t += pagesTile(s);
    if (s.listened.count) t += timeTile(s.listened);
    if (s.longest) t += tile("Longest", U.esc(U.spineTitle(s.longest.title)), U.num(s.longest.pages) + " pages", "is-title");
    return t + commonTiles(s);
  }

  /* Audiobooks with no length can't count toward the time listened; say so,
     with a way to fix the first one. */
  function nudge(s) {
    var l = s.listened;
    var missing = l.books.filter(function (b) { return !b.minutes; });
    if (!missing.length) return "";
    var n = missing.length;
    return '<div class="nudge">' + U.icon("audio", 18) +
      "<span>" + (n === 1 ? "<b>" + U.esc(U.spineTitle(missing[0].title)) + "</b> has" : "<b>" + n + " audiobooks</b> have") +
      " no length yet, so " + (n === 1 ? "its" : "their") + " time isn’t counted.</span>" +
      '<button type="button" class="nudge-btn" data-fix="' + U.esc(missing[0].id) + '">Add length</button></div>';
  }

  var VIEWS = [
    { id: "all", label: "All" },
    { id: "read", label: "Read", icon: "book" },
    { id: "listened", label: "Listened", icon: "audio" },
    { id: "compare", label: "Compare" }
  ];

  function viewSeg(view) {
    return '<div class="stat-seg" role="tablist" aria-label="Which books">' +
      VIEWS.map(function (v) {
        var on = v.id === view;
        return '<button type="button" role="tab" aria-selected="' + on + '" data-view="' + v.id + '">' +
          (v.icon ? U.icon(v.icon, 15) : "") + "<span>" + v.label + "</span></button>";
      }).join("") + "</div>";
  }

  /* ---------------------------------------------------- read vs listened */

  var UNITS = [
    { id: "books", label: "books" },
    { id: "pages", label: "pages" },
    { id: "hours", label: "hours" },
    { id: "minutes", label: "minutes" }
  ];

  /* One side's total in a unit: side 0 is reading, 1 listening. */
  function amount(c, unit, side) {
    if (unit === "books") return { n: c.books[side], est: false };
    if (unit === "pages") return { n: c.pages[side], est: c.pagesEst[side] };
    if (unit === "hours") return { n: c.minutes[side] / 60, est: c.minutesEst[side] };
    return { n: c.minutes[side], est: c.minutesEst[side] };
  }

  function approx(est) { return est ? '<span class="approx" title="Estimated">≈</span>' : ""; }

  function fmtAmount(a, unit) {
    var n = a.n;
    var txt = unit === "hours" && n > 0 && n < 10 ? (Math.round(n * 10) / 10).toString() : U.num(Math.round(n));
    return approx(a.est && n > 0) + txt;
  }

  function unitPicker(side, unit, who) {
    return '<span class="unit"><select data-unit="' + side + '" aria-label="Show ' + who + ' in">' +
      UNITS.map(function (u) {
        return '<option value="' + u.id + '"' + (u.id === unit ? " selected" : "") + ">" + u.label + "</option>";
      }).join("") + "</select></span>";
  }

  /* Read and listened side by side, each in whichever unit you like —
     pages read against hours listened, say. */
  function duel(c, left, right) {
    var a = amount(c, left, 0), b = amount(c, right, 1);
    return '<div class="duel">' +
      '<div class="duel-side rd"><span class="duel-k">' + U.icon("book", 15) + "Read</span>" +
        '<span class="duel-n">' + fmtAmount(a, left) + "</span>" + unitPicker("left", left, "reading") + "</div>" +
      '<span class="duel-vs" aria-hidden="true">vs</span>' +
      '<div class="duel-side ls"><span class="duel-k">' + U.icon("audio", 15) + "Listened</span>" +
        '<span class="duel-n">' + fmtAmount(b, right) + "</span>" + unitPicker("right", right, "listening") + "</div>" +
      "</div>";
  }

  function vsRow(label, l, r, shares) {
    var bar = "";
    if (shares) {
      var sum = shares[0] + shares[1];
      var pl = sum ? Math.round(shares[0] / sum * 100) : 50;
      bar = '<div class="vs-bar" aria-hidden="true"><i class="rd" style="width:' + pl + '%"></i><i class="ls" style="width:' + (100 - pl) + '%"></i></div>';
    }
    return '<div class="vs-row"><span class="vs-l">' + l + '</span><span class="vs-k">' + label + '</span><span class="vs-r">' + r + "</span>" + bar + "</div>";
  }

  /* The tale of the tape: the two side by side in every unit. */
  function tape(s, c) {
    var r = s.read, l = s.listened;
    var rows = "";
    rows += vsRow("Books", U.num(c.books[0]), U.num(c.books[1]), c.books);
    rows += vsRow("Pages", U.num(c.pages[0]), approx(c.pagesEst[1]) + U.num(c.pages[1]), c.pages);
    rows += vsRow("Hours", approx(c.minutesEst[0]) + (c.minutes[0] ? U.hm(c.minutes[0]) : "0"),
      c.minutes[1] ? U.hm(c.minutes[1]) : "0", c.minutes);
    rows += vsRow("Minutes", approx(c.minutesEst[0]) + U.num(c.minutes[0]), U.num(c.minutes[1]), c.minutes);
    if (r.avgPages || l.avgMinutes) {
      rows += vsRow("Per book", r.avgPages ? U.num(r.avgPages) + " pages" : "—", l.avgMinutes ? U.hm(l.avgMinutes) : "—");
    }
    if (r.longest || l.longestListen) {
      rows += vsRow("Longest",
        r.longest ? '<span class="vs-t">' + U.esc(U.spineTitle(r.longest.title)) + "</span>" : "—",
        l.longestListen ? '<span class="vs-t">' + U.esc(U.spineTitle(l.longestListen.title)) + "</span>" : "—");
    }
    if (r.rated || l.rated) {
      rows += vsRow("Rating", r.rated ? r.avgRating.toFixed(1) + ' <span class="star">★</span>' : "—",
        l.rated ? l.avgRating.toFixed(1) + ' <span class="star">★</span>' : "—");
    }
    return '<div class="vs"><div class="vs-head"><span class="rd">' + U.icon("book", 14) + "Read</span>" +
      '<span class="ls">Listened' + U.icon("audio", 14) + "</span></div>" + rows + "</div>";
  }

  var CMP = [
    { id: "books", label: "Books" },
    { id: "pages", label: "Pages" },
    { id: "time", label: "Time" }
  ];

  function cmpValue(mo, metric, side) {
    return metric === "books" ? mo.books[side] : metric === "pages" ? mo.pages[side] : mo.minutes[side];
  }

  function cmpFmt(metric, n, side) {
    if (metric === "books") return U.plural(n, "book");
    if (metric === "pages") return (side && n ? "≈" : "") + U.num(n) + " pages";
    return (side ? "" : n ? "≈" : "") + (n ? U.hm(n) : "0h");
  }

  /* Month by month: reading rises above the line, listening hangs below. */
  function mirror(c, metric, sel) {
    var max = 0;
    c.months.forEach(function (mo) { max = Math.max(max, cmpValue(mo, metric, 0), cmpValue(mo, metric, 1)); });
    var html = '<div class="cmp-chips" role="radiogroup" aria-label="Compare by">' +
      CMP.map(function (o) {
        return '<button type="button" role="radio" aria-checked="' + (o.id === metric) + '" data-cmp="' + o.id + '">' + o.label + "</button>";
      }).join("") + "</div>";
    html += '<div class="mirror" role="list">';
    c.months.forEach(function (mo, m) {
      var a = cmpValue(mo, metric, 0), b = cmpValue(mo, metric, 1);
      var empty = !mo.books[0] && !mo.books[1];
      var label = U.MONTHS[m] + ": " + cmpFmt(metric, a, 0) + " read, " + cmpFmt(metric, b, 1) + " listened";
      html += '<button type="button" class="mm' + (m === sel ? " sel" : "") + '" role="listitem" data-cmonth="' + m + '"' +
        (empty ? " disabled" : "") + ' aria-label="' + U.esc(label) + '">' +
        '<span class="mm-up"><i style="height:' + (max ? Math.max(a ? 4 : 0, a / max * 100) : 0).toFixed(1) + '%"></i></span>' +
        '<span class="mm-l">' + U.MONTHS[m][0] + "</span>" +
        '<span class="mm-dn"><i style="height:' + (max ? Math.max(b ? 4 : 0, b / max * 100) : 0).toFixed(1) + '%"></i></span>' +
        "</button>";
    });
    html += "</div>";
    if (sel >= 0 && c.months[sel]) {
      var mo = c.months[sel];
      html += '<div class="mm-detail"><b>' + U.MONTHS[sel] + "</b>" +
        '<span class="rd">' + U.icon("book", 13) + U.plural(mo.books[0], "book") + " · " + U.num(mo.pages[0]) + " pages" +
          (mo.minutes[0] ? " · ≈" + U.hm(mo.minutes[0]) : "") + "</span>" +
        '<span class="ls">' + U.icon("audio", 13) + U.plural(mo.books[1], "book") +
          (mo.minutes[1] ? " · " + U.hm(mo.minutes[1]) : "") + "</span></div>";
    } else {
      html += '<p class="mhint">Tap a month to compare it.</p>';
    }
    return html;
  }

  function compareView(s, o) {
    var c = S.compare(s);
    var notes = [];
    if (c.minutesEst[0] || c.pagesEst[1]) {
      notes.push("≈ is an estimate. Reading time assumes about " + S.READ_PPH + " pages an hour; an audiobook’s pages are its print edition’s, or about " +
        S.LISTEN_PPH + " for every hour of listening.");
    }
    if (c.missing.pages) {
      notes.push(U.plural(c.missing.pages, "book") + " you read " + (c.missing.pages === 1 ? "has" : "have") + " no page count, so " +
        (c.missing.pages === 1 ? "it isn’t" : "they aren’t") + " in the pages or hours.");
    }
    return duel(c, o.left || "pages", o.right || "hours") +
      tape(s, c) +
      '<h3 class="sub-title">Month by month</h3>' +
      mirror(c, o.cmp || "books", o.cmpMonth == null ? -1 : o.cmpMonth) +
      '<div class="mlegend"><span class="rd"><i></i>Read</span><span class="ls"><i></i>Listened</span></div>' +
      notes.map(function (n) { return '<p class="fine vs-note">' + n + "</p>"; }).join("");
  }

  /* The year in books. o: { month, view, cmp, cmpMonth, left, right } —
     the month picked, which books (all, read, listened, or compare), and
     the compare view's chart and units. */
  function renderStats(s, o) {
    o = o || {};
    var el = $("stats");
    if (!s.count) {
      el.innerHTML = "";
      el.hidden = true;
      return;
    }
    el.hidden = false;
    var heard = s.listened.count > 0;
    var view = heard ? o.view || "all" : "all";
    var month = o.month == null ? -1 : o.month;
    var html = '<h2 class="sec-title">The year in books</h2>';
    if (heard) html += viewSeg(view);

    if (view === "compare") {
      html += nudge(s) + compareView(s, o);
    } else {
      var p = view === "read" ? s.read : view === "listened" ? s.listened : s;
      if (!p.count) {
        html += '<p class="mhint part-empty">' + (view === "read"
          ? "You haven’t finished a book in print or ebook in " + s.year + " yet — only audiobooks."
          : "No audiobooks in " + s.year + " yet.") + "</p>";
      } else {
        html += monthStacks(p, month);
        if (view === "all" && heard) {
          html += '<div class="mlegend stack"><span class="rd"><i></i>Read</span><span class="ls"><i></i>Listened</span></div>';
        }
        html += '<div id="monthDetail">' + monthDetail(p, month) + "</div>";
      }
      if (view !== "read") html += nudge(s);
      html += '<div class="tiles">' + tilesFor(s, view) + "</div>";
    }
    el.innerHTML = html;
  }

  /* ---------------------------------------------------------- settings */

  function settings(year) {
    var all = S.state.books;
    var pages = all.reduce(function (a, b) { return a + (b.pages || 0); }, 0);
    var goal = S.goal(year), bookcase = S.bookcase(year);
    var canShare = !!SV.native || !!(navigator.canShare && root.File &&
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
        "<h3>Reading Pass</h3>" +
        '<div class="set-rows">' +
          '<button type="button" class="set-row" data-act="pass">' + U.icon("trophy", 20) +
            "<span><b>Tier " + Math.min(SV.rewards.season(U.yearOf(U.today())).tier, SV.rewards.TIERS) + "</b><em>" + U.plural(S.state.coins, "coin") +
            "</em></span><i>›</i></button>" +
          '<button type="button" class="set-row" data-act="challenges">' + U.icon("target", 20) +
            "<span><b>Challenges</b><em>Nine goals for the year</em></span><i>›</i></button>" +
          '<button type="button" class="set-row" data-act="news">' + U.icon("news", 20) +
            "<span><b>What’s new</b><em>" + U.esc(SV.news.latest().title) + "</em></span><i>›</i></button>" +
        "</div>" +
      "</section>" +

      '<section class="set-group">' +
        "<h3>Your " + year + " shelf</h3>" +
        '<div class="set-rows">' +
          '<button type="button" class="set-row" data-act="look">' + U.icon("shelf", 20) +
            "<span><b>Shelf style</b><em>" + U.esc(S.look(bookcase.look).name) + "</em></span><i>›</i></button>" +
          '<button type="button" class="set-row" data-act="decorate">' + U.icon("sparkle", 20) +
            "<span><b>Decorations</b><em>" + (bookcase.decor.length ? bookcase.decor.length + " on the shelf" : "None yet") +
            "</em></span><i>›</i></button>" +
          (SV.spineart.waiting().length
            ? '<button type="button" class="set-row" data-act="spines">' + U.icon("book", 20) +
              "<span><b>Spines from covers</b><em>Make them for " + U.plural(SV.spineart.waiting().length, "older book") + "</em></span><i>›</i></button>"
            : "") +
        "</div>" +
        '<p class="fine">Every year has its own style and decorations. They stay where you put them, and books fill in around them.</p>' +
      "</section>" +

      '<section class="set-group">' +
        "<h3>Your books</h3>" +
        '<p class="fine">All time: <b>' + U.plural(all.length, "book") + "</b>, " + U.num(pages) + ' pages. <span id="persistNote"></span></p>' +
        '<div class="btn-col">' +
          '<button type="button" class="btn" data-act="backup">' + (canShare ? "Save a backup…" : "Download a backup") + "</button>" +
          (canShare && !SV.native ? '<button type="button" class="link-btn" data-act="download">Download the file instead</button>' : "") +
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

      '<p class="credit">Book details and covers from <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a>' + (SV.lookup.USE_APPLE ? " and Apple Books" : "") + ". " +
        "Covers belong to their publishers. Shelf Esteem isn’t connected to or endorsed by any publisher, author, bookshop or website named here.</p>",
      { cls: "tall", onLeave: function () { if (S.goal(year) !== goal) SV.app.refresh(); } }
    );

    SV.images.persisted().then(function (p) {
      var n = document.getElementById("persistNote");
      if (!n) return;
      n.textContent = SV.native ? "Kept safely in the app, and in your iPhone’s own backups." : p === true ? "Stored safely — the browser won't clear it to free up space."
        : p === false ? "Not yet protected from browser clean-up — adding Shelf Esteem to your Home Screen helps." : "";
    });

    var input = body.querySelector("#goalIn");
    function clean(v) { return Math.max(0, Math.min(1000, Math.round(Number(v) || 0))); }
    function setGoal(v) {
      v = clean(v);
      input.value = v || "";
      S.setGoal(year, v);
      SV.app.refresh();
    }
    input.addEventListener("change", function () { setGoal(input.value); });
    /* As it's typed, too: closing the sheet with the cursor still in the
       box isn't a "change". */
    input.addEventListener("input", function () { S.setGoal(year, clean(input.value)); });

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
      else if (act === "spines") { closeSheet(); SV.app.coverSpines(); }
      else if (act === "look") SV.decorate.looks();
      else if (act === "decorate") { closeSheet(); SV.decorate.start(); }
      else if (act === "pass") SV.pass.open("pass");
      else if (act === "challenges") SV.pass.open("challenges");
      else if (act === "news") SV.news.show();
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
