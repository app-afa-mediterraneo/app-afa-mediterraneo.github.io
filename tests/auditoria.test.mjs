// Fallos de la auditoría del 23/12/2026. Datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mundoSrc = readFileSync(new URL('./logica.test.mjs', import.meta.url), 'utf8');
const trozo = mundoSrc.slice(mundoSrc.indexOf('const DIA'), mundoSrc.indexOf('// ---------- Acceso ----------'));
import { createHmac, randomBytes } from 'node:crypto';
import '../js/logica.js';
import '../js/demo.js';
const mundo = new Function('createHmac', 'randomBytes', 'assert', 'const { crearApi, TABLAS } = globalThis.AFALogica;\n' + trozo + '\nreturn mundo')(createHmac, randomBytes, assert);

test('con el cupo de correos agotado, una familia y un desconocido reciben las mismas respuestas', () => {
  const m = mundo({ cuotaCorreo: () => 5 });
  m.pon('tutores', { email: 'conocida@ejemplo.test' });
  const pide = (email) => Array.from({ length: 6 }, () => m.pide('auth.pedirCodigo', { email }).error || 'ok');
  assert.deepEqual(pide('conocida@ejemplo.test'), pide('desconocida@ejemplo.test'));
});

test('el visitante sabe que hay avisos solo para socias', () => {
  const m = mundo();
  assert.equal(m.ok('info.publica').avisosPrivados, false);
  m.pon('avisos', { fecha: '2026-12-22', titulo_va: 'x', titulo_es: 'x', texto_va: '', texto_es: '', audiencia: 'SOCIOS', fijado: 'NO' });
  const r = m.ok('info.publica');
  assert.equal(r.avisos.length, 0);
  assert.equal(r.avisosPrivados, true);
});

test('el plazo para pagar la lotería no pasa de la víspera del sorteo', () => {
  const m = mundo(); const a = m.familia('lota', false);
  const so = m.pon('sorteos', { nombre_va: 'N', nombre_es: 'N', fecha: '2026-12-25', numero: '1', precio_papeleta: 3, disponibles: 10, abierto: 'SI' });
  const hoy = m.env.ahora().toISOString().slice(0, 10);
  assert.ok(hoy < '2026-12-25');
  assert.equal(m.ok('loteria.reservar', { sorteoId: so.id, cantidad: 1 }, a.token).pagarAntesDe <= '2026-12-24', true);
});

test('con las extraescolares fuera de la app no se admiten inscripciones', () => {
  const m = mundo(); const a = m.familia('extra', false);
  m.pon('config', { clave: 'url_extraescolares', valor: 'https://ejemplo.test/' });
  m.pon('actividades', { id: 'a1', nombre_va: 'P', nombre_es: 'P', plazas: 10, abierta: 'SI' });
  m.mal('CERRADO', 'actividad.inscribir', { actividadId: 'a1', alumnoId: a.alumno }, a.token);
});

test('la cuota de 20 € tiene su propio botón de PayPal, público y protegido como los demás', () => {
  const m = mundo();
  assert.equal(m.ok('info.publica').config.paypal_boton_cuota, 'https://www.paypal.com/ncp/payment/MFKJ49HY5HN52');
  m.mal('ENLACE_INVALIDO', 'junta.config.guardar', { clave: 'paypal_boton_cuota', valor: 'https://ejemplo.test/' }, m.teso());
});

