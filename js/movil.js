/* En celulares no hay cursor: la foto de cada parroquia aparece cuando la tarjeta
   queda centrada en la pantalla y se mantiene hasta que sale de esa zona. */
(function () {
  'use strict';

  if (!window.matchMedia('(max-width: 768px)').matches) return;
  if (!('IntersectionObserver' in window)) return;

  document.addEventListener('DOMContentLoaded', function () {
    var tarjetas = document.querySelectorAll('.parroquias-grid .parroquia-card');
    if (!tarjetas.length) return;

    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        entrada.target.classList.toggle('is-enfocada', entrada.isIntersecting);
      });
    }, { rootMargin: '-35% 0px -35% 0px', threshold: 0 });

    tarjetas.forEach(function (t) { observador.observe(t); });
  });
})();
