# Photo Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a bilingual photo gallery page where every photo opens in a full view with its caption, EXIF and tags, and the grid can be filtered by tag.

**Architecture:** Content (originals plus a hand-edited `gallery.js`) lives in `src/photos/`. An async Eleventy data file, `src/_data/photos.js`, validates that content, runs `@11ty/eleventy-img` over each original, and exports render-ready items. Two thin language pages share one Nunjucks partial; one dependency-free browser script handles filtering and the `<dialog>` lightbox.

**Tech Stack:** Eleventy 3 (CommonJS config), Nunjucks, `@11ty/eleventy-img` 7 (ESM-only, loaded via dynamic `import()`), Node's built-in `node:test` runner, plain CSS and vanilla JS.

**Spec:** `docs/superpowers/specs/2026-08-19-photo-gallery-design.md`

## Global Constraints

- Node 24 and pnpm through corepack. Every command in this plan must be run
  with `export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"` first, and
  pnpm invoked as `corepack pnpm`. The bare `pnpm` on PATH is a broken v18
  corepack shim.
- The repo is CommonJS (`module.exports` / `require`). `@11ty/eleventy-img` 7 is
  ESM-only; load it with `await import("@11ty/eleventy-img")` inside async code.
  Do not convert existing files to ESM.
- Ukrainian is the primary language at the site root; English lives under `/en/`.
  Paired pages share a `translationKey`.
- The design is dark-only. Reuse the existing CSS custom properties
  (`--black`, `--white`, `--yellow`, `--ink`, `--ink-dim`, `--ink-faint`,
  `--rule`, `--surface`, `--radius`, `--wrap`, `--gap`). Add no new colours,
  fonts, or files to `src/assets/css/`.
- No third-party runtime dependencies in the browser. `@11ty/eleventy-img` is
  the only new package.
- No trackers, no cookies, no external requests.
- Photo derivatives are written to `dist/img/photos/` and served from
  `/img/photos/`. Originals in `src/photos/` are never copied to `dist`.
- Tag slugs are language-neutral (`street`, `portrait`); labels are per-language.
- Filtering is single-select. Multi-tag, search, albums, pagination, per-photo
  pages and automatic EXIF extraction are explicitly out of scope.

## File Structure

**Created:**

| File | Responsibility |
| --- | --- |
| `src/photos/gallery.js` | The hand-edited tag vocabulary and photo list. Content only — no logic. |
| `src/photos/README.md` | How to add a photo; states that `sample-*.jpg` are throwaway. |
| `src/photos/sample-*.jpg` | Four generated sample photographs so the page is browsable on day one. |
| `src/photos/lib/prepare.js` | Pure: validates `gallery.js`, normalises entries, orders them, aggregates tag counts. No I/O. |
| `src/photos/lib/picture.js` | Pure: turns an `eleventy-img` metadata object into `<picture>` data. No I/O. |
| `src/_data/photos.js` | Async data file: composes the two pure modules with image generation. The only file that touches `eleventy-img`. |
| `src/uk/photos.njk` | Ukrainian page shell, permalink `/photos/`. |
| `src/en/photos.njk` | English page shell, permalink `/en/photos/`. |
| `src/_includes/partials/gallery.njk` | Filter bar, grid, lightbox skeleton, JSON data block. Shared by both pages. |
| `src/assets/js/gallery.js` | Browser: filtering, lightbox, keyboard, URL state. |
| `test/prepare.test.js` | Tests for `prepare.js`. |
| `test/picture.test.js` | Tests for `picture.js`. |

**Modified:**

| File | Change |
| --- | --- |
| `package.json` | Add `@11ty/eleventy-img` dependency and a `test` script. |
| `eleventy.config.js` | Add the `galleryJson` filter and a watch target for `src/photos/`. |
| `src/_data/i18n.js` | Add gallery UI strings to both languages. |
| `src/_includes/partials/header.njk` | Add the Фото / Photos nav link. |
| `src/_includes/layouts/base.njk` | Add the `js`-class inline script and the conditional gallery script tag. |
| `src/assets/css/style.css` | Append the gallery section. |

---
### Task 1: Content validation and ordering (`prepare.js`)

**Files:**
- Create: `src/photos/lib/prepare.js`
- Create: `test/prepare.test.js`
- Modify: `package.json` (add the `test` script and the `@11ty/eleventy-img` dependency)

**Interfaces:**
- Consumes: nothing.
- Produces: `require("../photos/lib/prepare.js")` exporting
  `prepareGallery(source) -> { items, tags }` where
  `source = { tags: { [slug]: { uk, en } }, photos: [...] }`,
  `items = [{ file, slug, date, tags, exif, uk: { title, description }, en: { title, description } }]`
  (`date` is `"YYYY-MM-DD"` or `null`, `exif` is an object or `null`), and
  `tags = [{ slug, count, uk, en }]`. Every validation failure throws an `Error`
  whose message starts with `gallery.js: `.

- [ ] **Step 1: Add the dependency and the test script**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
corepack pnpm add @11ty/eleventy-img
```

Then add the script to `package.json` (keep the existing scripts):

```json
  "scripts": {
    "start": "eleventy --serve",
    "build": "eleventy",
    "clean": "rm -rf dist",
    "test": "node --test test/"
  },
```

- [ ] **Step 2: Write the failing tests**

Create `test/prepare.test.js`:

```js
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { prepareGallery } = require("../src/photos/lib/prepare.js");

const TAGS = {
  street: { uk: "Вулиця", en: "Street" },
  portrait: { uk: "Портрет", en: "Portrait" },
  film: { uk: "Плівка", en: "Film" },
};

// A minimal valid photo; spread over it to vary one field at a time.
function photo(overrides = {}) {
  return {
    file: "one.jpg",
    slug: "one",
    tags: ["street"],
    uk: { title: "Один" },
    en: { title: "One" },
    ...overrides,
  };
}

test("orders photos by date descending, undated last in file order", () => {
  const { items } = prepareGallery({
    tags: TAGS,
    photos: [
      photo({ slug: "older", file: "a.jpg", date: "2026-01-02" }),
      photo({ slug: "undated-first", file: "b.jpg" }),
      photo({ slug: "newer", file: "c.jpg", date: "2026-07-14" }),
      photo({ slug: "undated-second", file: "d.jpg" }),
    ],
  });

  assert.deepEqual(
    items.map((item) => item.slug),
    ["newer", "older", "undated-first", "undated-second"]
  );
});

test("normalises optional fields", () => {
  const { items } = prepareGallery({
    tags: TAGS,
    photos: [photo({ exif: { camera: "X-T4" } }), photo({ slug: "two", file: "two.jpg" })],
  });

  assert.equal(items[0].date, null);
  assert.deepEqual(items[0].exif, { camera: "X-T4" });
  assert.equal(items[0].uk.description, "");
  assert.equal(items[1].exif, null);
});

test("counts tags and sorts by count then slug", () => {
  const { tags } = prepareGallery({
    tags: TAGS,
    photos: [
      photo({ slug: "a", file: "a.jpg", tags: ["street", "film"] }),
      photo({ slug: "b", file: "b.jpg", tags: ["street", "portrait"] }),
      photo({ slug: "c", file: "c.jpg", tags: ["street"] }),
    ],
  });

  assert.deepEqual(tags, [
    { slug: "street", count: 3, uk: "Вулиця", en: "Street" },
    { slug: "film", count: 1, uk: "Плівка", en: "Film" },
    { slug: "portrait", count: 1, uk: "Портрет", en: "Portrait" },
  ]);
});