test('Tesorería puede dar de alta una familia nueva y cobrarle en el momento', () => {
  const m = mundo(); const teso = m.teso();
  const alta = { nombre: 'Familia Nueva', email: 'Nueva@Ejemplo.test', telefono: '', alumnos: [{ nombre: 'Leo', apellidos: 'Ficticio Sol', etapa: 'PRIMARIA', nivel: 1, grupo: 'B' }] };
  const f = m.ok('junta.familia.alta', alta, teso);
  assert.equal(f.email, 'nueva@ejemplo.test');
  assert.equal(f.estado, 'PENDIENTE_PAGO');
  assert.equal(m.T.alumnos.filter((a) => a.familiaId === f.id).length, 1);
  m.ok('junta.pago.registrar', { familiaId: f.id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, teso);
  assert.equal(m.T.familias.find((x) => x.id === f.id).estado, 'SOCIA');
  // La familia entra con su correo y completa su consentimiento.
  const t = m.entrar('nueva@ejemplo.test');
  assert.equal(m.ok('auth.yo', {}, t).familia.id, f.id);
});

test('no se crean familias repetidas, ni la puede crear quien no lleva la Tesorería', () => {
  const m = mundo(); m.familia('ya', false); const teso = m.teso();
  const alta = (email, nombre) => ({ nombre: 'X', email, alumnos: [{ nombre, apellidos: 'Mar Ficticia', etapa: 'PRIMARIA', nivel: 2, grupo: 'A' }] });
  m.mal('FAMILIA_EXISTE', 'junta.familia.alta', alta('ya@ejemplo.test', 'Otro'), teso);
  m.mal('FAMILIA_EXISTE', 'junta.familia.alta', alta('distinto@ejemplo.test', 'Peque ya'), teso);
  m.mal('CARGO_REQUERIDO', 'junta.familia.alta', alta('distinto@ejemplo.test', 'Otro'), m.vocal());
});

// ---------- Auditoría v23: WhatsApp deep links, lotes, caché multinivel y PWA ----------
import vm from 'node:vm';

test('junta.difundir genera enlaces profundos y textos por idioma para aviso, evento, sorteo, encuesta y texto libre', () => {
  const m = mundo(); const s = m.secre();
  m.ok('junta.config.guardar', { clave: 'url_app', valor: 'https://app.ejemplo.test/' }, m.teso());
  const av = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_va: 'Avís VA', titulo_es: 'Aviso ES', texto_va: 'Text VA', texto_es: 'Texto ES', audiencia: 'SOCIOS' } }, s);
  const ev = m.ok('junta.guardar', { tabla: 'eventos', fila: { titulo_va: 'Festa', titulo_es: 'Fiesta', fecha: '2027-05-10', hora: '17:00', lugar: 'Patio', inscripcion: 'SI', plazas: 50 } }, s);
  const so = m.ok('junta.guardar', { tabla: 'sorteos', fila: { nombre_va: 'Nadal', nombre_es: 'Navidad', numero: '12345', fecha: '2027-12-22', precio_papeleta: 5, donativo: 1, disponibles: 100 } }, s);
  const en = m.ok('junta.guardar', { tabla: 'encuestas', fila: { pregunta_va: 'Pregunta VA?', pregunta_es: '¿Pregunta ES?', opciones: 'Sí;No' } }, s);

  const rAv = m.ok('junta.difundir', { avisoId: av.id }, s);
  assert.equal(rAv.ruta, '#/canal?id=' + encodeURIComponent(av.id));
  assert.ok(rAv.texto_va.includes('https://app.ejemplo.test/#/canal?id=' + encodeURIComponent(av.id)));
  assert.ok(!rAv.texto_va.includes('Texto ES'));
  assert.ok(rAv.texto_es.includes('Texto ES') && !rAv.texto_es.includes('Text VA'));
  assert.match(rAv.enlaceWhatsapp, /^https:\/\/wa\.me\/\?text=/);

  const rEv = m.ok('junta.difundir', { eventoId: ev.id }, s);
  assert.equal(rEv.ruta, '#/inscripciones-eventos?id=' + encodeURIComponent(ev.id));
  assert.ok(rEv.texto.includes('10/05/2027 · 17:00'));

  const rSo = m.ok('junta.difundir', { sorteoId: so.id }, s);
  assert.equal(rSo.ruta, '#/loteria');
  assert.ok(rSo.texto.includes('12345') && rSo.texto.includes('5,00 €'));

  const rEn = m.ok('junta.difundir', { encuestaId: en.id }, s);
  assert.equal(rEn.ruta, '#/encuestas');

  const rLi = m.ok('junta.difundir', { texto: 'Campanya oberta', ruta: '#/clima' }, s);
  assert.equal(rLi.ruta, '#/clima');
  assert.ok(rLi.texto.includes('https://app.ejemplo.test/#/clima'));

  for (const mala of ['https://evil.test/', 'javascript:alert(1)', '//evil.test/x']) {
    m.mal('ENLACE_INVALIDO', 'junta.difundir', { texto: 'Hola', ruta: mala }, s);
  }
});

