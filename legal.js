// Rellena el correo de contacto desde config.js en las páginas públicas (privacidad, borrar cuenta).
(function () {
  var mail = (window.APP_CONFIG && window.APP_CONFIG.contactEmail) || '';
  document.querySelectorAll('[data-contact]').forEach(function (el) {
    if (mail) {
      var a = document.createElement('a');
      a.href = 'mailto:' + mail;
      a.textContent = mail;
      el.replaceChildren(a);
    } else {
      el.textContent = 'el correo de soporte que aparece en la ficha de 3678% en Google Play';
    }
  });
})();
