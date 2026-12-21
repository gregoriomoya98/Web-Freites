/* Caché de fotos del sitio: guarda en el navegador las imágenes de Supabase Storage
   y las reutiliza, para no volver a descargarlas en cada visita. */
const CACHE_FOTOS = 'fotos-v1';
const HOST_SUPABASE = 'bkpdpycmiwvfoqahbjmo.supabase.co';
const RUTA_FOTOS = '/storage/v1/object/public/';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((claves) =>
      Promise.all(claves.filter((c) => c.startsWith('fotos-') && c !== CACHE_FOTOS).map((c) => caches.delete(c)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.hostname !== HOST_SUPABASE || !url.pathname.startsWith(RUTA_FOTOS)) return;

  event.respondWith(
    caches.open(CACHE_FOTOS).then(async (cache) => {
      const guardada = await cache.match(event.request);
      if (guardada) return guardada;
      const respuesta = await fetch(event.request);
      /* Las imágenes entre dominios llegan como "opaque" (sin estado visible), también se guardan */
      if (respuesta.ok || respuesta.type === 'opaque') {
        cache.put(event.request, respuesta.clone());
      }
      return respuesta;
    })
  );
});