test('asamblea.convocar y recordatorio.cuota incluyen enlaces profundos y versiones por idioma', () => {
  const m = mundo(); const s = m.secre(); const t = m.teso();
  m.ok('junta.config.guardar', { clave: 'url_app', valor: 'https://app.ejemplo.test/' }, t);
  const a = m.ok('junta.asamblea.guardar', { fila: { titulo_va: 'Ass', titulo_es: 'Asa', fecha: '2027-06-15', hora: '17:00', lugar: 'Sala', orden_del_dia_va: 'Punt', orden_del_dia_es: 'Punto' } }, s);
  const conv = m.ok('junta.asamblea.convocar', { id: a.id }, s);
  assert.ok(conv.texto.includes('https://app.ejemplo.test/#/asambleas?id=' + encodeURIComponent(a.id)));
  assert.ok(conv.texto_va.includes('Ass') && !conv.texto_va.includes('Asa'));
  assert.ok(conv.texto_es.includes('Asa') && !conv.texto_es.includes('Ass'));
  const rec = m.ok('junta.recordatorio.cuota', { enviarCorreo: false }, t);
  assert.equal(rec.ruta, '#/pagos');
  assert.ok(rec.texto.includes('https://app.ejemplo.test/#/pagos'));
  assert.ok(rec.texto_va.includes('Quota i pagaments') && rec.texto_es.includes('Cuota y pagos'));
});

test('junta.guardarVarios inserta y actualiza comedor en lote, es atómico y respeta permisos', () => {
  const m = mundo(); const f = m.familia('a'); const v = m.vocal();
  m.mal('SESION_REQUERIDA', 'junta.guardarVarios', { tabla: 'comedor', filas: [{ fecha: '2027-01-10', menu_va: 'Arròs', menu_es: 'Arroz' }] });
  m.mal('SIN_PERMISO', 'junta.guardarVarios', { tabla: 'comedor', filas: [{ fecha: '2027-01-10', menu_va: 'Arròs', menu_es: 'Arroz' }] }, f.token);
  m.mal('CARGO_REQUERIDO', 'junta.guardarVarios', { tabla: 'movimientos', filas: [{ tipo: 'GASTO', concepto: 'X', importe: 1 }] }, v);
  m.mal('SIN_PERMISO', 'junta.guardarVarios', { tabla: 'familias', filas: [{ nombre: 'X' }] }, m.presi());
  const d1 = m.ok('junta.guardar', { tabla: 'comedor', fila: { fecha: '2027-01-08', menu_va: 'Viejo', menu_es: 'Viejo' } }, v);
  // Si una fila es inválida no se guarda ninguna.
  m.mal('CAMPO_INVALIDO', 'junta.guardarVarios', { tabla: 'comedor', filas: [{ fecha: '2027-01-09', menu_va: 'Bien', menu_es: 'Bien' }, { fecha: 'no-es-fecha', menu_va: 'Mal', menu_es: 'Mal' }] }, v);
  assert.equal(m.T.comedor.length, 1);
  // Inserta nueva y actualiza existente en una sola llamada.
  const res = m.ok('junta.guardarVarios', { tabla: 'comedor', filas: [{ id: d1.id, fecha: '2027-01-08', menu_va: 'Nou', menu_es: 'Nuevo' }, { fecha: '2027-01-09', menu_va: 'Paella', menu_es: 'Paella' }] }, v);
  assert.equal(res.guardadas.length, 2);
  assert.equal(m.T.comedor.length, 2);
  assert.equal(m.T.comedor.find((x) => x.id === d1.id).menu_es, 'Nuevo');
});

