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
