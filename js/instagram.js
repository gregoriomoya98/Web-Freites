/* Instagram en Inicio: muestra hasta 3 publicaciones destacadas de Supabase
   mediante el mecanismo oficial de inserción de Instagram. */
(function () {
  'use strict';

  var PERFIL = 'https://www.instagram.com/munfreitesanz/';
  var SUPABASE_URL = 'https://bkpdpycmiwvfoqahbjmo.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_glSr4d_PvbQpGOgSDsS2BQ_K5Kvi6cV';
  var CLAVE_CACHE = 'instagramDestacadas';
  var TTL_CACHE = 60 * 60 * 1000; /* 1 hora */
  var URL_SCRIPT_INSTAGRAM = 'https://www.instagram.com/embed.js';

  function leerCache() {
    try {
      var guardado = JSON.parse(window.localStorage.getItem(CLAVE_CACHE) || 'null');
      if (guardado && Date.now() - guardado.t < TTL_CACHE && Array.isArray(guardado.v)) {
        return guardado.v;
      }
    } catch (e) { /* sin almacenamiento */ }
    return null;
  }

  function guardarCache(valor) {
    try {
      window.localStorage.setItem(CLAVE_CACHE, JSON.stringify({ t: Date.now(), v: valor }));
    } catch (e) { /* sin almacenamiento */ }
  }

  function consultar() {
    return fetch(SUPABASE_URL + '/rest/v1/instagram_destacadas?select=enlace&activo=eq.true&order=orden.asc&limit=3', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    }).then(function (r) {
      if (!r.ok) throw new Error('No se pudieron consultar las publicaciones destacadas');
      return r.json();
    });
  }

  /* Acepta publicaciones y reels públicos; normaliza el enlace y descarta parámetros. */
  function urlPublicacion(enlace) {
    var m = String(enlace || '').match(/^https?:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)/i);
    return m ? 'https://www.instagram.com/' + m[1].toLowerCase() + '/' + m[2] + '/' : null;
  }

  function crearEmbed(url) {
    var caja = document.createElement('div');
    caja.className = 'instagram-embed';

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

    caja.appendChild(publicacion);
    return caja;
  }

  function procesarEmbeds() {
    if (window.instgrm && window.instgrm.Embeds &&
        typeof window.instgrm.Embeds.process === 'function') {
      window.instgrm.Embeds.process();
    }
  }

  var MAX_INTENTOS_SCRIPT_INSTAGRAM = 3;
  var intentosScriptInstagram = 0;
  var temporizadorReintentoInstagram = null;

  function programarReintentoInstagram() {
    if (intentosScriptInstagram >= MAX_INTENTOS_SCRIPT_INSTAGRAM ||
        temporizadorReintentoInstagram !== null) {
      return;
    }

    /* Reintentos limitados para cubrir fallos transitorios de red o del navegador. */
    var espera = 1500 * intentosScriptInstagram;
    temporizadorReintentoInstagram = window.setTimeout(function () {
      temporizadorReintentoInstagram = null;
      cargarScriptInstagram();
    }, espera);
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

    /* No duplicar una descarga que todavía está en curso. */
    if (document.querySelector('script[data-instagram-embed="true"]')) {
      return;
    }

    if (intentosScriptInstagram >= MAX_INTENTOS_SCRIPT_INSTAGRAM) {
      return;
    }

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
        return;
      }

      /* Si el archivo respondió pero no inicializó la API, permitir otro intento. */
      script.remove();
      programarReintentoInstagram();
    };

    script.onerror = function () {
      /* Eliminar el elemento fallido: conservarlo impediría que un reintento lo sustituya. */
      script.remove();
      programarReintentoInstagram();
    };

    document.head.appendChild(script);
  }

  function mostrarPublicaciones(contenedor, filas) {
    var urls = (filas || [])
      .map(function (fila) { return urlPublicacion(fila.enlace); })
      .filter(Boolean)
      .slice(0, 3);

    if (!urls.length) return;

    var grid = document.createElement('div');
    grid.className = 'instagram-grid';
    urls.forEach(function (url) {
      grid.appendChild(crearEmbed(url));
    });

    contenedor.insertBefore(grid, contenedor.querySelector('.instagram-perfil'));
    cargarScriptInstagram();
  }

  function iniciar() {
    var seccion = document.getElementById('instagramSeccion');
    if (!seccion) return;

    var contenedor = seccion.querySelector('.container') || seccion;
    var boton = document.createElement('a');
    boton.className = 'instagram-perfil';
    boton.href = PERFIL;
    boton.target = '_blank';
    boton.rel = 'noopener noreferrer';
    boton.textContent = 'Ver más publicaciones de @munfreitesanz →';
    contenedor.appendChild(boton);
    seccion.hidden = false;

    var cache = leerCache();
    if (cache !== null) {
      mostrarPublicaciones(contenedor, cache);
      return;
    }

    consultar().then(function (filas) {
      guardarCache(filas);
      mostrarPublicaciones(contenedor, filas);
    }).catch(function () {
      /* Ante un fallo de red se conserva el acceso al perfil oficial. */
    });
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
