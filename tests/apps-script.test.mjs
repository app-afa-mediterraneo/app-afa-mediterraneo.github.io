// Codigo.gs + Logica.gs con una imitación de Google (hoja, Drive, correo). Reproduce lo que la Junta puede tocar a mano.
// No sustituye a una prueba en Google: comprueba nuestro código, no el comportamiento real del servicio.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createHmac, createHash, randomUUID } from 'node:crypto';

const ruta = (r) => new URL('../' + r, import.meta.url);
const LOGICA = readFileSync(ruta('apps-script/Logica.gs'), 'utf8');
const CODIGO = readFileSync(ruta('apps-script/Codigo.gs'), 'utf8');

function google() {
  const g = { correos: [], props: {}, cache: {}, disparadores: [], avisos: [], pedidosUrl: [], cuota: 100, ocupado: false, lecturas: 0, escrituras: 0, respuesta: false, sueltos: 0, ttl: {} };
  let n = 0; const id = (p) => p + ++n;
  const iter = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
  // ----- Hoja -----
  class Hoja {
    constructor(nombre) { this.nombre = nombre; this.gid = ++n; this.c = []; this.filas = 1000; this.cols = 26; this.prot = []; this.val = {}; this.oculta = false; }
    fila(i) { while (this.c.length < i) this.c.push([]); return this.c[i - 1]; }
    getName() { return this.nombre; } setName(x) { if (g.vigila && !g.tomado) g.sinCandado = true; this.nombre = x; return this; } getSheetId() { return this.gid; }
    getMaxRows() { return this.filas; } getMaxColumns() { return this.cols; }
    getLastRow() { for (let i = this.c.length; i > 0; i--) if (this.c[i - 1].some((v) => v !== '' && v !== undefined)) return i; return 0; }
    getLastColumn() { return Math.max(0, ...this.c.map((f) => { let k = f.length; while (k && (f[k - 1] === '' || f[k - 1] === undefined)) k--; return k; })); }
    getRange(f, c, a = 1, b = 1) {
      assert.ok(f >= 1 && c >= 1 && a >= 1 && b >= 1 && f + a - 1 <= this.filas && c + b - 1 <= this.cols, `rango fuera de la hoja ${this.nombre} ${f},${c},${a},${b}`);
      return new Rango(this, f, c, a, b);
    }
    getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
    insertRowsAfter(_, k) { this.filas += k; } insertColumnsAfter(_, k) { this.cols += k; } insertRowsBefore(i, k) { this.filas += k; this.c.splice(i - 1, 0, ...Array.from({ length: k }, () => [])); }
    deleteRow(i) { assert.ok(this.filas > 2, 'Google no deja borrar todas las filas'); this.filas--; this.c.splice(i - 1, 1); }
    deleteRows(i, k) { assert.ok(this.filas - k >= 2, 'Google no deja borrar todas las filas'); this.filas -= k; this.c.splice(i - 1, k); }
    copyTo(libro) { const h = new Hoja('Copia de ' + this.nombre); h.c = this.c.map((f) => f.slice()); h.filas = this.filas; h.cols = this.cols; libro.hojas.push(h); return h; }
    setFrozenRows() {} hideSheet() { this.oculta = true; } getProtections() { return this.prot; }
  }
  class Rango {
    constructor(h, f, c, a, b) { Object.assign(this, { h, f, c, a, b }); }
    getValues() { g.lecturas++; return Array.from({ length: this.a }, (_, i) => Array.from({ length: this.b }, (_, j) => { const v = (this.h.c[this.f - 1 + i] || [])[this.c - 1 + j]; return v === undefined ? '' : v; })); }
    getDisplayValues() { return this.getValues().map((r) => r.map(String)); } getValue() { return this.getValues()[0][0]; }
    setValues(v) {
      g.escrituras++; assert.equal(v.length, this.a); v.forEach((r, i) => { assert.equal(r.length, this.b); r.forEach((x, j) => {
        assert.ok(!(typeof x === 'string' && /^[=+]/.test(x)), 'fórmula escrita en la hoja: ' + x);
        this.h.fila(this.f + i)[this.c - 1 + j] = typeof x === 'string' ? x.replace(/^'/, '') : x; }); }); return this;
    }
    setValue(v) { return this.setValues([[v]]); } clearContent() { for (let i = 0; i < this.a; i++) this.h.fila(this.f + i).fill('', this.c - 1, this.c - 1 + this.b); return this; }
    setNumberFormat() { return this; } setNumberFormats() { return this; } setFontWeight() { return this; } setBackground() { return this; } setFontColor() { return this; }
    setDataValidation(v) { this.h.val[this.c] = v; return this; }
    protect() { const p = { setDescription: (d) => { p.d = d; return p; }, getDescription: () => p.d, setWarningOnly: () => p }; this.h.prot.push(p); return p; }
  }
  class Libro {
    constructor(nombre) { this.id = id('hoja-'); this.nombre = nombre; this.hojas = [new Hoja('Hoja 1')]; }
    getId() { return this.id; } getName() { return this.nombre; } getOwner() { return g.dueno ? { getEmail: () => g.dueno } : null; } getSheets() { return this.hojas.slice(); } getSpreadsheetTimeZone() { return 'Europe/Madrid'; }
    insertSheet(x) { assert.ok(!this.hojas.some((h) => h.nombre === x)); const h = new Hoja(x); this.hojas.push(h); return h; } deleteSheet(h) { this.hojas = this.hojas.filter((x) => x !== h); }
  }
  // ----- Drive -----
  class Carpeta {
    constructor(nombre, padre) { this.id = id('carpeta-'); this.nombre = nombre; this.padre = padre; this.cs = []; this.fs = []; this.papelera = false; g.carpetas[this.id] = this; if (padre) padre.cs.push(this); }
    getId() { return this.id; } getName() { return this.nombre; } isTrashed() { return this.papelera || Boolean(this.padre && this.padre.isTrashed()); } createFolder(x) { return new Carpeta(x, this); }
    getFolders() { return iter(this.cs); } getFiles() { return iter(this.fs.slice()); } getParents() { return iter(this.padre ? [this.padre] : []); }
    getFoldersByName(x) { return iter(this.cs.filter((c) => c.nombre === x)); } getFilesByName(x) { return iter(this.fs.filter((f) => f.nombre === x && !f.papelera)); }
    createFile(b) { return new Fichero(b.nombre, this, b.datos, b.mime); }
  }
  class Fichero {
    constructor(nombre, padre, datos = '', mime = 'text/plain', fid) { this.id = fid || id('fichero-'); this.nombre = nombre; this.padre = padre; this.datos = Buffer.from(datos); this.mime = mime; this.t = new Date(Date.now() + ++n); this.acceso = 'PRIVATE'; this.papelera = false; padre.fs.push(this); g.ficheros[this.id] = this; }
    getId() { return this.id; } getName() { return this.nombre; } getMimeType() { return this.mime; } isTrashed() { return this.papelera; } getUrl() { return 'https://drive.google.com/file/d/' + this.id; } getLastUpdated() { return this.t; }
    getBlob() { return { getDataAsString: (c) => this.datos.toString(c === 'UTF-8' ? 'utf8' : 'latin1') }; } getParents() { return iter([this.padre]); }
    moveTo(c) { this.padre.fs = this.padre.fs.filter((f) => f !== this); this.padre = c; c.fs.push(this); } setTrashed(x) { this.papelera = x; if (x) this.padre.fs = this.padre.fs.filter((f) => f !== this); }
    getSharingAccess() { return this.acceso; } setSharing(a) { this.acceso = a; } makeCopy(x, c) { const f = new Fichero(x, c); if (g.libros[this.id]) { const l = new Libro(x); l.hojas = g.libros[this.id].hojas.map((h) => { const k = h.copyTo({ hojas: [] }); k.nombre = h.nombre; return k; }); g.libros[f.id] = l; } return f; }
  }
  g.carpetas = {}; g.ficheros = {}; g.libros = {}; g.raiz = new Carpeta('Mi unidad'); g.fichero = (nombre, carpeta, datos, mime) => new Fichero(nombre, carpeta, datos, mime);
  g.libro = new Libro('AFA'); g.libros[g.libro.id] = g.libro; new Fichero('AFA', g.raiz, '', 'application/vnd.google-apps.spreadsheet', g.libro.id);
  const buscar = (m) => (x) => { if (!m[x]) throw new Error('No existe ' + x); return m[x]; };
  const candado = () => { let mio = false; return { tryLock: () => { if (g.ocupado || g.tomado) return false; g.tomado = mio = true; return true; }, releaseLock: () => { if (mio) g.tomado = mio = false; } }; };
  const validacion = () => { const v = {}; const o = { requireValueInList: (l) => { v.l = l; return o; }, setAllowInvalid: () => o, setHelpText: () => o, build: () => v }; return o; };
  const bytes = (b) => [...b].map((x) => (x > 127 ? x - 256 : x)); // Apps Script da octetos con signo
  const ctx = vm.createContext({
    console: { log() {}, error: (x) => { g.ultimoError = x; } },
    SpreadsheetApp: { openById: buscar(g.libros), getActiveSpreadsheet: () => g.libro, flush() {}, newDataValidation: validacion, ProtectionType: { RANGE: 'RANGE' }, getUi: () => ({ alert: (t, x, b) => { g.avisos.push(t + '\n' + x); if (b === 2) { g.tomado = false; if (g.alPreguntar) g.alPreguntar(); } return b === 2 && g.respuesta ? 'YES' : 'NO'; }, ButtonSet: { OK: 1, YES_NO: 2 }, Button: { YES: 'YES' } }) },
    DriveApp: { getFilesByName: (x) => iter(Object.values(g.ficheros).filter((f) => f.nombre === x)), getFolderById: buscar(g.carpetas), getFileById: buscar(g.ficheros), getRootFolder: () => g.raiz, Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', PRIVATE: 'PRIVATE' }, Permission: { VIEW: 'VIEW' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in g.props ? g.props[k] : null), setProperty: (k, v) => { g.props[k] = String(v); }, getProperties: () => ({ ...g.props }), deleteProperty: (k) => { delete g.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => g.cache[k] || null, put: (k, v, seg) => { if (Buffer.byteLength(String(v)) > 102400) throw new Error('Argument too large: value'); g.cache[k] = v; g.ttl[k] = seg; }, remove: (k) => { delete g.cache[k]; } }) },
    LockService: { getScriptLock: candado }, Session: { getEffectiveUser: () => ({ getEmail: () => 'Junta@ejemplo.test' }) },
    ScriptApp: { getProjectTriggers: () => g.disparadores.map((f) => ({ getHandlerFunction: () => f })), newTrigger: (f) => { const o = { timeBased: () => o, everyDays: () => o, atHour: () => o, forSpreadsheet: () => o, onChange: () => o, create: () => g.disparadores.push(f) }; return o; }, getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/DEMO/exec' }) },
    MailApp: { sendEmail: (m) => { g.conCandado = g.conCandado || Boolean(g.tomado); if (g.alEnviar) g.alEnviar(m); g.correos.push(m); g.cuota--; }, getRemainingDailyQuota: () => g.cuota },
    ContentService: { MimeType: { JSON: 'JSON' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    UrlFetchApp: { fetch: (u, o) => { g.pedidosUrl.push([u, o]); return g.web(u, o); } },
    Utilities: {
      getUuid: randomUUID, Charset: { UTF_8: 'utf8' }, DigestAlgorithm: { SHA_256: 'sha256' }, base64Encode: (s) => Buffer.from(s).toString('base64'), base64Decode: (s) => Buffer.from(s, 'base64'), newBlob: (datos, mime, nombre) => ({ datos, mime, nombre }),
      computeHmacSha256Signature: (t, k) => bytes(createHmac('sha256', k).update(t, 'utf8').digest()), computeDigest: (_, t) => bytes(createHash('sha256').update(t, 'utf8').digest()),
      formatDate: (d, zona, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value])); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); },
    },
  });
  // Las fechas de la hoja nacen dentro del contexto, como en Google.
  g.fecha = (iso) => vm.runInContext(`new Date(${JSON.stringify(iso)})`, ctx);
  vm.runInContext(LOGICA, ctx); vm.runInContext(CODIGO, ctx); g.ctx = ctx; g.haz = (f) => vm.runInContext(f + '()', ctx);
  g.crudo = (texto) => JSON.parse(ctx.doPost({ postData: { contents: texto } }).t);
  g.pide = (action, data = {}, token) => g.crudo(JSON.stringify({ action, token, data: { lang: 'es', ...data } }));
  g.ok = (...a) => { const r = g.pide(...a); assert.equal(r.ok, true, `${a[0]}: ${r.error} ${r.mensaje} ${g.ultimoError || ''}`); return r.data; };
  g.entrar = (email) => { g.ok('auth.pedirCodigo', { email }); return g.ok('auth.entrar', { email, codigo: /\b[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}\b/.exec(g.correos.at(-1).body)[0] }).token; };
  g.junta = () => (g.tk = g.tk || g.entrar('junta@ejemplo.test'));
  g.hoja = (t) => g.libro.hojas.find((h) => h.nombre.toLowerCase() === t); g.dir = (k) => g.carpetas[JSON.parse(g.props.CARPETAS)[k]];
  // Escribir como lo haría una persona: por el título de la columna.
  g.escribe = (t, o) => { const h = g.hoja(t); const i = h.getLastRow() + 1; const cab = h.c.find((f) => f.includes('id')); Object.entries(o).forEach(([k, v]) => { h.fila(i)[cab.indexOf(k)] = v; }); return i; };
  g.lee = (t) => { const h = g.hoja(t); const k = h.c.findIndex((f) => f.includes('id')); return h.c.slice(k + 1).filter((f) => f.some((v) => v)).map((f) => Object.fromEntries(h.c[k].map((c, i) => [c, f[i] ?? '']))); };
  return g;
}
const instalada = () => { const g = google(); g.informe = g.haz('instalar'); return g; };
const ALTA = { nombre: 'Familia Ficticia', alumnos: [{ nombre: 'Aina', apellidos: 'Mar', etapa: 'PRIMARIA', nivel: 1, grupo: 'A' }], acepta: true };

test('Logica.gs es copia exacta de logica.js', () => assert.equal(LOGICA, readFileSync(ruta('js/logica.js'), 'utf8')));

test('instalar: crea todo de una vez y repetirlo no cambia ni duplica nada', () => {
  const g = instalada(); const T = g.ctx.AFALogica.TABLAS;
  for (const t of Object.keys(T)) assert.deepEqual(g.hoja(t).c[0], [...T[t]], t);
  assert.ok(!g.hoja('hoja 1')); assert.equal(g.dir('raiz').nombre, 'APP AFA'); assert.deepEqual(g.dir('documentos').cs.map((c) => c.nombre), ['Estatutos', 'Reglamento', 'Formularios', 'Actas', 'Cuentas', 'Privacidad', 'Otros']);
  assert.equal(g.dir('procesados').padre, g.dir('banco')); assert.equal(g.ficheros[g.libro.id].padre, g.dir('raiz')); assert.deepEqual(g.disparadores, ['tareaDiaria', 'alCambiarHoja']);
  assert.deepEqual(g.lee('junta').map((j) => [j.email, j.cargo]), [['junta@ejemplo.test', 'Presidencia']]); assert.equal(g.lee('config').find((c) => c.clave === 'iban').valor, ''); assert.match(g.informe, /Falta el IBAN/); assert.ok(!/NO SE HA PODIDO/.test(g.informe), g.informe);
  assert.deepEqual([...g.hoja('familias').val[6].l], ['PENDIENTE_PAGO', 'SOCIA', 'NO_SOCIA', 'BAJA']);
  const antes = JSON.stringify([g.libro.hojas.map((h) => h.c), g.props, Object.keys(g.carpetas)]); const r = g.haz('instalar');
  assert.equal(JSON.stringify([g.libro.hojas.map((h) => h.c), g.props, Object.keys(g.carpetas)]), antes); assert.match(r, /Todo estaba en su sitio/);
});
test('servicio: peticiones rotas, sin instalar, ocupado y sin filtrar errores internos', () => {
  const v = google(); assert.equal(v.pide('info.publica').error, 'NO_INSTALADA'); const g = instalada();
  for (const x of ['', '{', '5', 'null', 'x'.repeat(300001)]) assert.equal(g.crudo(x).error, 'PETICION_INVALIDA'); assert.equal(JSON.parse(g.ctx.doGet().t).ok, true);
  g.ocupado = true; assert.equal(g.pide('auth.pedirCodigo', { email: 'a@ejemplo.test' }).error, 'OCUPADO'); assert.equal(g.pide('info.publica').ok, true, 'leer no espera turno'); g.ocupado = false;
  delete g.libros[g.libro.id]; delete g.cache.info; const r = g.pide('info.publica'); assert.equal(r.error, 'ERROR_INTERNO'); assert.ok(!JSON.stringify(r).includes('hoja-')); assert.ok(!g.tomado);
});
test('recorrido completo sobre la hoja: alta, pago, recibo, carnet y copia de caché al día', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t);
  assert.match(g.ok('junta.pago.confirmar', { id: p.id }, g.junta()).recibo, /^\d{4}-0001$/); assert.equal(g.ok('familia.mia', {}, t).familia.estado, 'SOCIA'); assert.equal(g.lee('pagos')[0].importe, 20);
  g.ok('info.publica'); g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Nuevo' } }, g.junta()); assert.equal(g.ok('info.publica').avisos.length, 1);
  g.ok('auth.salir', {}, t); assert.equal(g.pide('auth.yo', {}, t).error, 'SESION_CADUCADA');
});
test('fórmulas: lo que empieza por = + - @ queda como texto y se lee igual', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); const malo = '=IMPORTXML("https://ejemplo.test","//a")'; g.ok('consulta.enviar', { asunto: malo, texto: '+1 @algo' }, t);
  assert.equal(g.ok('consulta.mias', {}, t)[0].asunto, malo); g.ok('junta.consulta.responder', { id: g.lee('consultas')[0].id, respuesta: '-ok' }, g.junta()); assert.equal(g.ok('consulta.mias', {}, t)[0].respuesta, '-ok');
});

// ---------- Ampliación 8: cada manipulación ----------
test('columnas reordenadas, con mayúsculas y tildes, y con columnas añadidas por la Junta', () => {
  const g = instalada(); g.escribe('avisos', { id: 'a1', fecha: '2026-12-01', titulo_va: 'Hola', titulo_es: 'Hola', audiencia: 'PUBLICO' }); const h = g.hoja('avisos');
  h.c = h.c.map((f) => [f[3] ?? '', ...[f[2], f[0]].map((x) => x ?? ''), 'nota de la Junta', f[1] ?? '', ...f.slice(4)]); h.c[0][0] = ' Título ES '; h.c[0][1] = 'TITULO_VA'; h.c[0][3] = 'Notas nuestras'; h.c[0][4] = 'Fécha';
  assert.equal(g.ok('info.publica').avisos[0].titulo_es, 'Hola'); g.ok('junta.guardar', { tabla: 'avisos', fila: { id: 'a1', titulo_es: 'Cambiado' } }, g.junta());
  assert.equal(h.c[1][0], 'Cambiado'); assert.equal(h.c[1][3], 'nota de la Junta'); g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Otro' } }, g.junta()); assert.equal(h.c[2][0], 'Otro'); assert.equal(h.c[2][3] ?? '', '');
});
test('pestaña con otras mayúsculas, renombrada del todo o borrada', () => {
  const g = instalada(); g.escribe('comercios', { id: 'c1', nombre: 'Forn' }); const n = () => { delete g.cache.info; return g.ok('info.publica').comercios.length; };
  const h = g.hoja('comercios'); h.nombre = ' COMERCIOS '; assert.equal(n(), 1); h.nombre = 'Tiendas del barrio'; assert.equal(n(), 1); g.libro.deleteSheet(g.hoja('eventos')); assert.equal(n(), 1); g.libro.deleteSheet(h); g.haz('reparar');
  // Con datos no se crea vacía; la portada sigue con lo demás. Una que nunca tuvo datos, sí.
  assert.equal(n(), 0); assert.equal(g.pide('junta.guardar', { tabla: 'comercios', fila: { nombre: 'Nou' } }, g.junta()).error, 'PESTANA_PERDIDA'); assert.ok(!g.hoja('comercios')); assert.ok(g.hoja('eventos')); g.libro.deleteSheet(g.hoja('eventos')); assert.match(g.haz('reparar'), /Pestaña creada: eventos/);
});
test('columna borrada, cabecera borrada y filas insertadas encima', () => {
  const g = instalada(); g.escribe('productos', { id: 'p1', nombre_va: 'X', nombre_es: 'X', precio: 5, disponible: 'SI' }); const h = g.hoja('productos'); const col = h.c[0].indexOf('tallas'); h.c.forEach((f) => f.splice(col, 1));
  assert.equal(g.ok('info.publica').productos.length, 1); assert.match(g.haz('reparar'), /Columnas repuestas en productos: tallas/); assert.equal(g.lee('productos')[0].precio, 5);
  h.insertRowsBefore(1, 2); h.fila(1)[0] = 'LISTA DE LA TIENDA'; delete g.cache.info; assert.equal(g.ok('info.publica').productos[0].precio, 5); g.ok('junta.guardar', { tabla: 'productos', fila: { id: 'p1', precio: 6 } }, g.junta()); assert.equal(g.lee('productos')[0].precio, 6);
  const k = g.hoja('comercios'); k.c = [['c9', 'Forn', '', '', '']]; assert.match(g.haz('reparar'), /Cabecera repuesta en comercios/); assert.equal(k.c[1][1], 'Forn');
});
test('filas vacías, a medias, sin id, copiadas y movidas mientras se usa', () => {
  const g = instalada(); g.escribe('comercios', { nombre: 'Uno' }); g.hoja('comercios').fila(4); g.hoja('comercios').c[3] = []; g.hoja('comercios').c.push(['rep', 'Dos'], ['rep', 'Tres'], ['solo-id']); g.escribe('comercios', { descuento_va: 'sin nombre' });
  const r = g.ok('info.publica').comercios; assert.deepEqual(r.map((c) => c.nombre), ['Uno', 'Dos', 'Tres']); assert.equal(new Set(r.map((c) => c.id)).size, 3); delete g.cache.info; assert.deepEqual(g.ok('info.publica').comercios, r, 'el identificador es estable');
  g.ok('junta.guardar', { tabla: 'comercios', fila: { id: r[2].id, nombre: 'Tres bis' } }, g.junta()); assert.deepEqual(g.ok('junta.listar', { tabla: 'comercios' }, g.junta()).map((c) => c.nombre), ['Uno', 'Dos', 'Tres bis']);
  assert.ok(g.lee('errores').some((e) => /Pestaña comercios, fila \d+/.test(e.donde)));
  const h = g.hoja('comercios'); const [cab, ...resto] = h.c; h.c = [cab, ...resto.reverse()]; g.ok('junta.borrar', { tabla: 'comercios', id: r[1].id }, g.junta()); assert.ok(!g.lee('comercios').some((c) => c.nombre === 'Dos')); assert.ok(g.lee('comercios').some((c) => c.nombre === 'Uno'));
});
test('un dato mal escrito invalida solo su fila, queda anotado y se limpia al corregirlo', () => {
  const g = instalada(); g.escribe('eventos', { id: 'e1', fecha: 'el martes', titulo_va: 'Mal' }); const i = g.escribe('eventos', { id: 'e2', fecha: '5/1/2027', titulo_va: 'Bien', precio: '3,50 €', inscripcion: 'sí' }); g.escribe('productos', { id: 'p1', nombre_va: 'X', precio: 'barato' });
  const r = g.ok('info.publica'); assert.deepEqual(r.eventos.map((e) => [e.id, e.fecha, e.precio, e.inscripcion]), [['e2', '2027-01-05', 3.5, 'SI']]); assert.equal(r.productos.length, 0); assert.equal(g.lee('errores').length, 2);
  const h = g.hoja('eventos'); h.fila(i - 1)[h.c[0].indexOf('fecha')] = '6/1/2027'; const inf = g.haz('reparar'); assert.match(inf, /Pestaña productos, fila 2.*precio/); assert.ok(!/Pestaña eventos/.test(inf)); assert.equal(g.lee('errores').length, 1);
});
test('celdas que Google convierte en fecha, hora, número o casilla', () => {
  const g = instalada(); g.escribe('eventos', { id: 'e1', fecha: g.fecha('2027-01-04T23:00:00Z'), hora: g.fecha('1899-12-30T17:30:00Z'), titulo_va: 'E', inscripcion: true, plazas: '20' }); g.escribe('sorteos', { id: 's1', nombre_va: 'S', numero: 12345, fecha: '10/02/2027', precio_papeleta: '20,00 €', disponibles: 10, abierto: 'x' });
  const r = g.ok('info.publica'); const e = r.eventos[0]; assert.deepEqual([e.fecha, e.inscripcion, e.plazas], ['2027-01-05', 'SI', 20]); assert.match(e.hora, /^1\d:\d\d$/); assert.deepEqual([r.sorteos[0].numero, r.sorteos[0].precio_papeleta, r.sorteos[0].abierto], ['12345', 20, 'SI']);
});
test('config y Junta escritas a mano: valor malo no se usa y el cargo se entiende', () => {
  const g = instalada(); const h = g.hoja('config'); const pon = (k, v) => { h.c.find((f) => f[1] === k)[2] = v; }; pon('cuota', 'veinte'); pon('paypal_cuenta', 'http://ejemplo.test'); assert.equal(g.ok('info.publica').config.cuota, 20); assert.match(g.ok('info.publica').config.paypal_cuenta, /^https:\/\/www\.paypal\.com/);
  pon('cuota', '25,50 €'); delete g.cache.info; assert.equal(g.ok('info.publica').config.cuota, 25.5); h.c = h.c.slice(0, 1); delete g.cache.info; assert.equal(g.ok('info.publica').config.cuota, 20); assert.match(g.haz('reparar'), /Configuración añadida/);
  g.escribe('junta', { email: ' Tresorera@Ejemplo.TEST ', cargo: 'tresorera' }); assert.equal(g.ok('auth.yo', {}, g.entrar('tresorera@ejemplo.test')).cargo, 'Tesorería');
});
test('una sección rota no deja en blanco el resto', () => {
  const g = instalada(); g.escribe('comercios', { nombre: 'Forn' }); g.hoja('comedor').getDataRange = () => { throw new Error('roto'); }; const r = g.ok('info.publica'); assert.deepEqual(r.comedor, []); assert.equal(r.comercios.length, 1); assert.ok(g.lee('errores').some((e) => /comedor/.test(e.donde)));
});

// ---------- Carpetas ----------
test('documentos: entran por su carpeta, solo se comparte lo publicado y retirar el fichero lo quita', () => {
  const g = instalada(); const est = g.fichero('2026-10-13 Estatutos_vigentes.pdf', g.dir('documentos/ESTATUTOS')); const acta = g.fichero('Acta.pdf', g.dir('documentos/ACTA')); g.fichero('Suelto.pdf', g.dir('documentos')); g.fichero('.DS_Store', g.dir('documentos')); g.fichero('Fuera.pdf', g.raiz); g.fichero('enlace', g.dir('documentos/OTRO'), '', 'application/vnd.google-apps.shortcut');
  g.haz('sincronizar'); assert.deepEqual(g.lee('documentos').map((d) => [d.titulo_es, d.audiencia, d.publicado]), [['Estatutos vigentes', 'PUBLICO', 'SI'], ['Acta', 'SOCIOS', 'NO'], ['Suelto', 'SOCIOS', 'NO']]); assert.deepEqual([est.acceso, acta.acceso], ['ANYONE_WITH_LINK', 'PRIVATE']);
  const h = g.hoja('documentos'); h.c.find((f) => f[1] === 'Acta')[h.c[0].indexOf('publicado')] = 'Sí'; g.haz('sincronizar'); assert.equal(acta.acceso, 'ANYONE_WITH_LINK'); assert.equal(g.lee('documentos').length, 3);
  g.ok('junta.guardar', { tabla: 'documentos', fila: { id: g.lee('documentos')[1].id, publicado: 'NO' } }, g.junta()); assert.equal(acta.acceso, 'PRIVATE'); est.setTrashed(true); g.haz('sincronizar'); assert.equal(g.lee('documentos').length, 2);
});
test('ataque 4: un fichero público que se saca de la carpeta, se borra o se tira a la papelera deja de estar compartido', () => {
  const g = instalada(); const fs = ['A', 'B', 'C'].map((n) => g.fichero(n + '.pdf', g.dir('documentos/ESTATUTOS'))); g.haz('sincronizar'); assert.ok(fs.every((f) => f.acceso === 'ANYONE_WITH_LINK'));
  fs[0].moveTo(g.raiz); fs[1].setTrashed(true); fs[2].setTrashed(true); delete g.ficheros[fs[2].id]; const real = g.ctx.DriveApp.getFileById; g.ctx.DriveApp.getFileById = (x) => { if (!g.ficheros[x]) throw new Error('No item with the given ID could be found'); return real(x); };
  g.haz('tareaDiaria'); assert.deepEqual([fs[0].acceso, fs[1].acceso], ['PRIVATE', 'PRIVATE']); assert.equal(g.lee('documentos').length, 0);
});
test('ataque 3 en la hoja: el cupo que cuenta es el de Google, y la reserva queda para la Junta', () => {
  const g = instalada(); g.cuota = 26; g.ok('auth.pedirCodigo', { email: 'uno@ejemplo.test' }); g.ok('auth.pedirCodigo', { email: 'dos@ejemplo.test' }); assert.equal(g.cuota, 25); g.junta(); assert.equal(g.cuota, 24);
});
test('ataque 8 en la hoja: la tarea diaria suelta las reservas sin pagar', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); g.escribe('sorteos', { id: 's1', nombre_va: 'S', numero: '1', fecha: '2099-01-01', precio_papeleta: 3, disponibles: 5, abierto: 'SI' }); g.ok('loteria.reservar', { sorteoId: 's1', cantidad: 5 }, t);
  const h = g.hoja('papeletas'); const k = h.c[0].indexOf('fecha'); h.c.slice(1).forEach((f) => { if (f.length) f[k] = '2026-01-01'; }); g.haz('tareaDiaria'); assert.deepEqual(g.lee('papeletas').map((p) => p.estado), Array(5).fill('ANULADA'));
});
test('votación en la hoja: el censo se guarda sin correos, oculto, y se borra al cerrar', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t); g.ok('junta.pago.confirmar', { id: p.id }, g.junta());
  g.ok('junta.config.guardar', { clave: 'votaciones', valor: 'SI' }, g.junta());
  const a = g.ok('junta.asamblea.guardar', { fila: { titulo_es: 'A', fecha: '2099-01-01', hora: '17:00', lugar: 'X' } }, g.junta()); const pu = g.ok('junta.punto.guardar', { fila: { asambleaId: a.id, titulo_es: 'P' } }, g.junta()); g.ok('junta.asamblea.convocar', { id: a.id }, g.junta()); g.ok('junta.punto.estado', { id: pu.id, estado: 'ABIERTA' }, g.junta());
  g.ok('asamblea.votar', { asambleaId: a.id, puntoId: pu.id, opcion: 'SI' }, t); assert.equal(g.pide('asamblea.votar', { asambleaId: a.id, puntoId: pu.id, opcion: 'NO' }, t).error, 'YA_VOTO'); assert.equal(g.lee('censo').length, 1); assert.ok(!JSON.stringify(g.lee('censo')).includes('@')); assert.equal(g.hoja('censo').oculta, true);
  g.ok('junta.punto.estado', { id: pu.id, estado: 'CERRADA' }, g.junta()); assert.equal(g.lee('censo').length, 0);
});
test('documentos: no se comparte un fichero de fuera aunque alguien escriba su identificador', () => {
  const g = instalada(); const f = g.fichero('Privado.pdf', g.raiz); g.escribe('documentos', { id: 'd1', titulo_va: 'x', categoria: 'OTRO', audiencia: 'PUBLICO', publicado: 'NO', fichero: f.id }); g.pide('junta.guardar', { tabla: 'documentos', fila: { id: 'd1', publicado: 'SI' } }, g.junta()); assert.equal(f.acceso, 'PRIVATE');
});
test('carpetas y hoja renombradas, movidas o borradas', () => {
  const g = instalada(); g.dir('raiz').nombre = 'Otra cosa'; g.dir('documentos/ESTATUTOS').nombre = 'Papeles'; g.ficheros[g.libro.id].moveTo(g.raiz); g.libro.nombre = 'Hoja vieja'; g.fichero('Estatutos.pdf', g.dir('documentos/ESTATUTOS')); g.haz('sincronizar'); assert.equal(g.lee('documentos')[0].categoria, 'ESTATUTOS');
  const total = Object.keys(g.carpetas).length; g.haz('reparar'); assert.equal(Object.keys(g.carpetas).length, total); assert.equal(g.ficheros[g.libro.id].padre, g.raiz, 'si la mueven, se respeta');
  g.dir('documentos/ACTA').papelera = true; assert.match(g.haz('sincronizar'), /papelera/); assert.equal(g.lee('documentos').length, 1, 'si falta una carpeta no se retira nada'); assert.match(g.haz('reparar'), /Carpeta creada: Actas/); assert.ok(!/PROBLEMAS/.test(g.haz('sincronizar')));
});
test('escritos y banco por carpeta: el .tsv más reciente, codificación antigua, Excel avisado y paso a Procesados', () => {
  const g = instalada(); const cab = 'n\tfecha\tfrente\tasunto\tnotas\n'; g.fichero('viejo.tsv', g.dir('escritos'), cab + '1\t2026-01-01\tClima\tViejo\tSECRETO'); g.fichero('nuevo.tsv', g.dir('escritos'), cab + '1\t2026-01-01\tClima\tNuevo\tSECRETO');
  const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t);
  const csv = g.fichero('mov.csv', g.dir('banco'), Buffer.from(`Fecha;Descripción;Importe\n20/12/2026;${p.referencia} Persona Inventada ES91 2100 0418 4502 0005 1332;20,00`, 'latin1')); const xls = g.fichero('mov.xlsx', g.dir('banco'));
  const r = g.haz('sincronizar'); assert.match(r, /Ingresos del banco nuevos: 1/); assert.match(r, /no se pueden leer.*: 1/); assert.equal(csv.padre, g.dir('procesados')); assert.equal(xls.padre, g.dir('banco')); assert.deepEqual(g.lee('escritos').map((e) => [e.asunto, e.audiencia]), [['Nuevo', 'OCULTO']]);
  const hojas = JSON.stringify(g.libro.hojas.map((h) => h.c)); for (const x of ['SECRETO', 'Inventada']) assert.ok(!hojas.includes(x), x); assert.ok(!/\b0418\b|21000418/.test(hojas)); assert.equal(g.lee('pagos')[0].estado, 'PENDIENTE');
  const c = g.ok('junta.banco.cruzar', {}, g.junta()).confirmables; assert.equal(c.length, 1); g.ok('junta.banco.confirmar', { ids: [p.id], movimientos: [c[0].movimiento] }, g.junta()); assert.equal(g.lee('banco')[0].estado, 'CONFIRMADO');
});
test('tarea diaria: copia, 30 como máximo, y un fallo no para el resto', () => {
  const g = instalada(); const c = g.dir('copias'); for (let i = 1; i <= 31; i++) g.fichero('Copia AFA 2025-01-' + String(i).padStart(2, '0'), c); const mio = g.fichero('Copia mía', c); g.fichero('Reglamento.pdf', g.dir('documentos/REGLAMENTO')); g.haz('tareaDiaria');
  assert.equal(c.fs.filter((f) => /^Copia AFA/.test(f.nombre)).length, 30); assert.equal(mio.papelera, false); assert.equal(g.lee('documentos').length, 1); g.haz('tareaDiaria'); assert.equal(c.fs.length, 31); c.papelera = true; g.fichero('Dos.pdf', g.dir('documentos/REGLAMENTO')); g.haz('tareaDiaria'); assert.equal(g.lee('documentos').length, 2); assert.ok(!g.tomado);
});
test('cerrar todas las sesiones no invalida los carnets', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, t); g.ok('junta.pago.confirmar', { id: p.id }, g.junta()); const { codigo } = g.ok('familia.mia', {}, t).carnet;
  g.haz('cerrarSesiones'); assert.equal(g.pide('auth.yo', {}, t).error, 'SESION_REQUERIDA'); g.tk = null; assert.equal(g.ok('junta.carnet.verificar', { codigo }, g.junta()).valido, true);
});
test('PayPal: el secreto solo va a PayPal, captura una vez y confirma', () => {
  const g = instalada(); Object.assign(g.props, { PAYPAL_CLIENT_ID: 'id-prueba', PAYPAL_CLIENT_SECRET: 'secreto-prueba' }); let estado = 'APPROVED'; let u; let capturas = 0;
  g.web = (url, o) => { const r = (c, x) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(x) }); if (/oauth2/.test(url)) return r(200, { access_token: 'tk' }); if (/capture$/.test(url)) { capturas++; estado = 'COMPLETED'; return r(201, {}); } if (o.method === 'post') { u = JSON.parse(o.payload).purchase_units[0]; return r(201, { id: 'ORD', links: [{ rel: 'approve', href: 'https://www.sandbox.paypal.com/x' }] }); } return r(200, { status: estado, purchase_units: [{ ...u, payments: estado === 'COMPLETED' ? { captures: [{ status: 'COMPLETED', amount: u.amount, custom_id: u.custom_id }] } : {} }] }); };
  const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, t); const r = g.ok('pago.paypal.crear', { pagoId: p.id }, t); assert.deepEqual(Object.keys(r), ['url']); assert.deepEqual(u.amount, { currency_code: 'EUR', value: '20.00' });
  assert.equal(g.ok('pago.paypal.comprobar', { pagoId: p.id }, t).estado, 'CONFIRMADO'); g.ok('pago.paypal.comprobar', { pagoId: p.id }, t); assert.equal(capturas, 1); assert.ok(g.pedidosUrl.every(([x]) => x.startsWith('https://api-m.sandbox.paypal.com/'))); assert.ok(!JSON.stringify([g.ok('info.publica'), g.libro.hojas.map((h) => h.c)]).includes('secreto-prueba'));
});
test('PayPal en la hoja: anuncia el entorno, la tarea diaria cobra lo aprobado y un cobro con error se vuelve a mirar', () => {
  const g = instalada(); Object.assign(g.props, { PAYPAL_CLIENT_ID: 'id-prueba', PAYPAL_CLIENT_SECRET: 'secreto-prueba' }); let estado = 'CREATED'; let u; let capturas = 0; let ordenes = 0; let codigo = 200;
  g.web = (url, o) => { const r = (c, x) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(x) }); if (/oauth2/.test(url)) return r(200, { access_token: 'tk' }); if (/capture$/.test(url)) { capturas++; estado = 'COMPLETED'; return r(500, {}); } if (o.method === 'post') { u = JSON.parse(o.payload).purchase_units[0]; return r(201, { id: 'ORD' + ++ordenes, links: [{ rel: 'approve', href: 'https://www.sandbox.paypal.com/x' }] }); } return r(codigo, { status: estado, purchase_units: [{ ...u, payments: estado === 'COMPLETED' ? { captures: [{ status: 'COMPLETED', amount: u.amount, custom_id: u.custom_id }] } : {} }] }); };
  const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, t); assert.equal(g.ok('info.publica').config.paypal_sandbox, true); g.props.PAYPAL_ENV = 'live'; delete g.cache.info; assert.equal(g.ok('info.publica').config.paypal_sandbox, false); delete g.props.PAYPAL_ENV;
  g.ok('pago.paypal.crear', { pagoId: p.id }, t); codigo = 404; g.ok('pago.paypal.crear', { pagoId: p.id }, t); assert.equal(g.lee('pagos')[0].paypal_orden, 'ORD2'); codigo = 200;
  g.haz('tareaDiaria'); assert.equal(g.lee('pagos')[0].estado, 'PENDIENTE'); estado = 'APPROVED'; g.haz('tareaDiaria'); g.haz('tareaDiaria'); assert.equal(g.lee('pagos')[0].estado, 'CONFIRMADO'); assert.equal(capturas, 1);
});
test('ningún fichero lleva IBAN ni identificadores reales', () => {
  for (const f of ['js/logica.js', 'js/demo.js', 'apps-script/Codigo.gs']) { const ib = (readFileSync(ruta(f), 'utf8').match(/ES\d{2}(?: ?\d{4}){5}/g) || []).filter((x) => !/^ES00[0 ]+$/.test(x)); assert.deepEqual(ib, [], f); }
});

