/* ==========================================================================
   news.js — “What’s new”, shown once after a big update.

   Someone who used the app before sees it the next time they open it;
   someone opening it for the first time doesn't (everything is new to
   them). It's also in Settings, to read again.

   To announce an update, put a new entry at the TOP of RELEASES with a new
   id (any lowercase-and-dashes name not used before). Keep it short and in
   plain words: what's new, and where to find it. Skip small fixes — only
   things people will notice get an entry. Then bump the cache in sw.js, as
   for any change.
   ========================================================================== */
(function (root) {
  var SV = root.SV = root.SV || {};
  var U = SV.util, S = SV.store, UI = SV.ui;

  var RELEASES = [
    {
      id: "2026-12-reading-pass",
      title: "Reading Pass, challenges & themes",
      items: [
        { icon: "trophy", title: "Reading Pass",
          text: "Every book you finish this year earns XP and moves you up 30 tiers of rewards. Tap the coin button at the top to see yours." },
        { icon: "target", title: "Challenges",
          text: "Nine goals for the year, each with four levels. They pay coins — and level IV pays a rare, animated decoration." },
        { icon: "coin", title: "Coins & the shop",
          text: "Spend coins on decorations, shelf finishes and themes. Reading Pass → Shop." },
        { icon: "shelf", title: "Themes",
          text: "Dress the whole bookcase — a dragon keep, a wizard school, a starlit court and more. Decorate → Shelf style." },
        { icon: "sparkle", title: "New decorations",
          text: "Dragons, wizardry, faerie treasures and storybook classics. Decorate → Add decoration." }
      ],
      cta: { label: "Open the Reading Pass", run: function () { SV.pass.open("pass"); } }
    }
  ];

  function latest() { return RELEASES[0]; }

  /* Show the newest release. */
  function show() {
    var r = latest();
    var go = false;
    var body = UI.sheet(
      '<div class="sheet-grip"></div>' +
      '<div class="news">' +
        '<p class="news-kicker">What’s new</p>' +
        "<h2>" + U.esc(r.title) + "</h2>" +
        '<ul class="news-list">' + r.items.map(function (it) {
          return '<li><span class="news-ic">' + U.icon(it.icon, 20) + "</span><div><b>" + U.esc(it.title) + "</b><p>" + U.esc(it.text) + "</p></div></li>";
        }).join("") + "</ul>" +
        '<div class="btn-col">' +
          (r.cta ? '<button type="button" class="btn" data-act="go">' + U.esc(r.cta.label) + "</button>" : "") +
          '<button type="button" class="' + (r.cta ? "link-btn" : "btn") + '" data-act="close">Got it</button>' +
        "</div>" +
      "</div>",
      {
        cls: "news-sheet",
        onClose: function () {
          if (S.state.seen !== r.id) S.setSeen(r.id);
          if (go) setTimeout(r.cta.run, 280);
        }
      }
    );
    body.onclick = function (ev) {
      var a = ev.target.closest("[data-act]");
      if (!a) return;
      if (a.dataset.act === "go") go = true;
      UI.closeSheet();
    };
  }

  /* At launch: show it if this person hasn't seen it. */
  function check() {
    var r = latest();
    if (S.state.seen === r.id) return false;
    if (!S.existed) { S.setSeen(r.id); return false; }
    if (UI.sheetOpen()) return false;
    show();
    return true;
  }

  SV.news = { RELEASES: RELEASES, latest: latest, show: show, check: check };
})(typeof window !== "undefined" ? window : globalThis);
