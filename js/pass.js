/* ==========================================================================
   pass.js — the Reading Pass on screen.

     the coin button in the header      opens the pass
     the pass sheet                     tiers · challenges · shop
     an item's page                     what it is, and how to get it
     the reveal                         a reward or a purchase, unwrapped
     the banner                         coins, quietly, across the top

   After anything changes, check() asks rewards.js to hand out whatever's
   been earned and shows it: the reveal when there's a new item, the banner
   when it's only coins. It waits while a sheet is open, so a reward never
   lands on top of the form you're filling in.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui, R = SV.rewards;
  var $ = function (id) { return document.getElementById(id); };

  var P = SV.pass = {
    tab: "pass",
    quiet: !!root.SV_QUIET_REWARDS     /* tests: hand rewards out, show nothing */
  };

  var COIN = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="9.2" fill="#b5861e"/><circle cx="10" cy="9.6" r="8.4" fill="#e9bd48"/>' +
    '<circle cx="10" cy="9.6" r="6.3" fill="none" stroke="#b5861e" stroke-width="1.1"/>' +
    '<path d="M6.2 8 C7.6 7.4 9 7.6 10 8.4 C11 7.6 12.4 7.4 13.8 8 V12.4 C12.4 11.8 11 12 10 12.8 C9 12 7.6 11.8 6.2 12.4Z" fill="#9a6e12"/>' +
    '<path d="M4.6 6.4 C5.6 4.6 7.4 3.4 9.4 3.2" stroke="#fff6d0" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/></svg>';

  function coin(n) { return '<span class="coins">' + COIN + "<b>" + U.num(n) + "</b></span>"; }

  /* ------------------------------------------------------------- bits */

  /* An item drawn to fit about `box` px: a decoration, or a little
     bookcase for a shelf style. */
  function art(id, box) {
    if (S.findLook(id)) return SV.decorate.mini(id, SV.decorate.colors(), box > 120);
    var d = SV.decor.get(id);
    if (!d) return "";
    var k = Math.min(box / d.h, (box * 1.3) / d.w, 1.6);
    return SV.decor.svg(id, k);
  }

  function coinStack(n) {
    return '<span class="stack">' + COIN + COIN + COIN + "</span>";
  }

  function daysLeft(year) {
    var t = U.today();
    if (U.yearOf(t) !== year) return "";
    var n = U.daysInYear(year) - U.dayOfYear(t);
    return n === 0 ? "last day" : U.plural(n, "day") + " left";
  }

  function whatKind(it) {
    return it.theme ? "Theme" : it.kind === "look" ? "Shelf finish" : it.rare ? "Rare decoration" : "Decoration";
  }

  /* How you get an item that isn't yours yet, in a few words. */
  function howShort(it) {
    if (it.cost) return coin(it.cost);
    if (it.from && it.from.tier) return '<span class="how-tag">Tier ' + it.from.tier + "</span>";
    if (it.from && it.from.challenge) return '<span class="how-tag">' + U.esc(it.from.challenge.name) + " IV</span>";
    return "";
  }

  /* --------------------------------------------------------- the button */

  P.pill = function () {
    var b = $("passBtn");
    if (!b) return;
    var s = R.season(U.yearOf(U.today()));
    $("coinCount").textContent = U.num(S.state.coins);
    b.setAttribute("aria-label", "Reading Pass: tier " + Math.min(s.tier, R.TIERS) + ", " + U.plural(S.state.coins, "coin") + ". Challenges and the shop.");
  };

  /* ---------------------------------------------------------- the sheet */

  function hero(s) {
    var bonus = s.tier > R.TIERS;
    var pct = Math.round(s.into / R.TIER_XP * 100);
    var left = daysLeft(s.year);
    return '<div class="rp-hero">' +
      '<div class="rp-badge"><b>' + Math.min(s.tier, R.TIERS) + "</b><span>" + (bonus ? "+" + (s.tier - R.TIERS) : "Tier") + "</span></div>" +
      '<div class="rp-hero-main">' +
        '<p class="rp-season">' + s.year + " season" + (left ? " · " + left : "") + "</p>" +
        '<div class="rp-bar" role="progressbar" aria-label="XP toward the next tier" aria-valuemin="0" aria-valuemax="' + R.TIER_XP + '" aria-valuenow="' + s.into + '"><i style="width:' + pct + '%"></i></div>' +
        '<p class="rp-xp"><b>' + U.num(s.into) + "</b> / " + U.num(R.TIER_XP) + " XP to " + (bonus || s.tier >= R.TIERS ? "a bonus tier" : "tier " + (s.tier + 1)) + "</p>" +
      "</div>" +
      '<div class="rp-wallet" aria-label="' + U.plural(S.state.coins, "coin") + '">' + coin(S.state.coins) + "</div>" +
    "</div>";
  }

  function tierCard(t, s) {
    var r = R.tierReward(t), got = t <= s.tier, next = t === s.tier + 1;
    var it = r.item ? R.item(r.item) : null;
    var name = it ? it.name : U.num(r.coins) + " coins";
    return '<button type="button" class="tier' + (got ? " got" : next ? " next" : "") + (it ? " is-item" + (it.theme ? " is-theme" : "") : "") + '"' +
      (it ? ' data-item="' + it.id + '"' : "") +
      ' aria-label="Tier ' + t + ": " + U.esc(name) + (got ? ", earned" : "") + '">' +
      '<span class="tier-n">' + t + "</span>" +
      '<span class="tier-art">' + (it ? art(it.id, 54) : coinStack(r.coins)) + "</span>" +
      '<span class="tier-name">' + U.esc(name) + "</span>" +
      (got ? '<span class="tier-tick" aria-hidden="true">' + U.icon("check", 11) + "</span>" : !next ? '<span class="tier-lock" aria-hidden="true">' + U.icon("lock", 10) + "</span>" : "") +
      "</button>";
  }

  function passTab(s) {
    var cards = "";
    for (var t = 1; t <= R.TIERS; t++) cards += tierCard(t, s);
    return '<div class="tiers" id="tiers">' + cards + "</div>" +
      '<p class="fine rp-swipe">Swipe for every tier. The framed ones are only in the Reading Pass.</p>' +
      '<section class="rp-how"><h3>How to earn XP</h3><ul>' +
        "<li>" + U.icon("book", 18) + "<span><b>Finish a book</b> " + R.BOOK_XP + " XP, plus 1 for every page</span></li>" +
        "<li>" + U.icon("audio", 18) + "<span><b>Finish an audiobook</b> the same — its length counts as pages</span></li>" +
        "<li>" + U.icon("target", 18) + "<span><b>Complete a challenge level</b> " + R.LEVEL_XP[0] + " to " + U.num(R.LEVEL_XP[3]) + " XP</span></li>" +
      "</ul>" +
      '<p class="fine">Only books you finish this year count. A new season starts on January 1 — XP and challenges start again, and everything you’ve earned stays yours. Past tier ' + R.TIERS + ", every tier is worth " + R.BONUS_COINS + " coins.</p></section>";
  }

  function chRow(x) {
    var c = x.c, lvl = x.level, done = lvl >= 4;
    var goal = done ? c.goals[3] : x.goal;
    var pct = Math.min(100, Math.round(x.value / goal * 100));
    var pips = "";
    for (var i = 0; i < 4; i++) pips += '<i class="' + (i < lvl ? "on" : "") + '">' + R.ROMAN[i] + "</i>";
    var prize = done ? '<span class="ch-done">' + U.icon("check", 12) + "All four done</span>"
      : lvl < 3 ? coin(R.LEVEL_COINS[lvl]) + '<span class="ch-xp">+' + R.LEVEL_XP[lvl] + " XP</span>"
      : '<span class="ch-rare">Rare: ' + U.esc(SV.decor.get(c.item).name) + "</span>";
    var unit = c.id === "hours" ? " hr" : c.id === "long" || c.id === "pages" ? " pages" : "";
    return '<li class="ch' + (done ? " done" : "") + (lvl === 3 ? " last" : "") + '">' +
      '<span class="ch-icon">' + U.icon(c.icon, 20) + "</span>" +
      '<div class="ch-main">' +
        '<div class="ch-top"><b>' + U.esc(c.name) + "</b>" +
          '<span class="ch-pips" aria-label="Level ' + lvl + ' of 4">' + pips + "</span></div>" +
        "<p>" + U.esc(done ? c.say(c.goals[3]) : c.say(goal)) + "</p>" +
        '<div class="ch-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="ch-foot"><span>' + U.num(Math.min(x.value, goal)) + " / " + U.num(goal) + unit + "</span><span class=\"ch-prize\">" + prize + "</span></div>" +
      "</div>" +
      '<button type="button" class="ch-art" data-item="' + c.item + '" aria-label="Level IV prize: ' + U.esc(SV.decor.get(c.item).name) + '">' + art(c.item, 40) + "</button>" +
    "</li>";
  }

  function challengesTab(s) {
    var done = s.challenges.reduce(function (a, x) { return a + x.level; }, 0);
    return '<p class="fine ch-lead">Four levels each, from a warm-up to a real feat. Levels I–III pay coins; level IV pays a rare, animated decoration you can’t buy. <b>' + done + " of " + s.challenges.length * 4 + "</b> done this season.</p>" +
      '<ul class="ch-list">' + s.challenges.map(chRow).join("") + "</ul>";
  }

  function shopTile(id) {
    var it = R.item(id);
    return '<button type="button" class="shop-tile' + (it.owned ? " owned" : "") + (it.kind === "look" ? " is-look" : "") + '" data-item="' + id + '">' +
      '<span class="shop-art">' + art(id, it.kind === "look" ? 90 : 56) + "</span>" +
      '<span class="shop-name">' + U.esc(it.name) + "</span>" +
      '<span class="shop-price">' + (it.owned ? '<span class="owned-tag">' + U.icon("check", 11) + "Yours</span>" : coin(it.cost)) + "</span></button>";
  }

  function shopTab() {
    var sh = R.shop();
    var groups = {};
    sh.decor.forEach(function (id) { var g = SV.decor.get(id).group; (groups[g] = groups[g] || []).push(id); });
    return '<p class="fine shop-lead">You have ' + coin(S.state.coins) + ". Earn more by finishing books and challenges.</p>" +
      '<section class="shop-sec"><h3>Themes</h3><p class="fine">Dress the whole bookcase for a kind of story.</p><div class="shop-grid looks">' + sh.themes.map(shopTile).join("") + "</div></section>" +
      '<section class="shop-sec"><h3>Special finishes</h3><div class="shop-grid looks">' + sh.finishes.map(shopTile).join("") + "</div></section>" +
      Object.keys(groups).map(function (g) {
        return '<section class="shop-sec"><h3>' + U.esc(g) + '</h3><div class="shop-grid">' + groups[g].map(shopTile).join("") + "</div></section>";
      }).join("") +
      '<p class="fine">Rare decorations and three of the themes aren’t for sale: they’re Reading Pass and challenge rewards.</p>';
  }

  var TABS = [["pass", "Pass"], ["challenges", "Challenges"], ["shop", "Shop"]];

  P.open = function (tab) {
    if (tab) P.tab = tab;
    var s = R.season(U.yearOf(U.today()));
    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head"><h2>Reading Pass</h2><button type="button" class="text-btn" data-act="close">Done</button></div>' +
      hero(s) +
      '<div class="rp-tabs" role="tablist" aria-label="Reading Pass">' + TABS.map(function (t) {
        return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (t[0] === P.tab) + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="rp-body" id="rpBody" role="tabpanel"></div>',
      { cls: "tall pass-sheet" }
    );
    paint(s);

    body.onclick = function (ev) {
      var tb = ev.target.closest("[data-tab]");
      if (tb) {
        P.tab = tb.dataset.tab;
        Array.prototype.forEach.call(body.querySelectorAll("[data-tab]"), function (b) {
          b.setAttribute("aria-selected", b === tb ? "true" : "false");
        });
        paint(R.season(U.yearOf(U.today())));
        return;
      }
      var it = ev.target.closest("[data-item]");
      if (it) { P.item(it.dataset.item, function () { P.open(); }); return; }
      if (ev.target.closest("[data-act=close]")) UI.closeSheet();
    };
  };

  function paint(s) {
    var el = $("rpBody");
    if (!el) return;
    el.innerHTML = P.tab === "challenges" ? challengesTab(s) : P.tab === "shop" ? shopTab() : passTab(s);
    SV.rig.watch(el);
    var tiers = $("tiers");
    if (tiers) {
      var cur = tiers.querySelector(".next") || tiers.querySelector(".tier:last-child");
      tiers.scrollLeft = Math.max(0, cur.offsetLeft - tiers.clientWidth / 2 + cur.offsetWidth / 2);
    }
  }

  /* ------------------------------------------------------ an item's page */

  P.item = function (id, back) {
    var it = R.item(id);
    if (!it) return;
    var s = R.season(U.yearOf(U.today()));
    var inUse = it.kind === "look" && S.bookcase(SV.app.year).look === id;
    var status, act = "";

    if (it.usable) {
      status = '<p class="it-have">' + U.icon("check", 14) + (it.cost || it.excl ? "In your collection" : "Free to use") + "</p>";
      act = it.kind === "look"
        ? (inUse ? '<button type="button" class="btn" disabled>On your bookcase now</button>' : '<button type="button" class="btn" data-act="use">Use this ' + (it.theme ? "theme" : "finish") + "</button>")
        : '<button type="button" class="btn" data-act="use">Place it on your shelf</button>';
    } else if (it.cost) {
      var short = it.cost - S.state.coins;
      status = '<p class="it-price">' + coin(it.cost) + "</p>" +
        (short > 0 ? '<p class="fine it-short">You have ' + U.num(S.state.coins) + " — " + U.num(short) + " more to go. Finishing books and challenges earns coins.</p>" : "");
      act = '<div id="buyBox"><button type="button" class="btn" data-act="buy"' + (short > 0 ? " disabled" : "") + ">Buy for " + U.num(it.cost) + " coins</button></div>";
    } else if (it.from && it.from.tier) {
      var t = it.from.tier;
      status = '<p class="it-how"><b>Reading Pass reward</b> at tier ' + t + ".</p>" +
        '<p class="fine">' + (s.tier >= t ? "You’ve reached it — it’s yours as soon as you close this."
          : "You’re on tier " + Math.min(s.tier, R.TIERS) + " — " + U.num((t - 1) * R.TIER_XP - s.xp) + " XP to go this season.") + "</p>";
      act = '<button type="button" class="btn ghost" data-act="pass">See the Reading Pass</button>';
    } else if (it.from && it.from.challenge) {
      var c = it.from.challenge, x = s.challenges.filter(function (y) { return y.c === c; })[0];
      var pct = Math.min(100, Math.round(x.value / c.goals[3] * 100));
      status = '<p class="it-how"><b>' + U.esc(c.name) + " IV</b> — " + U.esc(c.say(c.goals[3])) + ".</p>" +
        '<div class="ch-bar"><i style="width:' + pct + '%"></i></div>' +
        '<p class="fine">' + U.num(Math.min(x.value, c.goals[3])) + " of " + U.num(c.goals[3]) + " this season.</p>";
      act = '<button type="button" class="btn ghost" data-act="challenges">See the challenges</button>';
    }

    /* A creature that reacts can be tried out right here. */
    var does = it.kind !== "look" && SV.react && SV.react.does(id);
    var pic = art(id, it.kind === "look" ? 200 : 120);
    if (does) {
      pic = '<span class="it-react"><button type="button" class="rx-host" data-act="react" aria-label="Tap ' + U.esc(it.name) +
        " and it " + U.esc(does) + '">' + pic + "</button></span>";
    }

    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="sheet-head">' + (back ? '<button type="button" class="text-btn" data-act="back">‹ Back</button>' : "<span></span>") +
        "<h2>" + whatKind(it) + '</h2><button type="button" class="text-btn" data-act="close">Done</button></div>' +
      '<div class="it-stage' + (it.excl ? " excl" : "") + (it.kind === "look" ? " is-look" : "") + (does ? " reacts" : "") + '">' + pic + "</div>" +
      (does ? '<p class="it-hint">' + U.icon("tap", 16) + "Tap it — it " + U.esc(does) + ". It does that on your shelf, too.</p>" : "") +
      '<h3 class="it-name">' + U.esc(it.name) + "</h3>" +
      (it.tag ? '<p class="it-tag">' + U.esc(it.tag) + "</p>" : "") +
      '<div class="it-status">' + status + act + "</div>",
      { cls: "tall" }
    );

    body.onclick = function (ev) {
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      var k = a.dataset.act;
      if (k === "close") UI.closeSheet();
      else if (k === "react") SV.react.play(a, id);
      else if (k === "back") back();
      else if (k === "pass") P.open("pass");
      else if (k === "challenges") P.open("challenges");
      else if (k === "use") { UI.closeSheet(); P.use(id); }
      else if (k === "buy") {
        $("buyBox").innerHTML = '<p class="it-confirm">Spend ' + U.num(it.cost) + " coins on " + U.esc(it.name) + "?</p>" +
          '<div class="btn-row"><button type="button" class="btn ghost" data-act="nobuy">Cancel</button><button type="button" class="btn" data-act="yesbuy">Buy it</button></div>';
      } else if (k === "nobuy") P.item(id, back);
      else if (k === "yesbuy") {
        var r = S.buy(id);
        if (r !== "ok") { UI.toast(r === "short" ? "Not enough coins yet." : "That can’t be bought."); return; }
        P.pill();
        UI.closeSheet();
        reveal({ kicker: "From the shop", items: [id], coins: 0 });
      }
    };
  };

  /* Put a reward to use: a decoration onto the shelf, a style onto the
     bookcase. */
  P.use = function (id) {
    var look = S.findLook(id);
    if (look) {
      if (S.setLook(SV.app.year, id)) {
        SV.app.refresh();
        UI.toast("Your " + SV.app.year + " bookcase is now " + look.name + ".");
        var c = $("case");
        if (c.getBoundingClientRect().top > innerHeight * 0.6) c.scrollIntoView({ block: "start", behavior: "smooth" });
      }
      return;
    }
    SV.decorate.add(id);
  };

  /* --------------------------------------------------------- the reveal */

  var revealDone = null;

  /* o: { kicker, items: [ids], coins, gifts } */
  function reveal(o) {
    var el = $("reveal");
    var one = o.items.length === 1 ? R.item(o.items[0]) : null;
    var title = one ? (one.theme ? "New theme unlocked!" : one.kind === "look" ? "New shelf finish!" : one.rare ? "Rare decoration!" : "New decoration!") : "Rewards unlocked!";
    var gifts = o.gifts || [];
    var lines = gifts.filter(function (g) { return !g.item; }).map(function (g) {
      return R.label(g) + (g.dupe ? " (" + R.item(g.dupe).name + ", already yours)" : "");
    });
    el.innerHTML =
      '<div class="rv-card' + (one && one.excl ? " excl" : "") + '">' +
        '<div class="rv-rays" aria-hidden="true"></div>' +
        '<p class="rv-kicker">' + U.esc(o.kicker || "") + "</p>" +
        '<h2 id="rvTitle">' + title + "</h2>" +
        (one
          ? '<div class="rv-art' + (one.kind === "look" ? " is-look" : "") + '">' + art(one.id, one.kind === "look" ? 220 : 130) + "</div>" +
            '<p class="rv-name">' + U.esc(one.name) + "</p>" + (one.tag ? '<p class="rv-tag">' + U.esc(one.tag) + "</p>" : "")
          : '<div class="rv-grid">' + o.items.map(function (id) {
              var it = R.item(id);
              return '<div class="rv-cell"><span>' + art(id, it.kind === "look" ? 80 : 54) + "</span><b>" + U.esc(it.name) + "</b></div>";
            }).join("") + "</div>") +
        (o.coins ? '<p class="rv-coins">+ ' + coin(o.coins) + "</p>" : "") +
        (lines.length ? '<p class="rv-lines">' + (one ? "Also: " : "") + U.esc(lines.slice(0, 8).join(" · ") + (lines.length > 8 ? " · and " + (lines.length - 8) + " more" : "")) + "</p>" : "") +
        '<div class="rv-actions">' +
          (one ? '<button type="button" class="btn" data-rv="use">' + (one.kind === "look" ? "Use it now" : "Place it on your shelf") + "</button>"
               : '<button type="button" class="btn" data-rv="pass">See the Reading Pass</button>') +
          '<button type="button" class="link-btn" data-rv="later">' + (one ? "Later" : "Nice!") + "</button>" +
        "</div>" +
      "</div>";
    el.hidden = false;
    el.setAttribute("aria-labelledby", "rvTitle");
    void el.offsetWidth;
    el.classList.add("show");
    var first = el.querySelector("[data-rv]");
    if (first) first.focus({ preventScroll: true });
    revealDone = function (what) {
      if (what === "use") P.use(one.id);
      else if (what === "pass") P.open("pass");
    };
  }

  function closeReveal(what) {
    var el = $("reveal");
    if (el.hidden) return;
    el.classList.remove("show");
    var done = revealDone;
    revealDone = null;
    setTimeout(function () { if (!el.classList.contains("show")) { el.hidden = true; el.innerHTML = ""; } }, 220);
    if (done) done(what);
    P.soon(500);
  }
  P.closeReveal = closeReveal;
  P.revealOpen = function () { return !$("reveal").hidden; };

  /* --------------------------------------------------------- the banner */

  var bannerTimer = 0;

  function banner(coins, text) {
    var el = $("banner");
    el.innerHTML = '<span class="bn-coins">+ ' + coin(coins) + "</span><span class=\"bn-text\">" + U.esc(text) + "</span>";
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add("show");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hideBanner, 4200);
  }
  function hideBanner() {
    var el = $("banner");
    el.classList.remove("show");
    setTimeout(function () { if (!el.classList.contains("show")) el.hidden = true; }, 300);
  }

  /* ---------------------------------------------------------- checking */

  var timer = 0;

  P.soon = function (ms) {
    clearTimeout(timer);
    timer = setTimeout(P.check, ms == null ? 900 : ms);
  };

  function busy() {
    return UI.sheetOpen() || P.revealOpen() || !!document.querySelector(".crop") || $("case").classList.contains("dragging");
  }

  P.check = function () {
    clearTimeout(timer);
    if (!P.quiet && busy()) return;
    var got = R.sync();
    P.pill();
    if (!got.length || P.quiet) return;
    celebrate(got);
  };

  function celebrate(got) {
    var items = [], coins = 0;
    got.forEach(function (g) { if (g.item) items.push(g.item); coins += g.coins; });
    if (!items.length) {
      var text = got.length > 1 ? U.plural(got.length, "reward") + " in the Reading Pass"
        : got[0].tier === 1 && !S.state.books.length ? "Reading Pass coins to start you off"
        : R.label(got[0]) + (got[0].challenge ? " complete" : " reached") + (got[0].dupe ? " — you already had its prize" : "");
      banner(coins, text);
      return;
    }
    var src = got.filter(function (g) { return g.item; })[0];
    reveal({
      kicker: items.length === 1 ? (src.challenge ? "Challenge · " + R.label(src) + " complete" : "Reading Pass · " + R.label(src)) : U.plural(got.length, "reward") + " earned",
      items: items, coins: coins, gifts: got
    });
  }

  /* ------------------------------------------------------------- wire */

  P.wire = function () {
    $("passBtn").addEventListener("click", function () { P.open(); });
    $("banner").addEventListener("click", function () { hideBanner(); P.open("pass"); });
    $("reveal").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-rv]");
      if (b) closeReveal(b.dataset.rv);
      else if (ev.target === $("reveal")) closeReveal("later");
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && P.revealOpen()) { ev.stopImmediatePropagation(); closeReveal("later"); }
    }, true);
    P.pill();
  };

  P.reveal = reveal;
  P.coin = coin;
})(typeof window !== "undefined" ? window : globalThis);