test('nivelInfo y caché multinivel de Codigo.gs separan público, socias y Junta sin filtraciones', () => {
  const m = mundo();
  const visitante = null;
  const noSocia = m.familia('no', false).token;
  const socia = m.familia('si', true).token;
  const junta = m.vocal();
  assert.equal(m.api.nivelInfo(visitante), 'info');
  assert.equal(m.api.nivelInfo('token-falso'), 'info');
  assert.equal(m.api.nivelInfo(noSocia), 'info');
  assert.equal(m.api.nivelInfo(socia), 'info_soc');
  assert.equal(m.api.nivelInfo(junta), 'info_jun');

  // Prueba real con doPost + CacheService + getSheetByName en vm aislado.
  const codigo = readFileSync(new URL('../apps-script/Codigo.gs', import.meta.url), 'utf8');
  const logica = readFileSync(new URL('../apps-script/Logica.gs', import.meta.url), 'utf8');
  const cache = {}; const props = { HOJA_ID: 'h1', SECRETO: 'sec1', SECRETO_SESION: 'sec2' }; const hojas = {}; let lecturas = 0; let escaneos = 0;
  function creaHoja(nombre, cols) {
    const c = [cols.slice()];
    hojas[nombre] = {
      nombre, c, gid: Object.keys(hojas).length + 1, filas: 200, cols: cols.length + 5,
      getName: () => nombre, getSheetId: () => hojas[nombre].gid, getMaxRows: () => 200, getMaxColumns: () => Math.max(26, cols.length + 5),
      getLastRow: () => c.length, getLastColumn: () => Math.max(1, ...c.map((r) => r.length)),
      getDataRange: () => ({ getValues: () => { lecturas++; return c.map((r) => r.slice()); } }),
      getRange: (f, col, a = 1, b = 1) => ({
        getValues: () => { lecturas++; return Array.from({ length: a }, (_, i) => Array.from({ length: b }, (_, j) => (c[f - 1 + i] || [])[col - 1 + j] ?? '')); },
        getValue: () => ((c[f - 1] || [])[col - 1] ?? ''),
        setValues: (v) => { v.forEach((r, i) => { while (c.length < f + i) c.push([]); r.forEach((x, j) => { c[f - 1 + i][col - 1 + j] = typeof x === 'string' ? x.replace(/^'/, '') : x; }); }); },
        setNumberFormat() { return this; }, setNumberFormats() { return this; }, setValue(v) { this.setValues([[v]]); return this; },
      }),
      insertRowsAfter() {}, insertColumnsAfter() {},
    };
  }
  for (const [t, cols] of Object.entries(globalThis.AFALogica.TABLAS)) creaHoja(t, cols);
  hojas.config.c.push(['curso', 'curso', '2026-27', '']);
  hojas.junta.c.push(['j1', 'junta@ejemplo.test', 'Junta', 'Presidencia']);
  hojas.familias.c.push(['f1', 'F-0001', 'socia@ejemplo.test', 'Socia', '', 'SOCIA', '2026-27', '2026-10-01', 'v1', 'SI', '']);
  hojas.avisos.c.push(['a1', '2026-12-01', 'Pub', 'Pub', '', '', 'PUBLICO', 'NO'], ['a2', '2026-12-02', 'Soc', 'Soc', '', '', 'SOCIOS', 'NO']);
  hojas.documentos.c.push(['d1', 'Doc Junta', 'Doc Junta', 'https://ejemplo.test/d', 'ACTA', 'JUNTA', 'SI', 'SI', '', '']);
  const ss = { getSpreadsheetTimeZone: () => 'Europe/Madrid', getSheetByName: (n) => hojas[n] || null, getSheets: () => { escaneos++; return Object.values(hojas); } };
  const ctx = vm.createContext({
    console: { log() {}, error() {} },
    SpreadsheetApp: { openById: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'JSON' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => randomBytes(16).toString('hex'), Charset: { UTF_8: 'utf8' }, computeHmacSha256Signature: (t, k) => [...createHmac('sha256', k).update(t, 'utf8').digest()].map((x) => (x > 127 ? x - 256 : x)), formatDate: (d) => d.toISOString().slice(0, 10) },
  });
  vm.runInContext(logica, ctx); vm.runInContext(codigo, ctx);
  const pedir = (action, token, data = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, token, data: { lang: 'es', ...data } }) } }).t);
  const tokenDe = (email) => {
    const t = Date.now(); const hex = Buffer.from(email).toString('latin1').split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    const cuerpo = `v2.${hex}.${t}.${t + 3600000}.1`;
    return `${cuerpo}.${createHmac('sha256', props.SECRETO_SESION).update('TOKEN|' + cuerpo).digest('hex')}`;
  };
  const tkSoc = tokenDe('socia@ejemplo.test');
  const tkJun = tokenDe('junta@ejemplo.test');
  const pub = pedir('info.publica', null);
  assert.deepEqual(pub.data.avisos.map((a) => a.id), ['a1']);
  assert.equal(pub.data.documentos.length, 0);
  const soc = pedir('info.publica', tkSoc);
  assert.deepEqual(soc.data.avisos.map((a) => a.id), ['a2', 'a1']);
  assert.equal(soc.data.documentos.length, 0);
  const jun = pedir('info.publica', tkJun);
  assert.equal(jun.data.documentos.length, 1);
  assert.equal(escaneos, 0, 'getSheetByName evitó escanear las 41 pestañas');
  // Segunda lectura autenticada viene de caché (sin leer las pestañas de avisos/documentos).
  lecturas = 0;
  const soc2 = pedir('info.publica', tkSoc);
  assert.deepEqual(soc2.data.avisos.map((a) => a.id), ['a2', 'a1']);
  assert.ok(lecturas <= 5, 'lecturas con caché de socia: ' + lecturas);
  // Al escribir se invalidan info, info_soc e info_jun.
  assert.ok(cache.info && cache.info_soc && cache.info_jun);
  pedir('junta.guardar', tkJun, { tabla: 'avisos', fila: { titulo_es: 'Nuevo' } });
  assert.equal(cache.info, undefined); assert.equal(cache.info_soc, undefined); assert.equal(cache.info_jun, undefined);
});

test('PWA: sw.js sin logica/demo, OpenGraph presente, cero innerHTML y config.js en modo DEMO', () => {
  const leerWeb = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const sw = leerWeb('sw.js');
  const app = leerWeb('js/app.js');
  const html = leerWeb('index.html');
  // El número no se fija aquí: lo sube publicar.sh. Solo importa que web y service worker coincidan.
  assert.match(sw, /afa-app-v\d+/);
  assert.equal(/var VERSION = '(v\d+)'/.exec(app)?.[1], /afa-app-(v\d+)/.exec(sw)[1]);
  assert.doesNotMatch(sw, /js\/(logica|demo)\.js/);
  assert.match(html, /property="og:image" content="https:\/\/app-afa-mediterraneo\.github\.io\/img\/icon-512\.png"/);
  assert.match(html, /property="og:title" content="AFA CEIP Mediterráneo"/);
  // Vacía aquí (modo demo); en el repositorio público lleva la dirección del servidor.
  assert.match(leerWeb('js/config.js'), /apiUrl:\s*'(|https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec)'/);
  for (const f of ['app.js', 'familia.js', 'admin.js', 'participacion.js', 'expedientes.js', 'logica.js']) {
    // Única excepción: el panel de la campaña, en un marco aislado que no puede ejecutar nada.
    const codigo = leerWeb('js/' + f).replace(/function marcoPanel\(html\) \{[\s\S]*?\n  \}/, (m) => {
      assert.match(m, /sandbox: 'allow-same-origin'/); assert.doesNotMatch(m, /allow-scripts|innerHTML|outerHTML/); return '';
    });
    assert.doesNotMatch(codigo, /\.(innerHTML|outerHTML|srcdoc)\s*=/, f);
  }
});

test('segunda pasada: expedientes.js solo admite https sin credenciales y sw.js incluye apple-touch-icon', () => {
  const leerWeb = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const exp = leerWeb('js/expedientes.js');
  const i = exp.indexOf('  function enlaceSeguro(v)');
  const j = exp.indexOf('\n  const ESTADO_VA', i);
  assert.ok(i >= 0 && j > i);
  const fn = new Function('AFA', 'txt', exp.slice(i, j) + '\nreturn enlaceSeguro;')({}, (v) => String(v || '').trim());
  assert.equal(fn('http://ejemplo.test/doc.pdf'), '');
  assert.equal(fn('https://user:pass@ejemplo.test/doc.pdf'), '');
  assert.equal(fn('javascript:alert(1)'), '');
  assert.equal(fn('https://drive.google.com/file/d/abc'), 'https://drive.google.com/file/d/abc');
  assert.match(exp, /if \(!puedeEscritos\(\)\)/);
  assert.match(leerWeb('sw.js'), /img\/apple-touch-icon\.png/);
  assert.match(leerWeb('js/demo.js'), /insertarVarios:/);
  assert.match(leerWeb('js/demo.js'), /borrarVarios:/);
});

test('cobrar otra cosa que no sea el alta de socio no hace socia a la familia', () => {
  const m = mundo(); const teso = m.teso();
  const f = m.ok('junta.familia.alta', { nombre: 'Solo Lotería', email: 'loteria@ejemplo.test', alumnos: [{ nombre: 'Ada', apellidos: 'Ficticia Luz', etapa: 'PRIMARIA', nivel: 3, grupo: 'A' }] }, teso);
  for (const tipo of ['LOTERIA', 'TIENDA', 'ACTIVIDAD', 'EVENTO']) m.ok('junta.pago.registrar', { familiaId: f.id, tipo, importe: 20, metodo: 'EFECTIVO' }, teso);
  const fila = m.T.familias.find((x) => x.id === f.id);
  assert.equal(fila.estado, 'PENDIENTE_PAGO');
  assert.ok(!fila.alta);
});

test('el formulario de cobro no trae el alta de socio puesta de antemano', () => {
  const s = readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
  assert.match(s, /CUOTA: \['Alta de soci \(quota\)', 'Alta de socio \(cuota\)'\]/);
  assert.match(s, /n: 'tipo', t: 'select', req: true[^\n]*Elige qué paga/);
});

test('quien retira el permiso no recibe lo que quedó en cola de un evento, sorteo o encuesta', () => {
  let cuota = 100; const m = mundo({ cuotaCorreo: () => cuota }); const a = m.familia('a'); const s = m.secre();
  const ev = m.ok('junta.guardar', { tabla: 'eventos', fila: { titulo_va: 'F', titulo_es: 'F', fecha: '2027-05-10', hora: '17:00', lugar: 'Patio' } }, s);
  m.ok('familia.preferencias', { comunicaciones: true }, a.token);
  cuota = 40;
  assert.equal(m.ok('junta.difundir', { eventoId: ev.id, asunto: 'Fiesta', enviarCorreo: true }, s).pendientes, 1);
  m.ok('familia.preferencias', { comunicaciones: false }, a.token); cuota = 100; const antes = m.correos.length;
  m.api.tareas.procesarCola();
  assert.equal(m.correos.length, antes);
});

test('un evento corregido se puede volver a enviar por correo', () => {
  const m = mundo(); const a = m.familia('a'); const s = m.secre();
  m.ok('familia.preferencias', { comunicaciones: true }, a.token);
  const fila = { titulo_va: 'F', titulo_es: 'F', fecha: '2027-05-10', hora: '17:00', lugar: 'Patio' };
  const ev = m.ok('junta.guardar', { tabla: 'eventos', fila }, s);
  const envia = () => m.ok('junta.difundir', { eventoId: ev.id, asunto: 'Fiesta', enviarCorreo: true }, s).enviados;
  assert.equal(envia(), 1); assert.equal(envia(), 0);
  m.ok('junta.guardar', { tabla: 'eventos', fila: { ...fila, id: ev.id, hora: '18:00' } }, s);
  assert.equal(envia(), 1);
});

test('cargar dos veces el menú del comedor no lo duplica', () => {
  const m = mundo(); const v = m.vocal();
  const filas = [{ fecha: '2027-01-11', menu_va: 'A', menu_es: 'A' }, { fecha: '2027-01-12', menu_va: 'B', menu_es: 'B' }];
  m.ok('junta.guardarVarios', { tabla: 'comedor', filas }, v);
  m.ok('junta.guardarVarios', { tabla: 'comedor', filas }, v);
  assert.equal(m.T.comedor.length, 2);
  m.mal('CAMPO_INVALIDO', 'junta.guardarVarios', { tabla: 'comedor', filas: [filas[0], filas[0]] }, v);
});

test('el carnet guardado en el móvil no lleva alumnos, teléfono ni pagos', () => {
  const s = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const bloque = s.slice(s.indexOf('/* ini:carnet */'), s.indexOf('/* fin:carnet */'));
  const copiaCarnet = new Function(bloque + '\nreturn copiaCarnet')();
  const d = { familia: { ref: 'F-1', estado: 'SOCIA', telefono: '600000000', email: 'x@ejemplo.test' }, carnet: { ref: 'F-1', titular: 'X', curso: '2026-27', codigo: 'c' }, alumnos: [{}], pagos: [{}] };
  assert.deepEqual(copiaCarnet(d), { familia: { ref: 'F-1', estado: 'SOCIA' }, carnet: d.carnet });
  assert.equal(copiaCarnet({ familia: null, carnet: null }), null);
});

test('la dirección de la app no conserva index.html al formar enlaces', () => {
  const m = mundo(); const s = m.secre();
  m.ok('junta.config.guardar', { clave: 'url_app', valor: 'https://app.ejemplo.test/index.html' }, m.teso());
  const r = m.ok('junta.difundir', { texto: 'Hola', ruta: '#/clima' }, s);
  assert.ok(r.texto.includes('https://app.ejemplo.test/#/clima'), r.texto);
});

test('ver el panel de la campaña es una lectura: no vacía la caché ni bloquea el refresco', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const re = new RegExp(/var SOLO_LECTURA = \/(.*)\/$/m.exec(app)[1]);
  assert.ok(re.test('campana.panel'));
});

