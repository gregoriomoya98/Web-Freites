/* Parroquias de El Municipio: clic en una tarjeta muestra su detalle y carrusel */
    /* Parroquias: clic en una tarjeta la deja activa a la izquierda con su detalle y carrusel */
    (function () {
      var FOTOS = {
        'Cantaura': [
          './assets/parroquias/cantaura/01.jpg',
          './assets/parroquias/cantaura/02.jpg',
          './assets/parroquias/cantaura/03.jpg',
          './assets/parroquias/cantaura/04.jpg',
          './assets/parroquias/cantaura/05.jpg',
          './assets/parroquias/cantaura/06.jpg',
          './assets/parroquias/cantaura/07.jpg'
        ],
        'Libertador': [
          './assets/parroquias/libertador/01.jpg',
          './assets/parroquias/libertador/02.jpg',
          './assets/parroquias/libertador/03.jpg',
          './assets/parroquias/libertador/04.jpg',
          './assets/parroquias/libertador/05.jpg',
          './assets/parroquias/libertador/06.jpg'
        ],
        'Santa Rosa': [
          './assets/parroquias/santa-rosa/01.jpg',
          './assets/parroquias/santa-rosa/02.jpg',
          './assets/parroquias/santa-rosa/03.jpg',
          './assets/parroquias/santa-rosa/04.jpg',
          './assets/parroquias/santa-rosa/05.jpg'
        ],
        'Urica': [
          './assets/parroquias/urica/01.jpg'
        ]
      };

      /* Punto de enfoque de cada foto (x y), según el sujeto principal analizado */
      var POSICIONES = {
        'cantaura/01.jpg': '50% 45%',
        'cantaura/02.jpg': '40% 8%',
        'cantaura/03.jpg': '30% 50%',
        'cantaura/04.jpg': '50% 50%',
        'cantaura/05.jpg': '50% 50%',
        'cantaura/06.jpg': '50% 35%',
        'cantaura/07.jpg': '50% 55%',
        'libertador/01.jpg': '50% 60%',
        'libertador/02.jpg': '40% 50%',
        'libertador/03.jpg': '60% 50%',
        'libertador/04.jpg': '45% 55%',
        'libertador/05.jpg': '50% 60%',
        'libertador/06.jpg': '50% 55%',
        'santa-rosa/01.jpg': '50% 40%',
        'santa-rosa/02.jpg': '50% 75%',
        'santa-rosa/03.jpg': '45% 55%',
        'santa-rosa/04.jpg': '45% 50%',
        'santa-rosa/05.jpg': '35% 30%',
        'urica/01.jpg': '50% 80%'
      };

      var TIEMPO_CAMBIO = 5000;
      var DURACION_SALIDA = 320;
      var DURACION_VUELO = 520;
      var EASING = 'cubic-bezier(0.22, 0.61, 0.36, 1)';
      var reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function iniciar() {
        var data = window.FREITES_DATA;
        var wrap = document.getElementById('parroquiasWrap');
        var grid = document.getElementById('parroquiasGrid');
        var det = document.getElementById('parroquiaDetalle');
        if (!data || !data.parroquias || !wrap || !grid || !det) return;

        grid.classList.add('parroquias-grid--interactivo');
        var activa = null;
        var timerCambio = null;
        var timerCarrusel = null;
        var timerEntrada = null;

        function tarjetas() {
          return Array.prototype.slice.call(grid.querySelectorAll('.parroquia-card'));
        }

        tarjetas().forEach(function (card, i) {
          card.dataset.index = i;
          card.setAttribute('role', 'button');
          card.setAttribute('tabindex', '0');
          card.setAttribute('aria-pressed', 'false');
        });

        /* Anima la altura del contenedor al cambiar entre cuadrícula y detalle. */
        function transicionarAltura(accion) {
          if (reducirMovimiento) { accion(); return; }

          var alturaInicial = wrap.getBoundingClientRect().height;
          wrap.style.height = alturaInicial + 'px';
          wrap.style.overflow = 'hidden';
          accion();

          /* Medir la altura natural sin la restricción temporal. scrollHeight no sirve
             aquí al reducir: con una altura fija puede devolver como mínimo la altura
             del propio contenedor y ocultar que el contenido ahora es más pequeño. */
          wrap.style.height = 'auto';
          var alturaFinal = wrap.getBoundingClientRect().height;
          wrap.style.height = alturaInicial + 'px';

          if (!wrap.animate || Math.abs(alturaFinal - alturaInicial) < 2) {
            wrap.style.height = '';
            wrap.style.overflow = '';
            return;
          }

          var animacion = wrap.animate(
            [{ height: alturaInicial + 'px' }, { height: alturaFinal + 'px' }],
            { duration: 560, easing: EASING }
          );
          animacion.onfinish = function () {
            wrap.style.height = '';
            wrap.style.overflow = '';
          };
          animacion.oncancel = function () {
            wrap.style.height = '';
            wrap.style.overflow = '';
          };
        }

        /* Anima la tarjeta desde su posición anterior (r1) hasta la nueva (r2) */
        function volar(card, r1, r2) {
          if (reducirMovimiento || !card.animate || !r1 || !r2 || !r2.width || !r2.height) return;
          var dx = r1.left - r2.left;
          var dy = r1.top - r2.top;
          var sx = r1.width / r2.width;
          var sy = r1.height / r2.height;
          card.animate([
            { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + sx + ', ' + sy + ')', transformOrigin: '0 0' },
            { transform: 'none', transformOrigin: '0 0' }
          ], { duration: DURACION_VUELO, easing: EASING });
        }

        function detenerCarrusel() {
          if (timerCarrusel) { clearInterval(timerCarrusel); timerCarrusel = null; }
        }

        function carruselHTML(fotos, nombre) {
          var unica = fotos.length < 2 ? ' is-unica' : '';
          var slides = fotos.map(function (src, i) {
            return '<figure class="carrusel-parroquia__slide' + (i === 0 ? ' is-active' : '') + '">' +
              '<img class="carrusel-parroquia__foto" src="' + src + '" alt="Foto ' + (i + 1) + ' de la parroquia ' + nombre + '" loading="lazy" style="object-position:' + (POSICIONES[src.split('/assets/parroquias/')[1]] || '50% 50%') + '" />' +
              '</figure>';
          }).join('');
          var dots = fotos.map(function (_, i) {
            return '<button type="button" class="carrusel-parroquia__dot' + (i === 0 ? ' is-active' : '') +
              '" data-i="' + i + '" aria-label="Ver foto ' + (i + 1) + '"></button>';
          }).join('');
          return '<div class="carrusel-parroquia' + unica + '" data-carrusel>' + slides +
            '<button type="button" class="carrusel-parroquia__btn carrusel-parroquia__btn--prev" data-prev aria-label="Foto anterior">&#8249;</button>' +
            '<button type="button" class="carrusel-parroquia__btn carrusel-parroquia__btn--next" data-next aria-label="Foto siguiente">&#8250;</button>' +
            '<div class="carrusel-parroquia__dots">' + dots + '</div>' +
            '</div>';
        }

        function iniciarCarrusel() {
          var root = det.querySelector('[data-carrusel]');
          if (!root) return;
          var slides = root.querySelectorAll('.carrusel-parroquia__slide');
          var dots = root.querySelectorAll('.carrusel-parroquia__dot');
          var actual = 0;

          function mostrar(i) {
            actual = (i + slides.length) % slides.length;
            slides.forEach(function (s, k) { s.classList.toggle('is-active', k === actual); });
            dots.forEach(function (d, k) { d.classList.toggle('is-active', k === actual); });
          }

          function reiniciarAuto() {
            detenerCarrusel();
            if (slides.length > 1) {
              timerCarrusel = setInterval(function () { mostrar(actual + 1); }, TIEMPO_CAMBIO);
            }
          }

          root.querySelector('[data-prev]').addEventListener('click', function () { mostrar(actual - 1); reiniciarAuto(); });
          root.querySelector('[data-next]').addEventListener('click', function () { mostrar(actual + 1); reiniciarAuto(); });
          dots.forEach(function (d) {
            d.addEventListener('click', function () { mostrar(+d.dataset.i); reiniciarAuto(); });
          });
          root.addEventListener('mouseenter', detenerCarrusel);
          root.addEventListener('mouseleave', reiniciarAuto);

          reiniciarAuto();
        }

        function renderDetalle(p) {
          var fotos = FOTOS[p.nombre] || [];
          det.innerHTML =
            '<div class="parroquia-detalle__top">' +
              '<div><span class="parroquia-detalle__tag">' + p.rol + '</span><h3>' + p.nombre + '</h3></div>' +
              '<button type="button" class="parroquia-detalle__volver" data-volver>Volver</button>' +
            '</div>' +
            '<p>' + p.descripcion + '</p>' +
            '<span class="parroquia-detalle__vocacion">Vocación: ' + p.vocacion + '</span>' +
            carruselHTML(fotos, p.nombre);
          iniciarCarrusel();
        }

        /* Abrir: las demás salen, la activa vuela a la columna izquierda y aparece el detalle */
        function abrir(card) {
          if (activa) reset(false);
          activa = card;

          tarjetas().forEach(function (c) {
            if (c !== card) c.classList.add('is-saliendo');
          });

          timerCambio = setTimeout(function () {
            var r1 = card.getBoundingClientRect();

            transicionarAltura(function () {
              tarjetas().forEach(function (c) {
                if (c !== card) {
                  c.classList.remove('is-saliendo');
                  c.classList.add('is-oculta');
                }
              });
              wrap.classList.add('is-focus');
              card.classList.add('is-activa');
              card.setAttribute('aria-pressed', 'true');

              var r2 = card.getBoundingClientRect();
              volar(card, r1, r2);

              renderDetalle(data.parroquias[+card.dataset.index]);
              det.hidden = false;
              det.classList.remove('is-saliendo');
              void det.offsetWidth;
              det.classList.add('is-visible');
            });
          }, DURACION_SALIDA);
        }

        /* Restablece la cuadrícula; si animar es true, la tarjeta vuela de vuelta y las demás entran */
        function reset(animar) {
          clearTimeout(timerCambio);
          clearTimeout(timerEntrada);
          detenerCarrusel();
          var card = activa;
          activa = null;

          det.hidden = true;
          det.classList.remove('is-visible', 'is-saliendo');
          det.innerHTML = '';

          var r1 = card && animar ? card.getBoundingClientRect() : null;

          wrap.classList.remove('is-focus');
          tarjetas().forEach(function (c) {
            c.classList.remove('is-saliendo', 'is-activa', 'is-oculta');
            c.setAttribute('aria-pressed', 'false');
            if (animar) c.classList.add('is-entrando');
          });

          if (animar && card) {
            volar(card, r1, card.getBoundingClientRect());
            timerEntrada = setTimeout(function () {
              tarjetas().forEach(function (c) { c.classList.remove('is-entrando'); });
            }, 560);
          }
        }

        /* Cerrar: el detalle sale primero y después la cuadrícula regresa con animación */
        function cerrar() {
          if (!activa) return;
          var card = activa;
          clearTimeout(timerCambio);
          detenerCarrusel();
          activa = null;

          det.classList.remove('is-visible');
          det.classList.add('is-saliendo');

          timerCambio = setTimeout(function () {
            transicionarAltura(function () {
              det.hidden = true;
              det.classList.remove('is-saliendo');
              det.innerHTML = '';

              var r1 = card.getBoundingClientRect();
              wrap.classList.remove('is-focus');
              tarjetas().forEach(function (c) {
                c.classList.remove('is-saliendo', 'is-oculta', 'is-activa');
                c.setAttribute('aria-pressed', 'false');
                if (c !== card) c.classList.add('is-entrando');
              });
              volar(card, r1, card.getBoundingClientRect());

              timerEntrada = setTimeout(function () {
                tarjetas().forEach(function (c) { c.classList.remove('is-entrando'); });
              }, 560);

              card.focus({ preventScroll: true });
            });
          }, DURACION_SALIDA);
        }

        grid.addEventListener('click', function (e) {
          var card = e.target.closest('.parroquia-card');
          if (!card) return;
          if (card === activa) { cerrar(); } else { abrir(card); }
        });

        grid.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          var card = e.target.closest('.parroquia-card');
          if (!card) return;
          e.preventDefault();
          if (card === activa) { cerrar(); } else { abrir(card); }
        });

        det.addEventListener('click', function (e) {
          if (e.target.closest('[data-volver]')) cerrar();
        });

        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && activa) cerrar();
        });
      }

      document.addEventListener('DOMContentLoaded', iniciar);
    })();
  
