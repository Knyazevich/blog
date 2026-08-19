const syntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");
const paths = require("./site.paths.js");
const postTags = require("./src/_data/postTags.js");
const { collectPostTags, COLLECTION_TAG } = require("./lib/post-tags.js");

module.exports = function (eleventyConfig) {
  eleventyConfig.addPlugin(syntaxHighlight, {
    preAttributes: { tabindex: 0 },
  });

  // Static assets are copied through untouched.
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addWatchTarget("src/assets/css");
  eleventyConfig.addWatchTarget("src/photos");

  // src/photos holds originals and the content list, never templates — without
  // this its README.md would be published at /photos/README/.
  eleventyConfig.ignores.add("src/photos/**");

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

  // RSS wants RFC-822 dates, not ISO ones.
  eleventyConfig.addFilter("rfc822", (date) => date.toUTCString());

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

  // /tag/<slug>/ in Ukrainian, /en/tag/<slug>/ in English.
  eleventyConfig.addFilter("tagUrl", (slug, lang) =>
    lang === "en" ? `/en/tag/${slug}/` : `/tag/${slug}/`
  );

  eleventyConfig.addFilter("tagLabel", (slug, lang) =>
    postTags[slug] ? postTags[slug][lang] : slug
  );

  // Topic tags only — Eleventy's own "posts" tag is not one.
  eleventyConfig.addFilter("topicTags", (tags) =>
    (tags || []).filter((tag) => tag !== COLLECTION_TAG)
  );

  eleventyConfig.addFilter("tagListHas", (tags, slug) =>
    (tags || []).some((tag) => tag.slug === slug)
  );

  eleventyConfig.addFilter("postsWithTag", (posts, slug) =>
    posts.filter((post) => (post.data.tags || []).includes(slug))
  );

  // Feed readers resolve relative links against their own host, so post
  // content has to leave the site with absolute ones.
  eleventyConfig.addFilter("absoluteContent", (html, base) =>
    String(html).replace(/(href|src)="\/(?!\/)/g, `$1="${base.replace(/\/$/, "")}/`)
  );

  eleventyConfig.addFilter("absoluteUrl", (url, base) =>
    new URL(url, base).href
  );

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
        filterResult: strings.filterResult,
        all: strings.allPhotos,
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

  // Building these also validates every post's tags against the vocabulary.
  eleventyConfig.addCollection("tagsUk", (api) =>
    collectPostTags(
      api.getFilteredByTag("posts").filter((p) => p.data.lang === "uk" && !p.data.draft),
      postTags,
      "uk"
    )
  );
  eleventyConfig.addCollection("tagsEn", (api) =>
    collectPostTags(
      api.getFilteredByTag("posts").filter((p) => p.data.lang === "en" && !p.data.draft),
      postTags,
      "en"
    )
  );

  return {
    dir: {
      input: paths.input,
      output: paths.output,
      includes: "_includes",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