test("an empty gallery is valid", () => {
  const { items, tags } = prepareGallery({ tags: TAGS, photos: [] });
  assert.deepEqual(items, []);
  assert.deepEqual(tags, []);
});

test("rejects a photo without a file", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo({ file: undefined })] }),
    /gallery\.js: photo #1 is missing "file"/
  );
});

test("rejects a bad slug", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo({ slug: "Kyiv Rooftops" })] }),
    /gallery\.js: photo "one\.jpg" needs a slug/
  );
});

test("rejects duplicate slugs", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo(), photo({ file: "two.jpg" })] }),
    /gallery\.js: duplicate slug "one"/
  );
});

test("rejects a photo with no tags", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo({ tags: [] })] }),
    /gallery\.js: photo "one" needs at least one tag/
  );
});

test("rejects an unknown tag and names it", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo({ tags: ["sunset"] })] }),
    /gallery\.js: photo "one" uses unknown tag "sunset"/
  );
});

test("rejects a missing title in either language", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo({ en: {} })] }),
    /gallery\.js: photo "one" is missing the en title/
  );
});

test("rejects a malformed date", () => {
  assert.throws(
    () => prepareGallery({ tags: TAGS, photos: [photo({ date: "14.07.2026" })] }),
    /gallery\.js: photo "one" has an invalid date "14\.07\.2026"/
  );
});

test("rejects a tag missing a label", () => {
  assert.throws(
    () => prepareGallery({ tags: { street: { uk: "Вулиця" } }, photos: [] }),
    /gallery\.js: tag "street" needs both uk and en labels/
  );
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH" && corepack pnpm test`
Expected: FAIL — `Cannot find module '../src/photos/lib/prepare.js'`

- [ ] **Step 4: Write the implementation**

Create `src/photos/lib/prepare.js`:

```js
"use strict";

/**
 * Pure validation and normalisation for `src/photos/gallery.js`.
 * No filesystem access lives here — see `src/_data/photos.js` for that.
 */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LANGS = ["uk", "en"];

function fail(message) {
  throw new Error(`gallery.js: ${message}`);
}

function prepareVocabulary(tags) {
  if (!tags || typeof tags !== "object") fail('the "tags" map is missing');

  for (const [slug, labels] of Object.entries(tags)) {
    if (!SLUG_PATTERN.test(slug)) {
      fail(`tag slug "${slug}" must be lowercase letters, digits and dashes`);
    }
    for (const lang of LANGS) {
      if (!labels || !labels[lang]) fail(`tag "${slug}" needs both uk and en labels`);
    }
  }

  return tags;
}

function prepareItem(photo, index, vocabulary, seenSlugs) {
  if (!photo || typeof photo !== "object") fail(`photo #${index + 1} is not an object`);
  if (!photo.file) fail(`photo #${index + 1} is missing "file"`);

  const slug = photo.slug;
  if (!slug || !SLUG_PATTERN.test(slug)) {
    fail(`photo "${photo.file}" needs a slug of lowercase letters, digits and dashes`);
  }
  if (seenSlugs.has(slug)) fail(`duplicate slug "${slug}"`);
  seenSlugs.add(slug);

  const tags = photo.tags;
  if (!Array.isArray(tags) || tags.length === 0) fail(`photo "${slug}" needs at least one tag`);
  for (const tag of tags) {
    if (!(tag in vocabulary)) {
      fail(`photo "${slug}" uses unknown tag "${tag}" (add it to the tags map)`);
    }
  }

  const text = {};
  for (const lang of LANGS) {
    const entry = photo[lang] || {};
    if (!entry.title) fail(`photo "${slug}" is missing the ${lang} title`);
    text[lang] = { title: entry.title, description: entry.description || "" };
  }

  let date = null;
  if (photo.date !== undefined && photo.date !== null && photo.date !== "") {
    date = String(photo.date);
    if (!DATE_PATTERN.test(date) || Number.isNaN(Date.parse(date))) {
      fail(`photo "${slug}" has an invalid date "${photo.date}" (expected YYYY-MM-DD)`);
    }
  }

  return {
    file: photo.file,
    slug,
    date,
    tags: [...tags],
    exif: photo.exif || null,
    ...text,
  };
}

// Newest first; undated photos keep their order in the file and sit last.
function sortItems(items) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const left = a.item.date;
      const right = b.item.date;
      if (left && right && left !== right) return right.localeCompare(left);
      if (left && !right) return -1;
      if (!left && right) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

function collectTags(items, vocabulary) {
  const counts = new Map();
  for (const item of items) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  }

  return [...counts.entries()]
    .map(([slug, count]) => ({ slug, count, uk: vocabulary[slug].uk, en: vocabulary[slug].en }))
    .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));
}

function prepareGallery(source) {
  if (!source || typeof source !== "object") fail("the file must export an object");

  const vocabulary = prepareVocabulary(source.tags);
  const photos = source.photos || [];
  if (!Array.isArray(photos)) fail('"photos" must be an array');

  const seenSlugs = new Set();
  const items = sortItems(
    photos.map((photo, index) => prepareItem(photo, index, vocabulary, seenSlugs))
  );

  return { items, tags: collectTags(items, vocabulary) };
}

module.exports = { prepareGallery };
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH" && corepack pnpm test`
Expected: PASS — 12 tests, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml src/photos/lib/prepare.js test/prepare.test.js
git commit -m "Add gallery content validation and ordering"
```

---
### Task 2: Picture data shape (`picture.js`)

**Files:**
- Create: `src/photos/lib/picture.js`
- Create: `test/picture.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `require("../photos/lib/picture.js")` exporting
  `toPicture(metadata, sizes) -> { sizes, sources: [{ type, srcset }], img: { url, srcset, width, height } }`.
  `metadata` is what `eleventy-img` returns: an object keyed by format, each
  value an array of `{ format, width, height, url, sourceType, outputPath }`.
  `sources` excludes the fallback format and is ordered AVIF, WebP, PNG, JPEG.
  `img` describes the largest fallback entry. Templates and the browser script
  both render from this shape.

- [ ] **Step 1: Write the failing tests**

Create `test/picture.test.js`:

