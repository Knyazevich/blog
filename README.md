# Fullstack Gibberish blog

---

## Running it

The project needs Node 24+ (see `engines` in `package.json`). There is an
`.nvmrc`, so in this directory:

```bash
nvm use                 # reads .nvmrc — do this first, every new terminal
corepack pnpm install
corepack pnpm start     # dev server with live reload
corepack pnpm build     # one-off build into dist/
```

**If you skip `nvm use`** the machine's default Node 18 answers instead, and
pnpm dies before Eleventy ever starts:

```
TypeError [ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING]: A dynamic import callback was not specified.
```

That is the toolchain, not the site. Run `nvm use` and try again. The same
applies to `pnpm test`.

## Brand

Taken straight from the brandbook, defined as CSS custom properties in
`src/assets/css/style.css`:

| Token      | Value     | Used for                          |
| ---------- | --------- | --------------------------------- |
| `--yellow` | `#FFF338` | accents, links on hover, markers  |
| `--white`  | `#F9F9F9` | body text, headings               |
| `--black`  | `#0B0B0B` | page background                   |

Type: **Cy Grotesk Grand Dark** for display (logo, headings, buttons — always
uppercase) and **Gilroy** for everything else.

The hedgehog mark in `src/_includes/partials/hog-icon.svg` was extracted as
real vector paths from `HOG BLOG_logo & icon_vector sourse.ai`. It is inlined
into the page, so it recolours through two variables:

```css
.logo__mark {
  --hog-fill: var(--white);  /* the body */
  --hog-ink:  var(--black);  /* the outline and details */
}
```

`src/assets/img/hog-icon.svg` is the same mark as a standalone file (for OG
images), and `favicon.svg` is the black-on-yellow badge version.

> **Font licensing:** Gilroy and Cy Grotesk are commercial fonts, and this site
> serves them publicly from `src/assets/fonts/`. Check that your licence covers
> web embedding before you deploy — desktop licences usually don't.

## Layout of the project

```
src/
  _data/
    site.js          site name, URL, author, social links   <- placeholders to fill in
    i18n.js          every UI string, per language
  _includes/
    layouts/         base · page · post
    partials/        header · footer · home · post-card · hog-icon.svg
  assets/            css · fonts · img · js
  uk/                Ukrainian pages    -> /, /pro-mene/, /kontakty/
    posts/           Ukrainian posts    -> /blog/<slug>/
  en/                English pages      -> /en/, /en/about/, /en/contact/
    posts/           English posts      -> /en/blog/<slug>/
```

Ukrainian is the primary language and lives at the root; English sits under
`/en/`.

## Writing a post

Drop a Markdown file into `src/uk/posts/` or `src/en/posts/`. The directory
data files (`posts.json`) already set the layout, language, tag and permalink,
so front matter stays short:

```yaml
---
title: Як я зібрав цей блог на Eleventy
description: Одне речення для картки в архіві та для превʼю в соцмережах.
date: 2026-08-19
translationKey: launch
tags: ["eleventy", "проєкти"]
---
```

- **`date`** drives the ordering and the year grouping on the home page.
- **`translationKey`** links a post to its counterpart in the other language.
  Give both files the same key and the `UA`/`EN` switch in the header jumps
  between them instead of falling back to the home page. It also emits the
  `hreflang` tags.
- **`draft: true`** keeps a post out of the archive.
- The filename may carry a date prefix (`2026-08-19-slug.md`); Eleventy strips
  it, so the URL stays `/blog/slug/`.

Filenames are independent per language, so the Ukrainian and English versions
of a post can have different slugs.

## Code in posts

Regular fenced blocks are highlighted at build time with Prism — no JavaScript
runs on the client for this:

````markdown
```js
const x = 1;
```
````

Append line numbers to the language to highlight specific lines. **Numbering
starts at zero**, so `js/2,4` highlights the third and fifth lines:

````markdown
```js/2,4
…
```
````

Long lines don't wrap — the block scrolls horizontally instead. A "copy"
button is added to every block by `src/assets/js/copy-code.js`, which also
wraps each `<pre>` in a `.code-block` div so the button stays put while the
code scrolls. That script is the only JavaScript on the site.

## Before publishing

- Fill in the placeholders in `src/_data/site.js` (`url` and the social links).
- Confirm the webfont licences (see the note above).
- Point your host at `dist/`.
