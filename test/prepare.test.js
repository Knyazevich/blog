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

test("groups photos by year, newest first, undated last", () => {
  const { groupByYear } = require("../src/photos/lib/prepare.js");

  const groups = groupByYear([
    { slug: "c", date: "2026-07-14" },
    { slug: "b", date: "2026-01-02" },
    { slug: "a", date: "2025-11-30" },
    { slug: "z", date: null },
    { slug: "y", date: null },
  ]);

  assert.deepEqual(
    groups.map((group) => [group.year, group.items.map((item) => item.slug)]),
    [
      [2026, ["c", "b"]],
      [2025, ["a"]],
      [null, ["z", "y"]],
    ]
  );
});

test("grouping keeps the order it was given", () => {
  const { groupByYear } = require("../src/photos/lib/prepare.js");

  const groups = groupByYear([
    { slug: "first", date: "2026-01-01" },
    { slug: "second", date: "2026-12-31" },
  ]);

  assert.deepEqual(groups[0].items.map((i) => i.slug), ["first", "second"]);
});

test("an empty list groups into nothing", () => {
  const { groupByYear } = require("../src/photos/lib/prepare.js");
  assert.deepEqual(groupByYear([]), []);
});

test("undated photos alone produce a single undated group", () => {
  const { groupByYear } = require("../src/photos/lib/prepare.js");
  const groups = groupByYear([{ slug: "only", date: null }]);
  assert.deepEqual(groups, [{ year: null, items: [{ slug: "only", date: null }] }]);
});
