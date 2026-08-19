"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { collectPostTags } = require("../lib/post-tags.js");

const VOCABULARY = {
  eleventy: { uk: "Eleventy", en: "Eleventy" },
  projects: { uk: "Проєкти", en: "Projects" },
  css: { uk: "CSS", en: "CSS" },
};

// Shaped like an Eleventy collection item, trimmed to what we read.
function post(tags, title = "A post") {
  return { data: { title, tags } };
}

test("counts tags and sorts by count then slug", () => {
  const tags = collectPostTags(
    [
      post(["posts", "eleventy", "projects"]),
      post(["posts", "eleventy", "css"]),
      post(["posts", "eleventy"]),
    ],
    VOCABULARY,
    "uk"
  );

  assert.deepEqual(tags, [
    { slug: "eleventy", count: 3, label: "Eleventy" },
    { slug: "css", count: 1, label: "CSS" },
    { slug: "projects", count: 1, label: "Проєкти" },
  ]);
});

test("labels come from the requested language", () => {
  const [tag] = collectPostTags([post(["projects"])], VOCABULARY, "en");
  assert.equal(tag.label, "Projects");
});

test("the Eleventy 'posts' tag is not a topic", () => {
  const tags = collectPostTags([post(["posts"])], VOCABULARY, "uk");
  assert.deepEqual(tags, []);
});

test("posts without tags are fine", () => {
  const tags = collectPostTags([post(undefined), post(["eleventy"])], VOCABULARY, "uk");
  assert.deepEqual(tags, [{ slug: "eleventy", count: 1, label: "Eleventy" }]);
});

test("an unknown tag fails the build and names the post", () => {
  assert.throws(
    () => collectPostTags([post(["posts", "typescrpit"], "Мій допис")], VOCABULARY, "uk"),
    /post "Мій допис" uses unknown tag "typescrpit" \(add it to src\/_data\/postTags\.js\)/
  );
});

test("a vocabulary entry missing a language is rejected", () => {
  assert.throws(
    () => collectPostTags([post(["broken"])], { broken: { uk: "Зламано" } }, "uk"),
    /tag "broken" needs both uk and en labels/
  );
});
