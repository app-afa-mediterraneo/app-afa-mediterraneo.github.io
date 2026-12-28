import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const leer = (r) => readFileSync(new URL('../' + r, import.meta.url), 'utf8');
const META = '<meta name="afa-resumen" content="recaudado=1695.00;aportaciones=35;objetivo=6000;fecha=2026-12-28">';
const panel = (extra) => '<html><head>' + extra + '</head><body>Panel · sin datos personales · Ana 12 €</body></html>';

function api(html, config = {}) {
  const ctx = vm.createContext({ globalThis: {} });
  vm.runInContext(leer('js/logica.js'), ctx);
  const env = {
    panelCampana: () => (html === null ? null : { html, actualizado: '2026-12-28' }),
    db: { config: () => config, leer: () => [] },
    ahora: () => new Date('2026-12-28T12:00:00Z'), hoy: () => '2026-12-28',
  };
  return ctx.AFALogica || ctx.globalThis.AFALogica ? (ctx.AFALogica || ctx.globalThis.AFALogica).crearApi(env) : null;
}

test('campana.cifras da solo los cuatro datos agregados, sin sesión y con la beta cerrada', () => {
  const r = api(panel(META), { beta_cerrada: 'SI' }).ejecutar({ action: 'campana.cifras', data: {} });
  assert.equal(r.ok, true);
  assert.deepEqual({ ...r.data }, { recaudado: 1695, aportaciones: 35, objetivo: 6000, fecha: '2026-12-28' });
});

test('campana.cifras no inventa cifras si el panel falta, no lleva marca o no lleva resumen', () => {
  for (const html of [null, panel(''), META]) {
    const r = api(html).ejecutar({ action: 'campana.cifras', data: {} });
    assert.equal(r.ok, true);
    assert.deepEqual({ ...r.data }, {});
  }
});

function paginaCampana(apiUrl, respuesta) {
  const nodos = {};
  const nodo = (k) => (nodos[k] = nodos[k] || { textContent: '', hidden: true, value: 0, setAttribute() {}, addEventListener() {} });
  const pedidos = [];
  const document = {
    readyState: 'complete', documentElement: {}, title: '',
    getElementById: (id) => nodo(id),
    querySelectorAll: (s) => { const m = /data-cifra="(\w+)"/.exec(s); return m ? [nodo('cifra-' + m[1])] : []; },
    addEventListener() {},
  };
  const window = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {} }, AFA_CONFIG: { apiUrl } };
  const fetch = async (u, o) => { pedidos.push([u, o]); return { ok: true, json: async () => respuesta }; };
  vm.runInNewContext(leer('climatizacion/campana.js'), { window, document, navigator: { language: 'es' }, fetch, URLSearchParams, setTimeout });
  return { nodos, pedidos };
}
const espera = () => new Promise((r) => setTimeout(r, 10));

test('la página pinta las cifras que da el servidor', async () => {
  const p = paginaCampana('https://script.google.com/macros/s/x/exec', { ok: true, data: { recaudado: 1695, aportaciones: 35, objetivo: 6000, fecha: '2026-12-28' } });
  await espera();
  assert.equal(JSON.parse(p.pedidos[0][1].body).action, 'campana.cifras');
  assert.equal(p.nodos.avance.hidden, false);
  assert.match(p.nodos['cifra-recaudado'].textContent, /^1\.?695\s€$/);
  assert.equal(p.nodos['cifra-aportaciones'].textContent, '35');
  assert.equal(p.nodos['cifra-fecha'].textContent, '28/12/2026');
  assert.equal(p.nodos['avance-barra'].value, 28);
});

test('la página no muestra el bloque sin servidor o sin cifras', async () => {
  const sin = paginaCampana('', {});
  const vacio = paginaCampana('https://script.google.com/macros/s/x/exec', { ok: true, data: {} });
  await espera();
  assert.equal(sin.pedidos.length, 0);
  assert.notEqual(sin.nodos.avance?.hidden, false);
  assert.notEqual(vacio.nodos.avance?.hidden, false);
});

test('la página no afirma lo que se ha corregido', () => {
  const t = leer('climatizacion/index.html');
  for (const mal of [/aprobado en acta|aprovat en acta/i, /6 (meses en caso de silencio|mesos en cas de silenci)/i, /puede pedir la devolución|pot demanar la devolució|a quien lo solicite|a qui ho sol·licite/i,
    /44,48/, /3\.025|1\.150|485–610/, /01\/06\/2027/, /28\/02\/2027/, /precedente|precedent/i, /certificó|va certificar|certifica /i, /portátiles|portàtils/i]) assert.doesNotMatch(t, mal);
  for (const bien of [/sin tener que pedirlo/, /sense haver de demanar-ho/, /24\.1/, /sin climatización/, /data-cifra="recaudado"/, /id="avance-barra"/, /\.\.\/js\/config\.js/, /connect-src https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com/]) assert.match(t, bien);
});

test('el service worker no atiende la página de climatización', () => {
  const oyentes = {};
  const self = { location: { origin: 'https://x' }, addEventListener: (t, f) => { oyentes[t] = f; }, skipWaiting() {}, clients: {} };
  new Function('self', 'caches', 'fetch', 'setTimeout', 'clearTimeout', 'Request', 'Response', leer('sw.js'))(self, {}, async () => ({ ok: true }), () => 0, () => {}, class {}, {});
  let atendida = false;
  oyentes.fetch({ request: { method: 'GET', url: 'https://x/climatizacion/?lang=va', mode: 'navigate' }, respondWith: () => { atendida = true; }, waitUntil() {} });
  assert.equal(atendida, false);
});

test('campana.cifras no se admite dentro de un lote: cada petición lee el panel una sola vez', () => {
  const r = api(panel(META)).ejecutar({ action: 'lote', data: { peticiones: [{ action: 'campana.cifras', data: {} }] } });
  assert.doesNotMatch(JSON.stringify(r), /1695/);
});

test('el panel de la campaña sale del servidor sin el número de cuenta', () => {
  const r = api(panel(META) + '<p>Transferencia: ES00 1111 2222 3333 4444 5555 y ES0011112222333344445555</p>').ejecutar({ action: 'campana.panel', data: {} });
  assert.equal(r.ok, true);
  assert.doesNotMatch(r.data.html, /ES\d{2}(\s?\d{4}){5}/);
  assert.match(r.data.html, /Transferencia/);
});

test('la página promete lo mismo que las reglas: lo recaudado cada lunes y lo gastado cada mes', async () => {
  const h = (await import('node:fs')).readFileSync(new URL('../climatizacion/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(h, /Cuentas publicadas cada semana|Comptes publicats cada setmana/);
  assert.match(h, /Cada lunes lo recaudado, cada mes lo gastado/);
  assert.match(h, /Cada dilluns el recaptat, cada mes el gastat/);
});
