"use strict";

/**
 * Pure helpers for the blog's tag vocabulary (src/_data/postTags.js).
 * Lives outside src/ so Eleventy never treats it as content.
 */

const LANGS = ["uk", "en"];

// Eleventy's own grouping tag, not a topic anyone browses by.
const COLLECTION_TAG = "posts";

function labelFor(vocabulary, slug, lang) {
  const labels = vocabulary[slug];
  for (const language of LANGS) {
    if (!labels || !labels[language]) {
      throw new Error(`postTags.js: tag "${slug}" needs both uk and en labels`);
    }
  }
  return labels[lang];
}

/**
 * Counts topic tags across posts of one language.
 * Returns [{ slug, count, label }], most used first, then alphabetical.
 * Throws if a post uses a tag the vocabulary does not define.
 */
function collectPostTags(posts, vocabulary, lang) {
  const counts = new Map();

  for (const post of posts) {
    for (const slug of post.data.tags || []) {
      if (slug === COLLECTION_TAG) continue;
      if (!(slug in vocabulary)) {
        throw new Error(
          `postTags.js: post "${post.data.title}" uses unknown tag "${slug}" ` +
            `(add it to src/_data/postTags.js)`
        );
      }
      counts.set(slug, (counts.get(slug) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([slug, count]) => ({ slug, count, label: labelFor(vocabulary, slug, lang) }))
    .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));
}

module.exports = { collectPostTags, COLLECTION_TAG };
