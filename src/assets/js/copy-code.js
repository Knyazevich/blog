/* Adds a "copy" button to every code block. The only JS on the site.
   Each <pre> is wrapped in a positioned div so the button stays put when a
   wide code block scrolls horizontally. */
(function () {
  var strings = document.documentElement.lang === "en"
    ? { copy: "Copy", copied: "Copied", label: "Copy code to clipboard" }
    : { copy: "Копіювати", copied: "Скопійовано", label: "Скопіювати код" };

  if (!navigator.clipboard) return;

  document.querySelectorAll(".prose pre").forEach(function (pre) {
    var wrapper = document.createElement("div");
    wrapper.className = "code-block";
    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);

    var button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = strings.copy;
    button.setAttribute("aria-label", strings.label);

    button.addEventListener("click", function () {
      var code = pre.querySelector("code") || pre;
      navigator.clipboard.writeText(code.innerText).then(function () {
        button.textContent = strings.copied;
        button.dataset.copied = "true";
        setTimeout(function () {
          button.textContent = strings.copy;
          delete button.dataset.copied;
        }, 1600);
      });
    });

    wrapper.appendChild(button);
  });
})();
