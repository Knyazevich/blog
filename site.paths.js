"use strict";

/**
 * Paths shared by the Eleventy config and the data files it loads.
 *
 * `src/_data/photos.js` writes image derivatives straight to the output
 * directory, which Eleventy itself only learns about from the config's
 * `dir.output`. Both read the value here so the two can never drift.
 */
module.exports = {
  input: "src",
  output: "dist",

  // Generated photo derivatives: where they land, and how the HTML links them.
  photoOutputDir: "dist/img/photos/",
  photoUrlPath: "/img/photos/",
};
