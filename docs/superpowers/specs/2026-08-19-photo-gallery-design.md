# Photo gallery — design

**Date:** 2026-08-19
**Status:** approved, ready for implementation planning

## Purpose

Pavlo shoots photographs as an amateur. He wants a page on this blog that holds
all of his work — a self-owned fallback for Instagram. Visitors browse a grid,
click any photo to see it large with its caption, and narrow the grid by tag.

Success means: adding a photo is editing one file and dropping a JPEG next to
it; the page loads fast on a phone; and a filtered view or a single photo can be
shared as a link.

## Constraints

- Static Eleventy 3 site, no server. Everything resolves at build time or in the
  browser.
- Bilingual: Ukrainian at the site root, English under `/en/`, paired through
  `translationKey`. See the existing `about` and `contact` pages.
- Dark-only design driven by the brandbook tokens already in
  `src/assets/css/style.css`.
- The site ships almost no client-side JavaScript today (one copy-code button).
  New JavaScript must be dependency-free and must degrade to something usable
  when it does not run.
- No third-party services, trackers, or cookies.

## Decisions

| Question | Decision |
| --- | --- |
| Where photos live | Originals committed to the repo, derivatives generated at build time by `@11ty/eleventy-img` |
| Metadata format | One hand-edited module listing every photo |
| Translation depth | Title and description per language; tags are shared slugs with per-language labels |
| Filtering | Client-side, single-select, reflected in the URL hash |
| Full view | Native `<dialog>` with caption, EXIF, tags, prev/next, deep link |
| Grid | CSS multi-column masonry preserving natural aspect ratios |

## Architecture

Three units, each independently understandable:

1. **Content** (`src/photos/`) — originals plus `gallery.js`, the hand-edited
   list. Knows nothing about Eleventy or HTML.
2. **Loader** (`src/_data/photos.js`) — reads the content, validates it,
   generates image derivatives, exports a render-ready structure. The only unit
   that touches `@11ty/eleventy-img`.
3. **Presentation** (templates, the gallery section of `style.css`, and
   `gallery.js`) — renders the structure and handles interaction. Reads only
   what the loader exported.

### 1. Content

```
src/photos/
  README.md                  how to add a photo
  gallery.js                 the list
  kyiv-rooftops.jpg          originals, any size
  ...
```

`src/photos/gallery.js`:

```js
module.exports = {
  // Tag slugs are language-neutral; labels are per language.
  tags: {
    street:   { uk: "Вулиця",  en: "Street" },
    portrait: { uk: "Портрет", en: "Portrait" },
    film:     { uk: "Плівка",  en: "Film" },
  },

  photos: [
    {
      file: "kyiv-rooftops.jpg",
      slug: "kyiv-rooftops",
      date: "2026-07-14",
      tags: ["street", "film"],
      uk: { title: "Дахи Києва", description: "Пізнє світло з Подолу." },
      en: { title: "Kyiv rooftops", description: "Late light over Podil." },
      exif: {
        camera: "Fujifilm X-T4",
        lens: "35mm",
        aperture: "f/2",
        shutter: "1/250",
        iso: 400,
      },
    },
  ],
};
```

Field rules:

- `file` — required, relative to `src/photos/`.
- `slug` — required, unique, URL-safe ASCII. It is the share link, so it must
  not change once published.
- `tags` — required, at least one, every entry a key of `tags`.
- `uk.title` and `en.title` — required. `description` is optional in either
  language.
- `date` — optional ISO date. Photos sort by date descending; undated photos
  sort last, keeping their order in the file.
- `exif` — optional; any subset of `camera`, `lens`, `focal`, `aperture`,
  `shutter`, `iso`. Typed by hand, never read from the file's metadata.

The file lives outside `src/_data/` deliberately: it is content, not build
logic, and the name `gallery.js` avoids colliding with Eleventy's directory
data-file convention (`photos.js` inside `src/photos/` would be read as
directory data).

### 2. Loader

`src/_data/photos.js` is an async data file exporting:

```js
{
  items: [
    {
      slug, date, tags,
      uk: { title, description },
      en: { title, description },
      exif,                          // null when absent
      thumb: { srcset: {...}, sizes, width, height, fallback },
      full:  { url, width, height },
      aspect,                        // width / height, for the grid
    },
  ],
  tags: [ { slug, count, uk, en } ], // sorted by count desc, then slug
}
```

Derivatives, written to `dist/img/photos/` and served from `/img/photos/`:

- **thumb** — widths 400, 800, 1200 in AVIF, WebP and JPEG.
- **full** — widths 1600, 2400 in AVIF, WebP and JPEG.

A photo narrower than a requested width is not upscaled; `eleventy-img` keeps
the original width instead. Derivatives are content-hashed and cached, so a
rebuild only processes new or changed originals.

Validation runs before any image work and throws with the offending slug or
filename named. It rejects: a missing or unreadable `file`, a missing or
duplicate `slug`, an empty `tags` array, a tag absent from the vocabulary, a
missing title in either language, and a malformed `date`. Failing the build is
deliberate — a silently broken tile is worse than a red build.

