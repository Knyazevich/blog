/**
 * The blog's tag vocabulary.
 *
 * Slugs are language-neutral and become the URL (/tag/<slug>/), labels are
 * per language. A post may only use tags listed here — anything else fails
 * the build with the offending post named.
 *
 * The photo gallery keeps its own vocabulary in src/photos/gallery.js;
 * photos and posts are different topic spaces.
 */
module.exports = {
  eleventy: { uk: "Eleventy", en: "Eleventy" },
  projects: { uk: "Проєкти", en: "Projects" },
};
