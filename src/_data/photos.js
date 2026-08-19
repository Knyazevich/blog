"use strict";

/**
 * Reads src/photos/gallery.js, validates it, and generates every derivative
 * the gallery needs. The only file that talks to @11ty/eleventy-img.
 */

const fs = require("node:fs");
const path = require("node:path");

const { prepareGallery, groupByYear } = require("../photos/lib/prepare.js");
const { toPicture } = require("../photos/lib/picture.js");
const paths = require("../../site.paths.js");

const PHOTO_DIR = path.join(__dirname, "..", "photos");
const SOURCE_FILE = path.join(PHOTO_DIR, "gallery.js");

const OUTPUT = {
  outputDir: paths.photoOutputDir,
  urlPath: paths.photoUrlPath,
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

  // `items` stays flat and ordered — the browser script walks it for
  // prev/next; `groups` is only how the page lays them out.
  return { items: rendered, tags, groups: groupByYear(rendered) };
};
