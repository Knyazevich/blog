---
title: How I built this blog with Eleventy
description: A static site, two languages, zero trackers — and why this stack.
date: 2026-08-19
translationKey: launch
tags: ["eleventy", "projects"]
---

Every developer eventually writes the post about how they built their blog.
Here's mine, kept short.

## Why Eleventy

I wanted a generator that doesn't impose a framework and doesn't drag half the
internet into `node_modules`. Eleventy takes Markdown and templates and hands
back HTML. That's it.

## Two languages, no plugin

Two directories, `src/uk/` and `src/en/`, each with a data file that sets the
language. Pages are linked by a `translationKey` field:

```yaml
---
title: How I built this blog with Eleventy
translationKey: launch
---
```

A filter then finds the counterpart in the other language:

```js
eleventyConfig.addFilter("translationOf", (all, key, lang) => {
  if (!key) return null;
  const match = all.find(
    (item) => item.data.translationKey === key && item.data.lang === lang
  );
  return match ? match.url : null;
});
```

## Code in posts

Plain fenced blocks work out of the box — highlighting happens at build time,
nothing runs on the client:

```bash
pnpm start
```

You can highlight specific lines by appending their numbers to the language.
Numbering starts at zero, so `js/2,4` highlights the third and fifth lines:

```js/2,4
function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}
```

Long lines don't break the layout — the block scrolls horizontally instead:

```python
def build_permalink(lang: str, slug: str, *, prefix: str = "blog") -> str:
    return f"/{slug}/" if lang == "uk" else f"/{lang}/{prefix}/{slug}/"
```

Inline `code` works too.

## What's next

Next time: how I deploy all this, and why there's no CI involved.
