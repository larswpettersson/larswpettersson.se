// Temaväxlare (komponenten Theme i HFA DS: en 44 × 24 switch med sol och måne).
// Utan JavaScript följer sidan systemets tema (prefers-color-scheme).
(function () {
  var root = document.documentElement;
  var btn = document.querySelector(".theme-toggle");
  if (!btn) return;
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function current() {
    return root.dataset.theme || (media.matches ? "dark" : "light");
  }
  function render() {
    btn.setAttribute("aria-checked", String(current() === "dark"));
  }

  btn.hidden = false;
  btn.addEventListener("click", function () {
    var next = current() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    render();
  });
  media.addEventListener("change", render);
  render();
})();
