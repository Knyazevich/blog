const syntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");

module.exports = function (eleventyConfig) {
  eleventyConfig.addPlugin(syntaxHighlight, {
    preAttributes: { tabindex: 0 },
  });

  // Static assets are copied through untouched.
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addWatchTarget("src/assets/css");

  /* ---------------------------------------------------------------- filters */

  // 2026-08-19 -> "19 серпня 2026" / "19 August 2026"
  eleventyConfig.addFilter("readableDate", (date, lang = "uk") => {
    return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "uk-UA", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  });

  // <time datetime="...">
  eleventyConfig.addFilter("isoDate", (date) => date.toISOString().slice(0, 10));

  eleventyConfig.addFilter("year", (date) => date.getUTCFullYear());

  // Posts for one language, newest first.
  eleventyConfig.addFilter("postsIn", (collection, lang) =>
    [...collection]
      .filter((item) => item.data.lang === lang && !item.data.draft)
      .sort((a, b) => b.date - a.date)
  );

  // Group an already-sorted post list into [{ year, posts }] for the archive.
  eleventyConfig.addFilter("byYear", (posts) => {
    const groups = new Map();
    for (const post of posts) {
      const year = post.date.getUTCFullYear();
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(post);
    }
    return [...groups.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, items]) => ({ year, posts: items }));
  });

  // The same page in the other language, matched on `translationKey`.
  eleventyConfig.addFilter("translationOf", (all, key, lang) => {
    if (!key) return null;
    const match = all.find(
      (item) => item.data.translationKey === key && item.data.lang === lang
    );
    return match ? match.url : null;
  });

  eleventyConfig.addFilter("absoluteUrl", (url, base) =>
    new URL(url, base).href
  );

  eleventyConfig.addFilter("readingTime", (content, lang = "uk") => {
    const words = String(content).replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    return lang === "en" ? `${minutes} min read` : `${minutes} хв читання`;
  });

  /* ------------------------------------------------------------ collections */

  eleventyConfig.addCollection("postsUk", (api) =>
    api.getFilteredByTag("posts").filter((p) => p.data.lang === "uk" && !p.data.draft)
  );
  eleventyConfig.addCollection("postsEn", (api) =>
    api.getFilteredByTag("posts").filter((p) => p.data.lang === "en" && !p.data.draft)
  );

  return {
    dir: {
      input: "src",
      output: "dist",
      includes: "_includes",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
