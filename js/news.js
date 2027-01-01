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
      id: "2027-01-own-bookcases",
      title: "Every year has its own bookcase",
      items: [
        { icon: "shelf", title: "Decorate each year its own way",
          text: "Changing one year’s decorations or shelf style no longer changes the others. Tap the year’s arrows to pick one, then Decorate." },
        { icon: "flame", title: "New names for the dragons",
          text: "Meet the Orange Flametail, the Black Scythetail, the Blue Frostmane and the rest. Yours are right where you left them." },
        { icon: "sparkle", title: "Creatures that really move",
          text: "Dragons curl their necks and stretch their wings, cats flick their ears, and the goldfish swims round its bowl." }
      ],
      cta: { label: "See the dragons", run: function () { SV.decorate.catalog("Dragons"); } }
    },
    {
      id: "2027-01-creatures-move",
      title: "Your creatures have come to life",
      items: [
        { icon: "flame", title: "Dragons that really move",
          text: "Necks curl, tails swish, wings stretch and eyes blink. The Purple Bookwyrm turns the pages of its book, and the Fire & Ice Twinhead argues with itself." },
        { icon: "sparkle", title: "Livelier animals",
          text: "The cats flick their ears, the teddy waves, the bunny hops, the puppy tilts its head and the goldfish swims round its bowl." },
        { icon: "tap", title: "And the rest of the magic",
          text: "Books flap, petals fall, the hourglass runs out and turns itself over, and candles and fires flicker more like real ones." },
        { icon: "shelf", title: "Ready for 2027",
          text: "A new shelf for the new year. 2025 and 2026 are still there: tap the year to go back to them." }
      ],
      cta: { label: "See the dragons", run: function () { SV.decorate.catalog("Dragons"); } }
    },
    {
      id: "2026-12-dragons-spines",
      title: "New name, new dragons & spines that make themselves",
      items: [
        { icon: "sparkle", title: "Shelved is now Shelf Esteem",
          text: "Same app, new name. Your books, coins and decorations are right where you left them." },
        { icon: "flame", title: "Sixteen new dragons",
          text: "A library dragon in glasses, one made of brass, one that’s all bones, a mother with eggs and more. No two look or act alike. Decorate → Add decoration." },
        { icon: "tap", title: "Whole-screen magic",
          text: "Tap a dragon and its fire fills the screen. Others flood it, freeze it or turn out the lights. The ghost, rocket, phoenix and aquarium do more, too." },
        { icon: "book", title: "Spines from the cover",
          text: "Add a book and its spine is made from the cover for you. No photo needed, though you can still use one." },
        { icon: "shelf", title: "A new look for some favorites",
          text: "The first dragons each have their own horns, wings and name now, and the four animal themes have new colors." }
      ],
      cta: function () {
        var n = SV.spineart.waiting().length;
        return n ? { label: "Make spines for my " + U.plural(n, "book"), run: function () { SV.app.coverSpines(); } }
          : { label: "See the dragons", run: function () { SV.decorate.catalog("Dragons"); } };
      }
    },
    {
      id: "2026-12-tbr-cover-out",
      title: "Your TBR, cover-out books & creatures that move",
      items: [
        { icon: "stack", title: "Your TBR",
          text: "A list of the books you mean to read next. Tap TBR by the year to add some. They stay off the shelf until you finish one — then a tap shelves it." },
        { icon: "book", title: "Cover out",
          text: "Show off a favorite: tap a book, then Cover out, and it stands on the shelf with its front cover facing the room." },
        { icon: "tap", title: "Tap a creature",
          text: "Dragons breathe fire, the cat meows, the ghost says boo. Tap one on your shelf to see. To move it, press and hold." },
        { icon: "sparkle", title: "Enchanted decorations",
          text: "A lava lamp, a firefly jar, a swirling portal, a mimic chest, a rocket that blasts off and more. Decorate → Add decoration." },
        { icon: "flame", title: "New pets & a baby dragon",
          text: "A puppy that wags, a hamster in its wheel, an aquarium of fish and a baby dragon that puffs fireballs." }
      ],
      cta: { label: "Open your TBR", run: function () { SV.tbr.open(); } }
    },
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
    var cta = typeof r.cta === "function" ? r.cta() : r.cta;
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
          (cta ? '<button type="button" class="btn" data-act="go">' + U.esc(cta.label) + "</button>" : "") +
          '<button type="button" class="' + (cta ? "link-btn" : "btn") + '" data-act="close">Got it</button>' +
        "</div>" +
      "</div>",
      {
        cls: "news-sheet",
        onClose: function () {
          if (S.state.seen !== r.id) S.setSeen(r.id);
          if (go) setTimeout(cta.run, 280);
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