// ---------- Tercera tanda: uso real ----------
const conFamilia = (g, email = 'fam@ejemplo.test') => { const t = g.entrar(email); const f = g.ok('familia.alta', ALTA, t); return { t, f }; };
test('A1: una pestaña con datos que falta no se recrea vacía: nada se guarda, se avisa y no se pierde la copia buena', () => {
  const g = instalada(); const { t } = conFamilia(g); g.haz('tareaDiaria'); const copias = g.dir('copias').fs.length; g.libro.deleteSheet(g.hoja('familias')); g.correos.length = 0;
  const otro = g.pide('auth.pedirCodigo', { email: 'otra@ejemplo.test' }); assert.equal(otro.error, 'PESTANA_PERDIDA'); assert.match(otro.mensaje, /familias/); assert.equal(g.pide('familia.mia', {}, t).error, 'PESTANA_PERDIDA'); assert.equal(g.pide('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t).error, 'PESTANA_PERDIDA');
  assert.ok(!g.hoja('familias')); assert.equal(g.lee('pagos').length, 0); assert.equal(g.correos.length, 1, 'un aviso al día'); assert.match(g.correos[0].body, /familias[\s\S]*Historial de versiones/); assert.ok(g.lee('errores').some((e) => e.donde === 'Pestaña familias'));
  delete g.cache.info; assert.equal(g.ok('info.publica').config.cuota, 20, 'la portada sigue');
  g.fichero('Copia AFA 2025-01-01', g.dir('copias')); g.haz('tareaDiaria'); assert.equal(g.dir('copias').fs.length, copias + 1, 'ni copia nueva ni copias retiradas');
  // Si se dice que no, sigue faltando y se explica.
  const r = g.haz('reparar'); assert.ok(!g.hoja('familias')); assert.match(r, /NO SE HA PODIDO[\s\S]*familias/); assert.match(g.avisos.at(-2), /familias: 1 filas, de «Copia AFA/);
});
test('A1: «Revisar y reparar» recupera la pestaña de la última copia que la tiene, y los números no se repiten', () => {
  const g = instalada(); const a = conFamilia(g); g.haz('tareaDiaria'); const b = conFamilia(g, 'dos@ejemplo.test'); g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, b.t); g.libro.deleteSheet(g.hoja('familias')); g.libro.deleteSheet(g.hoja('pagos')); g.libro.deleteSheet(g.hoja('envios'));
  g.respuesta = true; const r = g.haz('reparar'); assert.match(r, /Pestaña recuperada: familias \(1 filas/); assert.match(r, /Pestaña creada vacía: pagos/); assert.match(r, /Pestaña creada: envios/); assert.match(r, /alumnos\. 1 fila es de una familia que no está/);
  assert.equal(g.ok('familia.mia', {}, a.t).familia.ref, 'F-0001'); assert.equal(g.libro.hojas.filter((h) => /familias/i.test(h.nombre)).length, 1); assert.match(g.haz('reparar'), /Todo estaba en su sitio|PARA REVISAR/);
});
test('A1: el número de una familia perdida con la copia antigua no se reutiliza si tiene pagos', () => {
  const g = instalada(); conFamilia(g); g.haz('tareaDiaria'); const b = conFamilia(g, 'dos@ejemplo.test'); g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, b.t); g.libro.deleteSheet(g.hoja('familias')); g.respuesta = true; g.haz('reparar');
  assert.equal(conFamilia(g, 'tres@ejemplo.test').f.ref, 'F-0003');
});
test('A1: se reconoce la pestaña «Copia de familias» pegada a mano', () => {
  const g = instalada(); const a = conFamilia(g); g.hoja('familias').copyTo(g.libro); g.libro.deleteSheet(g.hoja('familias')); assert.equal(g.pide('familia.mia', {}, a.t).error, 'PESTANA_PERDIDA'); g.respuesta = true; assert.match(g.haz('reparar'), /de la pestaña «Copia de familias»/); assert.equal(g.ok('familia.mia', {}, a.t).familia.ref, 'F-0001');
});
test('M2: ningún correo sale con el candado tomado, y otra persona puede entrar mientras se envían', () => {
  const g = instalada(); for (let i = 0; i < 45; i++) g.escribe('familias', { ref: 'F-' + (1000 + i), email: `f${i}@ejemplo.test`, nombre: 'F', estado: 'SOCIA', curso: '2026-27' });
  const j = g.junta(); const a = g.ok('junta.asamblea.guardar', { fila: { titulo_es: 'A', fecha: '2099-01-01', hora: '17:00', lugar: 'X' } }, j); g.ok('junta.punto.guardar', { fila: { asambleaId: a.id, titulo_es: 'P' } }, j);
  let dentro = null; g.alEnviar = () => { if (dentro) return; dentro = {}; dentro = g.pide('consulta.enviar', { asunto: 'x', texto: 'y' }, j); };
  const r = g.ok('junta.asamblea.convocar', { id: a.id, enviarCorreo: true }, j); assert.deepEqual([r.enviados, r.pendientes], [40, 5]); assert.equal(dentro.ok, true); assert.ok(!g.conCandado); assert.equal(g.lee('envios').length, 40); assert.equal(g.lee('cola_correos').length, 5);
  g.cuota = 100; g.haz('tareaDiaria'); assert.ok(!g.conCandado); assert.equal(g.lee('cola_correos').length, 0); const a45 = g.correos.map((c) => c.to).filter((x) => /^f\d/.test(x)); assert.deepEqual([a45.length, new Set(a45).size], [45, 45], 'uno por persona');
});
test('M2: si Google corta el envío a medias, lo que falta queda en cola; si se corta la app, se retoma al día siguiente sin perder nada', () => {
  const g = instalada(); for (let i = 0; i < 6; i++) g.escribe('familias', { ref: 'F-' + (1000 + i), email: `f${i}@ejemplo.test`, nombre: 'F', estado: 'SOCIA', curso: '2026-27' });
  const j = g.junta(); const nueva = () => { const a = g.ok('junta.asamblea.guardar', { fila: { titulo_es: 'A', fecha: '2099-01-01', hora: '17:00', lugar: 'X' } }, j); g.ok('junta.punto.guardar', { fila: { asambleaId: a.id, titulo_es: 'P' } }, j); return a; };
  let n = 0; g.alEnviar = () => { if (++n > 2) throw new Error('límite'); }; const r = g.ok('junta.asamblea.convocar', { id: nueva().id, enviarCorreo: true }, j); assert.deepEqual([r.enviados, r.pendientes], [2, 4]); g.alEnviar = null; g.haz('tareaDiaria'); assert.equal(g.lee('cola_correos').length, 0);
  // La ejecución muere después de soltar el candado: las filas quedan marcadas y nadie las duplica durante una hora.
  vm.runInContext('var real_ = AFALogica.crearApi; AFALogica.crearApi = function (e) { var x = real_(e); x.terminar = function (r) { return r; }; return x; }', g.ctx); g.ok('junta.asamblea.convocar', { id: nueva().id, enviarCorreo: true }, j); vm.runInContext('AFALogica.crearApi = real_', g.ctx);
  const antes = g.correos.length; g.haz('tareaDiaria'); assert.equal(g.correos.length, antes, 'aún puede estar enviándose'); const h = g.hoja('cola_correos'); const k = h.c[0].indexOf('enviando'); h.c.slice(1).forEach((f) => { if (f.length) f[k] = '2026-01-01T00:00:00Z'; }); g.haz('tareaDiaria'); assert.equal(g.correos.length, antes + 6);
});
test('A3 y M1: confirmar 20 pagos y votar no leen las pestañas una y otra vez', () => {
  const g = instalada(); const j = g.junta(); const ids = []; const movs = []; const ps = [];
  for (let i = 0; i < 20; i++) { g.cuota = 100; const { t } = conFamilia(g, `f${i}@ejemplo.test`); ps.push([g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t), t]); }
  const c = g.ok('junta.banco.cruzar', { texto: ps.map(([p]) => `20/12/2026;${p.referencia};20,00`).join('\n') }, j).confirmables; c.forEach((x) => { ids.push(x.id); movs.push(x.movimiento); });
  g.lecturas = g.escrituras = 0; assert.equal(g.ok('junta.banco.confirmar', { ids, movimientos: movs }, j).confirmados.length, 20); assert.ok(g.lecturas <= 60, 'lecturas ' + g.lecturas); assert.ok(g.escrituras <= 130, 'escrituras ' + g.escrituras);
  g.ok('junta.config.guardar', { clave: 'votaciones', valor: 'SI' }, j);
  const a = g.ok('junta.asamblea.guardar', { fila: { titulo_es: 'A', fecha: '2099-01-01', hora: '17:00', lugar: 'X' } }, j); const pu = g.ok('junta.punto.guardar', { fila: { asambleaId: a.id, titulo_es: 'P' } }, j); g.ok('junta.asamblea.convocar', { id: a.id }, j); g.ok('junta.punto.estado', { id: pu.id, estado: 'ABIERTA' }, j);
  g.lecturas = g.escrituras = 0; g.ok('asamblea.votar', { asambleaId: a.id, puntoId: pu.id, opcion: 'SI' }, ps[0][1]); g.votar = [g.lecturas, g.escrituras]; assert.ok(g.lecturas <= 13 && g.escrituras <= 3, 'votar ' + g.votar);
});
test('M12: un formulario nuevo entra sin publicar ni compartir hasta que alguien lo confirma', () => {
  const g = instalada(); const f = g.fichero('Alta rellena.pdf', g.dir('documentos/FORMULARIO')); g.haz('sincronizar'); const [d] = g.lee('documentos'); assert.deepEqual([d.publicado, f.acceso], ['NO', 'PRIVATE']); assert.ok(g.ok('junta.pendientes', {}, g.junta()).some((x) => /sin publicar/.test(x.titulo_es)));
  g.ok('junta.guardar', { tabla: 'documentos', fila: { id: d.id, publicado: 'SI' } }, g.junta()); assert.equal(f.acceso, 'ANYONE_WITH_LINK');
});

