# Shelved

Every book you finish in a year, standing spine-out on a wooden bookshelf, with
a running count at the top. Built for a phone and installed to the home screen
like an app. Everything lives in the browser on your device and works offline.
There is no server and there are no dependencies, only files a browser opens.
Book details and covers come from [Open Library](https://openlibrary.org)
and Apple Books, neither of which needs an account or key.

## Adding a book

**Add a book** → type a title, an author or an ISBN → tap the result. The
form opens with the title, author, page count and cover filled in, and a live
preview of the spine beside the cover. Set the day you finished it (it decides
which year's shelf the book goes on), the format, a rating and any notes, then
**Put it on the shelf**.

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

Shelves of actual spines are the whole point. No public catalogue has spine
images, though. Open Library, Google Books and the rest only have front
covers. So each book gets one of two kinds of spine.

**The real one, photographed.** On a book's card, **Photograph the real
spine** opens the camera. Stand the book up, take the picture, and a cropper
opens: **Turn** rotates by a quarter, **Straighten** levels a crooked shot, and
you drag the frame to fit just the spine. **Use spine** puts it on the shelf. The
photo's shape sets the book's width on the shelf, and its color is kept for
sorting. **Use the drawn spine** goes back to the drawn spine.

**A drawn one, until then.** It's colored from the book's own cover. The cover's
left edge is where it wraps round onto the spine, so that strip's color is used
when one color has most of it. Otherwise the cover's most common color is used.
The accent (bands, ornaments, the author) is the commonest color that is clearly
different. The title and author are set to fit the spine, in two lines when the
book is thick enough. In the form you can override the color with
one of twelve cloth colors and pick one of five designs: Classic, Bold, Foil,
Split and Minimal.

**Size.** Height comes from the format (hardcover, paperback, pocket) and
thickness from the page count, at real proportions. A 900-page hardcover is a
brick and a 150-page paperback is a sliver. A book with no page count is drawn as 320 pages.

## The shelf

- **‹ 2026 ›** at the top switches years. Each year has its own shelf, count and goal.
- **Arrange** orders the books by date finished, color (a rainbow, with blacks,
  greys and creams at the end), author surname, or height.
- The dashed slot at the end of the last row is a shortcut to Add a book.
- Below the shelf: a goal meter (one mark per book, filled as you read
  them, with whether you're ahead or behind pace), a month-by-month chart of
  little book stacks (tap a month to list its books), and tiles for pages read,
  the longest book, the busiest month and your ratings.

The goal is set in **⋯ → Reading goal**. Clear it to have none.

## Bringing in books you've already read

**⋯ → Import from Goodreads.** On Goodreads: My Books → Import and export →
Export library, then pick the CSV it gives you. Books on your *read* shelf
that have a date read come in, each on its year's shelf, with page counts,
ratings, format and ISBN. A book already on the shelf with the same finish
date is skipped, so importing the same file twice is harmless. Covers and
spine colors are fetched in the background, two at a time.

## Files

```
index.html            markup only
style.css             all styling; the color tokens are at the top
js/util.js            dates, colors, text helpers
js/store.js           the book records, localStorage, sorting, sizes, stats
js/images.js          covers and spine photos in IndexedDB
js/palette.js         reading a spine's colors off a cover or photo
js/lookup.js          Open Library and Apple Books search, and covers
js/spine.js           drawing a spine and fitting its type
js/shelf.js           the bookcase: packing books into rows
js/cropper.js         framing a spine photo
js/importer.js        Goodreads CSV, and backup files
js/ui.js              the sheet, toasts, the count, the year's stats, settings
js/view-book.js       a book taken off the shelf
js/view-form.js       search and the add/edit form
js/app.js             event wiring and boot
manifest.webmanifest  makes it installable as a home-screen app
sw.js                 offline cache
icon.svg              app icon; apple-touch-icon.png is the iPhone's copy
package.json          npm scripts only; there are no dependencies
test/logic.mjs        the rules, run in Node with no browser
test/browser.mjs      serves the app and drives it in headless Chrome/Edge
test/harness.js       the in-page half of the browser tests
test/cdp.mjs          a small DevTools-protocol driver the browser test uses
.github/workflows/    runs both suites on every push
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
  animating.

## Tests

```
npm test               both suites
npm run test:logic     just the rules: fast, needs only Node
npm run test:browser   the real app in headless Chrome or Edge
```

There is nothing to install. Node 22 or newer is the only requirement.

**test/logic.mjs** loads util, store, palette, lookup and importer into a bare
Node context and checks the arithmetic: dates and years, surnames for sorting,
shortening titles for a spine, book sizes and how they pack into rows, the
color sort, pace against a goal, reading a spine color off a cover's pixels,
Open Library and Apple Books results and how they merge, and the Goodreads
and backup parsers.

**test/browser.mjs** serves the repository over http, so IndexedDB and storage
behave as they will once hosted, and drives the real screens in a headless
browser against a fake Open Library and Apple Books: searching and adding, the spine designs
and colors, editing, removing and undoing, switching years, sorting,
photographing and cropping a spine, the goal, backing up and restoring,
importing from Goodreads, and erasing. Any uncaught error in the page fails it.
It finds Chrome or Edge on its own; set `CHROME_PATH` to point it elsewhere.
With no browser available it skips rather than fails.

Both run on every push to GitHub (`.github/workflows/test.yml`).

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
git commit -m "Shelved"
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

### After you deploy an update

`sw.js` caches the app so it works offline. When you change any file, bump
the version at the top of `sw.js`:

```js
var CACHE = "shelved-v2";   // was v1
```

Otherwise phones keep serving the old copy. Your books are untouched by this.

## Keeping your data

Your books are in `localStorage` and the covers and spine photos in
IndexedDB, both on the phone only.

- **Persistent storage.** On launch the app asks the browser not to clear its
  data to free up space. **⋯** tells you whether that was granted. An app on
  the home screen is the likeliest to get a yes.
- **Backups.** **⋯ → Save a backup…** opens the share sheet with one file
  holding every book, cover and spine photo. Save it to Files or iCloud Drive, or
  email it to yourself. **Restore from a backup** brings it all back on any
  device, with an Undo in case you picked the wrong file. A backup is the only
  copy that survives losing the phone or deleting the app, so make one now and
  then, especially after photographing spines.
