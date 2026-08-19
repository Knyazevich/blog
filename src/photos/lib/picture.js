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