test('una petición inventada o sin sesión no ocupa el turno de escritura', () => {
  const g = instalada(); g.ocupado = true;
  assert.equal(g.pide('no.existe').error, 'ACCION_DESCONOCIDA');
  assert.equal(g.pide('junta.guardar', { tabla: 'avisos', fila: {} }).error, 'SESION_REQUERIDA');
  g.ocupado = false;
});

test('una lectura que empezó antes de un cambio no repone en la caché lo ya retirado', () => {
  const g = instalada(); const j = g.junta();
  g.pide('info.publica');
  const antes = { ...g.cache };
  g.ok('junta.guardar', { tabla: 'contactos', fila: { nombre_va: 'Nou', nombre_es: 'Nuevo', orden: 1 } }, j);
  Object.assign(g.cache, Object.fromEntries(Object.entries(antes).filter(([k]) => /^info(:|$)/.test(k))));
  assert.ok(JSON.stringify(g.pide('info.publica')).includes('Nuevo'));
});

test('repetir un envío que ya llegó (la app se cansó de esperar) no lo duplica', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t);
  const datos = { asunto: 'Una', texto: 'duda', peticion: 'abc12345def67890' };
  const a = g.ok('consulta.enviar', datos, t); const b = g.ok('consulta.enviar', datos, t);
  assert.equal(b.id, a.id); assert.equal(g.lee('consultas').length, 1);
  g.ok('consulta.enviar', { ...datos, peticion: 'otra1234peticion' }, t); assert.equal(g.lee('consultas').length, 2);
});
test('el panel se lee del fichero más reciente de la carpeta de la campaña, y se cuenta quién entra', () => {
  const g = instalada(); const nombre = '01 Dashboard Campana Climatizacion (COMPARTIBLE - sin datos personales).html';
  const teso = g.raiz.createFolder('AFA MEDITERRANEO').createFolder('04 TESORERIA'); const carpeta = teso.createFolder('13 CAMPANA CLIMATIZACION (seguimiento 2026-27)');
  g.fichero(nombre, carpeta, '<body>Sin datos personales NUEVO</body>', 'text/html');
  // Más recientes pero fuera de su sitio: una copia superada y una carpeta de otro con el mismo nombre.
  g.fichero(nombre, g.raiz.createFolder('99 Superados').createFolder('13 CAMPANA CLIMATIZACION'), '<body>Sin datos personales VIEJO</body>', 'text/html');
  g.fichero(nombre, g.raiz.createFolder('13 CAMPANA CLIMATIZACION intrusa'), '<body>Sin datos personales INTRUSO</body>', 'text/html');
  assert.match(g.ok('campana.panel').html, /NUEVO/);
  g.ok('auth.yo', {}, g.junta()); assert.equal(g.ok('junta.resumen', {}, g.junta()).uso.ahora, 1);
});
test('subir un cartel: se guarda en Adjuntos con enlace, admite peticiones grandes y se retira', () => {
  const g = instalada(); const t = g.junta();
  const datos = '/9j/' + 'A'.repeat(400000);
  const r = g.ok('junta.adjunto.subir', { nombre: 'cartel.jpg', tipo: 'image/jpeg', datos }, t);
  const f = g.ficheros[r.adjunto.slice(4)];
  assert.deepEqual([f.padre.nombre, f.getSharingAccess(), f.papelera], ['Adjuntos', 'ANYONE_WITH_LINK', false]);
  const a = g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Fiesta', adjunto: r.adjunto } }, t);
  g.ok('junta.borrar', { tabla: 'avisos', id: a.id }, t); assert.deepEqual([f.papelera, f.getSharingAccess()], [true, 'PRIVATE']);
  assert.equal(g.pide('consulta.enviar', { texto: 'x'.repeat(400000) }, t).error, 'PETICION_INVALIDA');
});
test('lotería sobre la hoja ya instalada: pestaña nueva, columnas nuevas y ticket privado', () => {
  const g = instalada(); const t = g.junta();
  const r = g.ok('junta.adjunto.subir', { nombre: 't.jpg', tipo: 'image/jpeg', datos: '/9j/AAAA', privado: true }, t);
  const f = g.ficheros[r.adjunto.slice(4)]; assert.deepEqual([f.padre.nombre, f.getSharingAccess() === 'ANYONE_WITH_LINK'], ['Tickets lotería', false]);
  const s = g.ok('junta.guardar', { tabla: 'sorteos', fila: { nombre_es: 'Niño', numero: '1', fecha: '2027-12-31', precio_papeleta: 3, virtual_desde: 1, virtual_hasta: 500 } }, t);
  g.ok('junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 5, metodo: 'DATAFONO', ticket: r.adjunto }, t);
  assert.equal(g.ok('junta.loteria.titulares', { sorteoId: s.id }, t).total.cantidad, 5);
});
test('el número de los escritos («01») sigue siendo texto: ninguna columna numérica se llama igual', () => {
  const codigo = readFileSync(new URL('../apps-script/Logica.gs', import.meta.url), 'utf8');
  assert.doesNotMatch(/const NUMERICAS = \[([^\]]*)\]/.exec(codigo)[1], /'n'/);
});