```js
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { toPicture } = require("../src/photos/lib/picture.js");

// Shaped like a real @11ty/eleventy-img return value, trimmed to what we read.
const METADATA = {
  jpeg: [
    { format: "jpeg", width: 400, height: 300, url: "/img/photos/a-400.jpeg", sourceType: "image/jpeg" },
    { format: "jpeg", width: 800, height: 600, url: "/img/photos/a-800.jpeg", sourceType: "image/jpeg" },
  ],
  webp: [
    { format: "webp", width: 400, height: 300, url: "/img/photos/a-400.webp", sourceType: "image/webp" },
    { format: "webp", width: 800, height: 600, url: "/img/photos/a-800.webp", sourceType: "image/webp" },
  ],
  avif: [
    { format: "avif", width: 400, height: 300, url: "/img/photos/a-400.avif", sourceType: "image/avif" },
    { format: "avif", width: 800, height: 600, url: "/img/photos/a-800.avif", sourceType: "image/avif" },
  ],
};

test("puts modern formats in sources, ordered avif then webp", () => {
  const picture = toPicture(METADATA, "50vw");

  assert.deepEqual(
    picture.sources.map((source) => source.type),
    ["image/avif", "image/webp"]
  );
  assert.equal(
    picture.sources[0].srcset,
    "/img/photos/a-400.avif 400w, /img/photos/a-800.avif 800w"
  );
});

test("uses the largest jpeg as the fallback img and carries its dimensions", () => {
  const picture = toPicture(METADATA, "50vw");

  assert.equal(picture.img.url, "/img/photos/a-800.jpeg");
  assert.equal(picture.img.width, 800);
  assert.equal(picture.img.height, 600);
  assert.equal(
    picture.img.srcset,
    "/img/photos/a-400.jpeg 400w, /img/photos/a-800.jpeg 800w"
  );
  assert.equal(picture.sizes, "50vw");
});

test("falls back to the only available format when there is no jpeg", () => {
  const picture = toPicture({ webp: METADATA.webp }, "100vw");

  assert.deepEqual(picture.sources, []);
  assert.equal(picture.img.url, "/img/photos/a-800.webp");
});

test("throws when nothing was generated", () => {
  assert.throws(() => toPicture({}, "100vw"), /no generated formats/);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH" && corepack pnpm test`
Expected: FAIL — `Cannot find module '../src/photos/lib/picture.js'`

- [ ] **Step 3: Write the implementation**

Create `src/photos/lib/picture.js`:

```js
"use strict";

/**
 * Turns an @11ty/eleventy-img metadata object into the flat shape our
 * templates and browser script render. Pure — takes metadata, returns data.
 */

// Best first: the browser picks the first <source> it understands.
const SOURCE_ORDER = ["avif", "webp", "png", "jpeg"];
// Most compatible first: the <img> fallback everyone can read.
const FALLBACK_ORDER = ["jpeg", "png", "webp", "avif"];

function rank(format) {
  const index = SOURCE_ORDER.indexOf(format);
  return index === -1 ? SOURCE_ORDER.length : index;
}

function srcsetOf(entries) {
  return entries.map((entry) => `${entry.url} ${entry.width}w`).join(", ");
}

function toPicture(metadata, sizes) {
  const formats = Object.keys(metadata).filter(
    (format) => Array.isArray(metadata[format]) && metadata[format].length > 0
  );
  if (formats.length === 0) throw new Error("toPicture: metadata has no generated formats");

  const fallback =
    FALLBACK_ORDER.find((format) => formats.includes(format)) || formats[formats.length - 1];

  const sources = formats
    .filter((format) => format !== fallback)
    .sort((a, b) => rank(a) - rank(b))
    .map((format) => ({
      type: metadata[format][0].sourceType,
      srcset: srcsetOf(metadata[format]),
    }));

  const entries = [...metadata[fallback]].sort((a, b) => a.width - b.width);
  const largest = entries[entries.length - 1];

  return {
    sizes,
    sources,
    img: {
      url: largest.url,
      srcset: srcsetOf(entries),
      width: largest.width,
      height: largest.height,
    },
  };
}

module.exports = { toPicture };
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH" && corepack pnpm test`
Expected: PASS — 16 tests total, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/photos/lib/picture.js test/picture.test.js
git commit -m "Add picture data shape for generated images"
```

---
### Task 3: Content, sample photos, and the image-generating data file

**Files:**
- Create: `src/photos/sample-rooftops.jpg`, `sample-window.jpg`, `sample-yard.jpg`, `sample-river.jpg`
- Create: `src/photos/gallery.js`
- Create: `src/photos/README.md`
- Create: `src/_data/photos.js`
- Modify: `eleventy.config.js` (add a watch target)

**Interfaces:**
- Consumes: `prepareGallery` from Task 1, `toPicture` from Task 2.
- Produces: the `photos` global data object available in every template:
  `{ items: [{ slug, date, tags, exif, uk: { title, description }, en: { title, description }, thumb, full, aspect }], tags: [{ slug, count, uk, en }] }`
  where `thumb` and `full` are `toPicture` results. Task 4 renders from this.

- [ ] **Step 1: Generate the sample photographs**

These stand in until real photographs land. Abstract gradients, four different
aspect ratios, generated with the `sharp` that ships inside `@11ty/eleventy-img`
(pnpm does not hoist it, hence `createRequire`).

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
mkdir -p src/photos
cat > /tmp/make-samples.js <<'EOF'
const { createRequire } = require("node:module");
const sharp = createRequire(require.resolve("@11ty/eleventy-img"))("sharp");

const SAMPLES = [
  { name: "sample-rooftops", width: 2400, height: 1600, from: "#1d1d19", to: "#fff338" },
  { name: "sample-window", width: 1600, height: 2400, from: "#0b0b0b", to: "#7c7a4a" },
  { name: "sample-yard", width: 2000, height: 2000, from: "#26261f", to: "#c9c4a0" },
  { name: "sample-river", width: 2400, height: 1000, from: "#101014", to: "#5a6a72" },
];

function svg({ width, height, from, to }) {
  const r = Math.min(width, height) * 0.18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/><stop offset="100%" stop-color="${to}"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${width * 0.68}" cy="${height * 0.34}" r="${r}" fill="#0b0b0b" opacity="0.45"/>
    <rect x="0" y="${height * 0.74}" width="100%" height="${height * 0.26}" fill="#0b0b0b" opacity="0.5"/>
  </svg>`;
}

(async () => {
  for (const sample of SAMPLES) {
    await sharp(Buffer.from(svg(sample)))
      .jpeg({ quality: 88 })
      .toFile(`src/photos/${sample.name}.jpg`);
    console.log(`wrote src/photos/${sample.name}.jpg`);
  }
})();
EOF
node /tmp/make-samples.js && rm /tmp/make-samples.js && ls -la src/photos/
```

Expected: four `.jpg` files, each well under 1 MB.

- [ ] **Step 2: Write the photo list**

Create `src/photos/gallery.js`:

```js
/**
 * The photo gallery's only content file.
 *
 * Add a photo: drop the original JPEG in this folder, then add an entry below.
 * `slug` is the share link — never change it once the photo is published.
 * Every tag used here must exist in the `tags` map above it.
 */
module.exports = {
  tags: {
    street: { uk: "Вулиця", en: "Street" },
    portrait: { uk: "Портрет", en: "Portrait" },
    film: { uk: "Плівка", en: "Film" },
    night: { uk: "Ніч", en: "Night" },
  },

  photos: [
    {
      file: "sample-rooftops.jpg",
      slug: "sample-rooftops",
      date: "2026-07-14",
      tags: ["street", "film"],
      uk: { title: "Зразок: дахи", description: "Замініть цей запис своєю світлиною." },
      en: { title: "Sample: rooftops", description: "Replace this entry with your own photograph." },
      exif: { camera: "Fujifilm X-T4", lens: "35mm", aperture: "f/2", shutter: "1/250", iso: 400 },
    },
    {
      file: "sample-window.jpg",
      slug: "sample-window",
      date: "2026-06-02",
      tags: ["portrait"],
      uk: { title: "Зразок: вікно", description: "Вертикальний кадр — перевірка сітки." },
      en: { title: "Sample: window", description: "A vertical frame, to check the grid." },
      exif: { camera: "Canon AE-1", lens: "50mm", aperture: "f/1.8" },
    },
    {
      file: "sample-yard.jpg",
      slug: "sample-yard",
      date: "2026-05-20",
      tags: ["street", "night"],
      uk: { title: "Зразок: подвір'я" },
      en: { title: "Sample: yard" },
    },
    {
      file: "sample-river.jpg",
      slug: "sample-river",
      tags: ["film", "night"],
      uk: { title: "Зразок: річка", description: "Панорама без дати — має стояти останньою." },
      en: { title: "Sample: river", description: "An undated panorama — it should sort last." },
    },
  ],
};
```

- [ ] **Step 3: Write the folder README**

Create `src/photos/README.md`:

```markdown
# Photos

