# Photos

Originals live here. The build reads `gallery.js`, generates AVIF/WebP/JPEG
derivatives into `dist/img/photos/`, and never copies these originals to the
output — so drop full-resolution exports in and let the build size them.

## Adding a photo

1. Export the photo as JPEG and copy it into this folder.
2. Add an entry to the `photos` array in `gallery.js`.
3. Run `corepack pnpm start` and check `/photos/`.

Required fields: `file`, `slug`, `tags` (at least one, all present in the
`tags` map at the top of the file), and a `title` in both `uk` and `en`.
Optional: `date` (`YYYY-MM-DD`, sorts newest first — undated photos sort last),
`description` per language, and `exif` (any of `camera`, `lens`, `focal`,
`aperture`, `shutter`, `iso`).

`slug` becomes the share link (`/photos/#photo=<slug>`), so treat it as
permanent once the photo is public. A typo anywhere fails the build with the
offending photo named — nothing ships broken.

## The samples

`sample-*.jpg` are generated placeholders, not photographs. Delete the files
and their entries in `gallery.js` once your own work is in.
