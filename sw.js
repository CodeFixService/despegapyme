/* Service worker: guarda la app en el teléfono para usarla sin internet.
   La app NO se actualiza sola: sigue usando su versión guardada hasta que la persona
   toca "Actualizar" (el aviso aparece cuando el administrador libera la versión).
   Cada versión vive en su propio caché "app-<versión>"; "meta" guarda cuál se usa. */
// G227: la lista no lleva los íconos de 512 (los pide el teléfono al instalar) ni las letras que casi nadie usa: la elegida se guarda al usarla.
//   'x/' ya es la página 'x/index.html': no se baja dos veces. 'no-cache' = pregunta si cambió; lo que ya bajó la página no se baja de nuevo.
const FILES = [
  './',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'shared/core.css',
  'shared/core.js', 'shared/plata.js', 'shared/adelanto.js', 'shared/tarde.js', 'shared/publica.js', 'shared/ayuda-mas.js', 'shared/errores.js', 'shared/cola.js', 'shared/empresa.js', 'shared/buscar.js', 'shared/limpiar.js', 'shared/equipos.js', 'shared/filtro.js', 'shared/vendor/letras/inter.woff2', 'shared/ui.js', 'shared/vendor/bootstrap-utilities.min.css', 'shared/seguro.js', 'shared/vitrina.js', 'shared/datos.js', 'shared/tienda.js', 'shared/carga.js', 'shared/ayuda.js', 'shared/fechas.js', 'shared/midominio.js', 'shared/encargos.js', 'shared/garantias.js', 'shared/ficha.js', 'shared/tallas.js', 'shared/arriendos.js', 'shared/ofertas.js', 'shared/ia.js', 'shared/est-motor.js', 'shared/est-importador.js', 'shared/est-links.js', 'shared/estudio.js', 'shared/recurrente.js', 'shared/cierre.js', 'shared/despacho.js', 'shared/premium.js', 'shared/humano.js', 'shared/verificar.js', 'shared/pagos.js', 'shared/modulos.js', 'shared/extras.js', 'shared/respaldo.js', 'shared/voz.js', 'shared/fotos.js', 'shared/auto.js', 'shared/barra.js', 'shared/tema.css',
  'shared/iconos.js', 'shared/tour.js', 'shared/comprobante.js', 'shared/impresora.js', 'shared/tap.js', 'shared/qr.js',
  'shared/instalar.js',
  'shared/config.js',
  'shared/cuenta.js',
  'shared/vendor/supabase.js',
  'shared/vendor/qrcode.js',
  'apps/fichas/',
  'apps/fichas/app.js',
  'apps/caja/',
  'apps/caja/app.js',
  'apps/admin/',
  'apps/suscribirse/',
  'apps/mensajes/',
  'apps/pedidos/',
  'apps/contactos/',
  'shared/fonts/bebas-neue-latin-400-normal.woff2',
  'shared/fonts/dancing-script-latin-700-normal.woff2',
  'shared/fonts/playfair-display-latin-400-italic.woff2',
  'shared/fonts/playfair-display-latin-400-normal.woff2',
  'shared/fonts/playfair-display-latin-800-normal.woff2',
  'shared/fonts/poppins-latin-400-italic.woff2',
  'shared/fonts/poppins-latin-400-normal.woff2',
  'shared/fonts/poppins-latin-800-italic.woff2',
  'shared/fonts/poppins-latin-800-normal.woff2',
  'apps/catalogo/',
  'apps/legal/',
  't/',
  'r/',
  'n/'
];

const META = 'meta';
const pedirVersion = () => fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((j) => String(j.version));

async function versionActual() {
  const r = await (await caches.open(META)).match('actual');
  return r ? r.text() : null;
}

