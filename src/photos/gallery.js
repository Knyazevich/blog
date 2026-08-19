/**
 * The photo gallery's only content file.
 *
 * Add a photo: drop the original JPEG in this folder, then add an entry below.
 * `slug` is the share link — never change it once the photo is published.
 * Every tag used here must exist in the `tags` map above it.
 */
module.exports = {
  tags: {
    street: { uk: "Вулиця", en: "Street" },
    portrait: { uk: "Портрет", en: "Portrait" },
    film: { uk: "Плівка", en: "Film" },
    night: { uk: "Ніч", en: "Night" },
  },

  photos: [
    {
      file: "sample-rooftops.jpg",
      slug: "sample-rooftops",
      date: "2026-07-14",
      tags: ["street", "film"],
      uk: { title: "Зразок: дахи", description: "Замініть цей запис своєю світлиною." },
      en: { title: "Sample: rooftops", description: "Replace this entry with your own photograph." },
      exif: { camera: "Fujifilm X-T4", lens: "35mm", aperture: "f/2", shutter: "1/250", iso: 400 },
    },
    {
      file: "sample-window.jpg",
      slug: "sample-window",
      date: "2026-06-02",
      tags: ["portrait"],
      uk: { title: "Зразок: вікно", description: "Вертикальний кадр — перевірка сітки." },
      en: { title: "Sample: window", description: "A vertical frame, to check the grid." },
      exif: { camera: "Canon AE-1", lens: "50mm", aperture: "f/1.8" },
    },
    {
      file: "sample-yard.jpg",
      slug: "sample-yard",
      date: "2026-05-20",
      tags: ["street", "night"],
      uk: { title: "Зразок: подвір'я" },
      en: { title: "Sample: yard" },
    },
    {
      file: "sample-river.jpg",
      slug: "sample-river",
      tags: ["film", "night"],
      uk: { title: "Зразок: річка", description: "Панорама без дати — має стояти останньою." },
      en: { title: "Sample: river", description: "An undated panorama — it should sort last." },
    },
  ],
};
