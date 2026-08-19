"use strict";

/**
 * The hog variants available to the header, newest listing on every build.
 * Drop another .svg into src/_includes/partials/hog/ and it joins the
 * rotation — no template change needed.
 */

const fs = require("node:fs");
const path = require("node:path");

const DIR = path.join(__dirname, "..", "_includes", "partials", "hog");

module.exports = () =>
  fs
    .readdirSync(DIR)
    .filter((name) => name.endsWith(".svg"))
    .sort();
