// Gör om "mail <at> domän" till en klickbar e-postlänk. Adressen står inte
// färdig i HTML-koden, vilket försvårar för enkla adressinsamlare.
(function () {
  var el = document.querySelector(".contact__email");
  if (!el) return;
  var addr = el.dataset.user + "@" + el.dataset.domain;
  var a = document.createElement("a");
  a.href = "mailto:" + addr;
  a.textContent = addr;
  el.replaceChildren(a);
})();