An empty `photos` array is valid and renders the empty state.

### 3. Pages

| | Ukrainian                                                                                     | English |
| --- |-----------------------------------------------------------------------------------------------| --- |
| URL | `/photos/`                                                                                    | `/en/photos/` |
| Template | `src/uk/photos.njk`                                                                           | `src/en/photos.njk` |
| Front matter | `navKey: photos`, `translationKey: photos`, `layout: layouts/page.njk`, `pageScript: gallery` | same |

Both templates are thin shells around `src/_includes/partials/gallery.njk`,
which renders the filter bar, the grid, and the dialog skeleton from
`photos` and `lang`. Sharing the partial keeps the two languages from drifting.

`src/_includes/partials/header.njk` gains a `Фото` / `Photos` link after the
blog link. `src/_data/i18n.js` gains, per language: `nav.photos`, `allPhotos`,
`filterBy`, `noPhotos`, `close`, `prevPhoto`, `nextPhoto`, and `photoPosition`
(a `"{n} / {total}"` pattern for the dialog's screen-reader announcement).

### 4. Grid and filter

The grid is a CSS multi-column layout — one column below 40rem, two below
64rem, three above — with `break-inside: avoid` on tiles, so photos keep their
true aspect ratio and portraits and panoramas both sit correctly. Reading order
runs down each column, which is the accepted trade of this technique and is
acceptable for a gallery.

Each tile is an `<a href="{{ full.url }}">` wrapping a `<picture>` carrying
explicit `width` and `height`, `loading="lazy"` (eager for the first three),
`decoding="async"`, and `alt` from the current language's title. The link
target matters: with JavaScript off, clicking a photo opens the full-size image
directly.

The filter bar lists every tag with its count plus an "Усі" / "All" reset.
Selection is single-tag: clicking a chip filters, clicking the active chip or
the reset clears. Filtering toggles a `hidden` attribute on non-matching tiles —
no reflow of the DOM order — and writes `#tag=<slug>` with `replaceState`, so a
refresh or a shared link restores the view without stacking history entries.

An inline script in `base.njk` sets a `js` class on `<html>`. The filter bar is
displayed only under that class, so a JavaScript-free visitor sees the full
grid and no controls that cannot work.

### 5. Full view

A native `<dialog>` opened with `showModal()`, which supplies the focus trap,
inertness of the page behind, and Esc handling that would otherwise be hand-written.
It contains: the large `<picture>`, the title, the description, an EXIF line
assembled from the present fields (`Fujifilm X-T4 · 35mm · f/2 · 1/250 · ISO 400`),
the photo's tag chips, a close button, and prev/next buttons.

- Prev/next, and the ← / → keys, walk the currently filtered set and wrap at
  the ends.
- A tag chip inside the dialog closes it and applies that filter.
- Opening a photo calls `pushState` with `#photo=<slug>` (plus `&tag=<slug>`
  when a filter is active), so Back closes the dialog and a pasted link opens
  onto that photo. A `popstate` listener keeps dialog state and URL in sync.
- Clicking the backdrop closes it.
- `prefers-reduced-motion` suppresses the fade.

`src/assets/js/gallery.js` holds all of this — roughly 150 lines, no
dependencies. `base.njk` loads it with `defer` only when the page sets
`pageScript: gallery` in its front matter, so no other page pays for it; the
inline `js`-class script, by contrast, runs on every page and is harmless
there. It reads its data
from a `<script type="application/json">` block the partial emits, so the
script never parses the DOM to recover what the build already knew.

### 6. Styling

New rules append to `src/assets/css/style.css` under a `gallery` section header,
reusing the existing tokens (`--surface`, `--rule`, `--yellow`, `--ink-dim`).
Chips reuse the visual language of the existing post tags. No new fonts, no new
colours.

## Testing

The repo has no test setup. This adds only Node's built-in runner — no new
dependency — with `"test": "node --test"` in `package.json`, covering the pure
logic in the loader, which is where a silent mistake is most likely:

- valid input produces the expected `items` order (date descending, undated last)
- tag aggregation counts correctly and sorts by count then slug
- each validation rule throws, and the message names the offending photo
- an empty photo list yields empty `items` and empty `tags`

To keep this testable without touching the filesystem or generating images, the
pure parts — validation, ordering, tag aggregation — live in a separate module
(`src/photos/lib/prepare.js`) that takes the raw list and returns normalised
data. `src/_data/photos.js` composes that module with the image generation.

Everything visual is verified by building and viewing both pages: grid at three
breakpoints, filter round-trip, dialog open/close/prev/next, keyboard-only
navigation, a shared `#photo=` link, and the page with JavaScript disabled.

## Sample content

Four to six sample photographs ship with the feature, named `sample-*.jpg`, so
the page is real and browsable on the first build. The README in `src/photos/`
explains how to add a photo and states that the samples are meant to be deleted.

## Out of scope

Deliberately excluded to keep the first version small: multi-tag selection,
search, albums or series, pagination or infinite scroll, EXIF read automatically
from files, per-photo pages, downloads, licensing notices, and any social or
comment integration.
