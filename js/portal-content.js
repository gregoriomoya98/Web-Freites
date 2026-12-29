/* Contenido público del Portal Institucional Freites. La clave publishable es pública; nunca colocar service_role aquí. */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://bkpdpycmiwvfoqahbjmo.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_glSr4d_PvbQpGOgSDsS2BQ_K5Kvi6cV';

  var CATS_NOTICIAS = { 1: 'Gestión municipal', 2: 'Desarrollo social', 3: 'Servicios públicos', 4: 'Cultura y deporte', 5: 'Producción', 6: 'Institucional' };

  /* Inicio: hasta 10 noticias, 5 visibles en escritorio. Noticias: 5 por fila, 3 filas (15) por página */
  var NOTICIAS_INICIO = 10;
  var VISIBLES_INICIO = 3;
  var COLUMNAS = 5;
  var FILAS = 3;
  var POR_PAGINA = COLUMNAS * FILAS;

  /* Tiempos del carrusel de Inicio (ms) */
  var TIEMPO_EXPANDIDA = 4500;
  var TIEMPO_RECOGIDA = 700;

  /* Categorías de trámites: las claves coinciden con los chips de tramites.html */
  var CATS_TRAMITES = { 1: 'Tributos municipales', 2: 'Catastro', 3: 'Registro', 4: 'Social', 5: 'Otros' };

  var SELECT_NOTICIA = 'select=id,titulo,resumen,contenido,categoria_id,imagen_path,fecha_publicacion';

  /* Caché en sesión: evita volver a consultar Supabase al navegar entre páginas */
  var TTL_LISTADO = 5 * 60 * 1000;
  var TTL_TRAMITES = 10 * 60 * 1000;

  function cacheGet(clave, ttl, consulta) {
    try {
      var raw = window.sessionStorage.getItem(clave);
      if (raw) {
        var guardado = JSON.parse(raw);
        if (Date.now() - guardado.t < ttl) return Promise.resolve(guardado.v);
      }
    } catch (e) { /* almacenamiento no disponible: se consulta de nuevo */ }
    return consulta().then(function (valor) {
      try {
        window.sessionStorage.setItem(clave, JSON.stringify({ t: Date.now(), v: valor }));
      } catch (e) { /* cuota llena o bloqueado: se sigue sin caché */ }
      return valor;
    });
  }

  function headers(extra) {
    var h = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function get(tabla, params) {
    return fetch(SUPABASE_URL + '/rest/v1/' + tabla + '?' + params, { headers: headers() }).then(function (r) {
      if (!r.ok) throw new Error('No se pudo consultar el contenido.');
      return r.json();
    });
  }

  /* Igual que get, pero también devuelve el total de registros (cabecera Content-Range) */
  function getConTotal(tabla, params) {
    return fetch(SUPABASE_URL + '/rest/v1/' + tabla + '?' + params, { headers: headers({ Prefer: 'count=exact' }) }).then(function (r) {
      if (!r.ok) throw new Error('No se pudo consultar el contenido.');
      var m = (r.headers.get('content-range') || '').match(/\/(\d+)$/);
      var total = m ? parseInt(m[1], 10) : null;
      return r.json().then(function (rows) { return { rows: rows, total: total }; });
    });
  }

  function escapar(valor) {
    return String(valor == null ? '' : valor).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function portadaNoticia(path) {
    return path ? SUPABASE_URL + '/storage/v1/object/public/portal-noticias/' + encodeURIComponent(path).replace(/%2F/g, '/') : '';
  }

  function fecha(v) {
    return v ? new Date(v).toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  }

  /* Fotografías normalizadas a un marco común para mantener tarjetas uniformes */
  function fotoNoticia(path, clase) {
    var marco = document.createElement('div');
    marco.className = 'noticia-foto is-cargando ' + (clase || '');

    var principal = document.createElement('img');
    principal.className = 'noticia-foto__img';
    principal.src = portadaNoticia(path);
    principal.alt = '';
    principal.loading = 'lazy';

    principal.addEventListener('error', function () {
      marco.classList.remove('is-cargando');
    });

    /* Todas las noticias usan el mismo marco 16:9. La imagen se recorta
       de forma uniforme con object-fit:cover, sin cambiar el tamaño de la tarjeta. */
    principal.addEventListener('load', function () {
      marco.classList.remove('is-cargando');
      marco.classList.add('is-cargado');
    });

    marco.appendChild(principal);
    return marco;
  }

  function estilosCms() {
    if (document.getElementById('portalCmsStyles')) return;
    var s = document.createElement('style');
    s.id = 'portalCmsStyles';
    s.textContent =
      '.cms-empty{padding:24px;text-align:center;color:#64748b}' +
      '.cms-grid > .cms-empty, #noticiasPortalGrid > .cms-empty{grid-column:1 / -1 !important;width:100%;text-align:center}' +

      /* Tarjeta de noticia (listado de Noticias) */
      '.cms-grid--cinco{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:1fr;align-items:stretch;gap:18px}' +
      '.noticia-card{display:flex;flex-direction:column;height:100%;min-width:0;background:#fff;border:1px solid #e5eaf1;border-radius:14px;overflow:hidden;color:#17233b;text-decoration:none;box-shadow:0 6px 18px rgba(15,35,65,.06);transition:transform .25s ease,box-shadow .25s ease}' +
      '.noticia-card:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(15,35,65,.12)}' +
      '.noticia-card:focus-visible{outline:3px solid #f5c400;outline-offset:3px}' +
      '.noticia-foto{position:relative;overflow:hidden;width:100%;aspect-ratio:16/9 !important;flex:0 0 auto;background:#dfe7f3}' +
      '.noticia-foto__img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover !important;object-position:center;display:block}' +
      '.noticia-card--vertical{flex-direction:row}' +
      '.noticia-card--vertical .noticia-foto{width:42%;flex-shrink:0;aspect-ratio:auto;min-height:100%}' +
      '.noticia-card--vertical .noticia-card__body{padding:12px 14px;justify-content:center}' +
      '@media(min-width:901px){.cms-grid--cinco .noticia-card--vertical{grid-column:span 2}}' +
      '.noticia-card__body{display:flex;flex-direction:column;gap:4px;padding:11px 12px;flex:1}' +
      '.noticia-card__meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.7rem;color:#64748b}' +
      '.noticia-card__tag{display:inline-block;padding:.15rem .5rem;border-radius:999px;background:#e8f5e9;color:#166534;font-weight:700;font-size:.68rem}' +
      '.noticia-card__titulo{margin:0;font-size:.92rem;line-height:1.3;color:#123477;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.noticia-card__resumen{margin:0;font-size:.8rem;line-height:1.45;color:#475569;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
      '.noticia-card__pie{margin-top:auto;padding-top:6px;font-size:.8rem;font-weight:700;color:#123477}' +

      /* Paginación */
      '.paginacion{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:8px;margin-top:2rem}' +
      '.paginacion[hidden]{display:none}' +
      '.paginacion button{min-width:40px;height:40px;padding:0 12px;border-radius:10px;border:1px solid #d6dfec;background:#fff;color:#123477;font:inherit;font-weight:600;cursor:pointer;transition:background-color .2s ease}' +
      '.paginacion button:hover:not(:disabled){background:#edf2f8}' +
      '.paginacion button:disabled{opacity:.45;cursor:default}' +
      '.paginacion button.is-activa{background:#123477;border-color:#123477;color:#fff}' +

      /* Inicio: tres noticias que se expanden por turnos */
      '.noticias-tira{display:flex;align-items:center;gap:12px}' +
      '.noticias-tira__ventana{overflow:hidden;flex:1;min-width:0;padding:6px 2px}' +
      '.noticias-tira__pista{display:flex;gap:16px;transition:transform .6s cubic-bezier(.22,.61,.36,1);will-change:transform}' +
      '.noticias-tira__item{min-width:0;height:auto;flex:0 0 calc((100% - (var(--v, 5) - 1) * 16px) / var(--v, 5))}' +
      '.noticias-tira__item .noticia-foto{aspect-ratio:16 / 10 !important}' +
      '.noticias-tira__item .noticia-foto__img{object-fit:cover !important}' +
      '.noticia-foto.is-cargando{background:linear-gradient(90deg,#e8edf5 25%,#f6f8fc 50%,#e8edf5 75%);background-size:200% 100%;animation:noticiaEsqueleto 1.4s ease-in-out infinite}' +
      '.noticia-foto__img{opacity:0;transition:opacity .4s ease}' +
      '.noticia-foto.is-cargado .noticia-foto__img{opacity:1}' +
      '.noticia-foto.is-cargando .noticia-foto__img{opacity:0}' +
      '@keyframes noticiaEsqueleto{from{background-position:200% 0}to{background-position:-200% 0}}' +
      '@media(prefers-reduced-motion:reduce){.noticia-foto.is-cargando{animation:none}}' +
      '.noticias-tira__item.noticia-card--vertical{flex-direction:column}' +
      '.noticias-tira__item.noticia-card--vertical .noticia-foto{width:100%;min-height:0}' +
      '.noticias-tira__btn{flex:0 0 44px;width:44px;height:44px;border-radius:50%;border:1px solid #d6dfec;background:#ffffff;color:#123477;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 12px rgba(15,35,65,.1);transition:background-color .2s ease,opacity .2s ease}' +
      '.noticias-tira__btn svg{width:22px;height:22px}' +
      '.noticias-tira__btn:hover:not(:disabled){background:#edf2f8}' +
      '.noticias-tira__btn:disabled{opacity:.35;cursor:default}' +
      '.noticias-tira__btn:focus-visible{outline:3px solid #f5c400;outline-offset:2px}' +
      /* Inicio: conservar el carrusel, pero presentar las noticias sin fondo de tarjeta */
      '#noticiasPortalGrid .noticias-tira__item{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:visible!important;color:#17233b}' +
      '#noticiasPortalGrid .noticias-tira__item .noticia-foto{border-radius:12px;overflow:hidden}' +
      '#noticiasPortalGrid .noticias-tira__item .noticia-card__body{background:transparent;padding:12px 2px 0;gap:7px}' +
      '#noticiasPortalGrid .noticias-tira__item .noticia-card__titulo{color:#123477}' +
      '#noticiasPortalGrid .noticias-tira__item .noticia-card__resumen{color:#475569}' +
      '#noticiasPortalGrid .noticias-tira__item.is-lista:hover{transform:translateY(-2px);box-shadow:none!important}' +
      /* Estilo editorial alternativo conservado, pero desactivado */
      '#noticiasPortalGrid.noticias-tira--editorial{display:block;width:100%;margin:0;overflow:visible;min-height:0}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticias-tira__ventana{overflow:visible;padding:0;max-height:none}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticias-tira__pista{display:flex;flex-direction:column;gap:0;transform:none !important;transition:none;will-change:auto}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticias-tira__btn{display:none !important}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticias-tira__item{display:grid;grid-template-columns:minmax(190px,30%) minmax(0,1fr);align-items:stretch;gap:22px;width:100%;height:auto;min-height:172px;flex:none;padding:18px 0;margin:0;border:0;border-bottom:1px solid #dce3ed;border-radius:0;background:transparent;box-shadow:none;overflow:visible;opacity:1;transform:none;color:#17233b}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticias-tira__item:hover{transform:translateX(4px);box-shadow:none}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-foto{width:100%;height:142px;min-height:142px;aspect-ratio:16/9;border-radius:8px;overflow:hidden}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-foto__img{width:100%;height:100%;object-fit:cover}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-card__body{display:flex;justify-content:center;gap:8px;padding:4px 0}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-card__meta{font-size:.76rem}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-card__titulo{font-size:1.12rem;line-height:1.35;-webkit-line-clamp:2}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-card__resumen{font-size:.9rem;line-height:1.55;-webkit-line-clamp:3}' +
      '#noticiasPortalGrid.noticias-tira--editorial .noticia-card__pie{padding-top:2px}' +
      '@media(max-width:640px){#noticiasPortalGrid.noticias-tira--editorial .noticias-tira__item{grid-template-columns:112px minmax(0,1fr);gap:13px;min-height:124px;padding:13px 0}#noticiasPortalGrid.noticias-tira--editorial .noticia-foto{height:94px;min-height:94px}#noticiasPortalGrid.noticias-tira--editorial .noticia-card__titulo{font-size:.96rem}#noticiasPortalGrid.noticias-tira--editorial .noticia-card__resumen{-webkit-line-clamp:2;font-size:.82rem}}' +

      '.noticias-carrusel__item{position:absolute;margin:0;overflow:hidden;border-radius:16px;background:#123477;color:#fff;box-shadow:0 8px 22px rgba(15,35,65,.14);text-decoration:none;transition:left .75s cubic-bezier(.22,.61,.36,1),top .75s cubic-bezier(.22,.61,.36,1),width .75s cubic-bezier(.22,.61,.36,1),height .75s cubic-bezier(.22,.61,.36,1),box-shadow .4s ease}' +
      '.noticias-carrusel__item:hover{transform:none;box-shadow:0 12px 28px rgba(15,35,65,.22)}' +
      '.noticias-carrusel__item:focus-visible{outline:3px solid #f5c400;outline-offset:3px}' +
      '.noticias-carrusel__item .noticia-foto{position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto}' +
      '.noticias-carrusel__item::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,20,79,.05) 25%,rgba(0,20,79,.9) 100%);pointer-events:none}' +
      '.noticias-carrusel__texto{position:absolute;left:0;right:0;bottom:0;z-index:1;padding:14px 16px;display:flex;flex-direction:column;gap:6px}' +
      '.noticias-carrusel__tag{align-self:flex-start;font-size:.7rem;font-weight:700;padding:.2rem .55rem;border-radius:999px;background:#f5c400;color:#123477}' +
      '.noticias-carrusel__titulo{margin:0;font-size:.95rem;line-height:1.3;color:#fff;transition:font-size .75s ease}' +
      '.noticias-carrusel__resumen{margin:0;font-size:.92rem;line-height:1.5;color:#e2e8f0;display:none}' +
      '.noticias-carrusel__pie{display:none;font-size:.9rem;font-weight:700;color:#f5c400}' +
      '.noticias-carrusel__item.is-grande .noticias-carrusel__titulo{font-size:1.35rem}' +
      '.noticias-carrusel__item.is-grande .noticias-carrusel__resumen{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
      '.noticias-carrusel__item.is-grande .noticias-carrusel__pie{display:block}' +
      '@media(max-width:700px){.noticias-carrusel{height:clamp(420px,120vw,480px)}.noticias-carrusel__item.is-grande .noticias-carrusel__titulo{font-size:1.15rem}}' +
      '@media(prefers-reduced-motion:reduce){.noticias-carrusel__item,.noticias-carrusel__titulo{transition:none}}' +

      /* Responsive del listado */
      '@media(max-width:1100px){.cms-grid--cinco{grid-template-columns:repeat(4,minmax(0,1fr))}}' +
      '@media(max-width:900px){.cms-grid--cinco{grid-template-columns:repeat(3,minmax(0,1fr))}}' +
      '@media(max-width:640px){.cms-grid--cinco{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '@media(max-width:420px){.cms-grid--cinco{grid-template-columns:1fr}}' +

      /* Página de una noticia */
      '.noticia-detalle{max-width:820px;margin:0 auto}' +
      '.noticia-detalle__meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:.88rem;color:#64748b;margin-bottom:.8rem}' +
      '.noticia-detalle__titulo{font-size:clamp(1.6rem,3.2vw,2.2rem);line-height:1.2;color:#123477;margin:0 0 .8rem}' +
      '.noticia-detalle__resumen{font-size:1.08rem;line-height:1.65;color:#334155;margin:0 0 1.4rem;font-weight:500}' +
      '.noticia-detalle__texto p{line-height:1.75;color:#334155;margin:0 0 1rem}' +
      '.noticia-detalle__volver{display:inline-flex;align-items:center;gap:.4rem;margin-top:2rem;color:#123477;font-weight:700;text-decoration:none}' +
      '.noticia-detalle__volver:hover{text-decoration:underline}' +
      '.form-privacidad{margin:1rem 0 0;font-size:.85rem;color:#64748b;line-height:1.5}' +
      '.noticia-detalle__cuerpo.is-vertical{display:grid;grid-template-columns:minmax(0,40%) minmax(0,1fr);gap:1.6rem;align-items:start}' +
      '.noticia-detalle__cuerpo.is-vertical .noticia-detalle__img{margin:0 !important}' +
      '@media(max-width:700px){.noticia-detalle__cuerpo.is-vertical{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }

  /* Tarjeta del listado de Noticias */
  function tarjetaNoticia(n) {
    var a = document.createElement('a');
    a.className = 'noticia-card';
    a.href = './noticia.html?id=' + encodeURIComponent(n.id);

    if (n.imagen_path) {
      a.appendChild(fotoNoticia(n.imagen_path, ''));
    } else {
      var fotoVacia = document.createElement('div');
      fotoVacia.className = 'noticia-foto noticia-foto--sin-imagen';
      fotoVacia.setAttribute('aria-hidden', 'true');
      a.appendChild(fotoVacia);
    }

    var body = document.createElement('div');
    body.className = 'noticia-card__body';

    var meta = document.createElement('div');
    meta.className = 'noticia-card__meta';
    var tag = document.createElement('span');
    tag.className = 'noticia-card__tag';
    tag.textContent = CATS_NOTICIAS[n.categoria_id] || 'Institucional';
    var f = document.createElement('span');
    f.textContent = fecha(n.fecha_publicacion);
    meta.append(tag, f);

    var h = document.createElement('h3');
    h.className = 'noticia-card__titulo';
    h.textContent = n.titulo;

    var p = document.createElement('p');
    p.className = 'noticia-card__resumen';
    p.textContent = n.resumen || '';

    var pie = document.createElement('span');
    pie.className = 'noticia-card__pie';
    pie.textContent = 'Leer noticia →';

    body.append(meta, h, p, pie);
    a.appendChild(body);
    return a;
  }

  /* Tarjeta del carrusel de Inicio: imagen de fondo, título sobre la imagen y resumen al expandirse */
  function tarjetaCarrusel(n) {
    var a = document.createElement('a');
    a.className = 'noticias-carrusel__item';
    a.href = './noticia.html?id=' + encodeURIComponent(n.id);

    if (n.imagen_path) {
      var im = document.createElement('img');
      im.className = 'noticias-carrusel__img';
      im.src = portadaNoticia(n.imagen_path);
      im.alt = '';
      im.loading = 'lazy';
      a.appendChild(im);
    }

    var texto = document.createElement('div');
    texto.className = 'noticias-carrusel__texto';

    var tag = document.createElement('span');
    tag.className = 'noticias-carrusel__tag';
    tag.textContent = CATS_NOTICIAS[n.categoria_id] || 'Institucional';

    var h = document.createElement('h3');
    h.className = 'noticias-carrusel__titulo';
    h.textContent = n.titulo;

    var p = document.createElement('p');
    p.className = 'noticias-carrusel__resumen';
    p.textContent = n.resumen || '';

    var pie = document.createElement('span');
    pie.className = 'noticias-carrusel__pie';
    pie.textContent = 'Leer noticia →';

    texto.append(tag, h, p, pie);
    a.appendChild(texto);
    return a;
  }

  /* Inicio: carrusel horizontal de hasta 10 noticias; las flechas desplazan una tarjeta por vez */
  /* Inicio: conserva los skeletons iniciales y transforma cada uno en noticia sin alterar el espacio */
  function montarTira(host, noticias) {
    host.className = 'noticias-tira';
    host.setAttribute('aria-busy', 'false');

    var pista = host.querySelector('.noticias-tira__pista');
    var btnAnterior = host.querySelector('.noticias-tira__btn[aria-label="Ver noticias anteriores"]');
    var btnSiguiente = host.querySelector('.noticias-tira__btn[aria-label="Ver más noticias"]');

    if (!pista) {
      host.innerHTML = '';
      var ventana = document.createElement('div');
      ventana.className = 'noticias-tira__ventana';
      pista = document.createElement('div');
      pista.className = 'noticias-tira__pista';
      ventana.appendChild(pista);
      btnAnterior = document.createElement('button');
      btnAnterior.type = 'button';
      btnAnterior.className = 'noticias-tira__btn';
      btnAnterior.setAttribute('aria-label', 'Ver noticias anteriores');
      btnAnterior.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>';
      btnSiguiente = document.createElement('button');
      btnSiguiente.type = 'button';
      btnSiguiente.className = 'noticias-tira__btn';
      btnSiguiente.setAttribute('aria-label', 'Ver más noticias');
      btnSiguiente.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="9 6 15 12 9 18"></polyline></svg>';
      host.append(btnAnterior, ventana, btnSiguiente);
    }

    var existentes = Array.prototype.slice.call(pista.children);
    var nuevas = [];

    noticias.forEach(function (n, indice) {
      var tarjeta = tarjetaNoticia(n);
      tarjeta.classList.add('noticias-tira__item', 'is-apareciendo');
      if (existentes[indice]) {
        pista.replaceChild(tarjeta, existentes[indice]);
      } else {
        pista.appendChild(tarjeta);
      }
      nuevas.push(tarjeta);
    });

    existentes.slice(noticias.length).forEach(function (sobrante) {
      sobrante.classList.add('is-retirando');
      window.setTimeout(function () {
        if (sobrante.parentNode) sobrante.parentNode.removeChild(sobrante);
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
    });

    var inicio = 0;
    var total = noticias.length;

    function visiblesActuales() {
      var ancho = window.innerWidth;
      if (ancho < 480) return 1;
      if (ancho < 768) return 2;
      if (ancho < 1100) return 3;
      return VISIBLES_INICIO;
    }

    function dibujar() {
      var capacidad = visiblesActuales();
      var visibles = Math.min(capacidad, total);
      /* Mantener el ancho de tarjeta del carrusel aunque solo exista una noticia.
         No convertir una única tarjeta en una franja panorámica. */
      host.style.setProperty('--v', String(Math.max(1, capacidad)));
      var maximo = Math.max(0, total - visibles);
      if (inicio > maximo) inicio = maximo;

      var primera = nuevas[0];
      var paso = primera ? primera.getBoundingClientRect().width + 16 : 0;
      pista.style.transform = 'translateX(-' + (inicio * paso) + 'px)';

      var hayNavegacion = maximo > 0;
      btnAnterior.hidden = !hayNavegacion;
      btnSiguiente.hidden = !hayNavegacion;
      btnAnterior.disabled = inicio === 0;
      btnSiguiente.disabled = inicio >= maximo;
    }

    btnAnterior.addEventListener('click', function () {
      inicio = Math.max(0, inicio - 1);
      dibujar();
    });
    btnSiguiente.addEventListener('click', function () {
      inicio = Math.min(Math.max(0, total - visiblesActuales()), inicio + 1);
      dibujar();
    });
    window.addEventListener('resize', dibujar);

    dibujar();
    window.requestAnimationFrame(function () {
      nuevas.forEach(function (tarjeta) {
        tarjeta.classList.remove('is-apareciendo');
        tarjeta.classList.add('is-lista');
      });
      dibujar();
    });
  }

  /* Listado paginado de Noticias: 5 por fila, 3 filas por página */
  function montarPaginado(host, pagina) {
    var nav = document.getElementById('noticiasPaginacion');
    host.className = 'cms-grid--cinco';
    host.innerHTML = '<p class="cms-empty">Cargando noticias…</p>';

    var params = SELECT_NOTICIA +
      '&estado=eq.publicada&order=fecha_publicacion.desc' +
      '&limit=' + POR_PAGINA + '&offset=' + ((pagina - 1) * POR_PAGINA);

    cacheGet('noticias:p' + pagina, TTL_LISTADO, function () { return getConTotal('portal_noticias', params); }).then(function (res) {
      host.textContent = '';
      var rows = res.rows;

      if (!rows.length && pagina === 1) {
        host.innerHTML = '<p class="cms-empty">Próximamente publicaremos noticias de la gestión municipal.</p>';
        if (nav) nav.hidden = true;
        return;
      }

      rows.forEach(function (n) { host.appendChild(tarjetaNoticia(n)); });

      if (!nav) return;
      /* Si el servidor no devuelve el total, se estima con la página actual */
      var total = res.total != null ? res.total : (pagina - 1) * POR_PAGINA + rows.length + (rows.length === POR_PAGINA ? 1 : 0);
      var paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
      nav.hidden = paginas <= 1;
      nav.textContent = '';
      if (paginas <= 1) return;

      function boton(texto, destino, activo, deshabilitado) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = texto;
        if (activo) b.classList.add('is-activa');
        b.disabled = !!deshabilitado;
        if (!deshabilitado && !activo) {
          b.addEventListener('click', function () {
            montarPaginado(host, destino);
            host.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        }
        return b;
      }

      nav.appendChild(boton('← Anterior', pagina - 1, false, pagina === 1));
      for (var p = 1; p <= paginas; p++) {
        nav.appendChild(boton(String(p), p, p === pagina, false));
      }
      nav.appendChild(boton('Siguiente →', pagina + 1, false, pagina === paginas));
    }).catch(function () {
      host.innerHTML = '<p class="cms-empty">No fue posible cargar las noticias en este momento.</p>';
      if (nav) nav.hidden = true;
    });
  }

  /* Retira el esqueleto antes de presentar el estado vacío, sin saltos de altura */
  function mostrarVacioSuave(host, mensaje) {
    host.setAttribute('aria-busy', 'false');
    var reducida = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var duracion = reducida ? 0 : 620;
    var altura = Math.ceil(host.getBoundingClientRect().height);

    host.style.overflow = 'hidden';
    host.style.maxHeight = altura + 'px';
    host.classList.add('noticias-tira--retirando');
    void host.offsetHeight;

    window.requestAnimationFrame(function () {
      host.style.maxHeight = '0px';
    });

    window.setTimeout(function () {
      host.className = 'cms-empty noticias-empty-state';
      host.removeAttribute('style');
      host.textContent = mensaje;
    }, duracion);
  }

  function renderInicio() {
    var host = document.getElementById('noticiasPortalGrid');
    if (!host) return;

    host.setAttribute('aria-busy', 'true');
    cacheGet('noticias:inicio:v2', TTL_LISTADO, function () {
      return get('portal_noticias', SELECT_NOTICIA + '&estado=eq.publicada&order=fecha_publicacion.desc&limit=' + NOTICIAS_INICIO);
    }).then(function (rows) {
      if (!rows.length) {
        mostrarVacioSuave(host, 'Próximamente publicaremos noticias de la gestión municipal.');
        return;
      }
      montarTira(host, rows);
    }).catch(function () {
      mostrarVacioSuave(host, 'No fue posible cargar las noticias en este momento.');
    });
  }

  function renderNoticiasPagina() {
    var host = document.getElementById('noticiasPortalGrid');
    if (!host) return;
    montarPaginado(host, 1);
  }

  function renderDetalle() {
    var host = document.getElementById('noticiaDetalle');
    if (!host) return;

    var id = new URLSearchParams(window.location.search).get('id');
    if (!id || !/^\d+$/.test(id)) {
      host.innerHTML = '<p class="cms-empty">Noticia no encontrada.</p>';
      return;
    }

    cacheGet('noticia:' + id, TTL_LISTADO, function () { return get('portal_noticias', SELECT_NOTICIA + '&estado=eq.publicada&id=eq.' + id); }).then(function (rows) {
      if (!rows.length) {
        host.innerHTML = '<p class="cms-empty">Noticia no encontrada o ya no está publicada.</p>';
        return;
      }
      var n = rows[0];
      document.title = n.titulo + ' · Alcaldía Bolivariana de Freites';

      var parrafos = String(n.contenido || '')
        .split(/\r?\n\s*\r?\n/)
        .map(function (t) { return t.trim(); })
        .filter(Boolean)
        .map(function (t) { return '<p>' + escapar(t).replace(/\r?\n/g, '<br />') + '</p>'; })
        .join('');

      host.innerHTML =
        '<a class="noticia-detalle__volver" href="./noticias.html">← Volver a todas las noticias</a>' +
        '<div class="noticia-detalle__meta" style="margin-top:1.2rem">' +
          '<span class="noticia-card__tag">' + escapar(CATS_NOTICIAS[n.categoria_id] || 'Institucional') + '</span>' +
          '<span>' + escapar(fecha(n.fecha_publicacion)) + '</span>' +
        '</div>' +
        '<h1 class="noticia-detalle__titulo">' + escapar(n.titulo) + '</h1>' +
        (n.resumen ? '<p class="noticia-detalle__resumen">' + escapar(n.resumen) + '</p>' : '') +
        '<div class="noticia-detalle__cuerpo" id="noticiaCuerpo">' +
          (n.imagen_path ? '<img class="noticia-detalle__img" src="' + portadaNoticia(n.imagen_path) + '" alt="" style="display:block;margin:0 auto 1.6rem;width:auto;height:auto;max-width:100%;max-height:min(460px,60vh);border-radius:16px;object-fit:contain" />' : '') +
          '<div class="noticia-detalle__texto">' + parrafos + '</div>' +
        '</div>';
      /* Foto vertical: la imagen queda a la izquierda y el texto a la derecha */
      var imgDet = host.querySelector('.noticia-detalle__img');
      if (imgDet) {
        var marcarVertical = function () {
          if (imgDet.naturalHeight > imgDet.naturalWidth) {
            host.querySelector('#noticiaCuerpo').classList.add('is-vertical');
          }
        };
        if (imgDet.complete) marcarVertical(); else imgDet.addEventListener('load', marcarVertical);
      }
    }).catch(function () {
      host.innerHTML = '<p class="cms-empty">No fue posible cargar la noticia en este momento.</p>';
    });
  }

  /* Convierte un registro de portal_tramites al formato que usa app.js */
  function convertirTramite(row) {
    return {
      id: String(row.id),
      categoria: CATS_TRAMITES[row.categoria_id] || 'Otros',
      titulo: row.nombre || '',
      resumen: row.descripcion || '',
      oficina: row.oficina || '',
      tiempo: row.tiempo_estimado || '',
      horario: row.horario || '',
      costo: row.costo || '',
      procedimiento: row.procedimiento || '',
      observaciones: row.observaciones || '',
      requisitos: String(row.requisitos || '')
        .split(/\r?\n/)
        .map(function (l) { return l.replace(/^\s*[-•*]\s*/, '').trim(); })
        .filter(Boolean)
    };
  }

  function cargarTramites() {
    var data = window.FREITES_DATA;
    if (!data) return;
    cacheGet('tramites', TTL_TRAMITES, function () { return get('portal_tramites', 'select=id,nombre,descripcion,requisitos,procedimiento,categoria_id,oficina,horario,tiempo_estimado,costo,observaciones&estado=eq.activo&order=categoria_id.asc,nombre.asc'); })
      .then(function (rows) {
        data.tramites = rows.map(convertirTramite);
        document.dispatchEvent(new CustomEvent('tramites:datos', { detail: { error: false } }));
      })
      .catch(function () {
        data.tramites = [];
        document.dispatchEvent(new CustomEvent('tramites:datos', { detail: { error: true } }));
      });
  }

  /* Registra el service worker que guarda en caché las fotos de Supabase */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* sin caché: el sitio sigue funcionando */ });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    estilosCms();
    var pagina = document.body.dataset.page;
    if (pagina === 'noticia') {
      renderDetalle();
    } else if (pagina === 'noticias') {
      renderNoticiasPagina();
    } else if (pagina === 'inicio') {
      renderInicio();
    }
    if (pagina === 'tramites') cargarTramites();
  });
})();
