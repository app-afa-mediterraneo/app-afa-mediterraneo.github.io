/* Service worker del AFA: red primero, siempre.
 * La copia guardada solo se usa si no hay conexión, y solo para los ficheros de la app (nunca datos:
 * las llamadas a Apps Script son de otro origen y no pasan por aquí). */
var CACHE = 'afa-app-v18'
var FICHEROS = ['./', 'index.html', 'manifest.webmanifest', 'css/afa.css', 'css/admin.css', 'js/config.js', 'js/vendor/qr.js', 'js/logica.js', 'js/demo.js', 'js/app.js', 'js/familia.js', 'js/admin.js', 'js/expedientes.js', 'js/participacion.js',
  'img/logo.svg', 'img/favicon.png', 'img/icon-192.png', 'img/fonts/Montserrat_700Bold.ttf', 'img/fonts/NunitoSans_400Regular.ttf', 'img/fonts/NunitoSans_700Bold.ttf']

self.addEventListener('install', function (e) {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // Uno a uno: si falta un fichero, los demás se guardan igual.
    return Promise.all(FICHEROS.map(function (f) { return c.add(new Request(f, { cache: 'reload' })).catch(function () {}) }))
  }))
})

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('afa-app-') === 0 && k !== CACHE }).map(function (k) { return caches.delete(k) }))
  }).then(function () { return self.clients.claim() }))
})

self.addEventListener('fetch', function (e) {
  var r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return
  // «no-cache» obliga a preguntar al servidor si el fichero ha cambiado.
  e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (res.ok && !res.redirected) {
      var copia = res.clone()
      e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(r.url.split(/[?#]/)[0], copia) }))
    }
    return res
  }).catch(function () {
    return caches.match(r.url.split(/[?#]/)[0]).then(function (m) {
      return m || (r.mode === 'navigate' ? caches.match('index.html') : null) || Response.error()
    })
  }))
})
