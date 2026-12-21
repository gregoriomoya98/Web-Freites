/* Instagram en Inicio: muestra hasta 3 publicaciones destacadas (tabla instagram_destacadas de Supabase)
   y el botón al perfil. Las publicaciones se guardan en el navegador durante 1 hora. */
(function () {
  'use strict';

  var PERFIL = 'https://www.instagram.com/munfreitesanz/';
  var SUPABASE_URL = 'https://bkpdpycmiwvfoqahbjmo.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_glSr4d_PvbQpGOgSDsS2BQ_K5Kvi6cV';
  var CLAVE_CACHE = 'instagramDestacadas';
  var TTL_CACHE = 60 * 60 * 1000; /* 1 hora */

  function leerCache() {
    try {
      var guardado = JSON.parse(window.localStorage.getItem(CLAVE_CACHE) || 'null');
      if (guardado && Date.now() - guardado.t < TTL_CACHE) return guardado.v;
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
      if (!r.ok) throw new Error('error');
      return r.json();
    });
  }

  /* Convierte un enlace de post o reel en la dirección de inserción oficial */
  function urlEmbed(enlace) {
    var m = String(enlace || '').match(/instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)/);
    return m ? 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/embed' : null;
  }

  /* Cada publicación va en un contenedor de tamaño fijo, con esqueleto mientras carga */
  function crearEmbed(src) {
    var caja = document.createElement('div');
    caja.className = 'instagram-embed';

    var esqueleto = document.createElement('div');
    esqueleto.className = 'instagram-embed__esqueleto';
    esqueleto.setAttribute('aria-hidden', 'true');

    var iframe = document.createElement('iframe');
    iframe.src = src;
    iframe.title = 'Publicación de Instagram de la Alcaldía';
    iframe.loading = 'lazy';
    iframe.scrolling = 'no';

    var marcarCargado = function () { caja.classList.add('is-cargado'); };
    iframe.addEventListener('load', marcarCargado);
    /* Si Instagram tarda demasiado, se quita el esqueleto de todos modos */
    window.setTimeout(marcarCargado, 8000);

    caja.append(esqueleto, iframe);
    return caja;
  }

  function mostrarPublicaciones(contenedor, filas) {
    var urls = (filas || []).map(function (f) { return urlEmbed(f.enlace); }).filter(Boolean).slice(0, 3);
    if (!urls.length) return;

    var grid = document.createElement('div');
    grid.className = 'instagram-grid';
    urls.forEach(function (src) { grid.appendChild(crearEmbed(src)); });
    contenedor.insertBefore(grid, contenedor.querySelector('.instagram-perfil'));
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
    if (cache) {
      mostrarPublicaciones(contenedor, cache);
      return;
    }
    consultar().then(function (filas) {
      guardarCache(filas);
      mostrarPublicaciones(contenedor, filas);
    }).catch(function () { /* sin publicaciones: se muestra solo el botón */ });
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
