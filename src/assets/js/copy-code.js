/* Adds a "copy" button to every code block. The only JS on the site.
   Each <pre> is wrapped in a positioned div so the button stays put when a
   wide code block scrolls horizontally. */
(function () {
  var strings = document.documentElement.lang === "en"
    ? { copy: "Copy", copied: "Copied", label: "Copy code to clipboard", copiedLabel: "Code copied to clipboard" }
    : { copy: "Копіювати", copied: "Скопійовано", label: "Скопіювати код", copiedLabel: "Код скопійовано" };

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
    // The visible label flips to "copied", but aria-label wins over text
    // content — so it has to flip too, or the success is never announced.
    button.setAttribute("aria-live", "polite");

    button.addEventListener("click", function () {
      var code = pre.querySelector("code") || pre;
      navigator.clipboard.writeText(code.innerText).then(function () {
        button.textContent = strings.copied;
        button.setAttribute("aria-label", strings.copiedLabel);
        button.dataset.copied = "true";
        setTimeout(function () {
          button.textContent = strings.copy;
          button.setAttribute("aria-label", strings.label);
          delete button.dataset.copied;
        }, 1600);
      }, function () {
        // Clipboard access can be denied (permission, insecure context).
        // Leave the button as it was rather than reject unhandled.
      });
    });

    wrapper.appendChild(button);
  });
})();