test('una pestaña con datos pero sin fila de títulos no se lee ni se escribe encima', () => {
  const g = instalada(); const a = conFamilia(g); const h = g.hoja('familias'); h.deleteRow(1); const antes = JSON.stringify(h.c); g.correos.length = 0;
  const r = g.pide('familia.mia', {}, a.t); assert.equal(r.error, 'PESTANA_PERDIDA'); assert.match(r.mensaje, /familias/);
  assert.equal(g.pide('auth.pedirCodigo', { email: 'otra@ejemplo.test' }).error, 'PESTANA_PERDIDA');
  assert.equal(JSON.stringify(h.c), antes, 'no se ha escrito nada sobre los datos');
  assert.equal(g.correos.length, 1, 'un aviso al día'); assert.match(g.correos[0].body, /títulos[\s\S]*familias|familias[\s\S]*títulos/);
  assert.match(g.haz('reparar'), /Cabecera repuesta en familias/); assert.equal(g.ok('familia.mia', {}, a.t).familia.ref, 'F-0001');
});
test('«Revisar y reparar» desde otra cuenta no cambia nada: ni carpetas ni activadores duplicados', () => {
  const g = instalada(); const foto = () => JSON.stringify([g.props, g.disparadores, Object.keys(g.carpetas).length, g.libro.hojas.map((h) => h.c)]);
  const antes = foto(); g.dueno = 'ampa@ejemplo.test'; g.disparadores.length = 0;
  assert.match(g.haz('reparar'), /cuenta dueña[\s\S]*ampa@ejemplo\.test/); assert.equal(g.disparadores.length, 0); g.disparadores.push('tareaDiaria', 'alCambiarHoja'); assert.equal(foto(), antes);
  g.dueno = 'Junta@Ejemplo.test'; assert.match(g.haz('reparar'), /Todo estaba en su sitio|PARA REVISAR/);
});
test('una portada de más de 100 KB se guarda en trozos y se sirve igual', () => {
  const g = instalada(); const j = g.junta(); const larga = 'Reunión de inscripción y paella 🥘. '.repeat(100);
  for (let i = 0; i < 20; i++) g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Aviso ' + i, texto_es: larga, texto_va: larga } }, j);
  const a = g.ok('info.publica'); assert.ok(Buffer.byteLength(JSON.stringify(a)) > 102400);
  let n = g.lecturas; assert.deepEqual(g.ok('info.publica'), a); assert.equal(g.lecturas, n, 'la segunda sale de la caché');
  delete g.cache[Object.keys(g.cache).find((k) => /^info_.+_1$/.test(k))];
  n = g.lecturas; assert.deepEqual(g.ok('info.publica'), a); assert.ok(g.lecturas > n, 'si falta un trozo se vuelve a leer');
});
test('reparar: el candado se suelta al preguntar y se vuelve a pedir antes de escribir; sin turno no se toca nada', () => {
  const g = instalada(); conFamilia(g); g.haz('tareaDiaria'); g.libro.deleteSheet(g.hoja('familias')); g.respuesta = true;
  g.alPreguntar = () => { g.ocupado = true; };
  assert.match(g.haz('reparar'), /ocupada/); assert.ok(!g.hoja('familias')); g.ocupado = false; g.alPreguntar = null; g.tomado = false;
  g.vigila = true; assert.match(g.haz('reparar'), /Pestaña recuperada: familias/); assert.equal(g.sinCandado, undefined); assert.ok(!g.tomado);
});
test('un adjunto que Drive no deja retirar queda apuntado en «errores»', () => {
  const g = instalada(); const j = g.junta(); const a = g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'x', adjunto: 'img:no-existe-12345' } }, j);
  g.ok('junta.borrar', { tabla: 'avisos', id: a.id }, j);
  assert.ok(g.lee('errores').some((e) => /adjunto/i.test(e.detalle)));
});

