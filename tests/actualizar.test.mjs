import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const leer = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
const app = leer('js/app.js')
const funcion = () => {
  const m = /\/\* ini:actualizar \*\/([\s\S]*?)\/\* fin:actualizar \*\//.exec(app)
  assert.ok(m, 'falta el bloque de actualización en app.js')
  return new Function(m[1] + '\nreturn debeRecargar')()
}
const base = { sw: "var CACHE = 'afa-app-v21'", version: 'v20', intentada: null, ruta: 'inicio', escribiendo: false }

test('la versión de app.js es la misma que la de sw.js', () => {
  assert.equal(/var VERSION = '(v\d+)'/.exec(app)?.[1], /afa-app-(v\d+)/.exec(leer('sw.js'))[1])
})
test('recarga cuando hay una versión publicada distinta', () => assert.equal(funcion()(base), 'v21'))
test('no recarga si es la misma versión o no se puede leer', () => {
  assert.equal(funcion()({ ...base, version: 'v21' }), null)
  assert.equal(funcion()({ ...base, sw: '<html>error</html>' }), null)
})
test('no entra en bucle: una sola recarga por versión', () => assert.equal(funcion()({ ...base, intentada: 'v21' }), null))
test('no recarga mientras se pide el código de acceso ni con un formulario a medias', () => {
  assert.equal(funcion()({ ...base, ruta: 'acceso' }), null)
  assert.equal(funcion()({ ...base, escribiendo: true }), null)
})
test('CSV de participación: nada de lo exportado se abre como fórmula', () => {
  const m = /\/\* ini:csv \*\/([\s\S]*?)\/\* fin:csv \*\//.exec(leer('js/participacion.js'))
  assert.ok(m, 'falta el bloque ini:csv en participacion.js')
  const celda = new Function(m[1] + '\nreturn celdaCsv')()
  for (const malo of ['=1+1', ' =1', '\n=1', '\u00a0+1', '\uff1d1', '\uff0b1', '\t@x', '\rx']) assert.ok(celda(malo).startsWith('"\''), JSON.stringify(malo))
  assert.equal(celda('Pérez "Pe"'), '"Pérez ""Pe"""'); assert.equal(celda(-5), '"-5"')
})
test('beta cerrada: el corte del servidor cierra la sesión del móvil y hay una pantalla para el resto', () => {
  const corta = new RegExp(/var SIN_SESION = \/(.+)\/\n/.exec(app)[1])
  assert.ok(corta.test('BETA_CERRADA'))
  const m = /\/\* ini:beta \*\/([\s\S]*?)\/\* fin:beta \*\//.exec(app)
  assert.ok(m, 'falta el bloque ini:beta en app.js')
  const muro = new Function(m[1] + '\nreturn hayMuro')()
  assert.equal(muro(true, null, 'inicio'), true); assert.equal(muro(true, null, 'documentos'), true)
  assert.equal(muro(true, null, 'acceso'), false); assert.equal(muro(true, null, 'privacidad'), false)
  assert.equal(muro(true, { rol: 'junta' }, 'inicio'), false); assert.equal(muro(false, null, 'inicio'), false)
})
test('beta cerrada: no repinta encima de quien escribe y la lista se guarda antes de cerrar', () => {
  assert.match(app, /if \(yaMismo \|\| !ocupado\(\)\) pintar\(\)/)
  assert.match(app, /AFA\.beta = false/)
  const admin = leer('js/admin.js')
  assert.ok(admin.indexOf("n: 'beta_probadores'") < admin.indexOf("n: 'beta_cerrada'"))
})
test('configuración: con un servidor que aún no conoce la beta, sus campos no salen ni se guardan', () => {
  const admin = leer('js/admin.js')
  const m = /\/\* ini:campos \*\/([\s\S]*?)\/\* fin:campos \*\//.exec(admin)
  assert.ok(m, 'falta el bloque ini:campos en admin.js')
  const campos = new Function(m[1] + '\nreturn camposConfig')()
  const todos = [{ n: 'beta_probadores' }, { n: 'beta_cerrada' }, { n: 'curso' }]
  assert.deepEqual(campos(todos, {}).map((c) => c.n), ['curso'])
  assert.deepEqual(campos(todos, { beta_cerrada: 'NO', beta_probadores: '' }).map((c) => c.n), ['beta_probadores', 'beta_cerrada', 'curso'])
  assert.match(admin, /formulario\(camposConfig\(CONFIG, cfg\), cfg/)
})
const bloque = (nombre) => { const m = new RegExp('/\\* ini:' + nombre + ' \\*/([\\s\\S]*?)/\\* fin:' + nombre + ' \\*/').exec(app); assert.ok(m, 'falta el bloque ini:' + nombre); return new Function(m[1] + '\nreturn ' + (nombre === 'lote' ? 'agrupador' : 'vistas'))() }
test('lote: las lecturas pedidas a la vez salen en una sola petición y cada una recibe lo suyo', async () => {
  const enviadas = []; let tanda
  const pedir = bloque('lote')((p) => { enviadas.push(p); return Promise.resolve(p.action === 'lote' ? { ok: true, data: p.data.peticiones.map((x) => ({ ok: true, data: x.data.tabla })) } : { ok: true, data: p.data.tabla }) }, (f) => { tanda = f })
  const de = (tabla, token = 't') => pedir({ action: 'junta.listar', token, data: { tabla, lang: 'es' } })
  const r = Promise.all([de('pagos'), de('familias')]); tanda()
  assert.deepEqual((await r).map((x) => x.data), ['pagos', 'familias']); assert.equal(enviadas.length, 1); assert.equal(enviadas[0].token, 't')
  const sola = de('avisos'); tanda(); await sola; assert.equal(enviadas[1].action, 'junta.listar', 'una sola no se envuelve')
})
test('lote: con un servidor anterior se piden sueltas y no se vuelve a intentar', async () => {
  const enviadas = []; let tanda
  const pedir = bloque('lote')((p) => { enviadas.push(p.action); return Promise.resolve(p.action === 'lote' ? { ok: false, error: 'ACCION_DESCONOCIDA' } : { ok: true, data: 1 }) }, (f) => { tanda = f })
  const uno = () => pedir({ action: 'auth.x', data: { lang: 'es' } })
  const r = Promise.all([uno(), uno()]); tanda(); await r; assert.deepEqual(enviadas, ['lote', 'auth.x', 'auth.x']); await uno(); assert.equal(enviadas.length, 4)
})
test('al volver a una pantalla se enseña lo último al momento y se refresca por detrás', async () => {
  let t = 0; let dato = 'a'; let pedidas = 0; let avisos = 0; const cache = {}
  const ver = bloque('vistas')(() => cache, () => t, () => { avisos++ })
  const pedir = () => { pedidas++; return Promise.resolve(dato) }
  assert.equal(await ver('k', pedir), 'a'); assert.equal(await ver('k', pedir), 'a'); assert.equal(pedidas, 1)
  t = 6000; dato = 'b'; assert.equal(await ver('k', pedir), 'a'); await new Promise((r) => setTimeout(r)); assert.equal(avisos, 1); assert.equal(await ver('k', pedir), 'b')
  t = 700000; dato = 'c'; assert.equal(await ver('k', pedir), 'c', 'lo de hace más de diez minutos no se enseña')
})
test('ninguna escritura pasa por lectura: ni se agrupa ni se guarda (salvo entrar y salir)', async () => {
  await import('../js/logica.js')
  const logica = leer('js/logica.js')
  const acciones = [...new Set([...logica.matchAll(/A\['([a-zA-Z.]+)'\] =/g)].map((m) => m[1]))]
  const lecturas = new Set(globalThis.AFALogica.LECTURAS)
  const re = new RegExp(/var SOLO_LECTURA = \/(.+)\/\n/.exec(app)[1])
  assert.deepEqual(acciones.filter((a) => !lecturas.has(a) && !/^auth\./.test(a) && re.test(a)), [])
})
test('lo pedido antes de escribir o de cambiar de usuario no se guarda en la memoria nueva', async () => {
  let cache = {}; let soltar
  const ver = bloque('vistas')(() => cache, () => 0, () => {})
  const p = ver('k', () => new Promise((r) => { soltar = r }))
  cache = {}; soltar('de otra persona'); await p
  assert.deepEqual(Object.keys(cache), [])
})
test('si al refrescar ya no hay permiso, se deja de enseñar; sin conexión se conserva', async () => {
  for (const [codigo, queda] of [['SIN_PERMISO', false], ['SIN_CONEXION', true]]) {
    let t = 0; let avisos = 0; const cache = {}
    const ver = bloque('vistas')(() => cache, () => t, () => { avisos++ })
    await ver('k', () => Promise.resolve('a')); t = 6000
    await ver('k', () => Promise.reject(Object.assign(new Error('x'), { codigo }))); await new Promise((r) => setTimeout(r))
    assert.equal('k' in cache, queda, codigo); assert.equal(avisos, queda ? 0 : 1, codigo)
  }
})
test('el refresco por detrás no repinta una pantalla que se está usando, y un envío fallido borra lo guardado', () => {
  assert.match(app, /if \(!tocado && !ocupado\(\)\) pintar\(true\)/)
  assert.match(app, /if \(escribe\) p\.then\([^\n]+cache = \{\}/)
  assert.match(leer('js/admin.js'), /cfg\.config_varios/)
})
const memoria = () => { const m = /\/\* ini:memoria \*\/([\s\S]*?)\/\* fin:memoria \*\//.exec(app); assert.ok(m, 'falta el bloque ini:memoria'); return new Function(m[1] + '\nreturn { envejecer: envejecer, trasEscribir: trasEscribir }')() };
const llena = () => ({ 'info.publicaes': { t: 1000000, p: 'P', ok: true }, 'familia.miaes': { t: 1000000, p: 'F', ok: true }, 'v:consulta.mias': { t: 1000000, d: 1 } })
test('si el servidor rechaza un envío, lo que se veía sigue y se vuelve a pedir por detrás', () => {
  const c = memoria().trasEscribir(llena(), 'consulta.enviar', { ok: false, error: 'DATO_INVALIDO' }, 1000000)
  assert.equal(c['info.publicaes'].p, 'P'); assert.ok(1000000 - c['info.publicaes'].t >= 60000)
  assert.ok(1000000 - c['v:consulta.mias'].t > 5000 && 1000000 - c['v:consulta.mias'].t < 600000)
  assert.equal(c['familia.miaes'], undefined, 'lo de la familia no se enseña caducado')
})
test('tras un envío correcto de una familia queda lo público; de la Junta, al entrar o sin saber qué pasó, nada', () => {
  const { trasEscribir } = memoria()
  assert.deepEqual(Object.keys(trasEscribir(llena(), 'loteria.reservar', { ok: true }, 1000000)), ['info.publicaes'])
  for (const [a, r] of [['junta.guardar', { ok: true }], ['auth.entrar', { ok: true }], ['auth.salir', { ok: false, error: 'X' }], ['familia.alta', { ok: false, error: 'ERROR_INTERNO' }], ['familia.alta', { ok: false, error: 'COMPROBAR' }]]) assert.deepEqual(Object.keys(trasEscribir(llena(), a, r, 1000000)), [], a)
})
function servidorSW(red, guardadas) {
  const oyentes = {}; const puestas = []
  const self = { addEventListener: (n, f) => { oyentes[n] = f }, location: { origin: 'https://x' }, skipWaiting() {}, clients: { claim() {} } }
  const caches = { match: async (u) => guardadas[u], open: async () => ({ put: async (u) => puestas.push(u), add: async () => {} }), keys: async () => [], delete: async () => {} }
  const reloj = []
  new Function('self', 'caches', 'fetch', 'setTimeout', 'clearTimeout', 'Request', 'Response', leer('sw.js'))(self, caches, red, (f) => { reloj.push(f); return reloj.length }, () => {}, class {}, { error: () => 'ERROR' })
  return { pide: (url) => { let r; oyentes.fetch({ request: { method: 'GET', url, mode: 'cors' }, respondWith: (p) => { r = p }, waitUntil() {} }); return r }, vence: () => reloj.forEach((f) => f()) }
}
test('con una red que no contesta se abre la copia guardada; si contesta, manda la red', async () => {
  const lenta = servidorSW(() => new Promise(() => {}), { 'https://x/js/app.js': 'COPIA' })
  const p = lenta.pide('https://x/js/app.js'); lenta.vence(); assert.equal(await p, 'COPIA')
  const res = { ok: true, redirected: false, clone: () => res }
  assert.equal(await servidorSW(async () => res, { 'https://x/js/app.js': 'COPIA' }).pide('https://x/js/app.js'), res)
  assert.equal(await servidorSW(async () => { throw new Error('sin red') }, {}).pide('https://x/js/app.js'), 'ERROR')
})
test('envejecer no rejuvenece lo antiguo ni guarda lo que aún no ha llegado', () => {
  const c = memoria().envejecer({ 'info.publicaes': { t: 5, p: 'P', ok: true }, 'info.publicava': { t: 999999, p: 'en camino' }, 'v:x': { t: 7, d: 1 } }, 1000000)
  assert.equal(c['info.publicaes'].t, 5); assert.equal(c['v:x'].t, 7); assert.equal(c['info.publicava'], undefined)
})
test('el IBAN se pide siempre en el momento; volver la cobertura no repinta lo que se está usando ni el pago', () => {
  const sinVista = new RegExp(/var SIN_VISTA = \/(.+)\/\n/.exec(app)[1])
  assert.ok(sinVista.test('pago.datos'))
  assert.match(app, /addEventListener\('online'[^\n]+!tocado[^\n]+ruta\(\)\.id !== 'pago'/)
  assert.match(app, /if \(!e\.contestado\) cache = \{\}/)
})
test('el service worker no sirve copia del propio sw.js', () => {
  assert.equal(servidorSW(async () => ({ ok: true }), {}).pide('https://x/sw.js'), undefined)
})

test('beta cerrada: con la copia guardada en el móvil también sale el aviso, sin repintar a media pantalla', async () => {
  const m = /\/\* ini:beta \*\/([\s\S]*?)\/\* fin:beta \*\//.exec(app)
  const AFA = {}; let pintadas = 0
  const desdeCopia = new Function('AFA', 'ocupado', 'pintar', m[1] + '\nreturn betaDeCopia')(AFA, () => false, () => pintadas++)
  desdeCopia({ beta: true })
  assert.equal(pintadas, 0, 'no repinta dentro de la pantalla que se está pintando')
  await null
  assert.equal(AFA.beta, true)
  assert.equal(pintadas, 1)
  assert.match(app, /if \(guardado\) \{[^\n]*betaDeCopia\(guardado\)/)
  assert.doesNotMatch(app, /AFA\.beta = !!guardado/)
})