test('envíos sin respuesta: se repiten con el mismo identificador solo si es seguro', () => {
  const codigo = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const envios = new Function(codigo.split('/* idem:inicio */')[1].split('/* idem:fin */')[0] + 'return envios;')();
  const memo = {}; const guardar = { leer: (k) => memo[k] || null, poner: (k, v) => { if (v == null) delete memo[k]; else memo[k] = v; } };
  let reloj = 0; let n = 0; const nuevo = () => 'id' + ++n; const ahora = () => reloj;
  const a = envios(guardar, ahora);
  assert.equal(a.pedir('cobro', nuevo), 'id1');
  assert.equal(envios(guardar, ahora).pedir('cobro', nuevo), 'id1', 'tras recargar, el mismo');
  assert.ok(!memo.envios.includes('cobro'), 'no se guardan los datos');
  const b = envios(guardar, ahora);
  assert.equal(b.pedir('anular', nuevo), 'id2'); b.hecho('anular');
  assert.equal(b.pedir('cobro', nuevo), null, 'con otra escritura en medio se avisa');
  assert.equal(b.pedir('cobro', nuevo), 'id3', 'y al insistir es un envío nuevo');
  assert.equal(b.pedir('cobro', nuevo, 'otra sesión'), null, 'con otra sesión el servidor no lo reconocería');
  assert.equal(b.pedir('cobro', nuevo, 'otra sesión'), 'id4');
  reloj = 700000; assert.equal(b.pedir('cobro', nuevo, 'otra sesión'), null, 'pasado el plazo del servidor se avisa');
  assert.match(codigo, /OCUPADO\|ERROR_INTERNO\)\$\/\.test\(r\.error\)\)\) pendientes\.hecho/);
});