// B12 · Fotos guardadas ("cfx-imagenes", las guarda la tienda con ?v=<cuándo cambió>): queda solo la última de cada producto
// y como máximo 400 (se van las más antiguas). Así el teléfono no se llena con fotos viejas.
async function ordenarFotos() {
  try {
    const c = await caches.open('cfx-imagenes'), keys = await c.keys(), ultima = {};
    const v = (r) => Number(new URL(r.url).searchParams.get('v')) || 0, base = (r) => r.url.split('?')[0];
    keys.forEach((r) => { const b = base(r); if (!ultima[b] || v(r) > v(ultima[b])) ultima[b] = r; });
    const viejas = keys.filter((r) => ultima[base(r)] !== r), quedan = keys.filter((r) => ultima[base(r)] === r);
    await Promise.all(viejas.concat(quedan.slice(0, Math.max(0, quedan.length - 400))).map((r) => c.delete(r)));
    await (await caches.open(META)).put('fotos', new Response(String(Date.now())));
  } catch (e) { /* sin espacio o sin caché: no pasa nada */ }
}
async function ordenarFotosDiario() {
  const r = await (await caches.open(META)).match('fotos');
  if (!r || Date.now() - Number(await r.text()) > 864e5) await ordenarFotos();
}

// G227 🔤 Las letras ya guardadas pasan de una versión a otra (la elegida sigue sirviendo sin internet). Si algún día cambia una letra, va con otro nombre.
async function traerLetras(c, pre) {
  for (const k of await caches.keys()) {
    if (!k.startsWith(pre)) continue;
    const v = await caches.open(k);
    for (const r of await v.keys()) if (/\/vendor\/letras\//.test(r.url) && !(await c.match(r))) await c.put(r, await v.match(r));
  }
}
// Descarga una versión y la deja como la actual. "no-cache" pregunta al servidor si cada archivo cambió:
// lo que no cambió no se vuelve a bajar entero (responde 304), así actualizar gasta menos datos.
async function instalarVersion(v) {
  const c = await caches.open('app-' + v);
  await c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })));
  await traerLetras(c, 'app-');
  await (await caches.open(META)).put('actual', new Response(v));
  const keys = await caches.keys();
  // Borra versiones anteriores (y cachés viejos); conserva las imágenes ya vistas ("cfx-imagenes").
  await Promise.all(keys.filter((k) => k !== META && k !== 'app-' + v && k !== 'cfx-imagenes').map((k) => caches.delete(k)));
  await ordenarFotos();
  return v;
}

// G227: si ya hay un sw.js trabajando, el nuevo toma el mando al cerrar la app. Relevarlo con la app abierta dejaba a veces la recarga pegada (3 a 10 % en las pruebas).
//   La versión no espera por esto: "Actualizar" la baja con cualquiera de los dos.
self.addEventListener('install', (e) => {
  // Primera vez en este celular: guarda la versión publicada hoy.
  e.waitUntil(versionActual().then((v) => v || pedirVersion().then(instalarVersion)).catch((err) => cfxFalla(err, 'install')).then(() => self.registration.active || self.skipWaiting()));
});

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim().then(ordenarFotosDiario)));

// Botón "Actualizar": baja la versión nueva y responde cuando está lista.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.tipo !== 'actualizar') return;
  const port = e.ports && e.ports[0];
  e.waitUntil(pedirVersion().then(instalarVersion)
    .then((v) => port && port.postMessage({ ok: true, version: v }))
    .catch((err) => port && port.postMessage({ ok: false, error: String(err) })));
});

// Primero la versión guardada (la que el usuario aceptó); si falta un archivo, se pide a internet.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (/\/(version\.json|sw\.js)$/.test(url.pathname)) return; // siempre desde internet
  if (e.request.mode === 'navigate') e.waitUntil(ordenarFotosDiario()); // 1 vez al día, sin frenar la apertura
  e.respondWith((async () => {
    const v = await versionActual();
    const c = v ? await caches.open('app-' + v) : null;
    const hit = c && (await c.match(e.request, { ignoreSearch: true }) || (/\/index\.html$/.test(url.pathname) && await c.match(url.pathname.replace(/index\.html$/, ''))));
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok && c) c.put(e.request, res.clone());
      return res;
    } catch (err) { return Response.error(); }
  })());
});

