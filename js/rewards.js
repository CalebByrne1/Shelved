/* ==========================================================================
   rewards.js — the Reading Pass, the challenges, and coins. Rules only; the
   screens are in pass.js.

   A season is a calendar year. Every book you finish in it earns XP —
   BOOK_XP, plus one a page (an audiobook's length counts as the pages it
   would be). Every challenge level you complete earns more. Each TIER_XP
   moves you up a tier of the pass, and every tier has a reward: coins most
   of the time, sometimes a decoration, a shelf finish or a whole theme.
   Past tier 30, each tier is a bonus of coins.

   The challenges are nine goals for the year, each with four levels. The
   first three pay coins; the fourth pays a rare decoration found nowhere
   else.

   Everything here is worked out from the books, so it can't drift: delete
   a book and its XP goes with it. What's been handed out is remembered
   separately (store.claimed), under keys like "2026:t:4" (tier 4 of 2026)
   and "2026:c:books:2" (Bookworm level II), so nothing is given twice — and
   nothing given is taken back. A reward you already own (a theme earned
   last season) comes as coins instead.

   On January 1 a new season starts: XP and challenges begin again from
   nothing, and everything earned stays yours.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store;

  var TIER_XP = 1000;
  var TIERS = 30;
  var BOOK_XP = 200, MAX_PAGE_XP = 1200;
  var BONUS_COINS = 50, MAX_BONUS = 200;

  /* What each tier gives, from tier 1 (yours from the first day). */
  var PASS = [
    { coins: 100 }, { coins: 50 }, { item: "emerald-dragon" }, { coins: 75 }, { item: "floating-candles" },
    { coins: 75 }, { item: "ebony" }, { coins: 100 }, { coins: 100 }, { item: "starlit" },
    { coins: 100 }, { item: "crystal-ball" }, { coins: 125 }, { coins: 125 }, { item: "golden-hatchling" },
    { coins: 125 }, { item: "opal" }, { coins: 150 }, { coins: 150 }, { item: "wizard" },
    { coins: 150 }, { item: "phoenix" }, { coins: 175 }, { coins: 175 }, { item: "storm-dragon" },
    { coins: 200 }, { item: "aurora" }, { coins: 200 }, { coins: 250 }, { item: "dragonkeep" }
  ];

  var LEVEL_XP = [150, 300, 600, 1200];
  var LEVEL_COINS = [50, 100, 200];
  var ROMAN = ["I", "II", "III", "IV"];

  function readOnly(list) { return list.filter(function (b) { return !b.audio; }); }
  function byMonth(list) {
    var m = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    list.forEach(function (b) { m[Number(b.finished.slice(5, 7)) - 1]++; });
    return m;
  }

  /* id, name, icon, the four goals, how to say a goal, how far along a
     year's books are, and level IV's prize. */
  var CHALLENGES = [
    { id: "books", name: "Bookworm", icon: "book", goals: [3, 12, 24, 52], item: "flying-books",
      say: function (n) { return "Finish " + U.plural(n, "book") + " this year"; },
      measure: function (list) { return list.length; } },
    { id: "pages", name: "Page Turner", icon: "pages", goals: [1000, 4000, 8000, 15000], item: "enchanted-hourglass",
      say: function (n) { return "Read " + U.num(n) + " pages this year"; },
      measure: function (list) { return readOnly(list).reduce(function (a, b) { return a + (b.pages || 0); }, 0); } },
    { id: "hours", name: "All Ears", icon: "audio", goals: [5, 20, 50, 100], item: "gramophone",
      say: function (n) { return "Listen to " + U.plural(n, "hour") + " of audiobooks"; },
      measure: function (list) { return Math.floor(list.reduce(function (a, b) { return a + (b.audio && b.minutes || 0); }, 0) / 60); } },
    { id: "months", name: "Steady Reader", icon: "calendar", goals: [3, 6, 9, 12], item: "orrery",
      say: function (n) { return n === 12 ? "Finish a book in every month" : "Finish a book in " + n + " different months"; },
      measure: function (list) { return byMonth(list).filter(function (n) { return n > 0; }).length; } },
    { id: "long", name: "Doorstopper", icon: "brick", goals: [400, 600, 800, 1000], item: "treasure-hoard",
      say: function (n) { return "Finish a book of " + U.num(n) + "+ pages"; },
      measure: function (list) {
        return list.reduce(function (a, b) { return Math.max(a, b.pages || (b.audio && b.minutes ? S.pagesEq(b) : 0)); }, 0);
      } },
    { id: "authors", name: "Many Voices", icon: "people", goals: [3, 8, 15, 30], item: "wisp-lantern",
      say: function (n) { return "Finish books by " + n + " different authors"; },
      measure: function (list) {
        var seen = {};
        list.forEach(function (b) { var a = b.author.trim().toLowerCase(); if (a) seen[a] = 1; });
        return Object.keys(seen).length;
      } },
    { id: "both", name: "Both Worlds", icon: "both", goals: [1, 3, 6, 12], item: "lightning-jar",
      say: function (n) { return "Read " + U.plural(n, "book") + " and listen to " + n; },
      measure: function (list) {
        var heard = list.filter(function (b) { return b.audio; }).length;
        return Math.min(list.length - heard, heard);
      } },
    { id: "rated", name: "Critic", icon: "star", goals: [3, 10, 25, 50], item: "enchanted-rose",
      say: function (n) { return "Give " + U.plural(n, "book") + " a star rating"; },
      measure: function (list) { return list.filter(function (b) { return b.rating > 0; }).length; } },
    { id: "binge", name: "Binge Reader", icon: "bolt", goals: [2, 3, 5, 8], item: "hatching-egg",
      say: function (n) { return "Finish " + n + " books in one month"; },
      measure: function (list) { return Math.max.apply(null, byMonth(list)); } }
  ];
  var CH_BY_ID = {};
  CHALLENGES.forEach(function (c) { CH_BY_ID[c.id] = c; });

  /* A book's XP. */
  function bookXP(b) { return BOOK_XP + Math.min(MAX_PAGE_XP, Math.round(S.pagesEq(b))); }

  /* Where a year's season stands.
       xp        all of it        tier      1 … (30 + bonus tiers)
       into      XP into the current tier, out of TIER_XP
       challenges  [{ c, value, level (0–4), goal (the next one, or null) }] */
  function season(year) {
    var list = S.inYear(year);
    var xp = 0;
    list.forEach(function (b) { xp += bookXP(b); });
    var ch = CHALLENGES.map(function (c) {
      var v = c.measure(list), lvl = 0;
      while (lvl < 4 && v >= c.goals[lvl]) lvl++;
      for (var i = 0; i < lvl; i++) xp += LEVEL_XP[i];
      return { c: c, value: v, level: lvl, goal: lvl < 4 ? c.goals[lvl] : null };
    });
    var tier = Math.min(TIERS + MAX_BONUS, Math.floor(xp / TIER_XP) + 1);
    return { year: year, xp: xp, tier: tier, into: xp - (tier - 1) * TIER_XP, books: list.length, challenges: ch };
  }

  function tierReward(t) { return t <= TIERS ? PASS[t - 1] : { coins: BONUS_COINS }; }
  function levelReward(c, lvl) { return lvl < 4 ? { coins: LEVEL_COINS[lvl - 1] } : { item: c.item }; }

  /* ------------------------------------------------------------- items */

  /* What an item id is: a shelf style or a decoration, and how you get it. */
  function item(id) {
    var look = S.findLook(id), d = !look && SV.decor.get(id);
    if (!look && !d) return null;
    var it = look || d;
    return {
      id: id, kind: look ? "look" : "decor", theme: !!(look && look.theme),
      name: it.name, tag: look ? look.tag || "" : "", group: it.group,
      cost: it.cost || 0, excl: !!it.excl, rare: !!(d && d.excl),
      owned: S.owns(id), usable: S.usable(id), from: where(id)
    };
  }

  /* Where an earned-only item comes from: { tier } or { challenge, level }. */
  function where(id) {
    for (var t = 0; t < PASS.length; t++) if (PASS[t].item === id) return { tier: t + 1 };
    for (var i = 0; i < CHALLENGES.length; i++) if (CHALLENGES[i].item === id) return { challenge: CHALLENGES[i], level: 4 };
    return null;
  }

  /* What a reward you already own pays instead. */
  function dupeCoins(id) {
    var l = S.findLook(id);
    return l ? (l.theme ? 600 : 400) : 250;
  }

  /* -------------------------------------------------------------- give */

  /* Hand out everything this season has earned and not yet been given.
     Returns what was given, in order:
       { key, coins, item, dupe (an item already owned, paid as coins),
         tier | challenge + level } */
  function sync(todayISO) {
    var year = U.yearOf(todayISO || U.today());
    var s = season(year);
    var out = [];

    function give(key, r, src) {
      if (S.isClaimed(key)) return;
      S.claim(key);
      var g = Object.assign({ key: key, coins: 0, item: null, dupe: null }, src);
      if (r.item) {
        if (S.owns(r.item)) { g.dupe = r.item; g.coins = dupeCoins(r.item); }
        else { S.own(r.item); g.item = r.item; }
      } else {
        g.coins = r.coins;
      }
      if (g.coins) S.addCoins(g.coins);
      out.push(g);
    }

    for (var t = 1; t <= s.tier; t++) give(year + ":t:" + t, tierReward(t), { tier: t });
    s.challenges.forEach(function (x) {
      for (var l = 1; l <= x.level; l++) give(year + ":c:" + x.c.id + ":" + l, levelReward(x.c, l), { challenge: x.c, level: l });
    });
    if (out.length) S.save();
    return out;
  }

  /* How a gift is described: "Tier 4" or "Bookworm II". */
  function label(g) {
    return g.challenge ? g.challenge.name + " " + ROMAN[g.level - 1] : "Tier " + g.tier;
  }

  /* All that's for sale, in shop order. */
  function shop() {
    var looks = S.LOOKS.filter(function (l) { return l.cost; });
    return {
      themes: looks.filter(function (l) { return l.theme; }).map(function (l) { return l.id; }),
      finishes: looks.filter(function (l) { return !l.theme; }).map(function (l) { return l.id; }),
      decor: SV.decor.ITEMS.filter(function (d) { return d.cost; }).map(function (d) { return d.id; })
    };
  }

  SV.rewards = {
    TIER_XP: TIER_XP, TIERS: TIERS, BOOK_XP: BOOK_XP, PASS: PASS, CHALLENGES: CHALLENGES,
    LEVEL_XP: LEVEL_XP, LEVEL_COINS: LEVEL_COINS, ROMAN: ROMAN, BONUS_COINS: BONUS_COINS,
    bookXP: bookXP, season: season, tierReward: tierReward, levelReward: levelReward,
    item: item, where: where, dupeCoins: dupeCoins, sync: sync, label: label, shop: shop,
    challenge: function (id) { return CH_BY_ID[id] || null; }
  };
})(typeof window !== "undefined" ? window : globalThis);