test('al abrir, una sola petición trae lo público y quién eres, sin dejar datos de nadie en la caché compartida', () => {
  const g = instalada();
  const socia = (email, nombre) => { const t = g.entrar(email); g.ok('familia.alta', { ...ALTA, nombre }, t); const p = g.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t); g.ok('junta.pago.confirmar', { id: p.id }, g.junta()); return t; };
  const a = socia('una@ejemplo.test', 'Familia Una'); const b = socia('dos@ejemplo.test', 'Familia Dos');
  const abrir = (token, mas = { yo: true }) => g.crudo(JSON.stringify({ action: 'info.publica', token, data: { lang: 'es' }, ...mas }));
  const ra = abrir(a); const rb = abrir(b); // la segunda sale de la caché de socias
  assert.equal(ra.ok, true); assert.equal(rb.ok, true);
  assert.deepEqual(ra.sesion, g.ok('auth.yo', {}, a)); assert.deepEqual(rb.sesion, g.ok('auth.yo', {}, b));
  assert.deepEqual(ra.data, rb.data);
  const enCache = Object.values(g.cache).join('\n');
  assert.ok(!/una@ejemplo|dos@ejemplo|Familia Una|Familia Dos|"sesion"/.test(enCache), 'la caché compartida no lleva datos de nadie');
  assert.equal('sesion' in abrir(a, {}), false, 'sin pedirlo no viaja');
  assert.equal(abrir(undefined).sesion, undefined);
  assert.deepEqual([abrir('v2.00.1.2.1.abc').sesionError, abrir('v2.00.1.2.1.abc').ok], ['SESION_REQUERIDA', true]);
  // Cuenta como persona vista aunque la respuesta salga de la caché.
  const c = g.entrar('tres@ejemplo.test'); abrir(undefined); const antes = Object.keys(g.props).filter((k) => k.startsWith('visto_')).length;
  assert.equal(abrir(c).ok, true); assert.equal(Object.keys(g.props).filter((k) => k.startsWith('visto_')).length, antes + 1);
});

