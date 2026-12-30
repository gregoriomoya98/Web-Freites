/* Extraído de Index.html para permitir Content-Security-Policy sin unsafe-inline */
    /* Carrusel de la portada: selección con botones y cambio automático cada 6 s */
    (function () {
      var root = document.querySelector('[data-carousel]');
      if (!root) return;

      var slides = root.querySelectorAll('.hero-carousel__slide');
      var dots = root.querySelectorAll('.hero-carousel__dot');
      if (slides.length < 2) return;
      var current = 0;
      var timer = null;
      var INTERVAL = 6000;

      function show(index) {
        current = (index + slides.length) % slides.length;
        slides.forEach(function (slide, i) {
          slide.classList.toggle('is-active', i === current);
          slide.setAttribute('aria-hidden', i === current ? 'false' : 'true');
        });
        dots.forEach(function (dot, i) {
          dot.classList.toggle('is-active', i === current);
          dot.setAttribute('aria-pressed', i === current ? 'true' : 'false');
        });
      }

      function stop() {
        if (timer) { clearInterval(timer); timer = null; }
      }

      function start() {
        stop();
        if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        timer = window.setInterval(function () { show(current + 1); }, INTERVAL);
      }

      dots.forEach(function (dot, i) {
        dot.addEventListener('click', function () {
          show(i);
          start();
        });
      });

      /* No pausar por hover: evita que quede detenido si no se dispara mouseleave. */
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop();
        else start();
      });

      start();
    })();
  