Originals live here. The build reads `gallery.js`, generates AVIF/WebP/JPEG
derivatives into `dist/img/photos/`, and never copies these originals to the
output — so drop full-resolution exports in and let the build size them.

## Adding a photo

1. Export the photo as JPEG and copy it into this folder.
2. Add an entry to the `photos` array in `gallery.js`.
3. Run `corepack pnpm start` and check `/photos/`.

Required fields: `file`, `slug`, `tags` (at least one, all present in the
`tags` map at the top of the file), and a `title` in both `uk` and `en`.
Optional: `date` (`YYYY-MM-DD`, sorts newest first — undated photos sort last),
`description` per language, and `exif` (any of `camera`, `lens`, `focal`,
`aperture`, `shutter`, `iso`).

`slug` becomes the share link (`/photos/#photo=<slug>`), so treat it as
permanent once the photo is public. A typo anywhere fails the build with the
offending photo named — nothing ships broken.

## The samples

`sample-*.jpg` are generated placeholders, not photographs. Delete the files
and their entries in `gallery.js` once your own work is in.
```

- [ ] **Step 4: Write the data file**

Create `src/_data/photos.js`:

```js
"use strict";

/**
 * Reads src/photos/gallery.js, validates it, and generates every derivative
 * the gallery needs. The only file that talks to @11ty/eleventy-img.
 */

const fs = require("node:fs");
const path = require("node:path");

const { prepareGallery } = require("../photos/lib/prepare.js");
const { toPicture } = require("../photos/lib/picture.js");

const PHOTO_DIR = path.join(__dirname, "..", "photos");
const SOURCE_FILE = path.join(PHOTO_DIR, "gallery.js");

const OUTPUT = {
  outputDir: "dist/img/photos/",
  urlPath: "/img/photos/",
  formats: ["avif", "webp", "jpeg"],
  sharpJpegOptions: { quality: 82, mozjpeg: true },
};

const THUMB_WIDTHS = [400, 800, 1200];
const FULL_WIDTHS = [1200, 1800, 2400];

// One column below 40rem, two below 64rem, three above.
const THUMB_SIZES = "(max-width: 40rem) 92vw, (max-width: 64rem) 46vw, 30vw";
const FULL_SIZES = "(max-width: 64rem) 100vw, 64rem";

module.exports = async function photos() {
  // `eleventy --serve` reuses this process, so drop the cached content file.
  delete require.cache[require.resolve(SOURCE_FILE)];
  const { items, tags } = prepareGallery(require(SOURCE_FILE));

  // eleventy-img 7 is ESM-only; this file is CommonJS.
  const { default: Image } = await import("@11ty/eleventy-img");

  const rendered = await Promise.all(
    items.map(async (item) => {
      const source = path.join(PHOTO_DIR, item.file);
      if (!fs.existsSync(source)) {
        throw new Error(
          `gallery.js: photo "${item.slug}" points at missing file src/photos/${item.file}`
        );
      }

      const [thumbMetadata, fullMetadata] = await Promise.all([
        Image(source, { ...OUTPUT, widths: THUMB_WIDTHS }),
        Image(source, { ...OUTPUT, widths: FULL_WIDTHS }),
      ]);

      const full = toPicture(fullMetadata, FULL_SIZES);

      return {
        slug: item.slug,
        date: item.date,
        tags: item.tags,
        exif: item.exif,
        uk: item.uk,
        en: item.en,
        thumb: toPicture(thumbMetadata, THUMB_SIZES),
        full,
        aspect: Number((full.img.width / full.img.height).toFixed(4)),
      };
    })
  );

  return { items: rendered, tags };
};
```

- [ ] **Step 5: Watch the photos folder during `--serve`**

In `eleventy.config.js`, next to the existing `addWatchTarget` call:

```js
  eleventyConfig.addWatchTarget("src/assets/css");
  eleventyConfig.addWatchTarget("src/photos");
```

- [ ] **Step 6: Verify the build generates derivatives**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
corepack pnpm build
node -e '
(async () => {
  const photos = await require("./src/_data/photos.js")();
  console.log("items:", photos.items.length);
  console.log("tags:", photos.tags.map((t) => t.slug + ":" + t.count).join(" "));
  const first = photos.items[0];
  console.log("first:", first.slug,
              "thumb:", first.thumb.img.width + "x" + first.thumb.img.height,
              "sources:", first.thumb.sources.map((s) => s.type).join(","),
              "full:", first.full.img.width + "x" + first.full.img.height);
})();'
```

Expected, exactly:

```
items: 4
tags: film:2 night:2 street:2 portrait:1
first: sample-rooftops thumb: 1200x800 sources: image/avif,image/webp full: 2400x1600
```

(`sample-rooftops` is first because it has the newest date. Three tags tie at
two photos each, so they sort alphabetically ahead of `portrait`.)

Then sanity-check the output folder:

```bash
node -e '
const files = require("node:fs").readdirSync("dist/img/photos");
const count = (ext) => files.filter((name) => name.endsWith(ext)).length;
console.log("total:", files.length, "avif:", count(".avif"),
            "webp:", count(".webp"), "jpeg:", count(".jpeg"));'
```

Expected: the three format counts are equal — every kept width is generated in
all three formats — and the total is somewhere between 45 and 65. The exact
number depends on how many requested widths `eleventy-img` clamped to a
narrower original (`sample-window.jpg` is only 1600px wide), so do not treat a
specific total as a failure; unequal format counts would be.

- [ ] **Step 7: Verify validation actually fails the build**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
sed -i '' 's/"street", "film"/"street", "sunset"/' src/photos/gallery.js
corepack pnpm build; echo "exit: $?"
sed -i '' 's/"street", "sunset"/"street", "film"/' src/photos/gallery.js
```

Expected: a non-zero exit and the message
`gallery.js: photo "sample-rooftops" uses unknown tag "sunset" (add it to the tags map)`.
The second `sed` restores the file — confirm with `git diff src/photos/gallery.js`
showing no changes.

- [ ] **Step 8: Commit**

```bash
git add src/photos/ src/_data/photos.js eleventy.config.js
git commit -m "Generate gallery image derivatives from a photo list"
```

---
### Task 4: Pages, partial, navigation and UI strings

**Files:**
- Create: `src/uk/photos.njk`, `src/en/photos.njk`
- Create: `src/_includes/partials/gallery.njk`
- Modify: `src/_data/i18n.js` (gallery strings in both languages)
- Modify: `src/_includes/partials/header.njk` (nav link)
- Modify: `src/_includes/layouts/base.njk` (`js` class, conditional script tag)
- Modify: `eleventy.config.js` (`galleryJson` filter)

**Interfaces:**
- Consumes: the `photos` global data from Task 3.
- Produces: `/photos/` and `/en/photos/`, each containing `ul#gallery-grid` with
  `li.tile[data-slug][data-tags]`, a `.gallery-filter` with
  `button.chip[data-tag]` (the reset chip carries `data-tag=""`),
  `dialog#lightbox` with `[data-lightbox-*]` hooks, and
  `script#gallery-data` holding `{ photos, tags, strings }` as JSON.
  Task 6's browser script binds to exactly these hooks.