test('fórmulas: tampoco con espacios o saltos delante, ni con signos de ancho completo', () => {
  const g = instalada(); const { aCelda_, deCelda_ } = g.ctx;
  for (const malo of [' =1+1', '\n=1+1', '\u00a0 @x', '\ufeff-1', '\uff1d1+1', '\uff0b1', '\uff0d1', '\uff20x']) {
    assert.equal(aCelda_(malo), "'" + malo, JSON.stringify(malo));
    assert.equal(deCelda_("'" + malo), malo, 'se lee igual: ' + JSON.stringify(malo));
  }
  for (const bueno of ['hola = 1', ' hola', "l'escola", "'cita'"]) { assert.equal(aCelda_(bueno), bueno); assert.equal(deCelda_(bueno), bueno); }
});
test('beta cerrada: la copia en caché de fuera no se le sirve a un probador, ni al revés', () => {
  const g = instalada(); const t = g.entrar('prueba@ejemplo.test'); const junta = g.junta();
  g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Interno' } }, junta);
  g.ok('junta.config.guardar', { clave: 'beta_probadores', valor: 'prueba@ejemplo.test' }, junta);
  g.ok('junta.config.guardar', { clave: 'beta_cerrada', valor: 'SI' }, junta);
  assert.equal(g.ok('info.publica').avisos.length, 0);
  assert.equal(g.ok('info.publica', {}, t).avisos.length, 1);
  assert.equal(g.ok('info.publica').avisos.length, 0);
});
test('si la hoja falla a medias de un cobro, repetir el envío no lo cobra dos veces', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t); const junta = g.junta();
  const datos = { familiaId: g.lee('familias')[0].id, tipo: 'TIENDA', metodo: 'EFECTIVO', importe: 5, peticion: 'envio0000001' };
  const h = g.hoja('auditoria'); const original = h.getRange; h.getRange = () => { throw new Error('fallo de Google'); };
  assert.equal(g.pide('junta.pago.registrar', datos, junta).error, 'ERROR_INTERNO'); h.getRange = original;
  const cobros = g.lee('pagos').length; assert.equal(cobros, 1, 'el cobro llegó a anotarse');
  const r = g.pide('junta.pago.registrar', datos, junta);
  assert.equal(r.error, 'COMPROBAR'); assert.match(r.mensaje, /[Cc]ompru/); assert.equal(g.lee('pagos').length, cobros);
});
test('beta cerrada: el panel que ve la Junta no queda en la copia que se sirve a los de fuera', () => {
  const g = instalada(); const junta = g.junta(); g.ok('junta.config.guardar', { clave: 'beta_cerrada', valor: 'SI' }, junta);
  g.ctx.panelDe_ = () => ({ html: '<head></head>sin datos personales', actualizado: '2026-12-01' });
  vm.runInContext('var envOriginal = crearEnv_; crearEnv_ = function (l) { var e = envOriginal(l); e.panelCampana = panelDe_; return e; }', g.ctx);
  assert.ok(g.ok('campana.panel', {}, junta).html); assert.equal(g.ok('campana.panel').html, '');
});
test('una lectura no anota «pestaña con datos» si otro tiene el turno', () => {
  const g = instalada(); g.escribe('comercios', { id: 'c1', nombre: 'Forn' }); g.props.CON_DATOS = '{}';
  g.ocupado = true; g.ok('info.publica'); assert.equal(g.props.CON_DATOS, '{}'); g.ocupado = false; delete g.cache.info; g.cache.info_v = 'otra';
  g.ok('info.publica'); assert.match(g.props.CON_DATOS, /comercios/);
});
test('beta cerrada: el panel vacío pedido desde fuera no se le queda a la Junta', () => {
  const g = instalada(); const junta = g.junta(); g.ok('junta.config.guardar', { clave: 'beta_cerrada', valor: 'SI' }, junta);
  g.ctx.panelDe_ = () => ({ html: '<head></head>sin datos personales', actualizado: '2026-12-01' });
  vm.runInContext('var envOriginal = crearEnv_; crearEnv_ = function (l) { var e = envOriginal(l); e.panelCampana = panelDe_; return e; }', g.ctx);
  assert.equal(g.ok('campana.panel').html, ''); assert.ok(g.ok('campana.panel', {}, junta).html);
});
test('beta cerrada: un panel leído mientras se enciende no queda guardado como público', () => {
  const g = instalada();
  g.ctx.panelDe_ = () => { g.cache.panel_v = 'cambiada'; return { html: '<head></head>sin datos personales', actualizado: '' }; };
  vm.runInContext('var envOriginal = crearEnv_; crearEnv_ = function (l) { var e = envOriginal(l); e.panelCampana = panelDe_; return e; }', g.ctx);
  g.ok('campana.panel'); assert.ok(!String(g.cache.panel || '').startsWith('cambiada'));
});
test('la tarea diaria no suelta su turno al anotar las pestañas con datos', () => {
  const g = instalada(); g.escribe('comercios', { id: 'c1', nombre: 'Forn' }); g.props.CON_DATOS = '{}';
  let pedidos = 0; const original = g.ctx.LockService.getScriptLock; g.ctx.LockService.getScriptLock = () => { pedidos++; return original(); };
  g.ctx.apuntarConDatos_(g.libro); assert.equal(pedidos, 0, 'con el turno ya tomado no se pide ni se suelta otro'); assert.match(g.props.CON_DATOS, /comercios/);
});
test('caché pública: lo que no sale en ella no la borra; un aviso nuevo, sí', () => {
  const g = instalada(); const junta = g.junta(); const t = g.entrar('fam@ejemplo.test'); g.ok('info.publica');
  const antes = g.cache.info_v; const guardada = g.cache.info; assert.ok(guardada);
  g.ok('consulta.enviar', { asunto: 'Duda', texto: 'Hola' }, t); g.ok('auth.pedirCodigo', { email: 'otra@ejemplo.test' });
  assert.equal(g.pide('consulta.enviar', {}, t).ok, false);
  assert.equal(g.cache.info_v, antes); assert.equal(g.cache.info, guardada);
  g.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Nuevo' } }, junta); assert.notEqual(g.cache.info_v, antes);
});
test('anular una reserva de cinco papeletas lee la hoja las mismas veces que anular una', () => {
  const g = instalada(); const t = g.entrar('fam@ejemplo.test'); g.ok('familia.alta', ALTA, t);
  g.escribe('sorteos', { id: 's1', nombre_va: 'S', numero: '1', fecha: '2099-01-01', precio_papeleta: 3, disponibles: 20, abierto: 'SI' });
  const coste = (n) => { const antes = g.lee('papeletas').length; g.ok('loteria.reservar', { sorteoId: 's1', cantidad: n }, t); const ids = g.lee('papeletas').slice(antes); assert.equal(ids.length, n);
    const l = g.lecturas; g.ok('loteria.anular', { id: 's1' }, t); assert.ok(g.lee('papeletas').every((p) => p.estado === 'ANULADA'), 'todas anuladas'); return g.lecturas - l; };
  const una = coste(1); assert.equal(coste(5), una);
});

