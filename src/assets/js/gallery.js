/* Photo gallery: tag filtering and the full-view dialog.
   All data comes from the #gallery-data block rendered by partials/gallery.njk;
   the script never re-derives what the build already knew. */
(function () {
  var dataNode = document.getElementById("gallery-data");
  var grid = document.getElementById("gallery-grid");
  var dialog = document.getElementById("lightbox");
  if (!dataNode || !grid || !dialog || typeof dialog.showModal !== "function") return;

  var data = JSON.parse(dataNode.textContent);

  var photosBySlug = {};
  data.photos.forEach(function (photo) {
    photosBySlug[photo.slug] = photo;
  });

  var tiles = Array.prototype.slice.call(grid.querySelectorAll(".tile"));
  var yearRows = Array.prototype.slice.call(grid.querySelectorAll("[data-year-row]"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".gallery-filter .chip"));
  var noMatches = document.getElementById("gallery-none");

  var view = {
    picture: dialog.querySelector("[data-lightbox-picture]"),
    title: dialog.querySelector("[data-lightbox-title]"),
    description: dialog.querySelector("[data-lightbox-description]"),
    exif: dialog.querySelector("[data-lightbox-exif]"),
    tags: dialog.querySelector("[data-lightbox-tags]"),
    position: dialog.querySelector("[data-lightbox-position]"),
    announce: dialog.querySelector("[data-lightbox-announce]"),
  };

  var status = document.getElementById("gallery-status");

  var EXIF_ORDER = ["camera", "lens", "focal", "aperture", "shutter", "iso"];

  var state = { tag: "", photo: "" };
  var syncing = false;  // true while we open/close the dialog ourselves
  var painted = false;  // the first render is the page as delivered, not a change

  /* --------------------------------------------------------------- state */

  // A photo outside the active tag wins: drop the filter rather than show
  // an empty grid behind it.
  function normalize(value) {
    var next = { tag: value.tag || "", photo: value.photo || "" };
    if (next.photo && !photosBySlug[next.photo]) next.photo = "";
    if (next.photo && next.tag && photosBySlug[next.photo].tags.indexOf(next.tag) === -1) {
      next.tag = "";
    }
    return next;
  }

  // A hand-mangled hash (`#tag=%`) makes decodeURIComponent throw; a broken
  // URL should degrade to the unfiltered grid, not a dead page.
  function decode(text) {
    try {
      return decodeURIComponent(text);
    } catch (error) {
      return "";
    }
  }

  function readHash() {
    var found = { tag: "", photo: "" };
    window.location.hash.replace(/^#/, "").split("&").forEach(function (pair) {
      var parts = pair.split("=");
      var key = decode(parts[0] || "");
      if (key === "tag" || key === "photo") found[key] = decode(parts[1] || "");
    });
    return found;
  }

  function hashFor(value) {
    var parts = [];
    if (value.tag) parts.push("tag=" + encodeURIComponent(value.tag));
    if (value.photo) parts.push("photo=" + encodeURIComponent(value.photo));
    return parts.length
      ? "#" + parts.join("&")
      : window.location.pathname + window.location.search;
  }

  function setState(next, mode) {
    state = normalize(next);
    var url = hashFor(state);
    if (mode === "push") history.pushState(state, "", url);
    else history.replaceState(state, "", url);
    render();
  }

  function visiblePhotos() {
    return data.photos.filter(function (photo) {
      return !state.tag || photo.tags.indexOf(state.tag) !== -1;
    });
  }

  function indexOf(list, slug) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].slug === slug) return i;
    }
    return 0;
  }

  /* -------------------------------------------------------------- render */

  function render() {
    chips.forEach(function (chip) {
      var active = (chip.getAttribute("data-tag") || "") === state.tag;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });

    var shown = 0;
    tiles.forEach(function (tile) {
      var tags = (tile.getAttribute("data-tags") || "").split(" ");
      var match = !state.tag || tags.indexOf(state.tag) !== -1;
      tile.hidden = !match;
      if (match) shown += 1;
    });
    // Year headings describe the full gallery; a tag view is one flat run.
    yearRows.forEach(function (row) {
      row.hidden = Boolean(state.tag);
    });

    if (noMatches) noMatches.hidden = shown !== 0;

    if (status && painted) {
      status.textContent = data.strings.filterResult
        .replace("{tag}", state.tag ? data.tags[state.tag] || state.tag : data.strings.all)
        .replace("{n}", shown)
        .replace("{total}", data.photos.length);
    }
    painted = true;

    document.documentElement.classList.toggle("lightbox-open", Boolean(state.photo));

    if (state.photo) openDialog(state.photo);
    else closeDialog();
  }

  function escapeAttr(text) {
    return String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function pictureMarkup(photo) {
    var full = photo.full;
    var html = "";
    full.sources.forEach(function (source) {
      html +=
        '<source type="' + source.type + '" srcset="' + source.srcset +
        '" sizes="' + full.sizes + '">';
    });
    return (
      html +
      '<img src="' + full.img.url + '" srcset="' + full.img.srcset +
      '" sizes="' + full.sizes + '" width="' + full.img.width +
      '" height="' + full.img.height + '" alt="' + escapeAttr(photo.title) + '">'
    );
  }

  function exifLine(exif) {
    if (!exif) return "";
    return EXIF_ORDER
      .filter(function (key) { return exif[key]; })
      .map(function (key) { return key === "iso" ? "ISO " + exif[key] : String(exif[key]); })
      .join(" · ");
  }

  function renderTags(photo) {
    view.tags.textContent = "";
    photo.tags.forEach(function (slug) {
      var item = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.setAttribute("data-tag", slug);
      button.textContent = data.tags[slug] || slug;
      item.appendChild(button);
      view.tags.appendChild(item);
    });
  }

  function openDialog(slug) {
    var photo = photosBySlug[slug];
    if (!photo) return;

    view.picture.innerHTML = pictureMarkup(photo);
    view.title.textContent = photo.title;
    view.description.textContent = photo.description || "";
    view.exif.textContent = exifLine(photo.exif);
    renderTags(photo);

    var list = visiblePhotos();
    var position = data.strings.position
      .replace("{n}", indexOf(list, slug) + 1)
      .replace("{total}", list.length);
    view.position.textContent = position;
    if (view.announce) view.announce.textContent = photo.title + ", " + position;

    if (!dialog.open) {
      syncing = true;
      dialog.showModal();
      syncing = false;
    }
  }

  function closeDialog() {
    if (!dialog.open) return;
    syncing = true;
    dialog.close();
    syncing = false;
  }

  function step(delta) {
    if (!state.photo) return;
    var list = visiblePhotos();
    if (!list.length) return;
    var next = list[(indexOf(list, state.photo) + delta + list.length) % list.length];
    setState({ tag: state.tag, photo: next.slug }, "replace");
  }

  /* -------------------------------------------------------------- events */

  grid.addEventListener("click", function (event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest(".tile__link");
    if (!link) return;
    event.preventDefault();
    setState(
      { tag: state.tag, photo: link.closest(".tile").getAttribute("data-slug") },
      "push"
    );
  });

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var tag = chip.getAttribute("data-tag") || "";
      setState({ tag: tag === state.tag ? "" : tag, photo: "" }, "replace");
    });
  });

  dialog.addEventListener("click", function (event) {
    if (event.target.closest("[data-lightbox-prev]")) return step(-1);
    if (event.target.closest("[data-lightbox-next]")) return step(1);

    if (event.target.closest("[data-lightbox-close]")) {
      return setState({ tag: state.tag, photo: "" }, "replace");
    }

    var tagButton = event.target.closest("[data-tag]");
    if (tagButton) {
      return setState({ tag: tagButton.getAttribute("data-tag"), photo: "" }, "replace");
    }

    // Clicks that land on the dialog itself are the backdrop.
    if (event.target === dialog) setState({ tag: state.tag, photo: "" }, "replace");
  });

  // Esc and backdrop dismissal close the dialog natively; fold that back in.
  dialog.addEventListener("close", function () {
    if (syncing) return;
    setState({ tag: state.tag, photo: "" }, "replace");
  });

  document.addEventListener("keydown", function (event) {
    if (!dialog.open) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  });

  // Back/forward fires popstate; editing the hash in the address bar while
  // already on the page fires only hashchange. Both mean "the URL moved
  // without us" — re-read it, and let setState correct an invalid one.
  function syncFromUrl() {
    setState(readHash(), "replace");
  }

  window.addEventListener("popstate", syncFromUrl);
  window.addEventListener("hashchange", syncFromUrl);

  // Initial paint also normalises a hand-typed or stale hash.
  syncFromUrl();
})();