- [ ] **Step 1: Add the UI strings**

In `src/_data/i18n.js`, add `photos` to each `nav` object and the gallery keys
to each language block:

```js
  uk: {
    nav: { home: "Блог", photos: "Фото", about: "Про мене", contact: "Контакти" },
    // ...existing keys...
    filterBy: "Фільтр за тегом",
    allPhotos: "Усі",
    noPhotos: "Тут поки порожньо. Світлини скоро з'являться.",
    noMatches: "Немає світлин із цим тегом.",
    openPhoto: "Відкрити на весь екран",
    closePhoto: "Закрити",
    prevPhoto: "Попередня світлина",
    nextPhoto: "Наступна світлина",
    photoViewer: "Перегляд світлини",
    photoPosition: "{n} з {total}",
  },
  en: {
    nav: { home: "Blog", photos: "Photos", about: "About", contact: "Contact" },
    // ...existing keys...
    filterBy: "Filter by tag",
    allPhotos: "All",
    noPhotos: "Nothing here yet. Photographs are on their way.",
    noMatches: "No photos with this tag.",
    openPhoto: "Open full view",
    closePhoto: "Close",
    prevPhoto: "Previous photo",
    nextPhoto: "Next photo",
    photoViewer: "Photo viewer",
    photoPosition: "{n} of {total}",
  },
```

- [ ] **Step 2: Add the nav link**

In `src/_includes/partials/header.njk`, between the home link and the about
link:

```njk
      <a href="{{ '/photos/' if lang == 'uk' else '/en/photos/' }}"
         {% if navKey == 'photos' %}aria-current="page"{% endif %}>{{ i18n[lang].nav.photos }}</a>
```

- [ ] **Step 3: Add the JSON filter**

In `eleventy.config.js`, with the other filters:

```js
  // Compact, per-language gallery payload for the browser script.
  // `<` is escaped so the JSON can never close its own <script> tag.
  eleventyConfig.addFilter("galleryJson", (photos, lang, strings) =>
    JSON.stringify({
      tags: Object.fromEntries(photos.tags.map((tag) => [tag.slug, tag[lang]])),
      strings: {
        close: strings.closePhoto,
        prev: strings.prevPhoto,
        next: strings.nextPhoto,
        position: strings.photoPosition,
        noMatches: strings.noMatches,
      },
      photos: photos.items.map((photo) => ({
        slug: photo.slug,
        title: photo[lang].title,
        description: photo[lang].description,
        tags: photo.tags,
        exif: photo.exif,
        full: photo.full,
      })),
    }).replace(/</g, "\\u003c")
  );
```

- [ ] **Step 4: Wire the layout**

In `src/_includes/layouts/base.njk`, add the class flag as the first thing in
`<head>`:

```njk
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script>document.documentElement.classList.add("js");</script>
```

and the conditional script next to the existing one, before `</body>`:

```njk
  <script src="/assets/js/copy-code.js" defer></script>
  {%- if pageScript == 'gallery' %}
  <script src="/assets/js/gallery.js" defer></script>
  {%- endif %}
```

- [ ] **Step 5: Write the shared partial**

Create `src/_includes/partials/gallery.njk`:

```njk
{#- Filter bar, masonry grid and lightbox skeleton.
    Shared by src/uk/photos.njk and src/en/photos.njk. -#}
<div class="wrap">
  <header class="page-head">
    <h1 class="page-head__title">{{ title }}</h1>
    {%- if description %}
    <p class="page-head__lede">{{ description }}</p>
    {%- endif %}
  </header>

  {%- if photos.items.length %}
  <div class="gallery-filter" role="group" aria-label="{{ i18n[lang].filterBy }}">
    <button type="button" class="chip is-active" data-tag="" aria-pressed="true">
      {{ i18n[lang].allPhotos }} <span class="chip__count">{{ photos.items.length }}</span>
    </button>
    {%- for tag in photos.tags %}
    <button type="button" class="chip" data-tag="{{ tag.slug }}" aria-pressed="false">
      {{ tag[lang] }} <span class="chip__count">{{ tag.count }}</span>
    </button>
    {%- endfor %}
  </div>

  <ul class="gallery-grid" id="gallery-grid">
    {%- for photo in photos.items %}
    <li class="tile" data-slug="{{ photo.slug }}" data-tags="{{ photo.tags | join(' ') }}">
      <a class="tile__link" href="{{ photo.full.img.url }}"
         aria-label="{{ i18n[lang].openPhoto }}: {{ photo[lang].title }}">
        <picture>
          {%- for source in photo.thumb.sources %}
          <source type="{{ source.type }}" srcset="{{ source.srcset }}" sizes="{{ photo.thumb.sizes }}">
          {%- endfor %}
          <img src="{{ photo.thumb.img.url }}" srcset="{{ photo.thumb.img.srcset }}"
               sizes="{{ photo.thumb.sizes }}"
               width="{{ photo.thumb.img.width }}" height="{{ photo.thumb.img.height }}"
               alt="{{ photo[lang].title }}"
               loading="{{ 'eager' if loop.index0 < 3 else 'lazy' }}" decoding="async">
        </picture>
        <span class="tile__caption">{{ photo[lang].title }}</span>
      </a>
    </li>
    {%- endfor %}
  </ul>

  <p class="gallery-none" id="gallery-none" hidden>{{ i18n[lang].noMatches }}</p>
  {%- else %}
  <p class="empty">{{ i18n[lang].noPhotos }}</p>
  {%- endif %}
</div>

{%- if photos.items.length %}
<dialog class="lightbox" id="lightbox" aria-label="{{ i18n[lang].photoViewer }}">
  <button type="button" class="lightbox__close" data-lightbox-close
          aria-label="{{ i18n[lang].closePhoto }}">&times;</button>
  <button type="button" class="lightbox__nav lightbox__nav--prev" data-lightbox-prev
          aria-label="{{ i18n[lang].prevPhoto }}">&lsaquo;</button>
  <button type="button" class="lightbox__nav lightbox__nav--next" data-lightbox-next
          aria-label="{{ i18n[lang].nextPhoto }}">&rsaquo;</button>

  <figure class="lightbox__figure">
    <picture class="lightbox__picture" data-lightbox-picture></picture>
    <figcaption class="lightbox__meta">
      <h2 class="lightbox__title" data-lightbox-title></h2>
      <p class="lightbox__desc" data-lightbox-description></p>
      <p class="lightbox__exif" data-lightbox-exif></p>
      <ul class="tags lightbox__tags" data-lightbox-tags></ul>
      <p class="lightbox__position" data-lightbox-position aria-live="polite"></p>
    </figcaption>
  </figure>
</dialog>

<script type="application/json" id="gallery-data">{{ photos | galleryJson(lang, i18n[lang]) | safe }}</script>
{%- endif %}
```

- [ ] **Step 6: Write the two page shells**

Create `src/uk/photos.njk`:

```njk
---
layout: layouts/base.njk
permalink: /photos/index.html
navKey: photos
translationKey: photos
pageScript: gallery
title: Фото
description: Світлини, які я знімаю поза роботою.
---
{% include "partials/gallery.njk" %}
```