test('copia pública: dura una hora, y un cambio a mano en la hoja la borra al momento', () => {
  const g = instalada(); g.ok('info.publica'); assert.equal(g.ttl.info, 3600);
  g.escribe('comercios', { id: 'c1', nombre: 'Forn' }); assert.equal(g.ok('info.publica').comercios.length, 0, 'sin avisar, sigue la copia');
  g.haz('onEdit'); assert.equal(g.ok('info.publica').comercios.length, 1);
  g.hoja('comercios').deleteRow(2); g.haz('alCambiarHoja'); assert.equal(g.ok('info.publica').comercios.length, 0);
});
test('copia pública: al cambiar de día no se sirve la de ayer', () => {
  const g = instalada(); g.ok('info.publica'); g.escribe('comercios', { id: 'c1', nombre: 'Forn' });
  const real = g.ctx.Utilities.formatDate; g.ctx.Utilities.formatDate = (d, z, f) => (f === 'yyyyMMdd' ? '29991231' : real(d, z, f));
  assert.equal(g.ok('info.publica').comercios.length, 1);
});
test('la tarea diaria repone el aviso de cambios de la hoja y recuerda los turnos de mañana', () => {
  const g = instalada(); const { t } = conFamilia(g); g.disparadores.splice(g.disparadores.indexOf('alCambiarHoja'), 1);
  const manana = new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
  g.escribe('turnos', { id: 't1', titulo_va: 'Muntar', titulo_es: 'Montar', fecha: manana, hora: '16:00', lugar: 'Patio', plazas: 4, abierta: 'SI' });
  g.ok('turno.apuntar', { turnoId: 't1' }, t); g.correos.length = 0;
  g.haz('tareaDiaria'); assert.ok(g.disparadores.includes('alCambiarHoja'));
  assert.equal(g.correos.filter((c) => /turno/.test(c.subject)).length, 1);
});

