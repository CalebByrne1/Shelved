# Shelf Esteem

Every book you finish in a year, read or listened to, standing spine-out (or
cover-out, for a favorite) on a bookshelf you can dress up and build from the
material you like, with a running count at the top, and a TBR of the books
you mean to read next. Reading earns your way up a yearly Reading Pass of coins,
challenges, rare decorations and whole bookcase themes. Built for a phone and installed to the home screen
like an app. Everything lives in the browser on your device and works offline.
There is no server and there are no dependencies, only files a browser opens.
Book details and covers come from [Open Library](https://openlibrary.org)
and Apple Books, neither of which needs an account or key.

## Adding a book

**Add a book** → type a title, an author or an ISBN → tap the result. The
form opens with the title, author, page count and cover filled in, and a live
preview of the spine beside the cover. The switch at the top says whether you
**Read it** or **Listened** to it. Set the day you finished it (it decides which year's shelf
the book goes on), the format (or, for an audiobook, its length in hours and
minutes), a rating and any notes, then **Put it on the shelf**. A new book
starts out read or listened the way your last one was.

A search asks Open Library and Apple Books together and lists each book once,
closest matches first. Open Library brings page counts, which set how thick
the spine is. Apple Books finds what Open Library hasn't catalogued yet, such
as self-published and brand-new books, and forgives a misspelled name. A book
found only on Apple Books comes without a page count, so type one in if you
want the spine the right thickness. An ISBN is looked up on Open Library only.

If the search can't find it, **Add it by hand** at the bottom of the results
opens the same form empty. **Add a cover photo** on the preview lets you
photograph the cover yourself.

Tap any book on the shelf to take it down: it turns in 3D (drag to spin it)
above a library card with the date you finished it and which book of the year
it was. **Edit** and **Remove** are there too. Remove has an Undo.

## The spines

Shelves of actual spines are the whole point. We found no public catalogue
with pictures of spines, though: they only have front covers. So a book's spine
is made from its cover, with nothing for you to do, and you can photograph the
real one if you want to.

**Cover art, made for you.** As soon as a book's cover is found, the app looks
over it for the part with the most picture and the least lettering
(`js/spineart.js`). If there's a clear strip, it runs the length of the spine
with the title and author set over it. If not, a piece of the picture goes at the
head or foot, and the title goes on the cover's own color. A cover that's nearly
all lettering has no picture to use, so its spine is drawn instead (below).
Books that were on your shelf before the app did this can have it too: **⋯ → Your
shelf → Spines from covers**. It leaves alone any spine you photographed or
picked the color of, and it can be undone.

The strip is stored on your device next to the cover. It isn't in backups,
since it's made again from the cover whenever it's missing.

**The real one, photographed.** On a book's card, **Photograph the real
spine** opens the camera. Stand the book up, take the picture, and a cropper
opens: **Turn** rotates by a quarter, **Straighten** levels a crooked shot, and
you drag the frame to fit just the spine. **Use spine** puts it on the shelf. The
photo's shape sets the book's width on the shelf, and its color is kept for
sorting. **Use the drawn spine** goes back to the one before it.

**A drawn one.** For a book with no cover, or no picture on it, or because you
like it better. It's colored from the book's own cover. The cover's
left edge is where it wraps round onto the spine, so that strip's color is used
when one color has most of it. Otherwise the cover's most common color is used.
The accent (bands, ornaments, the author) is the commonest color that is clearly
different. The title and author are set to fit the spine, in two lines when the
book is thick enough. In the form you can override the color with
one of twelve cloth colors and pick one of the drawn designs (Classic, Bold,
Foil, Split and Minimal) or Cover art.

**Size.** Height comes from the format (hardcover, paperback, pocket) and
thickness from the page count, at real proportions. A 900-page hardcover is a
brick and a 150-page paperback is a sliver. A book with no page count is drawn as 320 pages.

**Audiobooks** stand as smooth cases with a library-style headphones label near
the foot, so you can tell at a glance which books you listened to. A case's
thickness comes from the print edition's pages if you enter them, otherwise
from its length (about 33 pages for every hour).

## The shelf

- **‹ 2027 ›** at the top switches years. Each year has its own shelf, count and goal.
- **On January 1** the app turns to the new year's shelf by itself, even if it
  was left open overnight. Nothing is cleared: past years stay as they were, a
  tap on **‹** away. You can always page back to 2025, or to a year before
  your earliest book if that's further.
- **Arrange** orders the books by date finished, color (a rainbow, with blacks,
  greys and creams at the end), author surname, or height.
- The dashed slot at the end of the last row is a shortcut to Add a book.
- **Cover out.** Tap a book, then **Cover out** under its card, and it stands
  on the shelf facing the room with its front cover showing (its cover photo,
  or a drawn cover if it has none), the way you'd show off a favorite. It's as
  tall as the book and as wide as its cover, so it takes more of the shelf;
  the books beside it make room. **Spine out** turns it back.
- Below the shelf: a goal meter (one mark per book, filled as you read
  them, with whether you're ahead or behind pace), a month-by-month chart of
  little book stacks (tap a month to list its books), and tiles for pages read,
  time listened, the longest book, the busiest month and your ratings.

The goal is set in **⋯ → Reading goal**. Clear it to have none. Audiobooks
count toward it like any other book.

### Your TBR

**TBR** (To Be Read), the pill at the end of the year row, opens the list of
books you mean to read next, with a count of how many are waiting. They're a
list, not a shelf: nothing on it stands on any shelf until you finish it.

- **Add to your TBR** uses the same search as adding a book (or add one by
  hand). A book already on the list isn't added twice. Covers are fetched in
  the background for the list's thumbnails.
- The top of the list is **Up next**. **⋯ → Read it next** moves a book to the
  top; **Remove from TBR** takes it off, with Undo.
- **Finished** opens the usual new-book form, already filled in, with today's
  date and the cover it found. Saving puts it on the shelf and takes it off
  the list; backing out changes nothing.

The TBR belongs to the app, not a year. A backup saves it, with its covers;
erasing your books erases it too.

### Read and listened

Once a year has an audiobook in it, the year in books gets a switch:

- **All** – everything you finished. Audiobooks in the month stacks have a
  blue end where a printed book shows its pages.
- **Read** – books you read: pages, longest, shortest, ratings.
- **Listened** – audiobooks: time listened, average and longest listen.
- **Compare** – the two side by side. The top pair shows reading and
  listening in whichever units you pick (pages read against hours listened,
  say, or books against books). Below it, the two compared row by row in
  books, pages, hours, minutes, per book, longest and rating, then a month-by-month
  chart, by books, pages or time, with reading above the line and listening
  below. Tap a month for its numbers.

Comparing different kinds of reading needs some estimates, marked ≈: reading
time assumes about 50 pages an hour, and an audiobook's pages are its print
edition's or about 33 for each hour of listening. An audiobook with no length
yet gets a reminder with an **Add length** button.

## Decorating the shelf

**Decorate** at the top (or press and hold any decoration, or tap one that
doesn't react) dims the books and shows every decoration with a padlock.

- **Add decoration** opens 140 of them in thirteen groups: enchanted ones,
  dragons, wizardry, faerie things, legends, rare ones, plants, cozy things,
  curios, art, animals, bookish things and seasonal ones. Tap one and it stands in the
  first free space after your books. One with a padlock isn't yours yet: it
  shows its price in coins, or the tier or challenge that earns it, and
  tapping it opens its page with a way to get it (see the Reading Pass,
  below).
- **Drag** a decoration to any spot on any shelf, or below the last shelf to
  start a new one. Where you drop it, it **locks**. A locked decoration stays
  put, and books, including every one you add later, fill in around it.
- **Tap** a decoration for its menu: **Locked/Unlocked** and **Remove** (with
  Undo). An unlocked decoration sits after your last book and moves along as
  the shelf fills, the way the fern always has.
- With a keyboard: arrow keys move the focused decoration, Shift moves it
  further, and up and down change shelves. Escape lets go of it, then leaves.
- **Done** puts everything back.

**Enchanted** decorations put on a show: a lava lamp, a jar of fireflies, a
hot-air balloon, a plasma globe, a swirling portal, a galaxy in a jar, a
campfire, a toy rocket, a music box with a dancer, a floating island with a
waterfall, a mimic chest that peeks, a friendly ghost, a jellyfish tank and a
star whale. Animals gained a puppy that wags, a hamster in its wheel and an
aquarium.

**Dragons** are each a breed of their own, with their own shape and trick: the
Purple Bookwyrm lets the pages out of its book, the Molten Lavaback erupts, the
Blue Sea Serpent brings the sea in, the Midnight Starback turns out the lights,
the Saddled Swiftwing takes off and flies over you, the Fire & Ice Twinhead
argues with itself, and so on.

**Everything alive moves** by itself. Each dragon and animal is jointed like a
puppet (`js/rig.js`): it breathes, blinks, looks about, shakes out its wings,
and a wave runs down its tail. Each of those has its own rhythm, so it never
quite repeats. Whatever is scrolled out of sight holds still, to save battery.

To make part of a new drawing move, wrap it with `SV.rig.part(kind, x, y, {a, t},
art)`: the joint is at x, y, `a` is how far it goes and `t` how many seconds a
cycle takes. The kinds are the `m-*` classes under "living things" in
`style.css`. `chain` does a neck or a tail, `wing` a wing, `blink` an eye.

**Tap a creature** on the shelf (outside decorate mode) and it reacts. 63
decorations do something; the catalog marks them with a little hand, and a
decoration's page lets you try it. `js/react.js` has the list. A reaction is a
mix of a small effect (hearts, bubbles, sparks…), a movement of the drawing, a
speech bubble, and, for 37 of them, an effect that **covers the whole screen**
(`js/spectacle.js`): fire, a blizzard, a wave, falling gold, a flock of crows.
All of it is drawn on a layer over the page, not inside the bookcase, so nothing
is cut off at a shelf's edge. It never blocks a tap, lasts a few seconds at most,
and stops if you open something. With Reduce Motion on, nothing moves and the
creature just says what it does.

**Shelf style** (in decorate mode, or **⋯ → Your shelf**) changes what the
bookcase is made of. Change it as often as you like. There are 43:

- **Themes:** the whole bookcase dressed for a kind of story, with something
  standing on top and something drifting behind the books. Dragon Keep
  (embers), Starlit Court (stars), Wizard School (candlelight), Rose & Thorn
  (falling petals), Lamplit Wood (snow), Wonderland (tumbling cards), and
  four animal lodges, Fox Hollow, Stag's Glade, Heron's Lake and Honeybear
  Lodge (sparks in their colors)
- **Wood:** walnut, oak, cherry, mahogany, espresso, birch, pine, driftwood
- **Painted:** chalk white, matte black, sage, navy, blush, mustard, teal
- **Metal & stone:** brushed steel on a pegboard, brass, copper, marble,
  concrete, glass shelves
- **Something different:** brick & iron, bamboo, red lacquer
- **Special finishes:** rose gold, pearl, emerald velvet, sunset ombré,
  stained glass, neon, and three that are only earned: gilded ebony, opal and
  a moving aurora

Tapping a style you don't have yet previews it at the top without changing
your bookcase, with a **Buy it** or **How to get it** button under it.

**Every year has its own bookcase.** Its shelf style and decorations are for the
year you're looking at, and changing them never changes another year's. The bar
at the top says which one you're decorating. A new year starts as a copy of the
year before, then goes its own way. Coins, and the things you've bought or
earned, are shared by them all. Erasing your books keeps every year's bookcase,
and a backup saves them.

## The Reading Pass

Tap the **coin button** at the top (or **⋯ → Reading Pass**). It works like a
game's season pass: reading moves you up 30 tiers, and every tier has a
reward.

- **A season is a calendar year.** On January 1 the XP and challenges start
  again from nothing. Everything you've earned stays yours.
- **XP.** Finishing a book earns 200 XP, plus 1 for each page, up to 1,200 for
  the pages. An audiobook's length counts as the pages it would be. Every
  1,000 XP is a tier.
- **Tiers** pay coins most of the time, and sometimes something you can't buy:
  a dragon at tier 3, rare decorations, the three earned-only finishes, and
  whole themes at tiers 10 (Starlit Court), 20 (Wizard School) and 30 (Dragon
  Keep). Past tier 30, every tier is 50 coins.
- **Challenges** are nine goals for the year, four levels each:

  | Challenge | I | II | III | IV | Level IV prize |
  |---|---|---|---|---|---|
  | Bookworm: books finished | 3 | 12 | 24 | 52 | Flying books |
  | Page Turner: pages read | 1,000 | 4,000 | 8,000 | 15,000 | Enchanted hourglass |
  | All Ears: hours listened | 5 | 20 | 50 | 100 | Gramophone |
  | Steady Reader: months with a book | 3 | 6 | 9 | 12 | Orrery |
  | Doorstopper: one book of this many pages | 400 | 600 | 800 | 1,000 | Treasure hoard |
  | Many Voices: different authors | 3 | 8 | 15 | 30 | Wisp lantern |
  | Both Worlds: read this many and listen to this many | 1 | 3 | 6 | 12 | Lightning in a jar |
  | Critic: books given stars | 3 | 10 | 25 | 50 | Moonlit rose |
  | Binge Reader: books in one month | 2 | 3 | 5 | 8 | Hatching egg |

  Levels I–III pay 50, 100 and 200 coins and 150–600 XP. Level IV pays 1,200
  XP and a rare, animated decoration found nowhere else.
- **The shop** sells decorations (100–300 coins), special finishes
  (450–600) and seven of the themes (700–1,200). Buying asks first.
- **Celebrations.** Something new opens a reveal with a **Use it now** or
  **Place it on your shelf** button. Coins alone get a small banner at the
  top. Either waits until you've closed whatever sheet is open.

Rewards are worked out from your books, and what's been handed out is
remembered separately, so nothing is given twice and nothing is taken back
when you delete a book. A prize you already own (a theme earned last season)
comes as coins instead: 250 for a decoration, 400 for a finish, 600 for a
theme. Coins and your collection are kept through erasing your books, and
saved in a backup. Restoring an older backup from before the Reading Pass
keeps what you've earned.

### Names inspired by books, not taken from them

The themes and decorations share a mood with popular kinds of story (dragon
riders, faerie courts, a school for wizards, snowy woods) without using any
series' name, characters, creatures, crests or color schemes. Apple rejects apps
that use other people's trademarks or characters without permission (App Store
Review Guideline 5.2). When adding one, use a plain fantasy idea and a name made
up here. The names are plain strings in `js/store.js` and the `js/decor-*.js`
files. The ids next to them never change, because saves are written with them.

Dragons are named for a color and a feature you can see (Orange Flametail, Brown
Ramhorn). Keep away from tails named after weapons, such as daggertail,
swordtail, clubtail, scorpiontail and morningstartail: a color and one of those
is how the Fourth Wing books name their dragons. `test/logic.mjs` checks for
those and a few other series' breeds.

### Before selling it or putting it in a store

- **Apple Books covers.** Apple's terms for the search the app uses allow its
  artwork only for promoting what Apple sells, next to a badge linking to the
  store. Showing them on a shelf isn't that, so the App Store app uses Open
  Library alone. To do the same on the web, set `USE_APPLE = false` at the top of
  `js/lookup.js`.
- **Covers in general** belong to their publishers, and spines made from them
  reuse the same picture. Settings says so. Ask a lawyer about this one.
- **The name.** The app was called Shelved until December 2026, when it turned
  out the App Store already had a book app by that name. A web search found no
  app called Shelf Esteem, but did find book podcasts. Before relying on it,
  check the trademark database, the App Store itself and the social handles.

## The App Store app

The same files, in a native shell made by [Capacitor 8](https://capacitorjs.com).
The website and the app come from this one repository, and neither affects
the other: people using the website keep it, and their books, as they are. The
app starts with an empty shelf. To move in, **Save a backup** on the website and
**Restore from a backup** in the app.

What's different in the app (`js/native.js`):

- The save and the pictures are files in the app's own folder, because iOS may
  clear a web page's storage when a phone runs low on space. They're included in
  the phone's own backups.
- **Save a backup** opens the iPhone's share sheet.
- Searches ask Open Library only.

It needs Xcode 26 (26.3 is the last that runs on macOS Sequoia). The first time,
on the Mac:

```
xcode-select --install
git clone https://github.com/CalebByrne1/Shelved.git
cd Shelved
npm ci
npm run ios
npx cap open ios
```

In Xcode, choose your team under **Signing & Capabilities**, pick an iPhone or a
simulator and press Run. Then commit the `Package.resolved` file Xcode makes
inside `ios/App/App.xcodeproj`: Xcode Cloud can't build without it.

After changing anything, run `npm run ios` and press Run again. Never edit
`www/` or `ios/App/App/public`, which are copies.

**The id**, `com.calebbyrne.shelfesteem`, can't change once a build has been
uploaded. Until then, change it in `capacitor.config.json` and in Xcode.

**Xcode Cloud** builds on Apple's computers, which is the way to upload from a
Mac that can't run Xcode 27 (the App Store requires the iOS 27 SDK from April
2027). Set it up in Xcode under **Integrate → Create Workflow**, and choose
Xcode 27 for its environment. `ios/App/ci_scripts/ci_post_clone.sh` gets the
project ready for it.

## What's new

After a big update, someone who already had the app sees a short **What's
new** sheet the first time they open it: a few plain lines on what's new and
where to find it, and a button that takes them there. Someone new doesn't see
it. **⋯ → What's new** shows it again any time.

To announce an update, add an entry to the top of `RELEASES` in
`js/news.js` with a new `id`, a title, up to five short items (an icon, a
title, one or two sentences) and, if you like, a button. Then bump `sw.js` as
for any change. Small fixes, security updates and tidying don't get an entry:
only things people will notice.

## Bringing in books you've already read

**⋯ → Import from Goodreads.** On Goodreads: My Books → Import and export →
Export library, then pick the CSV it gives you. Books on your *read* shelf
that have a date read come in, each on its year's shelf, with page counts,
ratings, format and ISBN. Audible, audio CD and MP3 editions come in as
audiobooks (Goodreads doesn't export their length, so add it when you like). A
book already on the shelf with the same finish
date is skipped, so importing the same file twice is harmless. Books on your
*want to read* shelf go on your TBR, oldest first, skipping any already on
it. Covers and spine colors are fetched in the background, two at a time.

## Files

```
index.html            markup only
style.css             all styling; the color tokens are at the top
js/util.js            dates, colors, text helpers
js/native.js          the App Store app's storage and share sheet; does
                      nothing on the web
js/store.js           the book records, localStorage, sorting, sizes, stats,
                      laying books out around decorations, each year's
                      bookcase, coins and what you own
js/rig.js             the joints that make the creatures move
js/decor.js           decorations, drawn as SVG: the original 52
js/decor-worlds.js    the first dragons, wizardry, faerie and legends
js/decor-dragons.js   sixteen more dragons
js/decor-rare.js      the rare, animated ones you can only earn
js/decor-enchanted.js the enchanted ones, the new pets and the baby dragon
js/react.js           what a decoration does when you tap it on the shelf
js/spectacle.js       the effects that cover the whole screen
js/themes.js          a theme's topper and the particles behind the books
js/rewards.js         the Reading Pass rules: XP, tiers, challenges, coins
js/pass.js            the Reading Pass screens, the shop, reveals, banners
js/news.js            What's new, and the list of releases
js/images.js          covers and spine photos in IndexedDB
js/palette.js         reading a spine's colors off a cover or photo
js/spineart.js        making a spine from a book's cover
js/lookup.js          Open Library and Apple Books search, and covers
js/spine.js           drawing a spine and fitting its type, and a book
                      standing cover-out
js/shelf.js           the bookcase: placing books and decorations on shelves
js/cropper.js         framing a spine photo
js/importer.js        Goodreads CSV, and backup files
js/ui.js              the sheet, toasts, the count, the year's stats (read,
                      listened, compare), settings
js/view-book.js       a book taken off the shelf
js/view-form.js       search and the add/edit form
js/tbr.js             your TBR: the list, adding to it, finishing a book
js/decorate.js        decorate mode: dragging, locking, the decoration
                      catalog and the shelf-style picker
js/app.js             event wiring and boot
manifest.webmanifest  makes it installable as a home-screen app
sw.js                 offline cache
icon.svg              app icon; apple-touch-icon.png is the iPhone's copy
fonts/                Fraunces and Oswald, and their licenses
package.json          npm scripts, and Capacitor for the App Store app; the
                      website needs nothing installed
capacitor.config.json the App Store app's name and id
scripts/build-www.mjs gathers the app's files for the App Store app
ios/                  its Xcode project
test/logic.mjs        the rules, run in Node with no browser
test/browser.mjs      serves the app and drives it in headless Chrome/Edge
test/harness.js       the in-page half of the browser tests
test/native.mjs       the App Store app's storage, tested without a Mac
test/fake-ios.js      the pretend iPhone it runs on
test/cdp.mjs          a small DevTools-protocol driver the browser test uses
test/iphone.mjs       the website and the App Store app on a simulated iPhone
.github/workflows/    runs all of it on every push
```

The scripts are plain `<script>` tags rather than ES modules, so the app also
runs when you double-click `index.html`. Each file attaches itself to a shared
`window.SV` namespace, and they must load in the order `index.html` lists
them.

## On a phone

- **Double-tap never zooms** (`touch-action: manipulation`), so taps are
  immediate.
- **Focusing a field never zooms.** Every input is at least 16px.
- **Pinch-zoom still works**, for anyone who needs the text bigger.
- Sheets close with a pull down on the grip, or with Done.
- Respects *Reduce Motion*: books land on the shelf and sheets open without
  animating, decorations hold still, and a tapped creature just says what it
  does.
- **Press and hold** a decoration to move it; a quick tap makes a creature
  react.

## Tests

```
npm test               both suites
npm run test:logic     just the rules: fast, needs only Node
npm run test:browser   the real app in headless Chrome or Edge
npm run test:iphone    on a simulated iPhone: needs a Mac with Xcode
```

Node 22 or newer is the only requirement. Run `npm ci` first to include the App
Store app's storage test, which is skipped without it. The browser tests are in
parts that run side by side; `node test/browser.mjs shelf` runs just one.

**test/logic.mjs** loads util, store, the decorations, themes, rewards,
spine art, palette, lookup and importer into a bare Node context and checks the
arithmetic: dates and years, surnames for sorting, shortening titles for a
spine, book sizes and how they pack into rows, laying books out around locked
decorations, the decorations and shelf styles and how they're saved,
audiobook sizes and the read/listened stats and comparison, the color sort,
pace against a goal, reading a spine color off a cover's pixels, finding the
part of a cover to make a spine from, Open Library
and Apple Books results and how they merge, the Goodreads and backup parsers,
and the Reading Pass: XP and tiers, every challenge's measure, what's handed
out and never twice, prizes you already own paying coins, buying, what's
locked until you own it, loading coins and collections from a save, the
What's new list, the TBR (adding, ordering, removing and undoing, no
duplicates, saving and loading, Goodreads want-to-read), cover-out sizes, and
the enchanted decorations and the tap reactions (every one belongs to a real
decoration, starts on its drawing and draws, and no two dragons share a name, a
drawing or a trick), and that every dragon and animal has joints that move.

**test/browser.mjs** serves the repository over http, so IndexedDB and storage
behave as they will once hosted, and drives the real screens in a headless
browser against a fake Open Library and Apple Books: searching and adding, spines
made from covers (for new books, imported ones and ones already there), the
spine designs and colors, editing, removing and undoing, switching years, sorting,
photographing and cropping a spine, the goal, backing up and restoring,
importing from Goodreads, erasing, changing a spine color more than once,
adding an audiobook and the read/listened/compare views, decorating (adding,
dragging, locking, nudging with the keyboard, removing and undoing, and books
flowing around a locked decoration), switching shelf styles again and
again, the Reading Pass (a finished book moving you up a tier and the
celebration, the pass, challenges and shop, buying a decoration and placing
it, a locked decoration showing how to get it, previewing a locked theme then
buying and using it), What's new (shown once to someone who had the app, never
to someone new, and again from settings), coins and collections surviving
a backup and erasing, the TBR (adding from search and by hand, its cover,
reordering, removing and undoing, and finishing a book onto the shelf),
standing a book cover-out, and tapping creatures (a dragon's fire filling the
screen, a rocket leaving the shelf, a cat's meow, press-and-hold to decorate,
trying one out on its page), creatures holding still when they're out of
sight, and things happening at a bad moment (a cover arriving while you edit that
book or drag a decoration, storage filling up, an iPhone dropping its connection
to the pictures). Any uncaught error in the page fails it.
It finds Chrome or Edge on its own; set `CHROME_PATH` to point it elsewhere.
With no browser available it skips rather than fails.

**test/iphone.mjs** needs a Mac with Xcode, and has three parts. `safari` is the
website: the same checks as `test/browser.mjs`, in the iPhone's own Safari, on a
simulated iPhone. `app` is the App Store app on one: that books and pictures are
really files on the phone; that they're still there after the app is closed,
updated, or stopped halfway through a save; and that a backup reaches the share
sheet. `store` is that the app builds for a real iPhone. It removes its iPhone
afterwards and leaves your own simulators alone. A simulator isn't a phone,
though: it can't show how fast a real one is, when it runs out of memory, or how
the app feels under a thumb.

All of them run on every push to GitHub (`.github/workflows/`), the iPhone ones
on GitHub's Macs, which are free for a public repository. Pictures of the screen
are on that run's page, under **Artifacts**. If one says "The job was not acquired
by Runner", GitHub had no Mac free: run it again.

## Running it locally

Double-click `index.html`. Everything works except offline mode, because
the service worker is skipped on `file://`. That only matters once it's hosted.

## Putting it on your phone

### GitHub Pages

Same as the workout app: it's all static files, Pages serves them free over
HTTPS (which offline mode requires), and the URL never changes.

```bash
git init
git add .
git commit -m "Shelf Esteem"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Source: Deploy from a branch → `main` /
`/ (root)` → Save.** A minute later it's live at
`https://<you>.github.io/<repo>/`.

The repo and URL are public, but your books aren't in the repo. They never
leave your phone.

### Install it to the home screen

Open the URL on your phone:

- **iPhone (Safari):** Share → Add to Home Screen
- **Android (Chrome):** ⋮ → Add to Home screen / Install app

It then opens full screen like an app, with its own icon, and works with no
signal. Searching for new books needs a connection. Your shelf doesn't.

**On iPhone, install it first, then add books.** A home-screen app gets its own
storage, separate from Safari's, so books added in a Safari tab won't show up in
the installed app. If you've already added some in Safari, save a backup there
and restore it in the installed app.

**The old name lives on inside.** Books, covers and backups are still filed
under `shelved` (`KEY` in `js/store.js`, `DB_NAME` in `js/images.js`, `app` in a
backup). Nobody sees it. Don't change these: the app would open on an empty shelf
and refuse older backups.

### After you deploy an update

`sw.js` caches the app so it works offline. When you change any file, bump
the version at the top of `sw.js`:

```js
var CACHE = "shelved-v2";   // was v1
```

Otherwise phones keep serving the old copy. Your books are untouched by this.
If the update is one people will notice, add a What's new entry too (above).

A phone gets a version whole or not at all: if it loses its signal partway, it
stays on the version it has and tries again next time.

An open copy of the app picks up the new version by itself: it downloads in
the background, and once it's ready the app reloads into it. It waits for a
quiet moment so nothing is lost: no sheet or reward open, nothing being typed, no undo
on offer, not decorating, and a few seconds without a touch. It comes back on
the same year's shelf, scrolled to the same place, and What's new shows if
there's an entry. A home-screen app also checks for a new version when it's
brought back to the front (at most every ten minutes), not only at launch.

## Keeping your data

Your books are in `localStorage` and the covers and spine photos in
IndexedDB, both on the phone only.

- **Persistent storage.** On launch the app asks the browser not to clear its
  data to free up space. **⋯** tells you whether that was granted. An app on
  the home screen is the likeliest to get a yes.
- **Backups.** **⋯ → Save a backup…** opens the share sheet with one file
  holding every book, cover and spine photo, and your TBR. Save it to Files or iCloud Drive, or
  email it to yourself. **Restore from a backup** brings it all back on any
  device, with an Undo in case you picked the wrong file. A backup is the only
  copy that survives losing the phone or deleting the app, so make one now and
  then, especially after photographing spines.