Create `src/en/photos.njk`:

```njk
---
layout: layouts/base.njk
permalink: /en/photos/index.html
navKey: photos
translationKey: photos
pageScript: gallery
title: Photos
description: Photographs I take away from the keyboard.
---
{% include "partials/gallery.njk" %}
```

- [ ] **Step 7: Verify both pages render**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
corepack pnpm build
node -e '
const fs = require("node:fs");
for (const page of ["dist/photos/index.html", "dist/en/photos/index.html"]) {
  const html = fs.readFileSync(page, "utf8");
  const tiles = (html.match(/class="tile"/g) || []).length;
  const chips = (html.match(/data-tag="/g) || []).length;
  const json = JSON.parse(html.match(/id="gallery-data">([\s\S]*?)<\/script>/)[1]);
  console.log(page, "tiles:", tiles, "chips:", chips, "json photos:", json.photos.length,
              "first:", json.photos[0].slug, "last:", json.photos.at(-1).slug,
              "tags:", Object.values(json.tags).join("/"));
}'
```

Expected, exactly:

```
dist/photos/index.html tiles: 4 chips: 5 json photos: 4 first: sample-rooftops last: sample-river tags: Плівка/Ніч/Вулиця/Портрет
dist/en/photos/index.html tiles: 4 chips: 5 json photos: 4 first: sample-rooftops last: sample-river tags: Film/Night/Street/Portrait
```

(Five chips: the "All" reset plus four tags — the grep counts `data-tag`, which
only the chips carry. Tag order is count descending then slug ascending, and
three tags tie at two photos each. `sample-river` is undated, so it sorts last.)

- [ ] **Step 8: Verify the language switch pairs the pages**

```bash
grep -o 'href="/en/photos/"[^>]*' dist/photos/index.html
grep -o 'href="/photos/"[^>]*' dist/en/photos/index.html
```

Expected: each page's header links to the other. If either is empty, the
`translationKey: photos` front matter is missing on one page.

- [ ] **Step 9: Commit**

```bash
git add src/uk/photos.njk src/en/photos.njk src/_includes eleventy.config.js src/_data/i18n.js
git commit -m "Render the photo gallery pages in both languages"
```

---
### Task 5: Gallery styling

**Files:**
- Modify: `src/assets/css/style.css` (append a gallery section at the end)

**Interfaces:**
- Consumes: the class names Task 4 renders (`.gallery-filter`, `.chip`,
  `.gallery-grid`, `.tile`, `.tile__link`, `.tile__caption`, `.gallery-none`,
  `.lightbox` and its `__` children).
- Produces: `.chip.is-active` as the selected-chip class and `.tile[hidden]` as
  the hidden-tile rule — Task 6's script toggles exactly these.

- [ ] **Step 1: Append the styles**

Add to the end of `src/assets/css/style.css`:

```css
/* ---------------------------------------------------------------- gallery */

/* Filtering needs JS, so the bar only appears once the inline flag lands. */
.gallery-filter {
  display: none;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0 0 var(--gap);
}

.js .gallery-filter { display: flex; }

.chip {
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ink-dim);
  background: none;
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  padding: 0.35rem 0.7rem;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.chip:hover,
.chip:focus-visible {
  color: var(--ink);
  border-color: var(--ink-faint);
}

.chip.is-active {
  color: var(--black);
  background: var(--yellow);
  border-color: var(--yellow);
}

.chip__count {
  margin-left: 0.35rem;
  opacity: 0.6;
}

/* Masonry: photos keep their own aspect ratio, columns do the arranging. */
.gallery-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  columns: 1;
  column-gap: 1rem;
}

@media (min-width: 40rem) {
  .gallery-grid { columns: 2; }
}

@media (min-width: 64rem) {
  .gallery-grid { columns: 3; }
}

.tile {
  break-inside: avoid;
  margin: 0 0 1rem;
}

.tile[hidden] { display: none; }

.tile__link {
  display: block;
  position: relative;
  overflow: hidden;
  text-decoration: none;
  background: var(--surface);
  border-radius: var(--radius);
}

.tile__link:focus-visible {
  outline: 2px solid var(--yellow);
  outline-offset: 2px;
}

.tile__link img {
  display: block;
  width: 100%;
  height: auto;
}

.tile__caption {
  position: absolute;
  inset: auto 0 0 0;
  padding: 2.5rem 0.9rem 0.7rem;
  font-size: 0.9rem;
  color: var(--white);
  background: linear-gradient(to top, rgba(11, 11, 11, 0.85), transparent);
  opacity: 0;
  transition: opacity 0.15s ease;
}

.tile__link:hover .tile__caption,
.tile__link:focus-visible .tile__caption { opacity: 1; }

/* Touch devices have no hover to reveal the caption. */
@media (hover: none) {
  .tile__caption { opacity: 1; }
}

.gallery-none {
  color: var(--ink-dim);
  font-size: 1.1rem;
}

/* ------------------------------------------------------------- lightbox */

.lightbox {
  width: 100%;
  max-width: 100%;
  height: 100dvh;
  max-height: 100dvh;
  margin: 0;
  padding: 0;
  border: 0;
  background: var(--black);
  color: var(--ink);
  overflow: hidden;
}

.lightbox::backdrop { background: rgba(11, 11, 11, 0.92); }

.lightbox[open] { animation: lightbox-in 0.15s ease; }

@keyframes lightbox-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.lightbox__figure {
  display: grid;
  grid-template-rows: 1fr auto;
  gap: 1rem;
  height: 100%;
  margin: 0;
  padding: clamp(1rem, 3vw, 2rem);
}

.lightbox__picture {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.lightbox__picture img {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}

.lightbox__meta {
  max-width: var(--measure);
  margin: 0 auto;
  width: 100%;
}

.lightbox__title {
  font-family: var(--font-display);
  font-size: 1.25rem;
  margin: 0 0 0.4rem;
}

.lightbox__desc {
  margin: 0 0 0.5rem;
  color: var(--ink-dim);
}

.lightbox__exif {
  margin: 0 0 0.6rem;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--ink-faint);
}

/* Description and EXIF are optional; collapse them when the script leaves
   them empty rather than leaving a gap. */
.lightbox__desc:empty,
.lightbox__exif:empty { display: none; }

.lightbox__tags {
  margin: 0 0 0.5rem;
}

.lightbox__position {
  margin: 0;
  font-size: 0.8rem;
  color: var(--ink-faint);
}

.lightbox__close,
.lightbox__nav {
  position: absolute;
  z-index: 2;
  padding: 0.35rem 0.7rem;
  font-size: 1.5rem;
  line-height: 1;
  color: var(--ink);
  background: rgba(11, 11, 11, 0.6);
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  cursor: pointer;
}

.lightbox__close:hover,
.lightbox__nav:hover,
.lightbox__close:focus-visible,
.lightbox__nav:focus-visible {
  color: var(--yellow);
  border-color: var(--yellow);
}

.lightbox__close { top: 1rem; right: 1rem; }

.lightbox__nav {
  top: 50%;
  transform: translateY(-50%);
}

.lightbox__nav--prev { left: 0.75rem; }
.lightbox__nav--next { right: 0.75rem; }
```

The site already has a global `prefers-reduced-motion` rule that neutralises
animation durations, so `lightbox-in` needs no separate guard.

- [ ] **Step 2: Verify the page still builds and the rules land**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
corepack pnpm build && grep -c "gallery-grid\|lightbox__" dist/assets/css/style.css
```

Expected: build succeeds; the count is well above zero (the stylesheet is
copied through untouched, so this only confirms the file shipped).

- [ ] **Step 3: Look at it**

Run `corepack pnpm start` and open `http://localhost:8080/photos/`. Confirm:
one column on a narrow window, two around 45rem, three on a wide one; tiles
keep their aspect ratios and don't overlap; hovering a tile fades its caption
in; the filter chips are visible (JS is on) and the yellow "Усі" chip reads as
selected. The chips do nothing yet — that is Task 6.

- [ ] **Step 4: Commit**

```bash
git add src/assets/css/style.css
git commit -m "Style the photo grid and lightbox"
```

---
### Task 6: Filtering, the lightbox, and URL state

**Files:**
- Create: `src/assets/js/gallery.js`

**Interfaces:**
- Consumes: `#gallery-data` (JSON: `{ photos, tags, strings }`),
  `#gallery-grid`, `li.tile[data-slug][data-tags]`,
  `.gallery-filter .chip[data-tag]`, `#gallery-none`, `#lightbox` and its
  `[data-lightbox-picture|title|description|exif|tags|position|close|prev|next]`
  hooks — all from Task 4 — plus `.chip.is-active` and `.tile[hidden]` from
  Task 5.
- Produces: nothing other modules read. This is the last piece.

**Design notes for the implementer:**

- One state object, `{ tag, photo }`, is the single source of truth. It is
  mirrored in the URL hash and everything else re-renders from it.
- Only opening a photo from the grid pushes a history entry, so Back closes the
  lightbox. Filtering, prev/next and closing use `replaceState`, so browsing
  cannot flood the history stack.
- `<dialog>.showModal()` gives the focus trap and Esc handling. The dialog's
  own `close` event is what folds Esc and backdrop dismissal back into state;
  the `syncing` flag keeps our programmatic `close()` from re-entering.
- A URL that names a photo outside the active tag drops the tag rather than
  showing an empty view.

- [ ] **Step 1: Write the script**

Create `src/assets/js/gallery.js`:

```js
/* Photo gallery: tag filtering and the full-view dialog.
   All data comes from the #gallery-data block rendered by partials/gallery.njk;
   the script never re-derives what the build already knew. */
(function () {
  var dataNode = document.getElementById("gallery-data");
  var grid = document.getElementById("gallery-grid");
  var dialog = document.getElementById("lightbox");
  if (!dataNode || !grid || !dialog || typeof dialog.showModal !== "function") return;

  var data = JSON.parse(dataNode.textContent);

  var photosBySlug = {};
  data.photos.forEach(function (photo) {
    photosBySlug[photo.slug] = photo;
  });

  var tiles = Array.prototype.slice.call(grid.querySelectorAll(".tile"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".gallery-filter .chip"));
  var noMatches = document.getElementById("gallery-none");

  var view = {
    picture: dialog.querySelector("[data-lightbox-picture]"),
    title: dialog.querySelector("[data-lightbox-title]"),
    description: dialog.querySelector("[data-lightbox-description]"),
    exif: dialog.querySelector("[data-lightbox-exif]"),
    tags: dialog.querySelector("[data-lightbox-tags]"),
    position: dialog.querySelector("[data-lightbox-position]"),
  };

  var EXIF_ORDER = ["camera", "lens", "focal", "aperture", "shutter", "iso"];

  var state = { tag: "", photo: "" };
  var syncing = false; // true while we open/close the dialog ourselves

  /* --------------------------------------------------------------- state */

  // A photo outside the active tag wins: drop the filter rather than show
  // an empty grid behind it.
  function normalize(value) {
    var next = { tag: value.tag || "", photo: value.photo || "" };
    if (next.photo && !photosBySlug[next.photo]) next.photo = "";
    if (next.photo && next.tag && photosBySlug[next.photo].tags.indexOf(next.tag) === -1) {
      next.tag = "";
    }
    return next;
  }

  function readHash() {
    var found = { tag: "", photo: "" };
    window.location.hash.replace(/^#/, "").split("&").forEach(function (pair) {
      var parts = pair.split("=");
      var key = decodeURIComponent(parts[0] || "");
      if (key === "tag" || key === "photo") found[key] = decodeURIComponent(parts[1] || "");
    });
    return found;
  }

  function hashFor(value) {
    var parts = [];
    if (value.tag) parts.push("tag=" + encodeURIComponent(value.tag));
    if (value.photo) parts.push("photo=" + encodeURIComponent(value.photo));
    return parts.length ? "#" + parts.join("&") : window.location.pathname;
  }

  function setState(next, mode) {
    state = normalize(next);
    var url = hashFor(state);
    if (mode === "push") history.pushState(state, "", url);
    else history.replaceState(state, "", url);
    render();
  }

  function visiblePhotos() {
    return data.photos.filter(function (photo) {
      return !state.tag || photo.tags.indexOf(state.tag) !== -1;
    });
  }

  function indexOf(list, slug) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].slug === slug) return i;
    }
    return 0;
  }

  /* -------------------------------------------------------------- render */

  function render() {
    chips.forEach(function (chip) {
      var active = (chip.getAttribute("data-tag") || "") === state.tag;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });

    var shown = 0;
    tiles.forEach(function (tile) {
      var tags = (tile.getAttribute("data-tags") || "").split(" ");
      var match = !state.tag || tags.indexOf(state.tag) !== -1;
      tile.hidden = !match;
      if (match) shown += 1;
    });
    if (noMatches) noMatches.hidden = shown !== 0;

    if (state.photo) openDialog(state.photo);
    else closeDialog();
  }

  function escapeAttr(text) {
    return String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function pictureMarkup(photo) {
    var full = photo.full;
    var html = "";
    full.sources.forEach(function (source) {
      html +=
        '<source type="' + source.type + '" srcset="' + source.srcset +
        '" sizes="' + full.sizes + '">';
    });
    return (
      html +
      '<img src="' + full.img.url + '" srcset="' + full.img.srcset +
      '" sizes="' + full.sizes + '" width="' + full.img.width +
      '" height="' + full.img.height + '" alt="' + escapeAttr(photo.title) + '">'
    );
  }

  function exifLine(exif) {
    if (!exif) return "";
    return EXIF_ORDER
      .filter(function (key) { return exif[key]; })
      .map(function (key) { return key === "iso" ? "ISO " + exif[key] : String(exif[key]); })
      .join(" · ");
  }

  function renderTags(photo) {
    view.tags.textContent = "";
    photo.tags.forEach(function (slug) {
      var item = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.setAttribute("data-tag", slug);
      button.textContent = data.tags[slug] || slug;
      item.appendChild(button);
      view.tags.appendChild(item);
    });
  }

  function openDialog(slug) {
    var photo = photosBySlug[slug];
    if (!photo) return;

    view.picture.innerHTML = pictureMarkup(photo);
    view.title.textContent = photo.title;
    view.description.textContent = photo.description || "";
    view.exif.textContent = exifLine(photo.exif);
    renderTags(photo);

    var list = visiblePhotos();
    view.position.textContent = data.strings.position
      .replace("{n}", indexOf(list, slug) + 1)
      .replace("{total}", list.length);

    if (!dialog.open) {
      syncing = true;
      dialog.showModal();
      syncing = false;
    }
  }

  function closeDialog() {
    if (!dialog.open) return;
    syncing = true;
    dialog.close();
    syncing = false;
  }

  function step(delta) {
    if (!state.photo) return;
    var list = visiblePhotos();
    if (!list.length) return;
    var next = list[(indexOf(list, state.photo) + delta + list.length) % list.length];
    setState({ tag: state.tag, photo: next.slug }, "replace");
  }

  /* -------------------------------------------------------------- events */

  grid.addEventListener("click", function (event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest(".tile__link");
    if (!link) return;
    event.preventDefault();
    setState(
      { tag: state.tag, photo: link.closest(".tile").getAttribute("data-slug") },
      "push"
    );
  });

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var tag = chip.getAttribute("data-tag") || "";
      setState({ tag: tag === state.tag ? "" : tag, photo: "" }, "replace");
    });
  });

  dialog.addEventListener("click", function (event) {
    if (event.target.closest("[data-lightbox-prev]")) return step(-1);
    if (event.target.closest("[data-lightbox-next]")) return step(1);

    if (event.target.closest("[data-lightbox-close]")) {
      return setState({ tag: state.tag, photo: "" }, "replace");
    }

    var tagButton = event.target.closest("[data-tag]");
    if (tagButton) {
      return setState({ tag: tagButton.getAttribute("data-tag"), photo: "" }, "replace");
    }

    // Clicks that land on the dialog itself are the backdrop.
    if (event.target === dialog) setState({ tag: state.tag, photo: "" }, "replace");
  });

  // Esc and backdrop dismissal close the dialog natively; fold that back in.
  dialog.addEventListener("close", function () {
    if (syncing) return;
    setState({ tag: state.tag, photo: "" }, "replace");
  });

  document.addEventListener("keydown", function (event) {
    if (!dialog.open) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  });

  window.addEventListener("popstate", function () {
    state = normalize(readHash());
    render();
  });

  // Initial paint also normalises a hand-typed or stale hash.
  setState(readHash(), "replace");
})();
```

- [ ] **Step 2: Verify it parses and ships**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
node --check src/assets/js/gallery.js && corepack pnpm build
grep -c 'assets/js/gallery.js' dist/photos/index.html dist/en/photos/index.html
grep -c 'assets/js/gallery.js' dist/index.html   # 0 matches exits 1; that is the pass
```

Expected: `node --check` is silent; each gallery page references the script
once; `dist/index.html` reports `0` — the blog home must not load it.

- [ ] **Step 3: Drive it in a browser**

`corepack pnpm start`, then at `http://localhost:8080/photos/` confirm each of:

1. Clicking a tile opens the lightbox with the right photo, title,
   description, EXIF line and tag chips.
2. Prev/next buttons and the ← / → keys move through photos and wrap at both
   ends; the position line updates.
3. Esc, the × button, and a click on the dark margin each close it.
4. Clicking a tag chip filters the grid, the chip turns yellow, and the URL
   becomes `#tag=<slug>`. Reloading keeps that view.
5. With a filter active, prev/next visits only the matching photos, and the
   position line counts within the filtered set.
6. Opening a photo, then pressing Back, closes the lightbox and leaves the
   filter as it was.
7. Pasting `http://localhost:8080/photos/#photo=sample-window` opens straight
   onto that photo.
8. `#tag=street&photo=sample-window` (a photo outside that tag) opens the
   photo with the filter cleared, and the URL corrects itself.
9. `#tag=nonsense` shows the "no photos with this tag" line and no tiles.
10. Clicking a tag chip inside the lightbox closes it and filters the grid.
11. Tab reaches the chips and every tile; focus is visibly ringed and stays
    inside the dialog while it is open.
12. Repeat 1–4 on `/en/photos/` and confirm every string is in English.

- [ ] **Step 4: Verify the no-JS fallback**

In the browser devtools, disable JavaScript and reload `/photos/`. Expected: all
four photos visible, no filter bar, and clicking a photo opens the full-size
image file directly.

- [ ] **Step 5: Commit**

```bash
git add src/assets/js/gallery.js
git commit -m "Add gallery filtering and the full-view lightbox"
```

---
### Task 7: Whole-feature verification

**Files:**
- Modify: only files that this task's checks prove wrong.

**Interfaces:**
- Consumes: everything from Tasks 1–6.
- Produces: a feature verified end to end from a clean build.

- [ ] **Step 1: Clean build from scratch**

```bash
export PATH="$HOME/.nvm/versions/node/v24.11.1/bin:$PATH"
corepack pnpm clean && corepack pnpm build && corepack pnpm test
```

Expected: build succeeds with no warnings about images, and all 16 tests pass.
A clean build regenerates every derivative, so this also proves nothing depends
on a stale `dist/`.

- [ ] **Step 2: Confirm originals never ship**

```bash
find dist -name "sample-*.jpg" -not -path "*/img/photos/*" | head
ls dist/photos/
```

Expected: the `find` prints nothing — originals stay in `src/`, and only
generated derivatives under `dist/img/photos/` are published. `dist/photos/`
does exist, but holds exactly one file, `index.html` (the Ukrainian gallery
page); no image files.

- [ ] **Step 3: Confirm the nav link is on every page**

```bash
for page in dist/index.html dist/pro-mene/index.html dist/kontakty/index.html \
            dist/en/index.html dist/en/about/index.html dist/en/contact/index.html; do
  printf '%s ' "$page"; grep -c 'href="/photos/"\|href="/en/photos/"' "$page"
done
```

Expected: every line reports at least `1`.

- [ ] **Step 4: Confirm page weight is sane**

```bash
du -sh dist/img/photos/
ls -la dist/img/photos/ | awk '{ print $5, $9 }' | sort -rn | head -5
```

Expected: the whole folder is a few megabytes for four samples, and the largest
single file (a 2400px JPEG) is comfortably under 1 MB. If a thumbnail derivative
exceeds ~300 KB, revisit `sharpJpegOptions` in `src/_data/photos.js`.

- [ ] **Step 5: Re-read the README against reality**

Open `src/photos/README.md` and walk its instructions literally: add a fifth
entry pointing at a copy of one sample under a new filename and slug, run the
build, see it appear, then remove it. Fix any step in the README that did not
match what actually happened.

- [ ] **Step 6: Commit any corrections**

```bash
git status --short
git add -A && git commit -m "Correct gallery docs after end-to-end verification"
```

Skip the commit if nothing changed.

---

## Self-Review Notes

Checked against `docs/superpowers/specs/2026-08-19-photo-gallery-design.md`:

| Spec section | Covered by |
| --- | --- |
| Content model, field rules | Tasks 1 and 3 |
| Loader, derivative sizes, validation | Tasks 1, 2, 3 |
| Pages, routing, i18n, nav | Task 4 |
| Grid and filter | Tasks 4, 5, 6 |
| Full view | Tasks 4, 5, 6 |
| Styling | Task 5 |
| Testing | Tasks 1, 2 (unit), 6 and 7 (manual) |
| Sample content | Task 3 |

Names checked for consistency across tasks: `prepareGallery`, `toPicture`,
`photos.items` / `photos.tags`, `galleryJson`, `pageScript: gallery`,
`.chip.is-active`, `.tile[hidden]`, `#gallery-data`, `#gallery-grid`,
`#gallery-none`, `#lightbox`, and the `data-lightbox-*` hooks.
