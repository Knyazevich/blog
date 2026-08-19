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

/**
 * Splits an already-sorted list into [{ year, items }], newest year first,
 * with undated photos gathered into a trailing `year: null` group. Order
 * inside a group is the order it was given.
 */
function groupByYear(items) {
  const groups = new Map();

  for (const item of items) {
    const year = item.date ? Number(item.date.slice(0, 4)) : null;
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(item);
  }

  return [...groups.entries()]
    .sort((a, b) => {
      if (a[0] === null) return 1;
      if (b[0] === null) return -1;
      return b[0] - a[0];
    })
    .map(([year, groupItems]) => ({ year, items: groupItems }));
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

module.exports = { prepareGallery, groupByYear };
