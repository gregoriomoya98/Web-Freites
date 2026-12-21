/* Instagram en Inicio: tres tarjetas fijas con skeleton y publicaciones oficiales. */
(function () {
  'use strict';

  var PERFIL = 'https://www.instagram.com/munfreitesanz/';
  var SUPABASE_URL = 'https://bkpdpycmiwvfoqahbjmo.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_glSr4d_PvbQpGOgSDsS2BQ_K5Kvi6cV';
  var CLAVE_CACHE = 'instagramDestacadas';
  var TTL_CACHE = 60 * 60 * 1000;
  var URL_SCRIPT_INSTAGRAM = 'https://www.instagram.com/embed.js';
  var CANTIDAD_TARJETAS = 3;
  var TIEMPO_MAXIMO_EMBED = 20000;

  function leerCache() {
    try {
      var guardado = JSON.parse(window.localStorage.getItem(CLAVE_CACHE) || 'null');
      if (guardado && Date.now() - guardado.t < TTL_CACHE && Array.isArray(guardado.v)) {
        return guardado.v;
      }
    } catch (e) { /* El almacenamiento puede estar deshabilitado. */ }
    return null;
  }

  function guardarCache(valor) {
    try {
      window.localStorage.setItem(CLAVE_CACHE, JSON.stringify({ t: Date.now(), v: valor }));
    } catch (e) { /* La página funciona sin caché. */ }
  }

  function consultar() {
    return fetch(SUPABASE_URL + '/rest/v1/instagram_destacadas?select=enlace&activo=eq.true&order=orden.asc&limit=3', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    }).then(function (respuesta) {
      if (!respuesta.ok) throw new Error('No se pudieron consultar las publicaciones destacadas');
      return respuesta.json();
    });
  }

  function urlPublicacion(enlace) {
    var coincidencia = String(enlace || '').match(/^https?:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)/i);
    return coincidencia
      ? 'https://www.instagram.com/' + coincidencia[1].toLowerCase() + '/' + coincidencia[2] + '/'
      : null;
  }

  function crearElemento(etiqueta, clase) {
    var elemento = document.createElement(etiqueta);
    elemento.className = clase;
    return elemento;
  }

  function crearEsqueleto() {
    var esqueleto = crearElemento('div', 'instagram-embed__esqueleto');
    esqueleto.setAttribute('aria-hidden', 'true');

    var cabecera = crearElemento('div', 'instagram-skeleton__cabecera');
    cabecera.appendChild(crearElemento('span', 'instagram-skeleton__avatar'));

    var lineas = crearElemento('span', 'instagram-skeleton__lineas');
    lineas.appendChild(crearElemento('span', 'instagram-skeleton__barra'));
    lineas.appendChild(crearElemento('span', 'instagram-skeleton__barra instagram-skeleton__barra--corta'));
    cabecera.appendChild(lineas);

    var medio = crearElemento('div', 'instagram-skeleton__medio');

    var pie = crearElemento('div', 'instagram-skeleton__pie');
    pie.appendChild(crearElemento('span', 'instagram-skeleton__barra'));
    pie.appendChild(crearElemento('span', 'instagram-skeleton__barra instagram-skeleton__barra--corta'));

    esqueleto.appendChild(cabecera);
    esqueleto.appendChild(medio);
    esqueleto.appendChild(pie);
    return esqueleto;
  }

  function crearTarjeta(indice) {
    var tarjeta = crearElemento('article', 'instagram-embed is-cargando');
    tarjeta.setAttribute('aria-label', 'Publicación destacada ' + (indice + 1));
    tarjeta.appendChild(crearEsqueleto());
    return tarjeta;
  }

  function prepararTarjetas(contenedor) {
    var grid = document.getElementById('instagramGrid');
    if (!grid) {
      grid = crearElemento('div', 'instagram-grid');
      grid.id = 'instagramGrid';
      contenedor.appendChild(grid);
    }

    var tarjetas = Array.prototype.slice.call(grid.querySelectorAll('.instagram-embed'));
    while (tarjetas.length < CANTIDAD_TARJETAS) {
      var nueva = crearTarjeta(tarjetas.length);
      grid.appendChild(nueva);
      tarjetas.push(nueva);
    }

    tarjetas.slice(CANTIDAD_TARJETAS).forEach(function (sobrante) {
      sobrante.remove();
    });
    tarjetas = tarjetas.slice(0, CANTIDAD_TARJETAS);

    tarjetas.forEach(function (tarjeta, indice) {
      tarjeta.classList.remove('is-cargado', 'is-error', 'is-vacio');
      tarjeta.classList.add('is-cargando');
      tarjeta.setAttribute('aria-label', 'Publicación destacada ' + (indice + 1));
      if (!tarjeta.querySelector('.instagram-embed__esqueleto')) {
        tarjeta.appendChild(crearEsqueleto());
      }
    });

    grid.setAttribute('aria-live', 'polite');
    grid.setAttribute('aria-busy', 'true');
    return { grid: grid, tarjetas: tarjetas };
  }

  function limpiarEstado(tarjeta) {
    var estado = tarjeta.querySelector('.instagram-embed__estado');
    if (estado) estado.remove();
    var anterior = tarjeta.querySelector('blockquote.instagram-media');
    if (anterior) anterior.remove();
  }

  function mostrarEstado(tarjeta, mensaje, enlace, clase) {
    limpiarEstado(tarjeta);
    tarjeta.classList.remove('is-cargando', 'is-cargado');
    tarjeta.classList.add(clase || 'is-error');

    var estado = crearElemento('div', 'instagram-embed__estado');
    var texto = document.createElement('p');
    texto.textContent = mensaje;
    estado.appendChild(texto);

    var vinculo = document.createElement('a');
    vinculo.href = enlace || PERFIL;
    vinculo.target = '_blank';
    vinculo.rel = 'noopener noreferrer';
    vinculo.textContent = enlace ? 'Ver publicación en Instagram' : 'Visitar Instagram';
    estado.appendChild(vinculo);
    tarjeta.appendChild(estado);
  }

  function crearEmbed(tarjeta, url) {
    limpiarEstado(tarjeta);
    tarjeta.classList.remove('is-error', 'is-vacio', 'is-cargado');
    tarjeta.classList.add('is-cargando');

    var publicacion = document.createElement('blockquote');
    publicacion.className = 'instagram-media';
    publicacion.setAttribute('data-instgrm-permalink', url);
    publicacion.setAttribute('data-instgrm-version', '14');

    var enlace = document.createElement('a');
    enlace.href = url;
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    enlace.textContent = 'Ver esta publicación en Instagram';
    publicacion.appendChild(enlace);
    tarjeta.appendChild(publicacion);

    var finalizada = false;
    var observador = null;
    var temporizador = window.setTimeout(function () {
      if (finalizada) return;
      finalizada = true;
      if (observador) observador.disconnect();
      mostrarEstado(tarjeta, 'Esta publicación está tardando en cargar.', url, 'is-error');
    }, TIEMPO_MAXIMO_EMBED);

    function marcarCargada() {
      if (finalizada) return;
      finalizada = true;
      window.clearTimeout(temporizador);
      if (observador) observador.disconnect();
      tarjeta.classList.remove('is-cargando', 'is-error');
      tarjeta.classList.add('is-cargado');
      var estado = tarjeta.querySelector('.instagram-embed__estado');
      if (estado) estado.remove();
    }

    function detectarIframe() {
      var iframe = tarjeta.querySelector('iframe');
      if (!iframe || iframe.getAttribute('data-instagram-load-listener') === 'true') return;
      iframe.setAttribute('data-instagram-load-listener', 'true');
      iframe.addEventListener('load', marcarCargada, { once: true });
    }

    if (typeof MutationObserver !== 'undefined') {
      observador = new MutationObserver(detectarIframe);
      observador.observe(tarjeta, { childList: true, subtree: true });
    }
    detectarIframe();
  }

  var MAX_INTENTOS_SCRIPT_INSTAGRAM = 3;
  var intentosScriptInstagram = 0;
  var temporizadorReintentoInstagram = null;

  function procesarEmbeds() {
    if (window.instgrm && window.instgrm.Embeds &&
        typeof window.instgrm.Embeds.process === 'function') {
      window.instgrm.Embeds.process();
    }
  }

  function programarReintentoInstagram() {
    if (intentosScriptInstagram >= MAX_INTENTOS_SCRIPT_INSTAGRAM ||
        temporizadorReintentoInstagram !== null) return;

    temporizadorReintentoInstagram = window.setTimeout(function () {
      temporizadorReintentoInstagram = null;
      cargarScriptInstagram();
    }, 1500 * intentosScriptInstagram);
  }

  function cargarScriptInstagram() {
    if (window.instgrm && window.instgrm.Embeds &&
        typeof window.instgrm.Embeds.process === 'function') {
      if (temporizadorReintentoInstagram !== null) {
        window.clearTimeout(temporizadorReintentoInstagram);
        temporizadorReintentoInstagram = null;
      }
      procesarEmbeds();
      return;
    }

    if (document.querySelector('script[data-instagram-embed="true"]')) return;
    if (intentosScriptInstagram >= MAX_INTENTOS_SCRIPT_INSTAGRAM) return;

    intentosScriptInstagram++;
    var script = document.createElement('script');
    script.src = URL_SCRIPT_INSTAGRAM;
    script.async = true;
    script.setAttribute('data-instagram-embed', 'true');

    script.onload = function () {
      if (window.instgrm && window.instgrm.Embeds &&
          typeof window.instgrm.Embeds.process === 'function') {
        intentosScriptInstagram = 0;
        procesarEmbeds();
      } else {
        script.remove();
        programarReintentoInstagram();
      }
    };

    script.onerror = function () {
      script.remove();
      programarReintentoInstagram();
    };

    document.head.appendChild(script);
  }

  function mostrarPublicaciones(tarjetas, filas) {
    var urls = (Array.isArray(filas) ? filas : [])
      .map(function (fila) { return urlPublicacion(fila && fila.enlace); })
      .filter(Boolean)
      .slice(0, CANTIDAD_TARJETAS);

    tarjetas.forEach(function (tarjeta, indice) {
      if (urls[indice]) {
        crearEmbed(tarjeta, urls[indice]);
      } else {
        mostrarEstado(
          tarjeta,
          urls.length ? 'Próximamente otra publicación destacada.' : 'No hay publicaciones destacadas disponibles.',
          null,
          'is-vacio'
        );
      }
    });

    var grid = tarjetas[0] && tarjetas[0].parentElement;
    if (grid) grid.setAttribute('aria-busy', 'false');
    if (urls.length) cargarScriptInstagram();
  }

  function iniciar() {
    var seccion = document.getElementById('instagramSeccion');
    if (!seccion) return;

    var contenedor = seccion.querySelector('.container') || seccion;
    var boton = contenedor.querySelector('.instagram-perfil');
    if (!boton) {
      boton = document.createElement('a');
      boton.className = 'instagram-perfil';
      boton.href = PERFIL;
      boton.target = '_blank';
      boton.rel = 'noopener noreferrer';
      boton.textContent = 'Ver más publicaciones de @munfreitesanz →';
      contenedor.appendChild(boton);
    }

    seccion.hidden = false;
    var interfaz = prepararTarjetas(contenedor);
    var cache = leerCache();

    if (cache !== null) {
      mostrarPublicaciones(interfaz.tarjetas, cache);
      return;
    }

    consultar().then(function (filas) {
      guardarCache(filas);
      mostrarPublicaciones(interfaz.tarjetas, filas);
    }).catch(function () {
      interfaz.tarjetas.forEach(function (tarjeta) {
        mostrarEstado(tarjeta, 'No se pudo cargar esta publicación.', null, 'is-error');
      });
      interfaz.grid.setAttribute('aria-busy', 'false');
    });
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