// ---------- v45: sincronización de dossiers y carpetas duplicadas ----------
test('v45: panelCampana_ encuentra el panel más reciente aunque haya carpetas AFA MEDITERRANEO duplicadas', () => {
  const g = instalada();
  // Primera carpeta AFA MEDITERRANEO vacía/sin panel.
  const afa1 = g.raiz.createFolder('AFA MEDITERRANEO');
  const tes1 = afa1.createFolder('04 TESORERIA');
  const camp1 = tes1.createFolder('13 CAMPANA CLIMATIZACION (seguimiento)');
  g.fichero('01 Dashboard Campana Climatizacion (COMPARTIBLE - sin datos personales).html', camp1, '<p>viejo</p>');
  // Segunda carpeta AFA MEDITERRANEO con el panel más reciente.
  const afa2 = g.raiz.createFolder('AFA MEDITERRANEO');
  const tes2 = afa2.createFolder('04 TESORERIA');
  const camp2 = tes2.createFolder('13 CAMPANA CLIMATIZACION (actual)');
  g.fichero('01 Dashboard Campana Climatizacion (COMPARTIBLE - sin datos personales).html', camp2, '<p>nuevo sin datos personales</p>');
  const r = g.ok('campana.panel');
  assert.match(r.html, /nuevo sin datos personales/);
});

test('v45: escritos sincroniza desde AFA MEDITERRANEO/00 CONTROL Y SEGUIMIENTO ignorando otros ficheros y soportando duplicados', () => {
  const g = instalada();
  const cab = 'n\tfecha\tfrente\tasunto\tnotas\n';
  // Carpeta duplicada sin el registro.
  g.raiz.createFolder('AFA MEDITERRANEO');
  // Copia antigua en APP AFA/Escritos.
  g.fichero('viejo.tsv', g.dir('escritos'), cab + '01\t2026-09-01\tClimatización\tViejo\tSECRETO');
  // Dossier real con el registro más reciente y otros ficheros que NO deben leerse.
  const afa2 = g.raiz.createFolder('AFA MEDITERRANEO');
  const ctrl = afa2.createFolder('00 CONTROL Y SEGUIMIENTO');
  g.fichero('00 REGISTRO DE ESCRITOS (hoja de seguimiento).tsv', ctrl, cab + '01\t2026-09-01\tClimatización\tActualizado\tSECRETO\n02\t2026-09-02\tGimnasio\tNuevo\tPRIVADO');
  g.fichero('otro.tsv', ctrl, cab + '99\t2026-12-31\tMal\tNO LEER\tSECRETO');
  g.fichero('notas.md', ctrl, 'documento interno');
  const r = g.ok('junta.sincronizar', {}, g.junta());
  assert.equal(r.escritos.altas, 2);
  const esc = g.lee('escritos');
  assert.deepEqual(esc.map((e) => [e.n, e.asunto, e.audiencia]), [['01', 'Actualizado', 'OCULTO'], ['02', 'Nuevo', 'OCULTO']]);
  assert.ok(!esc.some((e) => e.n === '99' || /NO LEER/.test(e.asunto)));
  assert.ok(!JSON.stringify(g.libro.hojas.map((h) => h.c)).includes('SECRETO'));
});

test('v45: sincronizar informa de escritos publicados con cambios e invalida caché de campana.panel', () => {
  const g = instalada();
  const cab = 'n\tfecha\tfrente\tasunto\n';
  const afa = g.raiz.createFolder('AFA MEDITERRANEO');
  const ctrl = afa.createFolder('00 CONTROL Y SEGUIMIENTO');
  const tes = afa.createFolder('04 TESORERIA');
  const camp = tes.createFolder('13 CAMPANA CLIMATIZACION');
  const pFile = g.fichero('01 Dashboard Campana Climatizacion (COMPARTIBLE - sin datos personales).html', camp, '<p>panel v1 sin datos personales</p>');
  const f1 = g.fichero('00 REGISTRO DE ESCRITOS (hoja de seguimiento).tsv', ctrl, cab + '07\t2026-10-01\tClimatización\tOriginal');
  g.haz('sincronizar');
  const doc = g.lee('escritos').find((e) => e.n === '07');
  g.ok('junta.guardar', { tabla: 'escritos', fila: { id: doc.id, audiencia: 'SOCIOS' } }, g.junta());
  // Cachear panel v1.
  assert.match(g.ok('campana.panel').html, /panel v1/);
  // Actualizar registro y panel en Drive.
  f1.setTrashed(true);
  g.fichero('00 REGISTRO DE ESCRITOS (hoja de seguimiento).tsv', ctrl, cab + '07\t2026-10-01\tClimatización\tModificado');
  pFile.setTrashed(true);
  g.fichero('01 Dashboard Campana Climatizacion (COMPARTIBLE - sin datos personales).html', camp, '<p>panel v2 sin datos personales</p>');
  const rApi = g.ok('junta.sincronizar', {}, g.junta());
  assert.match(rApi.texto, /07/);
  assert.match(rApi.texto, /revis|canvis|cambios/i);
  assert.match(g.ok('campana.panel').html, /panel v2/, 'junta.sincronizar debe invalidar panel_v');
  const rMenu = g.haz('sincronizar');
  assert.match(rMenu, /07/);
  assert.match(rMenu, /revis/i);
});

test('sincronizar lee cuentas y familias de la carpeta «Tesorería»', () => {
  const g = instalada();
  g.fichero('cuentas.tsv', g.dir('tesoreria'), 'id\tpartida\ttipo\tconcepto\timporte\tfecha\ncuotas\tCuotas\tINGRESO\tCuotas de socios\t2800\t2026-12-28\nfin\t1', 'text/tab-separated-values');
  g.fichero('familias.tsv', g.dir('tesoreria'), 'ref\temail\tnombre\ttelefono\talumnos\tcurso\nF001\t\tOrdenante Ficticio\t\t\t2026-27\nfin\t1', 'text/tab-separated-values');
  const viejo = g.fichero('cuentas.tsv', g.dir('tesoreria'), 'basura', 'text/tab-separated-values');
  viejo.cambiado = new Date(0); viejo.getLastUpdated = () => viejo.cambiado;
  assert.match(String(g.haz('sincronizar')), /Familias/);
  assert.equal(g.hoja('movimientos').c.length, 2);
  assert.equal(g.hoja('familias').c.length, 2);
});
