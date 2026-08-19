---
title: Як я зібрав цей блог на Eleventy
description: Статичний сайт, два мови, нуль трекерів — і чому саме такий стек.
date: 2026-08-19
translationKey: launch
tags: ["eleventy", "projects"]
---

Кожен розробник рано чи пізно пише пост про те, як він зробив свій блог.
Ось мій — тільки коротко.

## Чому Eleventy

Мені потрібен був генератор, який не нав'язує фреймворк і не тягне пів
інтернету в `node_modules`. Eleventy бере Markdown і шаблони — і віддає HTML.
Усе.

## Мультимовність без плагінів

Дві теки, `src/uk/` та `src/en/`, файл даних у кожній — і мова проставляється
автоматично. Сторінки зв'язуються через поле `translationKey`:

```yaml
---
title: Як я зібрав цей блог на Eleventy
translationKey: launch
---
```

Далі фільтр знаходить відповідник у другій мові:

```js
eleventyConfig.addFilter("translationOf", (all, key, lang) => {
  if (!key) return null;
  const match = all.find(
    (item) => item.data.translationKey === key && item.data.lang === lang
  );
  return match ? match.url : null;
});
```

## Код у дописах

Звичайні огорожі з мови працюють одразу — підсвітка робиться на етапі збірки,
на клієнті нічого не виконується:

```bash
pnpm start
```

Можна підсвітити конкретні рядки, дописавши їх номери після мови.
Нумерація починається з нуля, тож `js/2,4` підсвічує третій і п'ятий рядки:

```js/2,4
function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}
```

Довгі рядки не ламають верстку — блок скролиться горизонтально:

```python
def build_permalink(lang: str, slug: str, *, prefix: str = "blog") -> str:
    return f"/{slug}/" if lang == "uk" else f"/{lang}/{prefix}/{slug}/"
```

Інлайновий `код` теж на місці.

## Що далі

Наступного разу — про те, як я деплою це все і чому не використовую CI.