// Notificación push enviada por el servidor (llega aunque la app esté cerrada).
// G61 a 📲 Confirma al servidor que el aviso llegó (así deja de reenviarlo). Sin red: el servidor reintenta.
function cfxAck(e, d) {
  if (!d || !d.ack || !/^https:\/\//.test(d.ackUrl || '')) return;
  e.waitUntil(fetch(d.ackUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: d.ackKey || '', Authorization: 'Bearer ' + (d.ackKey || '') }, body: JSON.stringify({ p_grupo: d.ack }) }).catch(() => {}));
}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: e.data && e.data.text() }; }
  cfxAck(e, d);
  const opts = {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/badge.png',
    tag: d.tag,
    data: { url: d.url || './' },
    vibrate: [200, 100, 200]
  };
  if (d.tag) opts.renotify = true; // un aviso nuevo con el mismo tag vuelve a sonar
  // 📦 Pedido nuevo o comprobante para el negocio: queda a la vista hasta que lo toque y vibra más.
  if (/apps\/pedidos\//.test(d.url || '')) { opts.requireInteraction = true; opts.vibrate = [300, 120, 300, 120, 300]; }
  if (d.image) opts.image = d.image;
  e.waitUntil(self.registration.showNotification(d.title || 'Nuevo aviso', opts));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // G151 🔔 URL completa desde la raíz (un enlace relativo no se duplica) y, si la app ya está abierta, la lleva al destino.
  const url = new URL(((e.notification.data && e.notification.data.url) || './').replace(/^\//, ''), self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c && c.url.startsWith(self.registration.scope)) { if (c.url !== url) c.navigate(url).catch(() => {}); return c.focus(); }
      }
      return self.clients.openWindow(url);
    })
  );
});

// >>> CFX fallas del service worker (no editar aquí: nucleo/sw-errores.js con sincronizar.py)
// G214 parte 4 · 🛟 Fallas del service worker (avisos push, instalar la app en el teléfono, tocar una notificación). Antes nadie las veía: aquí no hay página ni CFX_ERRORES.
//   Se las pasa a una página abierta (errores.js decide: apagado no hace nada). Si no hay ninguna (llegó un push con la app cerrada), van directo a la base con la dirección que trae el push.
//   Sin internet no es falla. Envuelve waitUntil: mira la falla y la deja seguir igual. sincronizar.py lo copia al final del sw.js de cada app.
async function cfxFalla(err, donde, push) {
  try {
    const m = String((err && err.message) || err || '').slice(0, 300), lista = donde === 'install' ? (typeof ARCHIVOS !== 'undefined' ? ARCHIVOS : typeof FILES !== 'undefined' ? FILES : typeof BASE !== 'undefined' ? BASE : []) : [];
    if (!m || navigator.onLine === false || /aún se está publicando|AbortError/.test(m)) return;
    const f = { m, d: 'sw.js · ' + donde, lista: lista.map((x) => new URL(x, self.registration.scope).href) };
    const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (c) { c.postMessage({ cfxFalla: f }); return; }
    if (!push || !/^https:\/\/.+\/cfx_push_recibido$/.test(push.ackUrl || '') || /Failed to fetch|NetworkError|Load failed/i.test(m)) return;
    await fetch(push.ackUrl.replace(/cfx_push_recibido$/, 'cfx_error_lote'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: push.ackKey || '', Authorization: 'Bearer ' + (push.ackKey || '') },
      body: JSON.stringify({ p_lote: [{ t: 'js', m, d: f.d, b: 'service worker', n: 1 }] }) });
  } catch (e) { /* anotar nunca rompe el service worker */ }
}
(() => {
  try {
    const w0 = ExtendableEvent.prototype.waitUntil;
    ExtendableEvent.prototype.waitUntil = function (p) {
      let push = null; try { push = this.type === 'push' && this.data ? this.data.json() : null; } catch (e) { /* no era JSON */ }
      w0.call(this, Promise.resolve(p).then(() => {}, (e) => cfxFalla(e, this.type, push)));
      return w0.call(this, p);
    };
    self.addEventListener('error', (e) => { cfxFalla(e.error || e.message, 'error'); });
    self.addEventListener('unhandledrejection', (e) => { cfxFalla(e.reason, 'promesa'); });
  } catch (e) { /* navegador antiguo: igual que antes */ }
})();
// <<< CFX fallas del service worker
