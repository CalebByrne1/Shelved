/* ==========================================================================
   decorate.js — dressing the bookcase.

   Decorate mode: the books dim and step back, every decoration shows a
   padlock, and the decorations can be dragged to any spot on any shelf.
   Dropping one locks it there; the books re-flow around it. Tap one for a
   little menu: lock or unlock it, or remove it. Arrow keys move the one
   that has focus. Done (or Escape) puts everything back.

   Outside decorate mode, pressing and holding a decoration starts it, with
   that one picked; a quick tap makes a creature react (react.js).

   Also here: the sheet of decorations to add, and the sheet of what the
   bookcase is made of.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui;
  var $ = function (id) { return document.getElementById(id); };

  var D = SV.decorate = {
    on: false,
    selected: null,   /* id of the decoration whose menu is open */
    info: null        /* the shelf's last layout: { rows, avail, padL, decor } */
  };

  var drag = null, justDragged = false, scroller = 0;

  /* Everything here is done to the bookcase of the year you're looking at. */
  function decorOf(id) { return S.getDecor(SV.app.year, id); }
  function update(id, patch) { return S.updateDecor(SV.app.year, id, patch); }

  /* ------------------------------------------------------------- mode */

  D.start = function (selectId) {
    if (!D.on) {
      D.on = true;
      document.body.classList.add("decorating");
      $("decoBar").hidden = false;
      $("decoTools").hidden = false;
    }
    D.selected = selectId || null;
    SV.app.refresh();
    if (!selectId) {
      var c = $("case").getBoundingClientRect();
      if (c.top > innerHeight * 0.55 || c.bottom < 120) $("case").scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };

  D.stop = function () {
    if (!D.on) return;
    D.on = false;
    D.selected = null;
    drag = null;
    $("case").classList.remove("dragging");
    document.body.classList.remove("decorating");
    $("decoBar").hidden = true;
    $("decoTools").hidden = true;
    SV.app.refresh();
  };

  D.select = function (id) {
    D.selected = id && id !== D.selected ? id : null;
    Array.prototype.forEach.call($("case").querySelectorAll(".decor"), function (el) {
      el.classList.toggle("sel", el.dataset.decor === D.selected);
    });
    placeMenu();
  };

  /* Called by app.refresh after every render of the shelf. */
  D.after = function (info) {
    D.info = info;
    $("decoTitle").textContent = "Decorating " + SV.app.year;
    if (D.selected && !decorOf(D.selected)) D.selected = null;
    placeMenu();
  };

  /* True while a decoration is in someone's hand. Drawing the shelf again
     then would take it out from under their finger. */
  D.dragging = function () { return !!drag; };

  /* A tap that ended a drag isn't a tap. */
  D.consumeDrag = function () {
    var was = justDragged;
    justDragged = false;
    return was;
  };

  /* Pressing and holding a decoration on the shelf starts decorating with
     it picked — tapping one that reacts (react.js) makes it react instead.
     The click that ends the hold isn't a tap either. */
  var hold = null, justHeld = false, HOLD_MS = 520;

  function holdStart(ev) {
    if (D.on || hold) return;
    var el = ev.target.closest(".decor");
    if (!el || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    hold = { pid: ev.pointerId, x: ev.clientX, y: ev.clientY, id: el.dataset.decor };
    hold.timer = setTimeout(function () {
      var id = hold && hold.id;
      hold = null;
      if (!id || D.on) return;
      justHeld = true;
      setTimeout(function () { justHeld = false; }, 700);
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* not allowed */ } }
      var el2 = SV.shelf.decorFor($("case"), id);
      if (el2 && SV.react) SV.react.stop(el2);
      D.start(id);
    }, HOLD_MS);
  }
  function holdMove(ev) {
    if (hold && ev.pointerId === hold.pid && Math.abs(ev.clientX - hold.x) + Math.abs(ev.clientY - hold.y) > 10) holdEnd();
  }
  function holdEnd() {
    if (!hold) return;
    clearTimeout(hold.timer);
    hold = null;
  }

  D.consumeHold = function () {
    var was = justHeld;
    justHeld = false;
    return was;
  };

  /* Once, the first time a creature is tapped: how to move it. */
  var hinted = false;
  D.holdHint = function () {
    if (hinted) return;
    hinted = true;
    var k = "shelved.holdHint";
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch (e) { return; }
    setTimeout(function () { UI.toast("Press and hold a decoration to move it."); }, 1400);
  };

  /* ------------------------------------------------------------- menu */

  function placeMenu() {
    var c = $("case");
    var old = c.querySelector(".deco-menu");
    if (old) old.remove();
    if (!D.on || !D.selected) return;
    var el = SV.shelf.decorFor(c, D.selected);
    var rec = decorOf(D.selected);
    var art = rec && SV.decor.get(rec.kind);
    if (!el || !art) return;

    var m = document.createElement("div");
    m.className = "deco-menu";
    m.setAttribute("role", "toolbar");
    m.setAttribute("aria-label", art.name);
    m.innerHTML =
      '<span class="dm-name">' + U.esc(art.name) + "</span>" +
      '<button type="button" data-dm="lock" aria-pressed="' + rec.locked + '" aria-label="' +
        (rec.locked ? "Locked in place. Unlock it" : "Not locked. Lock it in place") + '">' +
        U.icon(rec.locked ? "lock" : "unlock", 15) + "<span>" + (rec.locked ? "Locked" : "Unlocked") + "</span></button>" +
      '<button type="button" data-dm="remove" aria-label="Remove ' + U.esc(art.name) + '">' + U.icon("trash", 16) + "<span>Remove</span></button>";
    c.appendChild(m);

    var cr = c.getBoundingClientRect(), r = el.getBoundingClientRect();
    var mw = m.offsetWidth, mh = m.offsetHeight;
    var cx = r.left - cr.left + r.width / 2;
    var left = U.clamp(cx - mw / 2, 4, Math.max(4, cr.width - mw - 4));
    var top = r.top - cr.top - mh - 16;
    var below = top < 2;
    if (below) top = r.bottom - cr.top + 14;
    m.style.left = left + "px";
    m.style.top = top + "px";
    m.style.setProperty("--ax", U.clamp(cx - left, 14, mw - 14) + "px");
    m.classList.toggle("below", below);
  }

  D.menu = function (act) {
    var id = D.selected, rec = id && decorOf(id);
    if (!rec) return;
    var art = SV.decor.get(rec.kind);
    if (act === "lock") {
      if (rec.locked) {
        update(id, { locked: false });
        SV.app.refresh({ glide: true });
        UI.toast("Unlocked. It’ll sit after your last book and move along as you add more.");
      } else {
        lockWhereItIs(id);
        SV.app.refresh({ glide: true });
        UI.toast("Locked in place. New books will fill in around it.");
      }
    } else if (act === "remove") {
      var gone = S.removeDecor(SV.app.year, id);
      D.selected = null;
      SV.app.refresh({ glide: true });
      UI.toast("Removed the " + art.name.toLowerCase() + ".", {
        action: "Undo",
        onAction: function () {
          var back = S.restoreDecor(gone);
          if (back && D.on && gone.year === SV.app.year) D.selected = back.id;
          SV.app.refresh();
        }
      });
    }
  };

  /* Pin an unlocked decoration to the spot it's showing in. */
  function lockWhereItIs(id) {
    var rec = decorOf(id), art = SV.decor.get(rec.kind);
    var pos = D.info && D.info.decor[id];
    if (!pos) return;
    var room = D.info.avail - art.w;
    update(id, { locked: true, row: pos.row, x: room > 0 ? U.clamp(pos.x / room, 0, 1) : 0 });
  }

  /* ---------------------------------------------------------- dragging */

  /* The other locked decorations on a row, in px, to keep clear of. */
  function othersOn(row, except) {
    var out = [];
    S.bookcase(SV.app.year).decor.forEach(function (o) {
      if (o.id === except || !o.locked || o.row !== row) return;
      var oa = SV.decor.get(o.kind);
      if (oa) out.push({ x: o.x * Math.max(0, D.info.avail - oa.w), w: oa.w });
    });
    return out;
  }

  /* Put decoration id at x px along row, or the nearest free spot to it.
     Returns false when that shelf has no room for it. */
  function moveTo(id, row, x) {
    var rec = decorOf(id), art = SV.decor.get(rec.kind);
    var spot = S.freeSpot(othersOn(row, id), D.info.avail, art.w, x);
    if (spot < 0) return false;
    var room = D.info.avail - art.w;
    update(id, { locked: true, row: row, x: room > 0 ? spot / room : 0 });
    return true;
  }

  /* Which shelf the dragged decoration is over, and how far along. A
     little below the last shelf counts as a new shelf under it. */
  function target(d) {
    var rows = $("case").querySelectorAll(".row");
    var r = d.el.getBoundingClientRect();
    var py = r.bottom - Math.min(r.height * 0.3, 24);
    var idx = rows.length;
    for (var i = 0; i < rows.length; i++) {
      if (py < rows[i].getBoundingClientRect().bottom + 8) { idx = i; break; }
    }
    var ref = rows[Math.min(idx, rows.length - 1)].getBoundingClientRect();
    return { row: idx, x: r.left - ref.left - D.info.padL };
  }

  function paintDrag() {
    if (!drag) return;
    var dx = drag.lastX - drag.x0;
    var dy = drag.lastY - drag.y0 + (scrollY - drag.sy0);
    drag.el.style.transform = "translate(" + dx + "px," + dy + "px)";
    var t = target(drag);
    Array.prototype.forEach.call($("case").querySelectorAll(".row"), function (row, i) {
      row.classList.toggle("drop-to", i === t.row);
    });
  }

  /* Near the top or bottom of the screen, scroll to reach other shelves. */
  function autoScroll() {
    if (scroller) return;
    function step() {
      scroller = 0;
      if (!drag || !drag.moved) return;
      var v = 0, edge = 80, bottom = innerHeight - 110;
      if (drag.lastY < edge) v = -(edge - drag.lastY) / 4;
      else if (drag.lastY > bottom) v = (drag.lastY - bottom) / 4;
      if (v) {
        scrollBy(0, Math.max(-22, Math.min(22, v)));
        paintDrag();
      }
      scroller = requestAnimationFrame(step);
    }
    scroller = requestAnimationFrame(step);
  }

  function down(ev) {
    if (!D.on || drag) return;
    var el = ev.target.closest(".decor");
    if (!el || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    drag = { id: el.dataset.decor, el: el, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY,
      lastX: ev.clientX, lastY: ev.clientY, sy0: scrollY, moved: false };
    try { el.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic pointer */ }
  }

  function move(ev) {
    if (!drag || ev.pointerId !== drag.pid) return;
    drag.lastX = ev.clientX;
    drag.lastY = ev.clientY;
    if (!drag.moved) {
      if (Math.abs(ev.clientX - drag.x0) + Math.abs(ev.clientY - drag.y0) < 7) return;
      drag.moved = true;
      drag.el.classList.add("lifted");
      $("case").classList.add("dragging");
      var m = $("case").querySelector(".deco-menu");
      if (m) m.remove();
      var g = $("case").querySelector('.d-glow[data-for="' + drag.id + '"]');
      if (g) g.style.opacity = "0";
    }
    ev.preventDefault();
    paintDrag();
    autoScroll();
  }

  function up(ev) {
    if (!drag || ev.pointerId !== drag.pid) return;
    var d = drag;
    drag = null;
    $("case").classList.remove("dragging");
    if (!d.moved) return;   /* a tap: the click that follows selects it */
    justDragged = true;
    setTimeout(function () { justDragged = false; }, 450);
    var t = target(d);
    var rec = decorOf(d.id);
    var wasLocked = rec && rec.locked;
    if (!rec || !moveTo(d.id, t.row, t.x)) {
      UI.toast("There’s no room for it there.");
      SV.app.refresh({ glide: true });
      return;
    }
    D.selected = d.id;
    SV.app.refresh({ glide: true });
    if (!wasLocked) UI.toast("Locked in place. New books will fill in around it.");
  }

  function cancel(ev) {
    if (!drag || ev.pointerId !== drag.pid) return;
    var moved = drag.moved;
    drag = null;
    $("case").classList.remove("dragging");
    if (moved) SV.app.refresh({ glide: true });
  }

  /* Arrow keys nudge the focused decoration; up and down change shelf. */
  function key(ev) {
    if (!D.on) return;
    var el = ev.target.closest && ev.target.closest(".decor");
    if (!el) return;
    var dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!dir) return;
    ev.preventDefault();
    var id = el.dataset.decor;
    var pos = D.info.decor[id];
    if (!pos) return;
    var row = U.clamp(pos.row + dir[1], 0, D.info.rows);
    var x = pos.x + dir[0] * (ev.shiftKey ? 48 : 12);
    if (!moveTo(id, row, x)) { UI.toast("There’s no room for it on that shelf."); return; }
    D.selected = id;
    SV.app.refresh({ glide: true });
    var again = SV.shelf.decorFor($("case"), id);
    if (again) again.focus({ preventScroll: false });
  }

  /* ------------------------------------------------- adding decorations */

  function add(kind) {
    var art = SV.decor.get(kind);
    if (art && !S.usable(kind)) { SV.pass.item(kind, D.catalog); return; }
    var rec = art && S.addDecor(SV.app.year, { kind: kind, locked: false });
    if (!rec) {
      UI.toast("Your shelf is full of decorations. Remove one to add another.");
      return;
    }
    UI.closeSheet();
    if (!D.on) {
      D.on = true;
      document.body.classList.add("decorating");
      $("decoBar").hidden = false;
      $("decoTools").hidden = false;
    }
    D.selected = rec.id;
    /* It arrives in the free space after the books, then stays there. */
    SV.app.refresh();
    lockWhereItIs(rec.id);
    SV.app.refresh();
    var el = SV.shelf.decorFor($("case"), rec.id);
    if (el) {
      el.classList.add("pop");
      if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    UI.toast(art.name + " added. Drag it wherever you like.");
  }
  D.add = add;

  /* A decoration you don't have yet shows what it costs, or where it's
     earned; tapping it opens its page instead of adding it. */
  function tile(d, counts) {
    var k = Math.min(54 / d.h, 64 / d.w, 1.25);
    var n = counts[d.id] || 0;
    var have = S.usable(d.id);
    var from = !have && !d.cost ? SV.rewards.where(d.id) : null;
    var price = have ? "" : d.cost ? SV.pass.coin(d.cost)
      : from && from.tier ? '<span class="how-tag">Tier ' + from.tier + "</span>"
      : from ? '<span class="how-tag">' + U.esc(from.challenge.name) + " IV</span>" : "";
    return '<button type="button" class="cat-tile' + (have ? "" : " locked") + (d.excl ? " excl" : "") + '" data-kind="' + d.id + '" aria-label="' +
      (have ? "Add " + U.esc(d.name) : U.esc(d.name) + ", " + (d.cost ? d.cost + " coins" : "a reward") + ". Show how to get it") +
      (n ? " (" + n + " on your shelf)" : "") +
      (SV.react && SV.react.has(d.id) ? ". Tap it on your shelf and it " + SV.react.does(d.id) : "") + '">' +
      '<span class="cat-art">' + SV.decor.svg(d.id, k) + "</span>" +
      '<span class="cat-name">' + U.esc(d.name) + "</span>" +
      (price ? '<span class="cat-price">' + U.icon("lock", 10) + price + "</span>" : "") +
      (n ? '<span class="cat-count" aria-hidden="true">' + n + "</span>" : "") +
      (SV.react && SV.react.has(d.id) ? '<span class="cat-react" title="Tap it on your shelf">' + U.icon("tap", 14) + "</span>" : "") +
      "</button>";
  }

  var LEADS = {
    Enchanted: "Lava, fireflies, a portal and a rocket. Most of them do something when you tap them.",
    Dragons: "Every one has a trick. Stand it on your shelf and tap it — some of them take over the whole screen.",
    Wizardry: "Potions, pennants and an owl with the post.",
    Faerie: "Courts, bargains and starlight.",
    Legends: "Old tales, rabbit holes and things from the sea.",
    Rare: "Earned in the Reading Pass and the challenges. They move."
  };

  /* group (optional): open at that part of it. */
  D.catalog = function (group) {
    var counts = {};
    S.bookcase(SV.app.year).decor.forEach(function (d) { counts[d.kind] = (counts[d.kind] || 0) + 1; });
    var G = SV.decor.GROUPS;
    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h2>Add a decoration</h2><button type="button" class="text-btn" data-act="close">Done</button></div>' +
      '<nav class="cat-chips" aria-label="Jump to">' +
        G.map(function (g) { return '<button type="button" data-jump="' + U.esc(g) + '">' + U.esc(g) + "</button>"; }).join("") +
      "</nav>" +
      '<p class="fine cat-lead">Tap one to stand it on your shelf, then drag it wherever you like. Books make room for it.</p>' +
      G.map(function (g) {
        return '<section class="cat-group" data-group="' + U.esc(g) + '"><h3>' + U.esc(g) + "</h3>" +
          (LEADS[g] ? '<p class="fine cat-sub">' + LEADS[g] + "</p>" : "") +
          '<div class="cat-grid">' +
            SV.decor.ITEMS.filter(function (d) { return d.group === g; }).map(function (d) { return tile(d, counts); }).join("") +
          "</div></section>";
      }).join(""),
      { cls: "tall" }
    );

    function jump(name, behavior) {
      var sec = body.querySelector('[data-group="' + name + '"]');
      var head = body.querySelector(".sheet-head").offsetHeight + body.querySelector(".cat-chips").offsetHeight;
      if (sec) body.scrollTo({ top: body.scrollTop + sec.getBoundingClientRect().top - body.getBoundingClientRect().top - head - 4, behavior: behavior });
    }
    if (G.indexOf(group) > 0) jump(group, "auto");

    body.onclick = function (ev) {
      var t = ev.target.closest("[data-kind]");
      if (t) { add(t.dataset.kind); return; }
      var j = ev.target.closest("[data-jump]");
      if (j) { jump(j.dataset.jump, "smooth"); return; }
      if (ev.target.closest("[data-act=close]")) UI.closeSheet();
    };
  };

  /* ------------------------------------------------------- shelf style */

  /* A little bookcase in a given look, stocked with the colors of your own
     books where there are some. extra goes inside a theme's wrapper, so a
     price can sit on the bookcase rather than over the topper. */
  function mini(look, colors, big, extra) {
    var i = 0;
    function row(n, plant) {
      var html = '<span class="mini-row">';
      for (var k = 0; k < n; k++, i++) {
        var c = colors[i % colors.length];
        html += '<i style="background:' + c + ";height:" + (64 + (U.hash(c + i) % 30)) + '%"></i>';
      }
      return html + (plant ? '<b class="mini-plant">' + SV.decor.svg("fern", big ? 0.5 : 0.24) + "</b>" : "") + "</span>";
    }
    var html = '<span class="mini' + (big ? " big" : "") + '" data-look="' + look + '" aria-hidden="true">' +
      '<span class="mini-crown"></span><span class="mini-body">' +
        row(big ? 13 : 7, true) + '<span class="mini-board"></span>' +
        row(big ? 9 : 5, false) + '<span class="mini-board"></span>' +
      '</span><span class="mini-plinth"></span></span>';
    /* A theme's topper stands above the little bookcase, as on the big one. */
    var top = SV.themes ? SV.themes.topper(look) : "";
    return top ? '<span class="mini-wrap' + (big ? " big" : "") + '"><span class="mini-top" aria-hidden="true">' + top + "</span>" + html + (extra || "") + "</span>" : html + (extra || "");
  }

  function shelfColors() {
    var list = S.arrange(S.inYear(SV.app.year), S.state.sort).map(S.colorOf);
    S.CLOTH.forEach(function (c) { if (list.length < 14) list.push(c.bg); });
    return list;
  }

  D.mini = mini;
  D.colors = shelfColors;

  /* A style you don't have shows its price or where it's earned. Tapping
     it shows it in the big preview, with how to get it underneath; tapping
     one you have puts it on the bookcase. */
  function lookTile(l, colors) {
    var have = S.usable(l.id);
    var from = !have && !l.cost ? SV.rewards.where(l.id) : null;
    var price = have ? "" : l.cost ? SV.pass.coin(l.cost) : from ? '<span class="how-tag">Tier ' + from.tier + "</span>" : "";
    return '<button type="button" role="radio" class="look-tile' + (have ? "" : " locked") + (l.excl ? " excl" : "") + '" data-pick="' + l.id + '" aria-checked="' + (l.id === S.bookcase(SV.app.year).look) + '"' +
      (have ? "" : ' aria-label="' + U.esc(l.name) + ", " + (l.cost ? l.cost + " coins" : "a Reading Pass reward") + '. Preview"') + ">" +
      mini(l.id, colors, false, price ? '<span class="lt-price" aria-hidden="true">' + U.icon("lock", 10) + price + "</span>" : "") +
      '<span class="lt-name">' + U.esc(l.name) + "</span>" +
      '<span class="lt-check" aria-hidden="true">' + U.icon("check", 12) + "</span></button>";
  }

  D.looks = function () {
    var colors = shelfColors(), year = SV.app.year;
    function current() { return S.bookcase(year).look; }
    var lead = '<p class="fine look-lead">Change it as often as you like. This is your ' + year + " bookcase, and every year has its own.</p>";
    var groups = S.LOOK_GROUPS;
    var LEAD = { Themes: "A whole bookcase dressed for a kind of story — with something on top, and something in the air." };

    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h2>Shelf style</h2><button type="button" class="text-btn" data-act="close">Done</button></div>' +
      '<div class="look-hero" id="lookHero">' + mini(current(), colors, true) + "</div>" +
      '<p class="look-now" id="lookNow" aria-live="polite">' + U.esc(S.look(current()).name) + "</p>" +
      '<div class="look-get" id="lookGet">' + lead + "</div>" +
      groups.map(function (g) {
        var list = S.LOOKS.filter(function (l) { return l.group === g; });
        return '<section class="look-group" data-group="' + U.esc(g) + '"><h3>' + U.esc(g) + "</h3>" +
          (LEAD[g] ? '<p class="fine cat-sub">' + LEAD[g] + "</p>" : "") +
          '<div class="look-grid" role="radiogroup" aria-label="' + U.esc(g) + '">' +
          list.map(function (l) { return lookTile(l, colors); }).join("") +
          "</div></section>";
      }).join(""),
      { cls: "tall" }
    );

    /* The style in use is the checked one; a locked one being looked at is
       ringed as a preview. */
    function mark(preview) {
      Array.prototype.forEach.call(body.querySelectorAll("[data-pick]"), function (b) {
        b.setAttribute("aria-checked", b.dataset.pick === current() ? "true" : "false");
        b.classList.toggle("previewing", b.dataset.pick === preview && preview !== current());
      });
    }

    function show(id) {
      var l = S.findLook(id);
      $("lookHero").innerHTML = mini(id, colors, true);
      $("lookNow").innerHTML = U.esc(l.name) + (l.tag ? '<span class="look-tag">' + U.esc(l.tag) + "</span>" : "");
    }

    body.onclick = function (ev) {
      var p = ev.target.closest("[data-pick]");
      if (p) {
        var id = p.dataset.pick, l = S.findLook(id);
        show(id);
        if (S.usable(id)) {
          S.setLook(year, id);
          SV.app.refresh();
          $("lookGet").innerHTML = lead;
        } else {
          var from = SV.rewards.where(id);
          $("lookGet").innerHTML = l.cost
            ? '<p class="look-lock">' + U.icon("lock", 13) + "Preview — " + SV.pass.coin(l.cost) + '</p><button type="button" class="btn" data-act="get" data-id="' + id + '">' +
                (S.state.coins >= l.cost ? "Buy it" : "How to get it") + "</button>"
            : '<p class="look-lock">' + U.icon("lock", 13) + "Preview — a Reading Pass reward at tier " + from.tier + '</p><button type="button" class="btn ghost" data-act="get" data-id="' + id + '">How to get it</button>';
          /* The preview, and the way to get it, are up top. */
          if (body.scrollTop > 0) body.scrollTo({ top: 0, behavior: root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
        mark(id);
        return;
      }
      var g = ev.target.closest("[data-act=get]");
      if (g) { SV.pass.item(g.dataset.id, D.looks); return; }
      if (ev.target.closest("[data-act=close]")) UI.closeSheet();
    };
  };

  /* -------------------------------------------------------------- wire */

  D.wire = function () {
    var c = $("case");
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", cancel);
    c.addEventListener("keydown", key);
    c.addEventListener("pointerdown", holdStart);
    c.addEventListener("pointermove", holdMove);
    c.addEventListener("pointerup", holdEnd);
    c.addEventListener("pointercancel", holdEnd);
    root.addEventListener("scroll", holdEnd, { passive: true });
    /* No "copy image" menu over a decoration being held. */
    c.addEventListener("contextmenu", function (ev) { if (ev.target.closest(".decor")) ev.preventDefault(); });
    $("decorateBtn").addEventListener("click", function () { D.start(); });
    $("decoDone").addEventListener("click", D.stop);
    $("decoAdd").addEventListener("click", D.catalog);
    $("decoLook").addEventListener("click", D.looks);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && D.on && !UI.sheetOpen()) {
        if (D.selected) D.select(null);
        else D.stop();
      }
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
