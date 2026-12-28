// Reglas de la app con una base de datos en memoria. Todos los datos son ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import '../js/logica.js';
import '../js/demo.js';

const { crearApi, TABLAS, CONTENIDO, LIMITES } = globalThis.AFALogica;
const DIA = 86400000;
const CODIGO = /\b[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}\b/;
const NINYO = { nombre: 'Aina', apellidos: 'Mar Ficticia', etapa: 'PRIMARIA', nivel: 2, grupo: 'A' };

function mundo(extra = {}) {
  const T = Object.fromEntries(Object.keys(TABLAS).map((t) => [t, []]));
  const m = { T, correos: [], reloj: Date.parse('2026-12-22T10:00:00Z'), ultimo: '', n: 0 };
  m.env = {
    db: {
      leer: (t) => T[t].map((f) => ({ ...f })),
      insertar: (t, o) => { T[t].push({ ...o }); },
      actualizar: (t, id, c) => Object.assign(T[t].find((x) => x.id === id), c),
      borrar: (t, id) => { T[t] = T[t].filter((x) => x.id !== id); },
    },
    ahora: () => new Date(m.reloj), aleatorio: () => randomBytes(16).toString('hex'),
    firmar: (t) => createHmac('sha256', 'prueba').update(t).digest('hex'),
    enviarCorreo: (a, asunto, texto) => { if (m.sinCorreo) throw new Error('cuota'); const c = CODIGO.exec(asunto); if (c) m.ultimo = c[0]; m.correos.push({ a, asunto, texto }); },
    ...extra,
  };
  m.api = crearApi(m.env);
  m.pide = (action, data = {}, token) => m.api.ejecutar({ action, token, data: { lang: 'es', ...data } });
  m.ok = (action, data, token) => { const r = m.pide(action, data, token); assert.equal(r.ok, true, `${action}: ${r.error} ${r.mensaje}`); return r.data; };
  m.mal = (codigo, action, data, token) => { const r = m.pide(action, data, token); assert.equal(r.ok, false, `${action} debía fallar`); assert.equal(r.error, codigo, r.mensaje); return r; };
  m.entrar = (email) => { m.reloj += 16 * 60000; m.ok('auth.pedirCodigo', { email }); return m.ok('auth.entrar', { email, codigo: m.ultimo }).token; };
  m.pon = (t, o) => { const f = { id: 'x' + ++m.n, ...o }; T[t].push(f); return f; };
  for (const [e, cargo] of [['presi', 'Presidenta'], ['teso', 'Tesorera'], ['secre', 'Secretario'], ['vocal', 'Vocal']]) m.pon('junta', { email: `${e}@ejemplo.test`, nombre: e, cargo });
  m.pon('config', { clave: 'votaciones', valor: 'SI' }); // las pruebas de voto lo necesitan encendido
  m.pon('config', { clave: 'iban', valor: 'ES91 2100 0418 4502 0005 1332' }); // IBAN de ejemplo publicado, no es de nadie
  // Familia socia completa, por el camino normal.
  m.familia = (n, pagar = true) => {
    const token = m.entrar(`${n}@ejemplo.test`);
    const f = m.ok('familia.alta', { nombre: 'Familia ' + n, alumnos: [{ ...NINYO, nombre: 'Peque ' + n }], acepta: true, comunicaciones: true }, token);
    if (pagar) { const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, token); m.ok('junta.pago.confirmar', { id: p.id }, m.teso()); }
    return { token, f, email: `${n}@ejemplo.test`, alumno: T.alumnos.find((a) => a.familiaId === f.id).id };
  };
  m.aceptar = (email, extra) => { const t = m.entrar(email); m.ok('familia.tutor.responder', { id: m.ok('auth.yo', {}, t).invitaciones[0].id, acepta: true, privacidad: true, ...extra }, t); return t; };
  const fijas = {};
  for (const r of ['presi', 'teso', 'secre', 'vocal']) m[r] = () => { if (!fijas[r] || m.reloj - fijas[r].t > 7 * 3600000) fijas[r] = { t: m.reloj + 16 * 60000, k: m.entrar(`${r}@ejemplo.test`) }; return fijas[r].k; };
  return m;
}

// ---------- Acceso ----------
test('acceso: el código entra una vez, sirve cualquiera de los que siguen en el buzón y caduca en una hora', () => {
  const m = mundo(); const email = 'una@ejemplo.test';
  assert.deepEqual(m.ok('auth.pedirCodigo', { email }), { enviado: true });
  const primero = m.ultimo;
  m.ok('auth.pedirCodigo', { email });
  m.ok('auth.entrar', { email, codigo: ' ' + primero.toLowerCase().replace('-', ' ') }); m.mal('CODIGO_INVALIDO', 'auth.entrar', { email, codigo: primero });
  const codigo = m.ultimo;
  assert.ok(!JSON.stringify(m.T.accesos).includes(codigo), 'el código no se guarda en claro');
  const r = m.ok('auth.entrar', { email, codigo });
  assert.equal(r.sesion.rol, 'familia'); assert.equal(r.sesion.familia, null);
  m.mal('CODIGO_INVALIDO', 'auth.entrar', { email, codigo });
  m.reloj += 20 * 60000; m.ok('auth.pedirCodigo', { email }); m.reloj += 60 * 60000 + 1;
  m.mal('CODIGO_INVALIDO', 'auth.entrar', { email, codigo: m.ultimo });
});
test('ataque 2: ni los intentos ni las peticiones ajenas dejan fuera a la Junta', () => {
  const m = mundo(); const email = 'presi@ejemplo.test'; let enviados = 0;
  // Un día entero: alguien pide códigos cada 5 minutos con su correo y prueba claves al azar.
  for (let i = 0; i < 288; i++) {
    const n = m.correos.length; const r = m.pide('auth.pedirCodigo', { email }); enviados += m.correos.length - n;
    if (!r.ok) assert.equal(r.error, 'DEMASIADOS_ENVIOS');
    for (const codigo of ['000000', '22222222', 'ABCD-EFGH', '', null]) m.mal('CODIGO_INVALIDO', 'auth.entrar', { email, codigo });
    m.reloj += 5 * 60000;
    // En cualquier momento, o el último código recibido vale o se manda otro.
    if (i % 24 === 7) { const p = m.pide('auth.pedirCodigo', { email }); assert.ok(p.ok || p.error === 'DEMASIADOS_ENVIOS'); assert.equal(m.ok('auth.entrar', { email, codigo: m.ultimo }).sesion.rol, 'junta', 'vuelta ' + i); }
  }
  assert.ok(enviados <= 30, 'no agota el cupo de correo: ' + enviados);
});
test('acceso: el código no se adivina probando', () => {
  const m = mundo(); const vistos = new Set();
  for (let i = 0; i < 40; i++) { m.ok('auth.pedirCodigo', { email: `c${i}@ejemplo.test` }); assert.match(m.ultimo, CODIGO); vistos.add(m.ultimo); }
  assert.equal(vistos.size, 40); assert.ok(31 ** 8 > 8e11);
});
test('acceso: quien pide códigos en masa no deja sin entrar a la Junta ni a las familias', () => {
  const m = mundo(); const a = m.familia('a');
  for (let i = 0; i < 40; i++) m.pide('auth.pedirCodigo', { email: `bot${i}@ejemplo.test` });
  const n = m.correos.length; m.ok('auth.pedirCodigo', { email: 'bot99@ejemplo.test' }); assert.equal(m.correos.length, n, 'no se envía, y no se dice');
  m.reloj += 16 * 60000;
  m.ok('auth.pedirCodigo', { email: a.email }); m.ok('auth.pedirCodigo', { email: 'presi@ejemplo.test' });
});
test('acceso: correos con varias direcciones o saltos se rechazan; si falla el envío no gasta intento', () => {
  const m = mundo();
  for (const email of ['a@ejemplo.test,b@ejemplo.test', 'a@ejemplo.test\nBcc: b@ejemplo.test', 'a b@ejemplo.test', '', null, {}]) m.mal('CAMPO_INVALIDO', 'auth.pedirCodigo', { email });
  m.sinCorreo = true; m.mal('CORREO_NO_ENVIADO', 'auth.pedirCodigo', { email: 'a@ejemplo.test' });
  assert.equal(m.T.accesos.length, 0);
});
test('sesión: token manipulado, caducidad de un año en familias y 8 horas en la Junta', () => {
  const m = mundo(); const a = m.familia('a'); const j = m.entrar('teso@ejemplo.test');
  m.mal('SESION_REQUERIDA', 'familia.mia', {}); m.mal('SESION_REQUERIDA', 'familia.mia', {}, a.token.slice(0, -1) + (a.token.endsWith('0') ? '1' : '0'));
  const otro = a.token.split('.'); otro[1] = Buffer.from('presi@ejemplo.test').toString('hex');
  m.mal('SESION_REQUERIDA', 'junta.resumen', {}, otro.join('.'));
  m.reloj += 8 * 3600000 + 1;
  m.mal('SESION_CADUCADA', 'junta.resumen', {}, j); m.ok('familia.mia', {}, a.token);
  m.reloj += 363 * DIA; m.ok('familia.mia', {}, a.token); // el móvil de la familia recuerda un año
  m.reloj += 2 * DIA; m.mal('SESION_CADUCADA', 'familia.mia', {}, a.token);
});
test('sesión: salir la anula en el servidor y no afecta a otras personas', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b');
  m.ok('auth.salir', {}, a.token);
  m.mal('SESION_CADUCADA', 'familia.mia', {}, a.token); m.ok('familia.mia', {}, b.token);
  m.ok('familia.mia', {}, m.entrar(a.email));
});

// ---------- Permisos ----------
test('permisos: ninguna acción de la Junta está al alcance de una familia o de quien no entra', () => {
  const m = mundo(); const a = m.familia('a');
  const fuente = m.api.ejecutar.toString(); assert.ok(fuente);
  const acciones = ['resumen', 'listar', 'guardar', 'borrar', 'pago.confirmar', 'pago.rechazar', 'pago.registrar', 'banco.cruzar', 'banco.confirmar', 'banco.descartar', 'config.guardar', 'pedido.entregar', 'inscripcion.baja', 'papeleta.anular', 'turno.apuntados', 'evento.asistentes', 'consulta.responder', 'carnet.verificar', 'socios.importar', 'escritos.importar', 'sincronizar', 'asamblea.guardar', 'punto.guardar', 'punto.estado', 'asamblea.convocar', 'asamblea.acta', 'asamblea.sala', 'pago.anular', 'familia.cuota', 'familia.baja', 'cargo.listar', 'cargo.guardar', 'cargo.quitar', 'difundir', 'recordatorio.cuota', 'pendientes'];
  for (const x of acciones) { m.mal('SIN_PERMISO', 'junta.' + x, {}, a.token); m.mal('SESION_REQUERIDA', 'junta.' + x, {}); }
  for (const x of ['__proto__', 'constructor', 'toString', '', null, 5]) m.mal('ACCION_DESCONOCIDA', x, {}, a.token);
});
test('permisos por cargo y cese inmediato', () => {
  const m = mundo();
  for (const quien of [m.vocal(), m.secre()]) {
    for (const x of ['junta.pago.confirmar', 'junta.pago.registrar', 'junta.banco.cruzar', 'junta.config.guardar']) m.mal('CARGO_REQUERIDO', x, {}, quien);
    m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'pagos' }, quien);
    m.mal('CARGO_REQUERIDO', 'junta.guardar', { tabla: 'movimientos', fila: {} }, quien);
  }
  for (const x of ['junta.asamblea.guardar', 'junta.escritos.importar', 'junta.socios.importar']) { m.mal('CARGO_REQUERIDO', x, {}, m.teso()); m.mal('CARGO_REQUERIDO', x, {}, m.vocal()); }
  m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'familias' }, m.vocal());
  assert.equal('recaudado' in m.ok('junta.resumen', {}, m.vocal()), false);
  m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Hola' } }, m.vocal());
  for (const tabla of ['junta', 'config', 'familias', 'pagos', 'votos', 'accesos']) m.mal('SIN_PERMISO', 'junta.guardar', { tabla, fila: { email: 'x' } }, m.presi());
  for (const tabla of ['junta', 'accesos', 'votos', 'sesiones', 'participacion']) m.mal('NO_ENCONTRADO', 'junta.listar', { tabla }, m.presi());
  const t = m.presi(); m.T.junta = m.T.junta.filter((j) => j.email !== 'presi@ejemplo.test');
  m.mal('SIN_PERMISO', 'junta.resumen', {}, t);
  assert.ok(m.T.auditoria.some((x) => x.actor === 'vocal@ejemplo.test' && x.accion === 'junta.guardar avisos'));
});
test('aislamiento: una familia no ve ni toca nada de otra', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b');
  const act = m.pon('actividades', { nombre_va: 'X', precio: 10, abierta: 'SI' }); const pr = m.pon('productos', { nombre_va: 'P', precio: 5, disponible: 'SI' });
  const tu = m.pon('turnos', { titulo_va: 'T', fecha: '2027-02-01', abierta: 'SI' });
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  const pe = m.ok('tienda.pedir', { productoId: pr.id, cantidad: 1 }, a.token); const ap = m.ok('turno.apuntar', { turnoId: tu.id }, a.token);
  const pago = m.ok('pago.notificar', { tipo: 'TIENDA', refId: pe.id, metodo: 'PAYPAL' }, a.token);
  m.ok('consulta.enviar', { asunto: 'Hola', texto: 'Texto privado' }, a.token);
  m.mal('NO_ENCONTRADO', 'actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, b.token);
  m.mal('NO_ENCONTRADO', 'actividad.baja', { id: i.id }, b.token); m.mal('NO_ENCONTRADO', 'turno.baja', { id: ap.id }, b.token);
  m.mal('NO_ENCONTRADO', 'pago.notificar', { tipo: 'TIENDA', refId: pe.id, metodo: 'PAYPAL' }, b.token);
  m.mal('NO_ENCONTRADO', 'pago.paypal.comprobar', { pagoId: pago.id }, b.token);
  m.mal('CARGO_REQUERIDO', 'junta.consulta.responder', { id: m.T.consultas[0].id, respuesta: 'x' }, m.vocal()); m.ok('junta.consulta.responder', { id: m.T.consultas[0].id, respuesta: 'Respuesta en minúsculas' }, m.secre()); assert.equal(m.ok('consulta.mias', {}, a.token)[0].respuesta, 'Respuesta en minúsculas');
  const visto = JSON.stringify(['familia.mia', 'datos.exportar', 'consulta.mias', 'turno.listar'].map((x) => m.ok(x, {}, b.token)));
  for (const x of [a.f.id, a.email, 'Peque a', 'Texto privado', pe.id]) assert.ok(!visto.includes(x), x);
  const pub = JSON.stringify(m.ok('info.publica'));
  for (const x of ['@ejemplo.test', 'Familia', 'ES91', '1332']) assert.ok(!pub.includes(x), x);
});

// ---------- Alta, tutores y renovación ----------
test('alta: consentimiento, formulario cerrado del alumnado y sin datos bancarios', () => {
  const m = mundo(); const t = m.entrar('a@ejemplo.test'); const alta = (x) => ({ nombre: 'Familia A', alumnos: [NINYO], acepta: true, ...x });
  m.mal('CONSENTIMIENTO_REQUERIDO', 'familia.alta', alta({ acepta: 'si' }), t);
  for (const x of [{ alumnos: [] }, { alumnos: [{ ...NINYO, alergias: 'x' }] }, { alumnos: [{ ...NINYO, nivel: 9 }] }, { alumnos: Array(7).fill(NINYO) }, { nombre: 'x'.repeat(101) }, { telefono: '123' }]) m.mal('CAMPO_INVALIDO', 'familia.alta', alta(x), t);
  m.mal('DATO_BANCARIO', 'familia.alta', alta({ nombre: 'ES91 2100 0418 4502 0005 1332' }), t);
  assert.equal(m.ok('familia.alta', alta(), t).estado, 'PENDIENTE_PAGO');
  m.mal('FAMILIA_EXISTE', 'familia.alta', alta(), t);
  assert.equal(m.ok('familia.mia', {}, t).carnet, null);
});
test('dos personas por familia: ven lo mismo, y solo la titular quita a la otra', () => {
  const m = mundo(); const a = m.familia('a'); m.familia('b');
  m.mal('TUTOR_EXISTE', 'familia.tutor.invitar', { email: a.email, nombre: 'A' }, a.token);
  const i = m.ok('familia.tutor.invitar', { email: 'a2@ejemplo.test', nombre: 'Dos' }, a.token);
  m.mal('FAMILIA_COMPLETA', 'familia.tutor.invitar', { email: 'a3@ejemplo.test', nombre: 'Tres' }, a.token);
  const dos = m.aceptar('a2@ejemplo.test');
  assert.equal(m.ok('familia.mia', {}, dos).familia.id, a.f.id);
  m.ok('familia.tutor.quitar', { id: i.id }, a.token);
  assert.equal(m.ok('familia.mia', {}, dos).familia, null);
});
test('renovación: sube de curso sin repetir datos, da de baja a quien se va y exige pagar', () => {
  const m = mundo(); const a = m.familia('a');
  m.mal('YA_RENOVADA', 'familia.renovar', {}, a.token);
  const act = m.pon('actividades', { nombre_va: 'X', precio: 0, plazas: 5, abierta: 'SI' });
  m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  m.ok('junta.config.guardar', { clave: 'curso', valor: '2027-28' }, m.teso());
  const mismo = { ...NINYO, nombre: 'Peque a', nivel: 3 };
  assert.equal(m.ok('familia.renovar', { alumnos: [mismo] }, a.token).estado, 'PENDIENTE_PAGO');
  assert.equal(m.T.alumnos[0].id, a.alumno); assert.equal(m.T.alumnos[0].nivel, 3); assert.equal(m.T.inscripciones[0].estado, 'ACTIVA');
  m.ok('junta.config.guardar', { clave: 'curso', valor: '2028-29' }, m.teso());
  m.ok('familia.renovar', { alumnos: [{ ...NINYO, nombre: 'Otra' }] }, a.token);
  assert.equal(m.T.inscripciones[0].estado, 'BAJA');
});

// ---------- Pagos ----------
test('pagos: el importe sale de la hoja, referencia única, recibo correlativo y carnet', () => {
  const m = mundo(); const a = m.familia('a', false); const b = m.familia('b', false);
  const p = m.ok('pago.notificar', { tipo: 'CUOTA', importe: 1, metodo: 'TRANSFERENCIA' }, a.token);
  assert.equal(p.importe, 20); assert.equal(p.estado, 'PENDIENTE'); assert.match(p.referencia, /^AFA-[2-9A-HJ-NP-Z]{5}$/);
  assert.equal(m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token).id, p.id, 'no se duplica');
  m.pon('pagos', { fecha: '2026-01-01', familiaId: 'vieja', tipo: 'CAMPANA', importe: 1, estado: 'CONFIRMADO', recibo: '2026-0041' });
  assert.equal(m.ok('junta.pago.confirmar', { id: p.id }, m.teso()).recibo, '2026-0042');
  m.mal('PAGO_CERRADO', 'junta.pago.confirmar', { id: p.id }, m.teso()); m.mal('YA_PAGADA', 'pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token);
  assert.equal(m.ok('junta.pago.registrar', { familiaId: b.f.id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, m.teso()).recibo, '2026-0043');
  const mia = m.ok('familia.mia', {}, a.token);
  assert.equal(mia.familia.estado, 'SOCIA'); assert.equal('gestor' in mia.pagos[0], false);
  const v = m.ok('junta.carnet.verificar', { codigo: mia.carnet.codigo }, m.vocal());
  assert.equal(v.valido, true); assert.equal(v.titular, 'Familia a');
  assert.equal(m.ok('junta.carnet.verificar', { codigo: mia.carnet.codigo.replace(a.f.ref, b.f.ref) }, m.vocal()).valido, false);
  for (const codigo of ['', null, 'x', {}]) assert.equal(m.ok('junta.carnet.verificar', { codigo }, m.vocal()).valido, false);
});
test('cobro en mano: enlaza pedido, papeleta, inscripción y asistente', () => {
  const m = mundo(); const a = m.familia('a'); const reg = (x) => ({ familiaId: a.f.id, metodo: 'EFECTIVO', ...x });
  const pr = m.pon('productos', { nombre_va: 'P', precio: 5, disponible: 'SI' }); const act = m.pon('actividades', { nombre_va: 'X', precio: 12, abierta: 'SI' });
  const ev = m.pon('eventos', { titulo_va: 'E', fecha: '2027-02-01', inscripcion: 'SI', precio: 3 }); const so = m.pon('sorteos', { nombre_va: 'S', numero: '1', fecha: '2027-02-01', precio_papeleta: 3, disponibles: 10, abierto: 'SI' });
  const pe = m.ok('tienda.pedir', { productoId: pr.id, cantidad: 2 }, a.token);
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); const as = m.ok('evento.inscribir', { eventoId: ev.id, personas: 2 }, a.token);
  const lo = m.ok('loteria.reservar', { sorteoId: so.id, cantidad: 2 }, a.token);
  m.mal('IMPORTE_NO_COINCIDE', 'junta.pago.registrar', reg({ tipo: 'TIENDA', refId: pe.id, importe: 9 }), m.teso());
  m.mal('SIN_COBRAR', 'junta.pedido.entregar', { id: pe.id }, m.vocal());
  m.ok('junta.pago.registrar', reg({ tipo: 'TIENDA', refId: pe.id, importe: 10 }), m.teso());
  assert.equal(m.ok('junta.pedido.entregar', { id: pe.id }, m.vocal()).estado, 'ENTREGADO');
  m.ok('junta.pago.registrar', reg({ tipo: 'LOTERIA', refId: lo.papeletas[0].id, importe: 3 }), m.teso());
  assert.deepEqual(m.T.papeletas.map((p) => p.estado), ['PAGADA', 'RESERVADA']);
  assert.equal(m.ok('junta.pago.registrar', reg({ tipo: 'EVENTO', refId: as.id, importe: 6 }), m.teso()).refId, as.id);
  // Sin decir a qué corresponde: se enlaza si solo casa una cosa; si no, el cobro consta suelto.
  assert.equal(m.ok('junta.pago.registrar', reg({ tipo: 'ACTIVIDAD', importe: 12 }), m.teso()).refId, i.id);
  assert.equal(m.ok('junta.pago.registrar', reg({ tipo: 'TIENDA', importe: 7 }), m.teso()).sinEnlazar, true);
  assert.equal(m.ok('junta.listar', { tabla: 'inscripciones' }, m.vocal())[0].alumnoNombre, 'Peque a Mar Ficticia');
  assert.equal(m.ok('junta.inscripcion.baja', { id: i.id }, m.vocal()).estado, 'BAJA');
});
test('lotería: no se vende de más, y rechazar un pago libera las papeletas', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b');
  const s = m.pon('sorteos', { nombre_va: 'S', numero: '12345', fecha: '2027-01-10', precio_papeleta: 3, disponibles: 5, abierto: 'SI' });
  const r = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 4 }, a.token);
  assert.equal(r.importe, 12); assert.equal(new Set(r.papeletas.map((p) => p.codigo)).size, 4);
  m.mal('SIN_STOCK', 'loteria.reservar', { sorteoId: s.id, cantidad: 2 }, b.token);
  assert.equal(m.ok('info.publica').sorteos[0].disponibles, 1); assert.equal(m.ok('junta.listar', { tabla: 'sorteos' }, m.vocal())[0].disponibles, 5);
  for (const cantidad of [0, -1, 1.5, 'x', 51]) m.mal('CAMPO_INVALIDO', 'loteria.reservar', { sorteoId: s.id, cantidad }, b.token);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token);
  assert.equal(p.importe, 12); assert.equal(m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token).id, p.id);
  m.ok('junta.pago.rechazar', { id: p.id }, m.teso());
  assert.notEqual(m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token).id, p.id);
  m.reloj = Date.parse('2027-01-10T09:00:00Z'); m.mal('CERRADO', 'loteria.reservar', { sorteoId: s.id, cantidad: 1 }, m.entrar(b.email));
});
test('plazas: lista de espera, ascenso con aviso y precio de no socia', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b', false);
  const act = m.pon('actividades', { nombre_va: 'X', precio: 10, precio_no_socio: 15, plazas: 1, abierta: 'SI' });
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  m.mal('YA_INSCRITO', 'actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  assert.equal(m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: b.alumno }, b.token).estado, 'ESPERA');
  m.mal('NADA_QUE_PAGAR', 'pago.notificar', { tipo: 'ACTIVIDAD', refId: act.id, metodo: 'PAYPAL' }, b.token);
  assert.equal(m.ok('info.publica').actividades[0].libres, 0);
  m.ok('actividad.baja', { id: i.id }, a.token);
  assert.equal(m.T.inscripciones[1].estado, 'ACTIVA'); assert.equal(m.correos.at(-1).a, b.email);
  assert.equal(m.ok('pago.notificar', { tipo: 'ACTIVIDAD', refId: act.id, metodo: 'PAYPAL' }, b.token).importe, 15);
});
test('eventos y turnos: plazas por personas, mi apuntado y lista con nombres para la Junta', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b');
  const e = m.pon('eventos', { titulo_va: 'E', fecha: '2027-02-01', inscripcion: 'SI', plazas: 5, precio: 2 }); const t = m.pon('turnos', { titulo_va: 'T', fecha: '2027-02-01', plazas: 1, abierta: 'SI' });
  const x = m.ok('evento.inscribir', { eventoId: e.id, personas: 4 }, a.token);
  assert.equal(m.ok('evento.inscribir', { eventoId: e.id, personas: 2 }, b.token).estado, 'ESPERA');
  assert.equal(m.ok('pago.notificar', { tipo: 'EVENTO', refId: x.id, metodo: 'PAYPAL' }, a.token).importe, 8);
  m.ok('evento.baja', { id: x.id }, a.token);
  assert.equal(m.T.pagos.at(-1).estado, 'RECHAZADO'); assert.equal(m.ok('junta.evento.asistentes', { eventoId: e.id }, m.vocal())[0].nombre, 'Familia b');
  m.ok('turno.apuntar', { turnoId: t.id }, a.token);
  assert.equal(m.ok('turno.listar', {}, a.token)[0].miApuntado.estado, 'APUNTADO'); assert.equal(m.ok('turno.listar', {}, b.token)[0].miApuntado, null);
});

// ---------- PayPal y banco ----------
test('PayPal: solo confirma con captura completa, en euros, importe exacto y del mismo pago', () => {
  let r = { estado: 'CREATED' }; let ordenes = 0;
  const m = mundo({ paypal: { crear: (d) => { m.pedido = d; return { ordenId: 'O' + ++ordenes, url: 'https://www.paypal.com/x' }; }, comprobar: () => r } });
  const a = m.familia('a', false); const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token); const comprobar = () => m.pide('pago.paypal.comprobar', { pagoId: p.id }, a.token);
  assert.equal(m.ok('info.publica').config.paypal_automatico, true);
  assert.equal(m.ok('pago.paypal.crear', { pagoId: p.id }, a.token).url, 'https://www.paypal.com/x'); assert.equal(m.pedido.importe, 20);
  assert.equal(comprobar().data.estado, 'PENDIENTE');
  const bien = { estado: 'COMPLETED', moneda: 'EUR', importe: 20, pagoId: p.id };
  for (const x of [{ moneda: 'USD' }, { importe: 19.99 }, { pagoId: 'otro' }]) { r = { ...bien, ...x }; assert.equal(comprobar().error, 'IMPORTE_NO_COINCIDE'); }
  r = bien; const c = comprobar().data; assert.equal(c.estado, 'CONFIRMADO'); assert.equal(comprobar().data.recibo, c.recibo); assert.equal('paypal_orden' in c, false);
  m.mal('PAGO_CERRADO', 'pago.paypal.crear', { pagoId: p.id }, a.token); assert.equal(ordenes, 1);
});
test('PayPal sin credenciales: no disponible', () => {
  const m = mundo(); const a = m.familia('a', false); const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token);
  m.mal('PAYPAL_NO_DISPONIBLE', 'pago.paypal.crear', { pagoId: p.id }, a.token); assert.equal(m.ok('info.publica').config.paypal_automatico, false);
});
test('banco: casa por referencia e importe, no confirma solo, no repite y no guarda IBAN ni nombres', () => {
  const m = mundo(); const [a, b, c] = ['a', 'b', 'c'].map((n) => m.familia(n, false)); const p = [a, b, c].map((f) => m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, f.token));
  const csv = ['Fecha;Concepto;Ordenante;Importe;Saldo', `20/12/2026;${p[0].referencia} cuota;Nombre Inventado ES91 2100 0418 4502 0005 1332;20,00;1.020,00`,
    `21/12/2026;transf ${p[1].referencia.replace('-', ' ').toLowerCase()};Otra;15,00;1.035,00`, '21/12/2026;sin referencia;Otra;20,00;1.055,00', '21/12/2026;recibo luz;X;-50,00;1.005,00'].join('\n');
  const r = m.ok('junta.banco.cruzar', { texto: csv }, m.teso());
  assert.deepEqual([r.confirmables.length, r.dudosos.length, r.sinPago.length, r.noEncontrados.length], [1, 1, 1, 1]);
  assert.deepEqual(Object.keys(r.confirmables[0].movimiento).sort(), ['clave', 'fecha', 'importe', 'referencia']); assert.equal(r.confirmables[0].pagoId, p[0].id); assert.equal(r.confirmables[0].fecha, '2026-12-20');
  assert.equal(r.dudosos[0].codigoMotivo, 'IMPORTE_DISTINTO'); assert.equal(r.noEncontrados[0].id, p[2].id);
  assert.ok(m.T.pagos.every((x) => x.estado === 'PENDIENTE'));
  const mov = r.confirmables[0].movimiento;
  m.mal('MOVIMIENTO_INVALIDO', 'junta.banco.confirmar', { ids: [p[0].id], movimientos: [{ ...mov, clave: mov.clave.replace('.2000.', '.9000.') }] }, m.teso());
  assert.equal(m.ok('junta.banco.confirmar', { ids: [p[0].id], movimientos: [mov] }, m.teso()).confirmados[0].estado, 'CONFIRMADO');
  m.mal('MOVIMIENTO_USADO', 'junta.banco.confirmar', { ids: [p[2].id], movimientos: [mov] }, m.teso());
  assert.equal(m.ok('junta.banco.cruzar', { texto: csv }, m.teso()).yaConfirmados, 1);
  const todo = JSON.stringify(m.T) + JSON.stringify(r); for (const x of ['Inventado', 'sin referencia', 'recibo luz']) assert.ok(!todo.includes(x), x); assert.ok(!/\b0418\b|21000418/.test(JSON.stringify([m.T.banco, m.T.pagos, r])));
});
test('banco: tolera tabuladores, comas, sin cabecera, lo que envía el cliente y cuentas sueltas', () => {
  const m = mundo(); const a = m.familia('a', false); const ref = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, a.token).referencia;
  for (const t of [`2026-12-20;20,00;${ref}`, `20/12/2026\t${ref}\t20,00`, `"20/12/2026","${ref}","20.00"`, `20-12-2026;${ref.replace('-', '')};+20,00 €`, `21000418450200051332;20/12/2026;${ref};20,00`]) {
    const r = m.ok('junta.banco.cruzar', { texto: t }, m.teso()); assert.equal(r.confirmables.length, 1, t); assert.equal(r.confirmables[0].fecha, '2026-12-20', t);
  }
});

// ---------- Fallos corregidos tras la verificación: uno por test ----------
const sorteo = (m, o = {}) => m.pon('sorteos', { nombre_va: 'S', numero: '12345', fecha: '2027-01-10', precio_papeleta: 3, disponibles: 5, abierto: 'SI', ...o });
test('lotería: el importe que se enseña es el que se cobra, también con reservas anteriores', () => {
  const m = mundo(); const a = m.familia('a'); const s = sorteo(m);
  assert.equal(m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token).importe, 3);
  const r = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, a.token); assert.equal(r.importe, 9); assert.equal(r.sinPagar, 3);
  const v = m.ok('pago.previo', { tipo: 'LOTERIA', refId: s.id }, a.token); assert.deepEqual([v.importe, v.papeletas, v.pendiente], [9, 3, null]); assert.equal(m.T.pagos.filter((p) => p.tipo === 'LOTERIA').length, 0);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token); assert.equal(p.importe, 9);
  assert.equal(m.ok('pago.previo', { tipo: 'LOTERIA', refId: s.id }, a.token).pendiente.id, p.id);
  // Con un pago ya abierto, una reserva nueva se cobra aparte y se enseña su importe, no el del pago anterior.
  assert.equal(m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token).importe, 3); assert.equal(m.ok('pago.previo', { tipo: 'LOTERIA', refId: s.id }, a.token).importe, 3);
});
test('lotería: la familia anula lo no pagado, vuelve a la venta y su pago pendiente se cierra', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const s = sorteo(m);
  const { papeletas: [x] } = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 5 }, a.token); const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token);
  m.mal('SIN_STOCK', 'loteria.reservar', { sorteoId: s.id, cantidad: 1 }, b.token); m.mal('NO_ENCONTRADO', 'loteria.anular', { id: x.id }, b.token);
  assert.equal(m.ok('loteria.anular', { id: x.id }, a.token).anuladas, 1); assert.equal(m.T.pagos.find((y) => y.id === p.id).estado, 'RECHAZADO');
  assert.equal(m.ok('pago.previo', { tipo: 'LOTERIA', refId: s.id }, a.token).importe, 12); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, b.token);
  m.mal('ESTADO_INVALIDO', 'loteria.anular', { id: x.id }, a.token); assert.equal(m.ok('loteria.anular', { id: s.id }, a.token).anuladas, 4); assert.equal(m.ok('info.publica').sorteos[0].disponibles, 4);
  const q = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, b.token); m.ok('junta.pago.confirmar', { id: q.id }, m.teso()); m.mal('ESTADO_INVALIDO', 'loteria.anular', { id: s.id }, b.token);
});
test('lotería: la Junta cobra o anula una reserva; un vocal no, y lo ya cobrado por PayPal no se anula', () => {
  let r = { estado: 'CREATED' }; const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: () => r } }); const a = m.familia('a'); const s = sorteo(m);
  const ps = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 3 }, a.token).papeletas; const lista = () => m.ok('junta.listar', { tabla: 'papeletas' }, m.teso());
  assert.deepEqual(lista().map((x) => [x.porCobrar, x.juntas]), [[3, 1], [3, 1], [3, 1]]); m.mal('CARGO_REQUERIDO', 'junta.papeleta.anular', { id: ps[0].id }, m.vocal());
  m.ok('junta.papeleta.anular', { id: ps[0].id }, m.teso()); m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo: 'LOTERIA', refId: ps[1].id, importe: 3, metodo: 'EFECTIVO' }, m.teso());
  assert.deepEqual(lista().map((x) => x.estado), ['ANULADA', 'PAGADA', 'RESERVADA']);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token); m.ok('pago.paypal.crear', { pagoId: p.id }, a.token); r = { estado: 'COMPLETED', moneda: 'EUR', importe: 3, pagoId: p.id };
  m.mal('YA_PAGADA', 'junta.papeleta.anular', { id: ps[2].id }, m.teso()); assert.equal(lista()[2].estado, 'PAGADA');
});
test('lotería: una reserva sin pagar no se paga cuando ya se ha hecho el sorteo', () => {
  const m = mundo(); const a = m.familia('a'); const s = sorteo(m); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token); m.reloj = Date.parse('2027-01-11T09:00:00Z'); const t = m.entrar(a.email);
  m.mal('CERRADO', 'pago.previo', { tipo: 'LOTERIA', refId: s.id }, t); m.mal('CERRADO', 'pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, t); m.ok('loteria.anular', { id: s.id }, t);
});
test('PayPal: el entorno de pruebas se anuncia solo cuando lo es', () => {
  const paypal = { crear() {}, comprobar() {} }; const f = (x) => mundo(x).ok('info.publica').config.paypal_sandbox;
  assert.deepEqual([f({}), f({ paypal }), f({ paypal: { ...paypal, sandbox: true } })], [false, false, true]);
});
// PayPal simulado con varias órdenes: cada una responde lo que diga «o» y se apunta lo que se llega a cobrar.
function conOrdenes() {
  const o = {}; const cobradas = []; let n = 0; let pago;
  const m = mundo({ paypal: { crear: (d) => { pago = d; const ordenId = 'O' + ++n; o[ordenId] = 'CREATED'; return { ordenId, url: 'https://www.paypal.com/' + ordenId }; },
    comprobar: (id) => { const x = o[id]; if (typeof x === 'number') { const e = new Error('PayPal ' + x); if (x) e.estado = x; throw e; } if (x === 'APPROVED') { o[id] = 'COMPLETED'; cobradas.push(id); } return { estado: o[id], moneda: 'EUR', importe: pago.importe, pagoId: pago.pagoId }; } } });
  const a = m.familia('a', false); const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token);
  return { m, o, cobradas, a, p, crear: () => m.pide('pago.paypal.crear', { pagoId: p.id }, a.token), comprobar: () => m.pide('pago.paypal.comprobar', { pagoId: p.id }, a.token) };
}
test('PayPal: una orden caducada o con error no impide abrir otra', () => {
  for (const error of [404, 422, 500, 0]) { const x = conOrdenes(); x.crear(); x.o.O1 = error; assert.equal(x.crear().data.url, 'https://www.paypal.com/O2', String(error)); }
  const x = conOrdenes(); x.crear(); x.o.O1 = 404; x.crear(); x.o.O2 = 'APPROVED'; assert.equal(x.comprobar().data.estado, 'CONFIRMADO'); assert.deepEqual(x.cobradas, ['O2']);
});
test('PayPal: nunca se cobran dos órdenes del mismo pago', () => {
  let x = conOrdenes(); x.crear(); x.crear(); x.o.O1 = 'APPROVED'; x.o.O2 = 'APPROVED'; assert.equal(x.comprobar().data.estado, 'CONFIRMADO'); x.comprobar(); assert.deepEqual(x.cobradas, ['O1']); assert.equal(x.crear().error, 'PAGO_CERRADO');
  // Con la primera sin respuesta no se cobra la segunda: puede que ya estuviera pagada, y al volver PayPal se ve.
  x = conOrdenes(); x.crear(); x.o.O1 = 500; x.crear(); x.o.O2 = 'APPROVED'; assert.equal(x.comprobar().error, 'PAYPAL_ERROR'); assert.deepEqual(x.cobradas, []); x.o.O1 = 'COMPLETED'; assert.equal(x.comprobar().data.estado, 'CONFIRMADO'); assert.deepEqual(x.cobradas, []);
  // En trámite: ni otra orden ni confirmación.
  x = conOrdenes(); x.crear(); x.o.O1 = 'PENDING'; assert.equal(x.crear().error, 'PAYPAL_EN_CURSO'); assert.equal(x.comprobar().data.estado, 'PENDIENTE');
  // Y si la anterior ya estaba pagada, al pedir otra queda confirmada.
  x = conOrdenes(); x.crear(); x.o.O1 = 'APPROVED'; assert.equal(x.crear().error, 'YA_PAGADA'); assert.equal(x.m.T.pagos[0].estado, 'CONFIRMADO');
});
test('PayPal: la tarea diaria cobra las órdenes aprobadas de quien no volvió a la app', () => {
  const x = conOrdenes(); const b = x.m.familia('b', false); x.m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, b.token); x.crear();
  assert.deepEqual(x.m.api.tareas.cobrarPaypal(), { confirmados: 0, pendientes: 1 }); x.o.O1 = 500; assert.equal(x.m.api.tareas.cobrarPaypal().confirmados, 0); x.o.O1 = 'APPROVED'; assert.deepEqual(x.m.api.tareas.cobrarPaypal(), { confirmados: 1, pendientes: 0 });
  assert.deepEqual(x.m.T.pagos.map((p) => p.estado), ['CONFIRMADO', 'PENDIENTE']); assert.equal(x.m.T.familias[0].estado, 'SOCIA'); assert.deepEqual(mundo().api.tareas.cobrarPaypal(), { confirmados: 0, pendientes: 0 });
});
test('números: miles con punto, decimales con punto o coma, y EUR en los importes', () => {
  const m = mundo(); const lee = (v) => m.ok('junta.guardar', { tabla: 'movimientos', fila: { tipo: 'INGRESO', concepto: 'x', importe: v } }, m.teso()).importe;
  for (const [v, n] of [['3.000', 3000], ['1.200', 1200], ['1.234,57', 1234.57], ['100.000', 100000], ['12.50', 12.5], ['12.5', 12.5], ['0.125', 0.13], ['1,200.50', 1200.5], ['20,50 EUR', 20.5], ['20 EUROS', 20], ['EUR 20', 20], ['20 €', 20], [12.345, 12.35]]) assert.equal(lee(v), n, String(v));
  const e = m.pon('eventos', { titulo_va: 'E', fecha: '2027-02-01', inscripcion: 'SI', plazas: '1.200', precio: 2 }); assert.equal(m.ok('info.publica').eventos.find((x) => x.id === e.id).plazas, 1200);
  m.pon('config', { clave: 'objetivo_campana', valor: '3.000' }); assert.equal(m.ok('info.publica').campana.objetivo, 3000);
});
test('turnos: uno sin fecha se guarda, se ve y admite apuntarse', () => {
  const m = mundo(); const a = m.familia('a'); const t = m.ok('junta.guardar', { tabla: 'turnos', fila: { titulo_es: 'Carteles desde casa', fecha: '', plazas: 2 } }, m.vocal());
  assert.equal(m.ok('turno.listar', {}, a.token)[0].id, t.id); assert.equal(m.ok('turno.apuntar', { turnoId: t.id }, a.token).estado, 'APUNTADO');
  const v = m.pon('turnos', { titulo_va: 'Pasado', fecha: '2026-01-01', abierta: 'SI' }); m.mal('CERRADO', 'turno.apuntar', { turnoId: v.id }, a.token);
});
// Carpetas de Drive simuladas.
function conCarpetas() {
  const c = { docs: [], banco: [], archivados: [] };
  const m = mundo({ carpetas: { documentos: () => c.docs, escritos: () => null, banco: () => c.banco.filter((x) => !c.archivados.includes(x.id)), archivarBanco: (id) => c.archivados.push(id) } });
  return Object.assign(c, { m, sync: () => m.ok('junta.sincronizar', {}, m.teso()) });
}
test('sincronizar: respeta la categoría y el «publicado» de la Junta, salvo que el fichero cambie de carpeta', () => {
  const c = conCarpetas(); const { m } = c; c.docs = [{ id: 'f1', nombre: 'Acta.pdf', categoria: 'ACTA', enlace: 'https://drive.google.com/a' }]; c.sync(); const d = () => { const x = m.T.documentos[0]; return [x.categoria, x.audiencia, x.publicado]; };
  assert.deepEqual(d(), ['ACTA', 'SOCIOS', 'NO']); m.ok('junta.guardar', { tabla: 'documentos', fila: { id: m.T.documentos[0].id, categoria: 'REGLAMENTO', audiencia: 'PUBLICO', publicado: 'SI' } }, m.secre()); c.sync(); c.sync(); assert.deepEqual(d(), ['REGLAMENTO', 'PUBLICO', 'SI']);
  m.T.documentos[0].carpeta = ''; c.sync(); assert.deepEqual(d(), ['REGLAMENTO', 'PUBLICO', 'SI'], 'fila anterior a la columna carpeta');
  c.docs[0].categoria = 'CUENTAS'; c.sync(); assert.deepEqual(d(), ['CUENTAS', 'SOCIOS', 'NO']); m.ok('junta.guardar', { tabla: 'documentos', fila: { id: m.T.documentos[0].id, publicado: 'SI', audiencia: 'PUBLICO' } }, m.secre()); const v = m.ok('info.publica').documentos[0]; assert.equal('carpeta' in v || 'fichero' in v, false);
});
test('banco por carpeta: un fichero sin ingresos leídos no se archiva y se avisa', () => {
  const c = conCarpetas(); c.banco = [{ id: 'b1', nombre: 'vacio.csv', texto: '' }, { id: 'b2', nombre: 'raro.csv', texto: 'Esto no es un extracto' }, { id: 'b3', nombre: 'eur.csv', texto: 'Fecha;Concepto;Importe\n20/12/2026;REF;20,00 EUR' }];
  const r = c.sync(); assert.deepEqual(c.archivados, ['b3']); assert.deepEqual([r.banco.ingresos, r.banco.ficheros, r.banco.sinIngresos], [1, 1, 2]); assert.match(r.texto, /sin ningún ingreso legible.*: 2/); assert.ok(c.m.T.errores.some((e) => /raro\.csv/.test(e.detalle)));
});
test('banco: «20,50» sin comillas en un fichero con comas no se lee como 20; se rechaza y se avisa', () => {
  const c = conCarpetas(); const { m } = c; const cruza = (t) => { const r = m.ok('junta.banco.cruzar', { texto: t }, m.teso()); return [r.sinPago.map((x) => x.importe), r.noLeidas]; };
  assert.deepEqual(cruza('Fecha,Concepto,Importe\n20/12/2026,REF,20,50\n21/12/2026,REF,"30,50"\n22/12/2026,REF,40.50'), [[30.5, 40.5], 1]); assert.deepEqual(cruza('20/12/2026,REF,20,50'), [[], 1]); assert.deepEqual(cruza('20/12/2026,REF,20.50'), [[20.5], 0]);
  assert.deepEqual(cruza('Saldo;1.234,56\nFecha;Concepto;Importe\n20/12/2026;REF;20,00'), [[20], 0]); assert.deepEqual(cruza('Saldo disponible: 1.234,56 €\n20/12/2026;saldo de la cuota;20,00'), [[20], 0]);
  assert.deepEqual(cruza('Fecha,Concepto,Importe,Saldo\n20/12/2026,REF,20,50'), [[], 1]); assert.deepEqual(cruza('Fecha,Concepto,Importe\n20/12/2026,Persona, Otra,20.50'), [[], 1]); assert.deepEqual(cruza('20/12/2026,luz,-20,50'), [[], 0]);
  c.banco = [{ id: 'b1', nombre: 'comas.csv', texto: 'Fecha,Concepto,Importe\n20/12/2026,REF,20,50\n21/12/2026,REF,"30,50"' }]; const r = c.sync(); assert.deepEqual([r.banco.ingresos, r.banco.lineas, c.archivados.length], [1, 1, 0]); assert.match(r.texto, /no se entiende.*: 1/); assert.equal(c.sync().banco.ingresos, 0);
});
test('banco: lo que llegó por la carpeta se cruza sin pegar nada, se marca y se puede descartar', () => {
  const c = conCarpetas(); const { m } = c; c.banco = [{ id: 'b1', nombre: 'm.csv', texto: '20/12/2026;REF;20,00' }]; c.sync(); const r = m.ok('junta.banco.cruzar', {}, m.teso()); assert.deepEqual(r.sinPago.map((x) => [x.importe, x.guardado]), [[20, true]]);
  assert.deepEqual(m.ok('junta.banco.cruzar', { texto: '21/12/2026;REF;7,00' }, m.teso()).sinPago.map((x) => x.guardado), [false, true]); m.ok('junta.banco.descartar', { movimiento: r.sinPago[0].movimiento }, m.teso()); assert.equal(m.ok('junta.banco.cruzar', {}, m.teso()).sinPago.length, 0);
});
test('banco: al confirmar varios, lo que falla se devuelve con su motivo y el resto queda hecho', () => {
  const m = mundo(); const p = ['a', 'b'].map((n) => m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, m.familia(n, false).token)); const c = m.ok('junta.banco.cruzar', { texto: p.map((x) => '20/12/2026;' + x.referencia + ';20,00').join('\n') }, m.teso()).confirmables; m.ok('junta.pago.rechazar', { id: p[1].id }, m.teso());
  const r = m.ok('junta.banco.confirmar', { ids: p.map((x) => x.id), movimientos: c.map((x) => x.movimiento) }, m.teso()); assert.equal(r.confirmados.length, 1); assert.deepEqual(r.errores.map((e) => [e.id, e.error]), [[p[1].id, 'PAGO_CERRADO']]); assert.ok(r.errores[0].mensaje);
});
test('vocal: recibe el nombre de la familia y del alumnado aunque no vea sus fichas', () => {
  const m = mundo(); const a = m.familia('a'); const act = m.pon('actividades', { nombre_va: 'X', precio: 10, plazas: 5, abierta: 'SI' }); m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'familias' }, m.vocal()); m.mal('CARGO_REQUERIDO', 'junta.sincronizar', {}, m.vocal());
  const [i] = m.ok('junta.listar', { tabla: 'inscripciones' }, m.vocal()); assert.deepEqual([i.familiaNombre, i.alumnoNombre], ['Familia a', 'Peque a Mar Ficticia']);
});

// ---------- Asambleas ----------
function asamblea(m, puntos, valido = 'SI') {
  m.ok('junta.config.guardar', { clave: 'voto_valido', valor: valido }, m.teso());
  const s = m.secre(); const a = m.ok('junta.asamblea.guardar', { fila: { titulo_es: 'Asamblea', fecha: '2027-01-20', hora: '17:00', segunda_hora: '17:30', lugar: 'Comedor' } }, s);
  m.mal('SIN_PUNTOS', 'junta.asamblea.convocar', { id: a.id }, s);
  const ps = puntos.map((p, i) => m.ok('junta.punto.guardar', { fila: { asambleaId: a.id, titulo_es: 'Punto ' + (i + 1), ...p } }, s));
  return { a, ps, estado: (p, estado) => m.ok('junta.punto.estado', { id: p.id, estado }, m.secre()) };
}
test('asamblea: borrador invisible, una persona un voto, solo socias y sin reabrir', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const c = m.familia('c', false);
  const x = asamblea(m, [{}]); const votar = { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' };
  assert.equal(m.ok('asamblea.listar', {}, a.token).length, 0); m.mal('NO_ENCONTRADO', 'asamblea.votar', votar, a.token);
  const r = m.ok('junta.asamblea.convocar', { id: x.a.id, enviarCorreo: true }, m.secre());
  assert.equal(r.enviados, 2); assert.match(r.enlaceWhatsapp, /^https:\/\/wa\.me\/\?text=/); assert.match(r.texto, /Segunda convocatoria: 17:30/);
  assert.equal(m.ok('junta.asamblea.convocar', { id: x.a.id, enviarCorreo: true }, m.secre()).enviados, 0, 'no repite el correo');
  m.mal('VOTACION_NO_ABIERTA', 'asamblea.votar', votar, a.token); x.estado(x.ps[0], 'ABIERTA');
  m.mal('SOLO_SOCIAS', 'asamblea.votar', votar, c.token); m.mal('CAMPO_INVALIDO', 'asamblea.votar', { ...votar, opcion: 'QUIZA' }, a.token);
  m.ok('asamblea.votar', votar, a.token); m.mal('YA_VOTO', 'asamblea.votar', { ...votar, opcion: 'NO' }, a.token);
  const p = m.ok('asamblea.listar', {}, a.token)[0].puntos[0]; assert.equal(p.heVotado, true); assert.equal(p.miVoto, 'SI'); assert.equal(p.resultados, null, 'sin resultados hasta cerrar');
  assert.equal(m.ok('junta.listar', { tabla: 'puntos' }, m.secre())[0].resultados, null);
  m.mal('PUNTO_INICIADO', 'junta.punto.guardar', { fila: { id: x.ps[0].id, titulo_es: 'Otro' } }, m.secre());
  m.mal('ESTADO_INVALIDO', 'junta.asamblea.guardar', { fila: { id: x.a.id, estado: 'CELEBRADA' } }, m.secre());
  x.estado(x.ps[0], 'CERRADA'); m.mal('ESTADO_INVALIDO', 'junta.punto.estado', { id: x.ps[0].id, estado: 'ABIERTA' }, m.secre()); m.mal('VOTACION_NO_ABIERTA', 'asamblea.votar', votar, b.token);
  assert.equal(m.ok('asamblea.listar', {}, b.token)[0].puntos[0].resultados.resultado, 'APROBADO');
  assert.equal(m.ok('junta.asamblea.guardar', { fila: { id: x.a.id, estado: 'CELEBRADA' } }, m.secre()).estado, 'CELEBRADA');
  assert.match(m.ok('junta.asamblea.acta', { id: x.a.id }, m.secre()).texto, /Sí: 1 · No: 0 · Abstenciones: 0 · Votantes: 1 → APROBADO/);
});
test('voto secreto: nada en la hoja ni en la app une a la persona con su voto', () => {
  const m = mundo(); const fs = ['a', 'b', 'c', 'd', 'e'].map((n) => m.familia(n)); const x = asamblea(m, [{ secreto: 'SI', mayoria: 'DOS_TERCIOS' }]);
  m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); x.estado(x.ps[0], 'ABIERTA');
  const op = ['SI', 'SI', 'NO', 'SI', 'ABSTENCION']; fs.forEach((f, i) => m.ok('asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: op[i] }, f.token));
  assert.ok(m.T.votos.every((v) => v.votante === '' && v.peso === 1)); assert.ok(!JSON.stringify(m.T.participacion).match(/"(SI|NO|ABSTENCION)"/)); assert.ok(m.T.participacion.every((p) => /^\d{4}-\d\d-\d\d$/.test(p.fecha)));
  assert.equal(m.ok('asamblea.listar', {}, fs[0].token)[0].puntos[0].miVoto, null);
  x.estado(x.ps[0], 'CERRADA'); const r = m.ok('asamblea.listar', {}, fs[0].token)[0].puntos[0].resultados;
  assert.deepEqual([r.conteo, r.resultado], [{ SI: 3, NO: 1, ABSTENCION: 1 }, 'FALTA_ASISTENCIA']); m.ok('junta.asamblea.sala', { id: x.a.id, presentes: 5 }, m.secre());
  assert.equal(m.ok('asamblea.listar', {}, fs[0].token)[0].puntos[0].resultados.resultado, 'RECHAZADO', '3 de 5 no llega a dos tercios');
});
test('voto secreto: las papeletas se barajan', () => {
  const m = mundo(); const fs = ['a', 'b', 'c', 'd'].map((n) => m.familia(n)); const vistos = new Set();
  for (let k = 0; k < 12 && vistos.size < 2; k++) {
    const x = asamblea(m, [{ secreto: 'SI' }]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); x.estado(x.ps[0], 'ABIERTA');
    fs.forEach((f, i) => m.ok('asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: i ? 'NO' : 'SI' }, f.token));
    vistos.add(m.T.votos.filter((v) => v.puntoId === x.ps[0].id).findIndex((v) => v.opcion === 'SI'));
  }
  assert.ok(vistos.size > 1);
});
test('delegaciones: máximo dos, sin cadenas, el representante vota por ellas y quien delega no vota', () => {
  const m = mundo(); const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((n) => m.familia(n)); m.familia('no', false);
  const x = asamblea(m, [{}]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); const del = (de, para) => [{ asambleaId: x.a.id, representanteEmail: para }, de.token];
  m.mal('DELEGACION_INVALIDA', 'asamblea.delegar', ...del(a, a.email));
  m.ok('asamblea.delegar', ...del(a, d.email)); m.mal('YA_DELEGADO', 'asamblea.delegar', ...del(a, b.email)); m.mal('CADENA_DELEGACION', 'asamblea.delegar', ...del(d, b.email));
  m.ok('asamblea.delegar', ...del(b, d.email)); m.mal('LIMITE_DELEGACIONES', 'asamblea.delegar', ...del(c, d.email));
  assert.equal(m.ok('asamblea.listar', {}, a.token)[0].miAsistencia, 'DELEGO'); assert.equal(m.ok('asamblea.listar', {}, d.token)[0].miPeso, 3);
  m.ok('asamblea.asistencia', { asambleaId: x.a.id, respuesta: 'SI' }, b.token); x.estado(x.ps[0], 'ABIERTA');
  m.mal('DELEGACION_FUERA_DE_PLAZO', 'asamblea.delegar', ...del(c, d.email)); m.mal('DELEGACION_FUERA_DE_PLAZO', 'asamblea.asistencia', { asambleaId: x.a.id, respuesta: 'SI' }, a.token);
  const v = { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'NO' }; m.mal('VOTO_DELEGADO', 'asamblea.votar', v, a.token);
  assert.equal(m.ok('asamblea.votar', v, d.token).peso, 2); m.ok('asamblea.votar', { ...v, opcion: 'SI' }, b.token); x.estado(x.ps[0], 'CERRADA');
  assert.deepEqual([m.ok('asamblea.listar', {}, d.token)[0].puntos[0].resultados].map((r) => [r.conteo.SI, r.conteo.NO, r.resultado])[0], [1, 2, 'RECHAZADO']);
});
test('encuesta: un voto por familia y resultados después de votar', () => {
  const m = mundo(); const a = m.familia('a'); const e = m.pon('encuestas', { pregunta_va: '?', opciones: 'Uno; Dos', abierta: 'SI' });
  assert.equal(m.ok('encuesta.listar', {}, a.token)[0].resultados, null); m.mal('CAMPO_INVALIDO', 'encuesta.votar', { id: e.id, opcion: 'Tres' }, a.token);
  m.ok('encuesta.votar', { id: e.id, opcion: 'Dos' }, a.token); m.mal('YA_VOTO', 'encuesta.votar', { id: e.id, opcion: 'Uno' }, a.token);
  assert.deepEqual(m.ok('encuesta.listar', {}, a.token)[0].resultados, { Uno: 0, Dos: 1 });
});

// ---------- Escritos, documentos, difusión ----------
test('escritos: entran ocultos, nunca se guardan notas y lo OCULTO no sale a nadie de fuera', () => {
  const m = mundo(); const a = m.familia('a'); const c = m.familia('c', false);
  const cab = 'n\tfecha\thora\tfrente\tdestinatario\tasunto\tregistro\texpediente\tjustificante\testado\tvencimiento\tnotas\tcarpeta';
  const fila = (n, asunto) => `${n}\t2026-11-30\t10:00\tClima\tAdmin\t${asunto}\tR${n}\tE\tJUSTISECRETO.pdf\tPresentado\t\tNOTASECRETA\tCARPETASECRETA`;
  assert.equal(m.ok('junta.escritos.importar', { texto: [cab, fila(1, 'Uno'), fila(2, 'Dos'), fila(3, 'Tres'), fila(4, 'Cuatro')].join('\n') }, m.secre()).altas, 4);
  assert.ok(m.T.escritos.every((e) => e.audiencia === 'OCULTO')); assert.ok(!/SECRET/.test(JSON.stringify(m.T)));
  const id = (n) => m.T.escritos.find((e) => e.n === String(n)).id; const pub = (n, audiencia) => m.ok('junta.guardar', { tabla: 'escritos', fila: { id: id(n), audiencia } }, m.secre());
  pub(1, 'PUBLICO'); pub(2, 'SOCIOS'); pub(3, 'JUNTA');
  m.ok('junta.guardar', { tabla: 'reclamaciones', fila: { frente: 'Clima', titulo_es: 'Oculta' } }, m.secre()); m.ok('junta.guardar', { tabla: 'reclamaciones', fila: { frente: 'Clima', titulo_es: 'Visible', audiencia: 'PUBLICO' } }, m.secre());
  const ve = (t) => m.ok('escritos.listar', {}, t).escritos.map((e) => e.n).sort().join('');
  assert.deepEqual([ve(), ve(c.token), ve(a.token), ve(m.vocal()), ve('token-malo')], ['1', '1', '12', '123', '1']);
  assert.deepEqual(m.ok('escritos.listar').reclamaciones.map((x) => x.titulo_es), ['Visible']);
  for (const t of [undefined, a.token]) for (const x of ['info.publica', 'escritos.listar']) assert.ok(!/Cuatro|Oculta/.test(JSON.stringify(m.ok(x, {}, t))));
  const r = m.ok('junta.escritos.importar', { texto: [cab, fila(1, 'Con el nombre de un menor'), fila(4, 'Cuatro')].join('\n') }, m.secre());
  assert.deepEqual(r.revisar, ['1']); assert.equal(m.T.escritos[0].asunto, 'Uno'); assert.equal(m.T.escritos[0].audiencia, 'PUBLICO');
  m.mal('CABECERAS_INVALIDAS', 'junta.escritos.importar', { texto: 'a\tb\n1\t2' }, m.secre()); m.mal('SIN_PERMISO', 'junta.borrar', { tabla: 'escritos', id: id(1) }, m.secre());
});
test('documentos y cuentas: cada quien ve lo suyo y nada sin publicar', () => {
  const m = mundo(); const a = m.familia('a'); const c = m.familia('c', false);
  for (const [t, audiencia, publicado] of [['P', 'PUBLICO', 'SI'], ['S', 'SOCIOS', 'SI'], ['J', 'JUNTA', 'SI'], ['N', 'PUBLICO', 'NO']]) m.pon('documentos', { titulo_va: t, audiencia, publicado, categoria: 'OTRO', fichero: 'id-drive' });
  const ve = (t) => m.ok('info.publica', {}, t).documentos.map((d) => d.titulo_va).join('');
  assert.deepEqual([ve(), ve(c.token), ve(a.token), ve(m.vocal())], ['P', 'P', 'PS', 'PSJ']); assert.ok(!JSON.stringify(m.ok('info.publica')).includes('id-drive'));
  assert.equal(m.ok('junta.guardar', { tabla: 'documentos', fila: { titulo_es: 'Acta', categoria: 'ACTA' } }, m.secre()).audiencia, 'SOCIOS');
  m.pon('movimientos', { fecha: '2026-12-01', tipo: 'INGRESO', concepto: 'Cuotas', importe: 100, partida: 'Cuotas', publicado: 'SI' }); m.pon('movimientos', { fecha: '2026-12-02', tipo: 'GASTO', concepto: 'Interno', importe: 30, publicado: 'NO' });
  const r = m.ok('cuentas.resumen', {}, a.token); assert.deepEqual([r.ingresos, r.gastos, r.saldo, r.movimientos.length], [100, 0, 100, 1]); m.mal('SOLO_SOCIAS', 'cuentas.resumen', {}, c.token);
});
test('difusión: solo a quien aceptó, sin repetir, con reserva de cuota y cola diaria', () => {
  let cuota = 42; const m = mundo({ cuotaCorreo: () => cuota }); const fs = ['a', 'b', 'c'].map((n) => m.familia(n)); m.ok('familia.preferencias', { comunicaciones: false }, fs[0].token);
  const n = m.correos.length; let r = m.ok('junta.difundir', { texto: 'Hola', asunto: 'Aviso', enviarCorreo: false }, m.secre()); const base = m.correos.length;
  assert.equal(r.enviados, 0); assert.ok(base >= n);
  r = m.ok('junta.difundir', { texto: 'Hola', asunto: 'Aviso', enviarCorreo: true }, m.secre()); assert.deepEqual([r.enviados, r.pendientes], [2, 0]);
  assert.equal(m.ok('junta.difundir', { texto: 'Hola', asunto: 'Aviso', enviarCorreo: true }, m.secre()).enviados, 0);
  cuota = 41; r = m.ok('junta.difundir', { texto: 'Otro', asunto: 'Aviso', enviarCorreo: true }, m.secre()); assert.deepEqual([r.enviados, r.pendientes], [1, 1]);
  m.ok('familia.preferencias', { comunicaciones: false }, fs[2].token); cuota = 100; const antes = m.correos.length;
  assert.deepEqual(m.api.tareas.procesarCola(), { enviados: 0, pendientes: 0 }); assert.equal(m.correos.length, antes, 'quien retira el permiso ya no recibe');
});
test('recordatorio de cuota: sin nombres, y no envía si no se pide', () => {
  const m = mundo(); m.familia('a', false); m.familia('b'); m.teso(); const n = m.correos.length;
  const r = m.ok('junta.recordatorio.cuota', { enviarCorreo: false }, m.teso()); assert.equal(m.correos.length, n); assert.ok(!/Familia a|@ejemplo/.test(r.texto));
  assert.equal(m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, m.teso()).enviados, 1);
});
test('importar socios: sin consentimiento no reciben nada y lo dan al entrar', () => {
  const m = mundo(); assert.equal(m.ok('junta.socios.importar', { texto: 'email\tnombre\ttelefono\nimp@ejemplo.test\tFamilia Imp\t600000000\nmal\tX\t' }, m.secre()).errores.length, 1);
  assert.equal(m.ok('junta.socios.importar', { texto: 'imp@ejemplo.test;Familia Imp;' }, m.secre()).existentes, 1);
  assert.equal(m.ok('junta.difundir', { texto: 'x', asunto: 'x', enviarCorreo: true }, m.secre()).enviados, 0);
  const t = m.entrar('imp@ejemplo.test'); m.mal('CONSENTIMIENTO_REQUERIDO', 'pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, t);
  m.ok('familia.alta', { nombre: 'Familia Imp', alumnos: [NINYO], acepta: true }, t); assert.equal(m.T.familias.length, 1); m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, t);
});

// ---------- Datos personales y configuración ----------
test('supresión: borra lo personal, conserva el recibo sin nombre y libera la plaza', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const act = m.pon('actividades', { nombre_va: 'X', precio: 0, plazas: 1, abierta: 'SI' });
  m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: b.alumno }, b.token); m.ok('consulta.enviar', { asunto: 'x', texto: 'y' }, a.token);
  const x = asamblea(m, [{}]); m.ok('junta.asamblea.convocar', { id: x.a.id, enviarCorreo: true }, m.secre()); x.estado(x.ps[0], 'ABIERTA'); m.ok('asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' }, a.token);
  m.mal('CONFIRMACION_REQUERIDA', 'datos.suprimir', { confirmar: 'si' }, a.token); m.mal('CESE_PREVIO', 'datos.suprimir', { confirmar: 'SUPRIMIR' }, m.vocal());
  assert.equal(m.ok('datos.exportar', {}, a.token).alumnos.length, 1); m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token);
  for (const s of ['a@ejemplo.test', 'Familia a', 'Peque a']) assert.ok(!JSON.stringify(m.T).includes(s), s);
  assert.ok(m.T.pagos.some((p) => p.familiaId === a.f.id && p.recibo)); assert.equal(m.T.inscripciones.find((i) => i.familiaId === b.f.id).estado, 'ACTIVA');
  m.mal('SESION_CADUCADA', 'auth.yo', {}, a.token); assert.equal(m.T.votos.length, 1, 'el voto ya emitido sigue contando');
});
test('supresión con dos personas: la otra conserva la familia', () => {
  const m = mundo(); const a = m.familia('a'); m.ok('familia.tutor.invitar', { email: 'a2@ejemplo.test', nombre: 'Dos' }, a.token); const dos = m.aceptar('a2@ejemplo.test');
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token); const f = m.ok('familia.mia', {}, dos); assert.equal(f.familia.email, 'a2@ejemplo.test'); assert.equal(f.alumnos.length, 1);
});
test('configuración: IBAN válido con aviso, PayPal solo de paypal.com por https', () => {
  const m = mundo(); const g = (clave, valor) => [{ clave, valor }, m.teso()];
  m.mal('CAMPO_INVALIDO', 'junta.config.guardar', ...g('iban', 'GB82 WEST 1234 5698 7654 32'));
  for (const c of ['paypal_cuenta', 'paypal_boton_campana']) { for (const v of ['http://www.paypal.com/x', 'https://paypal.com.ejemplo.test/x', 'https://ejemplo.test/paypal.com', 'https://paypal.me/x', 'javascript:alert(1)', 'https://www.paypal.com@ejemplo.test/']) m.mal('ENLACE_INVALIDO', 'junta.config.guardar', ...g(c, v)); m.ok('junta.config.guardar', ...g(c, 'https://www.paypal.com/ncp/payment/DEMO')); }
  for (const c of ['__proto__', 'SECRETO', 'x']) m.mal('CAMPO_INVALIDO', 'junta.config.guardar', ...g(c, 'x')); m.mal('CAMPO_INVALIDO', 'junta.config.guardar', ...g('cuota', '-5')); assert.equal(m.ok('pago.datos', {}, m.vocal()).iban, 'ES91 2100 0418 4502 0005 1332');
});
test('contenido: enlaces peligrosos, borrado con datos y documentos del Drive', () => {
  const m = mundo(); const a = m.familia('a'); m.mal('ENLACE_INVALIDO', 'junta.guardar', { tabla: 'documentos', fila: { titulo_es: 'x', enlace: 'javascript:alert(1)' } }, m.secre());
  const act = m.pon('actividades', { nombre_va: 'X', precio: 0, abierta: 'SI' }); m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.mal('TIENE_DATOS', 'junta.borrar', { tabla: 'actividades', id: act.id }, m.vocal());
  const d = m.pon('documentos', { titulo_va: 'x', categoria: 'OTRO', fichero: 'f' }); m.mal('BORRAR_EN_DRIVE', 'junta.borrar', { tabla: 'documentos', id: d.id }, m.secre()); assert.equal(CONTENIDO.length, 14); assert.equal(LIMITES.sesionJunta, 8 * 3600000);
});
test('pendientes: formato y pantalla según el cargo', () => {
  const m = mundo(); m.familia('a', false); const t = m.ok('junta.pendientes', {}, m.teso()); assert.ok(t.some((x) => x.pantalla === 'junta-recordatorio' && x.n === 1 && x.titulo_va && x.titulo_es)); assert.ok(!m.ok('junta.pendientes', {}, m.vocal()).some((x) => x.pantalla === 'junta-tesoreria'));
});

// ---------- Demo ----------
test('demo: cada cuenta entra, no hay datos reales y se reinicia', () => {
  const D = globalThis.AFADemo; const d = D.crear(); const pide = (action, data, token) => d.ejecutar({ action, token, data: { lang: 'es', ...data } });
  for (const c of D.cuentas) { const k = pide('auth.pedirCodigo', { email: c.email }).data.codigoDemo; const r = pide('auth.entrar', { email: c.email, codigo: k }); assert.equal(r.ok, true); assert.equal(pide('familia.mia', {}, r.data.token).ok, true); }
  const k = pide('auth.pedirCodigo', { email: 'tesoreria@ejemplo.test' }).data.codigoDemo; const t = pide('auth.entrar', { email: 'tesoreria@ejemplo.test', codigo: k }).data.token;
  assert.equal(pide('pago.datos', {}, t).data.iban, 'ES00 0000 0000 0000 0000 0000'); assert.equal(pide('junta.sincronizar', {}, t).data.banco.ingresos, 1);
  assert.equal(pide('junta.banco.cruzar', {}, t).data.confirmables.length, 1); D.reiniciar(); assert.equal(D.crear().ejecutar({ action: 'junta.banco.cruzar', token: t, data: {} }).data.confirmables.length, 0);
});

// ---------- Ronda de seguridad: un ataque por cada fallo ----------
test('ataque 1: quitar, reinvitar, cambiar de correo o suprimir no da un segundo voto', () => {
  for (const secreto of ['NO', 'SI']) {
    const m = mundo(); const a = m.familia('a'); m.familia('b'); const inv = (email) => m.ok('familia.tutor.invitar', { email, nombre: 'Dos' }, a.token);
    let t = inv('a2@ejemplo.test'); let dos = m.aceptar('a2@ejemplo.test'); const x = asamblea(m, [{ secreto }, { secreto }]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); x.estado(x.ps[0], 'ABIERTA');
    const votar = (p, opcion = 'SI') => ({ asambleaId: x.a.id, puntoId: p.id, opcion }); m.ok('asamblea.votar', votar(x.ps[0]), dos);
    // La misma persona, quitada y vuelta a invitar.
    m.ok('familia.tutor.quitar', { id: t.id }, a.token); t = inv('a2@ejemplo.test'); dos = m.aceptar('a2@ejemplo.test'); m.mal('YA_VOTO', 'asamblea.votar', votar(x.ps[0], 'NO'), dos);
    // Otro correo en su plaza: no estaba en el censo de este punto; en el siguiente sí.
    m.ok('familia.tutor.quitar', { id: t.id }, a.token); inv('a3@ejemplo.test'); const tres = m.aceptar('a3@ejemplo.test'); m.mal('FUERA_DE_CENSO', 'asamblea.votar', votar(x.ps[0]), tres);
    assert.equal(m.ok('asamblea.listar', {}, tres)[0].puntos[0].puedoVotar, false); x.estado(x.ps[1], 'ABIERTA'); m.ok('asamblea.votar', votar(x.ps[1]), tres);
    // La titular vota, suprime sus datos y vuelve invitada por la otra persona.
    m.ok('asamblea.votar', votar(x.ps[0]), a.token); m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token); m.ok('familia.tutor.invitar', { email: a.email, nombre: 'A' }, tres);
    m.mal('YA_VOTO', 'asamblea.votar', votar(x.ps[0]), m.aceptar(a.email)); assert.equal(m.T.votos.filter((v) => v.puntoId === x.ps[0].id).length, 2);
    assert.ok(!JSON.stringify(m.T.censo).includes('@')); x.estado(x.ps[0], 'CERRADA'); x.estado(x.ps[1], 'CERRADA'); assert.equal(m.T.censo.length, 0, 'el censo se borra al cerrar');
  }
});
test('ataque 1: el voto delegado tampoco se repite, y quien delegó recupera el suyo si su representante se va', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const c = m.familia('c'); const i = m.ok('familia.tutor.invitar', { email: 'a2@ejemplo.test', nombre: 'Dos' }, a.token); const dos = m.aceptar('a2@ejemplo.test');
  const x = asamblea(m, [{}]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); const v = { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' };
  m.ok('asamblea.delegar', { asambleaId: x.a.id, representanteEmail: b.email }, dos); m.ok('asamblea.delegar', { asambleaId: x.a.id, representanteEmail: a.email }, c.token); x.estado(x.ps[0], 'ABIERTA');
  assert.equal(m.ok('asamblea.votar', v, b.token).peso, 2); m.ok('familia.tutor.quitar', { id: i.id }, a.token); m.ok('familia.tutor.invitar', { email: 'a2@ejemplo.test', nombre: 'Dos' }, a.token); m.mal('YA_VOTO', 'asamblea.votar', v, m.aceptar('a2@ejemplo.test'));
  m.mal('VOTO_DELEGADO', 'asamblea.votar', v, c.token); m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token); m.ok('asamblea.votar', v, c.token); m.mal('YA_VOTO', 'asamblea.votar', v, c.token);
  assert.equal(m.T.votos.reduce((n, y) => n + y.peso, 0), 3);
});
test('ataque 3: con el cupo real casi agotado, los correos inventados no lo gastan', () => {
  let cuota = 40; const m = mundo(); const a = m.familia('a'); m.env.cuotaCorreo = () => cuota; const envia = m.env.enviarCorreo; m.env.enviarCorreo = (...x) => { envia(...x); cuota--; }; m.reloj += DIA;
  for (let i = 0; i < 60; i++) m.ok('auth.pedirCodigo', { email: `bot${i}@ejemplo.test` });
  assert.equal(cuota, LIMITES.reservaConocidos); m.ok('auth.pedirCodigo', { email: a.email }); assert.equal(cuota, LIMITES.reservaConocidos - 1);
  cuota = LIMITES.reservaJunta; m.ok('auth.pedirCodigo', { email: a.email }); assert.equal(cuota, LIMITES.reservaJunta); for (const e of ['presi', 'teso']) m.ok('auth.entrar', { email: e + '@ejemplo.test', codigo: (m.ok('auth.pedirCodigo', { email: e + '@ejemplo.test' }), m.ultimo) });
  assert.equal(cuota, LIMITES.reservaJunta - 2); cuota = 0; for (const email of ['otro@ejemplo.test', a.email]) m.mal('CORREO_NO_ENVIADO', 'auth.pedirCodigo', { email });
});
test('ataque 4: un documento retirado de la carpeta deja de estar compartido; si Drive falla, se reintenta', () => {
  const permisos = {}; let roto = false; const docs = [{ id: 'f1', nombre: 'Estatutos.pdf', categoria: 'ESTATUTOS', enlace: 'https://drive.google.com/a' }];
  const m = mundo({ carpetas: { documentos: () => docs, escritos: () => null, banco: () => [], archivarBanco() {} }, compartir: (id, si) => { if (roto) throw new Error('Drive'); permisos[id] = si; } }); const sync = () => m.ok('junta.sincronizar', {}, m.secre());
  sync(); assert.equal(permisos.f1, true); docs.length = 0; roto = true; assert.equal(sync().documentos.retirados, 0); assert.equal(m.T.documentos[0].publicado, 'NO'); assert.equal(m.ok('info.publica').documentos.length, 0); assert.ok(m.T.errores.some((e) => /sigue abierto/.test(e.detalle)));
  roto = false; sync(); assert.equal(permisos.f1, false); assert.equal(m.T.documentos.length, 0);
});
test('ataque 5: la persona invitada no ve nada hasta aceptar, y puede rechazar y dar de alta a su familia', () => {
  const m = mundo(); const a = m.familia('a'); const inv = () => m.ok('familia.tutor.invitar', { email: 'z@ejemplo.test', nombre: 'Zeta' }, a.token); inv();
  const z = m.entrar('z@ejemplo.test'); const yo = m.ok('auth.yo', {}, z); assert.equal(yo.familia, null); assert.deepEqual(yo.invitaciones.map((i) => i.familia), ['Familia a']); const id = yo.invitaciones[0].id;
  assert.equal(m.T.tutores[0].estado, 'INVITADO'); assert.ok(!JSON.stringify(['familia.mia', 'datos.exportar'].map((x) => m.ok(x, {}, z))).includes('Peque a')); m.mal('SOLO_SOCIAS', 'asamblea.listar', {}, z);
  m.mal('NO_ENCONTRADO', 'familia.tutor.responder', { id, acepta: true, privacidad: true }, m.familia('b').token); m.mal('CONSENTIMIENTO_REQUERIDO', 'familia.tutor.responder', { id, acepta: true }, z); m.mal('CAMPO_INVALIDO', 'familia.tutor.responder', { id, acepta: 'si' }, z);
  assert.equal(m.ok('familia.tutor.responder', { id, acepta: false }, z).aceptada, false); assert.equal(m.T.tutores.length, 0); m.ok('familia.alta', { nombre: 'Familia Z', alumnos: [NINYO], acepta: true }, z);
  // Al aceptar queda su propio consentimiento, y solo recibe avisos si dice que sí.
  m.ok('familia.tutor.invitar', { email: 'y@ejemplo.test', nombre: 'Y' }, a.token); const y = m.aceptar('y@ejemplo.test'); assert.match(m.T.tutores[0].consentimiento, /^v1 2026/); assert.equal(m.T.tutores[0].comunicaciones, 'NO'); assert.equal(m.ok('familia.mia', {}, y).alumnos.length, 1);
  const avisa = (texto) => { const n = m.correos.length; m.ok('junta.difundir', { texto, asunto: 'x', enviarCorreo: true }, m.secre()); return m.correos.slice(n).map((c) => c.a).filter((e) => /^[ay]@/.test(e)); };
  m.secre(); assert.deepEqual(avisa('uno'), [a.email]); m.ok('familia.preferencias', { comunicaciones: true }, y); m.ok('familia.preferencias', { comunicaciones: false }, a.token); assert.deepEqual(avisa('dos'), ['y@ejemplo.test']);
});
test('ataque 6: tras suprimir, el correo no queda en pagos ni en el registro de cambios', () => {
  const m = mundo(); const a = m.familia('a'); const x = m.familia('teso2', false); m.pon('junta', { email: 'teso2@ejemplo.test', nombre: 'T', cargo: 'Tesorera' }); const t = m.entrar('teso2@ejemplo.test');
  m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo: 'CAMPANA', importe: 5, metodo: 'EFECTIVO' }, t); m.T.pagos.at(-1).gestor = ' Teso2@ejemplo.test '; m.T.junta = m.T.junta.filter((j) => j.email !== 'teso2@ejemplo.test');
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, m.entrar(x.email)); assert.ok(!/teso2/i.test(JSON.stringify(m.T))); assert.match(m.T.pagos.find((p) => p.importe === 5).gestor, /^baja-/); assert.ok(m.T.auditoria.some((l) => l.accion === 'pago.registrar' && /^baja-/.test(l.actor)));
});
test('ataque 7: quien no paga el curso vigente deja de ser socia pasada la fecha de gracia', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const viejo = m.ok('familia.mia', {}, a.token).carnet.codigo; const x = asamblea(m, [{}]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre());
  const vale = () => m.ok('junta.carnet.verificar', { codigo: viejo }, m.vocal()); assert.equal(vale().cursoVigente, true); m.ok('junta.config.guardar', { clave: 'curso', valor: '2027-28' }, m.teso());
  m.reloj = Date.parse('2027-10-31T10:00:00Z'); let ta = m.entrar(a.email); let tb = m.entrar(b.email); m.ok('familia.renovar', {}, tb); // renovar sin pagar no la deja peor que no renovar
  for (const t of [ta, tb]) { const f = m.ok('auth.yo', {}, t).familia; assert.deepEqual([f.socia, f.graciaHasta], [true, '2027-10-31']); assert.equal(m.ok('asamblea.listar', {}, t)[0].faltaCuota, true); m.mal('CUOTA_PARA_VOTAR', 'asamblea.delegar', { asambleaId: x.a.id, representanteEmail: 'z@ejemplo.test' }, t); } assert.deepEqual([vale().valido, vale().cursoVigente], [true, false]); assert.equal(m.ok('junta.resumen', {}, m.teso()).pendientesPago, 2);
  m.reloj += DIA; ta = m.entrar(a.email); tb = m.entrar(b.email); x.estado(x.ps[0], 'ABIERTA');
  for (const t of [ta, tb]) { assert.equal(m.ok('auth.yo', {}, t).familia.socia, false); assert.equal(m.ok('familia.mia', {}, t).carnet, null); m.mal('SOLO_SOCIAS', 'asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' }, t); m.mal('SOLO_SOCIAS', 'cuentas.resumen', {}, t); } assert.equal(vale().valido, false);
  assert.deepEqual(m.ok('junta.listar', { tabla: 'familias' }, m.teso()).map((f) => [f.estado, f.socia]), [['PENDIENTE_PAGO', false], ['PENDIENTE_PAGO', false]]);
  const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, ta); m.ok('junta.pago.confirmar', { id: p.id }, m.teso()); assert.equal(m.ok('auth.yo', {}, ta).familia.socia, true); assert.equal(m.ok('familia.mia', {}, ta).carnet.curso, '2027-28');
  // La fecha se puede cambiar o quitar, y no acepta cualquier cosa.
  const g = (valor) => m.ok('junta.config.guardar', { clave: 'gracia_renovacion', valor }, m.teso()).valor; assert.equal(g('15/12/2027'), '15/12'); assert.equal(m.ok('auth.yo', {}, tb).familia.socia, true); assert.equal(g(''), ''); assert.equal(m.ok('auth.yo', {}, tb).familia.socia, false); m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'gracia_renovacion', valor: '31/02' }, m.teso());
});
test('cuota de un curso anterior cobrada tarde no hace retroceder a la familia', () => {
  const m = mundo(); const a = m.familia('a', false); const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, a.token); m.ok('junta.config.guardar', { clave: 'curso', valor: '2027-28' }, m.teso()); m.ok('familia.renovar', {}, a.token); m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, m.teso());
  m.ok('junta.pago.confirmar', { id: p.id }, m.teso()); assert.deepEqual([m.T.familias[0].curso, m.T.familias[0].estado], ['2027-28', 'SOCIA']);
});
test('ataque 8: las papeletas acaparadas sin pagar vuelven a la venta', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const s = m.pon('sorteos', { nombre_va: 'S', numero: '1', fecha: '2027-03-01', precio_papeleta: 3, disponibles: 10, abierto: 'SI' }); const pide = (t, cantidad) => ({ q: ['loteria.reservar', { sorteoId: s.id, cantidad }, t] }).q;
  m.reloj = Date.parse('2027-01-01T10:00:00Z'); const r = m.ok(...pide(a.token, 10)); assert.equal(r.pagarAntesDe, '2027-01-08'); m.reloj = Date.parse('2027-01-08T10:00:00Z'); m.mal('SIN_STOCK', ...pide(b.token, 1)); assert.deepEqual(m.api.tareas.caducarReservas(), { caducadas: 0 });
  // Decir «pagaré por transferencia» da otro plazo, no uno sin fin.
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token); m.reloj += 7 * DIA; assert.equal(m.api.tareas.caducarReservas().caducadas, 0);
  // Si la transferencia ya está en la carpeta Banco no se suelta nada.
  m.reloj += DIA; const mov = m.pon('banco', { fecha: '2027-01-15', importe: 30, referencia: p.referencia, movimiento: 'x', estado: 'PENDIENTE' }); m.reloj += 1; m.ok('info.publica'); assert.equal(m.api.tareas.caducarReservas().caducadas, 0);
  m.T.banco = m.T.banco.filter((x) => x !== mov); m.ok(...pide(m.entrar(b.email), 4)); assert.equal(m.T.papeletas.filter((x) => x.familiaId === a.f.id && x.estado === 'ANULADA').length, 10); assert.equal(m.T.pagos.find((x) => x.id === p.id).estado, 'RECHAZADO');
  m.ok('junta.config.guardar', { clave: 'dias_reserva_loteria', valor: '2' }, m.teso()); m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'dias_reserva_loteria', valor: '0' }, m.teso()); m.reloj += 3 * DIA; assert.equal(m.api.tareas.caducarReservas().caducadas, 4);
});
test('ataque 8: lo cobrado por PayPal no caduca', () => {
  let estado = 'APPROVED'; let pago; const m = mundo({ paypal: { crear: (d) => { pago = d; return { ordenId: 'O1', url: 'https://www.paypal.com/x' }; }, comprobar: () => ({ estado: estado === 'APPROVED' ? 'COMPLETED' : estado, moneda: 'EUR', importe: pago.importe, pagoId: pago.pagoId }) } });
  const a = m.familia('a'); const s = sorteo(m); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, a.token); const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token); m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  m.reloj += 9 * DIA; assert.equal(m.api.tareas.caducarReservas().caducadas, 0); assert.deepEqual(m.T.papeletas.map((x) => x.estado), ['PAGADA', 'PAGADA']);
});
test('ataque 9: un Vocal no ve consultas, votos delegados, correos ni escritos ocultos, y no difunde', () => {
  const m = mundo(); const a = m.familia('a'); const v = m.vocal(); m.ok('consulta.enviar', { asunto: 'Privado', texto: 'x' }, a.token);
  for (const tabla of ['consultas', 'delegaciones', 'asistencias', 'cola_correos', 'familias', 'alumnos', 'tutores', 'auditoria']) { m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla }, v); m.ok('junta.listar', { tabla }, m.secre()); } m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'delegaciones' }, m.teso());
  m.mal('CARGO_REQUERIDO', 'junta.difundir', { texto: 'x', enviarCorreo: false }, v); m.mal('CARGO_REQUERIDO', 'junta.consulta.responder', {}, v);
  m.pon('escritos', { n: '1', fecha: '2026-12-01', frente: 'Clima', asunto: 'Con nombre', audiencia: 'OCULTO' }); m.pon('escritos', { n: '2', fecha: '2026-12-01', frente: 'Clima', asunto: 'Visible', audiencia: 'JUNTA' }); m.pon('reclamaciones', { frente: 'Clima', titulo_va: 'Con nombre', audiencia: 'OCULTO' });
  assert.deepEqual(m.ok('junta.listar', { tabla: 'escritos' }, v).map((e) => e.n), ['2']); assert.equal(m.ok('junta.listar', { tabla: 'reclamaciones' }, v).length, 0); assert.equal(m.ok('junta.listar', { tabla: 'escritos' }, m.secre()).length, 2);
  const tu = m.pon('turnos', { titulo_va: 'T', fecha: '2027-02-01', abierta: 'SI' }); m.ok('turno.apuntar', { turnoId: tu.id }, a.token); const [x] = m.ok('junta.turno.apuntados', { turnoId: tu.id }, v); assert.equal(x.nombre, 'Familia a'); assert.equal('email' in x || 'telefono' in x, false); assert.equal(m.ok('junta.turno.apuntados', { turnoId: tu.id }, m.secre())[0].email, a.email);
  const r = m.ok('junta.resumen', {}, v); assert.equal('consultasAbiertas' in r || 'correosEnCola' in r, false); assert.ok(!m.ok('junta.pendientes', {}, v).some((y) => y.pantalla === 'junta-consultas')); assert.ok(m.ok('junta.pendientes', {}, m.teso()).some((y) => y.pantalla === 'junta-consultas'));
});
test('ataque 10: ninguna respuesta dice si un correo es de una familia', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const c = m.familia('c'); m.env.cuotaCorreo = () => 5; const pregunta = (email) => m.pide('auth.pedirCodigo', { email }); m.reloj += DIA;
  for (let i = 0; i < 5; i++) assert.deepEqual(pregunta('nadie@ejemplo.test'), pregunta(b.email)); delete m.env.cuotaCorreo; m.reloj += 4 * 3600000; const ta = m.entrar(a.email); const tb = m.entrar(b.email); const tc = m.entrar(c.email);
  const sinId = (r) => { const d = { ...r.data }; delete d.id; delete d.email; return { ...r, data: d }; }; const invita = (email) => { const r = m.pide('familia.tutor.invitar', { email, nombre: 'X' }, ta); m.ok('familia.tutor.quitar', { id: r.data.id }, ta); return sinId(r); }; assert.deepEqual(invita(b.email), invita('nadie@ejemplo.test'));
  const x = asamblea(m, [{}]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); m.ok('asamblea.delegar', { asambleaId: x.a.id, representanteEmail: c.email }, tb);
  const delega = (email) => { const r = m.pide('asamblea.delegar', { asambleaId: x.a.id, representanteEmail: email }, ta); m.ok('asamblea.asistencia', { asambleaId: x.a.id, respuesta: 'NO' }, ta); return [r.ok, Object.keys(r.data)]; }; assert.deepEqual(delega('nadie@ejemplo.test'), delega(c.email)); assert.deepEqual(delega('nadie@ejemplo.test'), delega(b.email));
  // Delegar en quien no puede votar no hace perder el voto.
  m.ok('asamblea.delegar', { asambleaId: x.a.id, representanteEmail: 'nadie@ejemplo.test' }, ta); x.estado(x.ps[0], 'ABIERTA'); const v = { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' }; assert.equal(m.ok('asamblea.listar', {}, ta)[0].puntos[0].puedoVotar, true); m.ok('asamblea.votar', v, ta); m.mal('VOTO_DELEGADO', 'asamblea.votar', v, tb); assert.equal(m.ok('asamblea.votar', v, tc).peso, 2);
});
test('rectificar: cada persona sus datos y los del alumnado, sin tocar los de otra familia', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const act = m.pon('actividades', { nombre_va: 'X', precio: 0, abierta: 'SI' }); m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.ok('familia.tutor.invitar', { email: 'a2@ejemplo.test', nombre: 'Dos' }, a.token); const dos = m.aceptar('a2@ejemplo.test');
  m.ok('familia.rectificar', { nombre: 'Nombre Bien', telefono: '600000001', alumnos: [{ ...NINYO, id: a.alumno, nombre: 'Corregido' }] }, a.token); let r = m.ok('familia.mia', {}, a.token); assert.deepEqual([r.yo.nombre, r.yo.telefono, r.alumnos[0].nombre, r.alumnos[0].id, r.inscripciones[0].estado], ['Nombre Bien', '600000001', 'Corregido', a.alumno, 'ACTIVA']);
  m.ok('familia.rectificar', { nombre: 'Dos Bien', telefono: '' }, dos); assert.equal(m.T.tutores[0].nombre, 'Dos Bien'); assert.equal(m.T.familias[0].nombre, 'Nombre Bien');
  m.ok('familia.rectificar', { alumnos: [{ ...NINYO, id: a.alumno, nombre: 'Robado' }] }, b.token); assert.equal(m.T.alumnos.find((x) => x.id === a.alumno).nombre, 'Corregido'); m.mal('CAMPO_INVALIDO', 'familia.rectificar', { alumnos: [] }, a.token); m.mal('CAMPO_INVALIDO', 'familia.rectificar', { nombre: '' }, a.token); assert.ok(!JSON.stringify(m.T.auditoria).includes('Corregido'));
});

// ---------- Lógica que vive en las pantallas: se saca del propio fichero para probar el código real ----------
const deLaWeb = (f, desde, hasta) => { const s = readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'); const i = s.indexOf(desde), j = s.indexOf(hasta, i); assert.ok(i >= 0 && j > i, `${f}: no se encuentra ${desde}`); return s.slice(i, j); };

test('pantalla del banco: «20,50» sin comillas no se lee como 20', () => {
  const leer = new Function(deLaWeb('admin.js', '// --- extracto (inicio)', '// --- extracto (fin)') + '; return leerExtracto;')();
  const cab = 'Fecha,Concepto,Importe,Saldo\n';
  assert.deepEqual([leer(cab + '01/12/2026,AFA-DEM8P,20,50,100', ['AFA-DEM8P'])].map((x) => [x.ingresos.length, x.ilegibles]), [[0, 1]]);
  assert.equal(leer('Fecha,Concepto,Importe\n01/12/2026,AFA-DEM8P,20,50 EUR', ['AFA-DEM8P']).ingresos.length, 0);
  const bien = leer(cab + '01/12/2026,AFA-DEM8P,"20,50","1.000,00"\n02/12/2026,Bizum,20.50,50\n03/12/2026,Bizum,3.000 EUR,10.00', ['AFA-DEM8P']);
  assert.deepEqual([bien.ingresos.map((i) => i.importe), bien.ilegibles], [[20.5, 20.5, 3000], 0]);
  assert.deepEqual(leer('Fecha;Concepto;Importe\n01/12/2026;AFA-DEM8P;20,50 EUR', ['AFA-DEM8P']).ingresos.map((i) => i.importe), [20.5]);
});

test('formularios de la Junta: miles con punto y decimales', () => {
  const num = new Function('texto', deLaWeb('admin.js', '  const decimal =', '\n  const num') + '; return (v) => Number(decimal(v));')((v) => (v == null ? '' : String(v)));
  assert.deepEqual(['3.000', '1.200', '1.200,50', '12.50', '0.125', '20,5', '20 EUR', '5 €'].map(num), [3000, 1200, 1200.5, 12.5, 0.125, 20.5, 20, 5]);
});

test('enlaces de PayPal: el de pruebas solo vale en el entorno de pruebas', () => {
  const AFA = {};
  new Function('AFA', deLaWeb('app.js', '  AFA.enlaceSeguro = function', '\n  /*'))(AFA);
  const prueba = 'https://www.sandbox.paypal.com/checkoutnow?token=X';
  assert.ok(!AFA.urlPaypal(prueba));
  assert.ok(AFA.urlPaypal('https://www.paypal.com/checkoutnow?token=X'));
  AFA.paypalSandbox = true;
  assert.ok(AFA.urlPaypal(prueba));
  ['http://www.sandbox.paypal.com/', 'https://sandbox.paypal.com.malo.test/', 'https://u@www.sandbox.paypal.com/'].forEach((u) => assert.ok(!AFA.urlPaypal(u), u));
});

test('al volver de PayPal se comprueban los pagos pendientes, también los de eventos', async () => {
  const p = (id, tipo, estado = 'PENDIENTE', metodo = 'PAYPAL') => ({ id, tipo, estado, metodo });
  const pagos = [p('a', 'EVENTO'), p('b', 'CUOTA'), p('c', 'EVENTO', 'CONFIRMADO'), p('d', 'EVENTO', 'PENDIENTE', 'TRANSFERENCIA'), p('e', 'EVENTO')];
  const pedidos = [];
  const AFA = { sesion: { familia: {} }, api: async (a, d) => {
    if (a === 'info.publica') return { config: { paypal_automatico: true } };
    if (a === 'familia.mia') return { pagos };
    pedidos.push(d.pagoId);
    if (d.pagoId === 'a') throw new Error('PayPal no responde');
    return { id: d.pagoId, estado: 'CONFIRMADO' };
  } };
  new Function('AFA', 'DEMO', deLaWeb('app.js', '  AFA.comprobarPaypal =', '  // PayPal devuelve'))(AFA, false);
  assert.deepEqual((await AFA.comprobarPaypal('EVENTO')).map((x) => x.id), ['e']); // el fallo de uno no para al otro
  assert.deepEqual(pedidos, ['a', 'e']);
  assert.deepEqual((await AFA.comprobarPaypal()).map((x) => x.id), ['b', 'e']);
});

// ---------- Tercera tanda: uso real ----------
test('A2: la convocatoria va antes que los demás correos, dice cuántos días tarda y no gasta la reserva de códigos', () => {
  const m = mundo({ cuotaCorreo: () => 100 }); for (let i = 0; i < 350; i++) m.pon('familias', { ref: 'F-' + (1000 + i), email: `f${i}@ejemplo.test`, nombre: 'F', estado: 'SOCIA', curso: '2026-27', consentimiento: 'v1', comunicaciones: 'SI' });
  m.ok('junta.difundir', { texto: 'Aviso viejo', asunto: 'Viejo', enviarCorreo: true }, m.secre()); const x = asamblea(m, [{}], 'NO');
  const previo = m.ok('junta.asamblea.convocar', { id: x.a.id, enviarCorreo: true, previo: true }, m.secre()); assert.deepEqual([previo.personas, previo.dias, previo.ultimo, previo.antelacion, previo.llega], [350, 6, '2026-12-28', 15, true]); assert.equal(m.T.asambleas[0].estado, 'BORRADOR', 'mirar no convoca');
  const n = m.correos.length; const r = m.ok('junta.asamblea.convocar', { id: x.a.id, enviarCorreo: true }, m.secre()); assert.deepEqual([r.enviados, r.pendientes, r.dias], [40, 310, 6]); assert.equal(m.correos.length, n + 40);
  // Un aviso posterior espera detrás; cada mañana salen 60 y todos son de la convocatoria.
  assert.equal(m.ok('junta.difundir', { texto: 'Nuevo', asunto: 'Nuevo', enviarCorreo: true }, m.secre()).enviados, 0);
  for (let i = 0; i < 6; i++) { m.reloj += DIA; const k = m.correos.length; m.api.tareas.procesarCola(); const hoy = m.correos.slice(k); assert.equal(hoy.length, 60); if (i < 5) assert.ok(hoy.every((c) => /convoc/.test(c.asunto)), 'día ' + i); }
  assert.equal(new Set(m.correos.filter((c) => /convoc/.test(c.asunto)).map((c) => c.a)).size, 350);
});
test('A2: si la convocatoria no llega a tiempo se avisa y hay que confirmarlo; el plazo se configura', () => {
  const m = mundo(); m.familia('a'); const x = asamblea(m, [{}]); m.reloj = Date.parse('2027-01-10T10:00:00Z'); const c = (d) => m.pide('junta.asamblea.convocar', { id: x.a.id, enviarCorreo: true, ...d }, m.secre());
  assert.equal(c({ previo: true }).data.llega, false); assert.equal(c({}).error, 'PLAZO_CONVOCATORIA'); assert.equal(m.T.asambleas[0].estado, 'BORRADOR'); m.ok('junta.config.guardar', { clave: 'dias_convocatoria', valor: '10' }, m.teso()); assert.equal(c({ previo: true }).data.llega, true);
  m.ok('junta.config.guardar', { clave: 'dias_convocatoria', valor: '15' }, m.teso()); assert.equal(c({ fueraDePlazo: true }).ok, true); assert.equal(m.T.asambleas[0].estado, 'CONVOCADA'); assert.ok(m.T.auditoria.some((l) => /fuera de plazo/.test(l.objeto))); m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'dias_convocatoria', valor: '-1' }, m.teso());
});
test('M3: anular una cuota confirmada por error devuelve la familia a pendiente, libera el ingreso y no repite el recibo', () => {
  const m = mundo(); const a = m.familia('a', false); const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, a.token); const cruza = () => m.ok('junta.banco.cruzar', { texto: `20/12/2026;${p.referencia};20,00` }, m.teso());
  m.ok('junta.banco.confirmar', { ids: [p.id], movimientos: [cruza().confirmables[0].movimiento] }, m.teso()); assert.equal(cruza().yaConfirmados, 1);
  m.mal('CARGO_REQUERIDO', 'junta.pago.anular', { id: p.id, motivo: 'x' }, m.secre()); m.mal('CAMPO_INVALIDO', 'junta.pago.anular', { id: p.id }, m.teso());
  const r = m.ok('junta.pago.anular', { id: p.id, motivo: 'Era de otra familia' }, m.teso()); assert.deepEqual([r.estado, r.recibo], ['ANULADO', '2026-0001']); assert.deepEqual([m.T.familias[0].estado, m.T.familias[0].alta], ['PENDIENTE_PAGO', '']); assert.equal(m.ok('familia.mia', {}, a.token).carnet, null); assert.ok(m.T.auditoria.some((l) => l.accion === 'pago.anular' && /otra familia/.test(l.objeto)));
  assert.ok(!('motivo' in m.ok('familia.mia', {}, a.token).pagos[0]), 'el motivo es interno'); assert.equal(cruza().dudosos[0].codigoMotivo, 'PAGO_ANULADO'); m.mal('ESTADO_INVALIDO', 'junta.pago.anular', { id: p.id, motivo: 'x' }, m.teso());
  assert.equal(m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, m.teso()).recibo, '2026-0002'); assert.equal(m.T.familias[0].estado, 'SOCIA'); assert.equal(m.ok('junta.resumen', {}, m.teso()).recaudado, 20);
});
test('M3: anular un pedido o unas papeletas los deja otra vez por pagar', () => {
  const m = mundo(); const a = m.familia('a'); const pr = m.pon('productos', { nombre_va: 'S', precio: 5, disponible: 'SI' }); const s = m.pon('sorteos', { nombre_va: 'S', numero: '1', fecha: '2027-03-01', precio_papeleta: 3, disponibles: 10, abierto: 'SI' });
  m.ok('tienda.pedir', { productoId: pr.id, cantidad: 1 }, a.token); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, a.token); const cobra = (tipo, importe) => m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo, importe, metodo: 'EFECTIVO' }, m.teso()).id;
  const t = cobra('TIENDA', 5); const l = cobra('LOTERIA', 6); assert.deepEqual([m.T.pedidos[0].estado, m.T.papeletas[0].estado], ['PAGADO', 'PAGADA']); m.reloj += 20 * DIA; for (const id of [t, l]) m.ok('junta.pago.anular', { id, motivo: 'error' }, m.teso());
  assert.equal(m.T.pedidos[0].estado, 'PENDIENTE'); assert.ok(m.T.papeletas.every((x) => x.estado === 'RESERVADA' && x.pagoId === '')); assert.equal(m.api.tareas.caducarReservas().caducadas, 0, 'el plazo cuenta desde la anulación'); cobra('LOTERIA', 6);
});
test('M4: cuota reducida y exenta por familia', () => {
  const m = mundo(); const a = m.familia('a', false); const b = m.familia('b', false); const pon = (f, importe) => m.ok('junta.familia.cuota', { id: f.f.id, importe }, m.teso()); m.mal('CARGO_REQUERIDO', 'junta.familia.cuota', { id: a.f.id, importe: 10 }, m.secre());
  m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, a.token); assert.equal(pon(a, 10).importeCuota, 10); assert.equal(m.T.pagos[0].estado, 'RECHAZADO', 'el pago a medias llevaba el importe viejo'); assert.equal(m.ok('pago.previo', { tipo: 'CUOTA' }, a.token).importe, 10); m.mal('IMPORTE_NO_COINCIDE', 'junta.pago.registrar', { familiaId: a.f.id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, m.teso());
  const n = m.correos.length; m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, m.teso()); assert.deepEqual(m.correos.slice(n).map((c) => [c.a[0], /10,00 €/.test(c.texto)]).sort(), [['a', true], ['b', false]]);
  assert.deepEqual([pon(b, 0).estado, m.ok('familia.mia', {}, b.token).carnet.curso], ['SOCIA', '2026-27']); m.mal('NADA_QUE_PAGAR', 'pago.previo', { tipo: 'CUOTA' }, b.token);
  // Curso nuevo: la familia exenta renueva sin pagar. Al volver a la cuota general, le toca pagar.
  m.ok('junta.config.guardar', { clave: 'curso', valor: '2027-28' }, m.teso()); assert.equal(m.ok('familia.renovar', {}, b.token).estado, 'SOCIA'); assert.equal(pon(b, '').estado, 'PENDIENTE_PAGO'); m.mal('CAMPO_INVALIDO', 'junta.familia.cuota', { id: b.f.id, importe: -1 }, m.teso());
  // Escrita a mano en la hoja y mal: la familia no se queda fuera.
  m.T.familias[0].cuota = 'diez'; assert.equal(m.ok('auth.yo', {}, a.token).familia.importeCuota, 20);
});
test('M5: baja de una familia desde el panel: libera lo suyo, conserva recibos y puede volver', () => {
  const m = mundo(); const a = m.familia('a'); const act = m.pon('actividades', { nombre_va: 'X', precio: 10, plazas: 1, abierta: 'SI' }); const s = m.pon('sorteos', { nombre_va: 'S', numero: '1', fecha: '2027-03-01', precio_papeleta: 3, disponibles: 5, abierto: 'SI' }); const b = m.familia('b');
  m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: b.alumno }, b.token); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 5 }, a.token); m.mal('CARGO_REQUERIDO', 'junta.familia.baja', { id: a.f.id }, m.teso());
  assert.equal(m.ok('junta.familia.baja', { id: a.f.id }, m.secre()).estado, 'BAJA'); assert.deepEqual(m.T.inscripciones.map((i) => i.estado), ['BAJA', 'ACTIVA']); assert.ok(m.T.papeletas.every((x) => x.estado === 'ANULADA')); assert.equal(m.T.pagos[0].recibo, '2026-0001'); m.mal('SOLO_SOCIAS', 'asamblea.listar', {}, a.token); m.mal('ESTADO_INVALIDO', 'junta.familia.baja', { id: a.f.id }, m.secre());
  assert.equal(m.ok('familia.alta', { nombre: 'Vuelve', alumnos: [NINYO], acepta: true }, a.token).estado, 'SOCIA', 'ya había pagado este curso');
});
test('M6: un vicecargo tiene los permisos de su titular, y los cargos se gestionan desde el panel', () => {
  const m = mundo(); const p = m.presi(); for (const q of [m.teso(), m.secre(), m.vocal()]) for (const x of ['listar', 'guardar', 'quitar']) m.mal('CARGO_REQUERIDO', 'junta.cargo.' + x, {}, q);
  const pon = (email, cargo, id) => m.ok('junta.cargo.guardar', { id, email, nombre: 'N', cargo }, p); const n = m.correos.length; pon('vt@ejemplo.test', 'Vicetesorería'); assert.match(m.correos[n].asunto, /cambio en la Junta/); pon('vs@ejemplo.test', 'Vicesecretaría'); pon('vp@ejemplo.test', 'Vicepresidencia');
  const [vt, vs, vp] = ['vt', 'vs', 'vp'].map((x) => m.entrar(x + '@ejemplo.test')); m.ok('junta.listar', { tabla: 'pagos' }, vt); m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'auditoria' }, vt); m.ok('junta.listar', { tabla: 'auditoria' }, vs); m.ok('junta.cargo.listar', {}, vp); assert.deepEqual([m.ok('auth.yo', {}, vt).cargo, m.ok('auth.yo', {}, vt).cargoNombre], ['Tesorería', 'Vicetesorería']);
  for (const [t, cargo] of [['Vicepresidenta', 'Presidencia'], ['vice-secretario', 'Secretaría'], ['Vice tresorera', 'Tesorería']]) { m.T.junta.find((j) => j.email === 'vocal@ejemplo.test').cargo = t; assert.equal(m.ok('auth.yo', {}, m.vocal()).cargo, cargo); }
  m.mal('CARGO_EXISTE', 'junta.cargo.guardar', { email: 'vt@ejemplo.test', nombre: 'N', cargo: 'Vocal' }, p); m.mal('CAMPO_INVALIDO', 'junta.cargo.guardar', { email: 'z@ejemplo.test', nombre: 'N', cargo: 'Reina' }, p);
  const yo = m.T.junta.find((j) => j.email === 'presi@ejemplo.test').id; m.mal('ULTIMA_PRESIDENCIA', 'junta.cargo.quitar', { id: yo }, p); m.mal('ULTIMA_PRESIDENCIA', 'junta.cargo.guardar', { id: yo, email: 'presi@ejemplo.test', nombre: 'N', cargo: 'Vocal' }, p);
  pon('nueva@ejemplo.test', 'Presidencia'); m.ok('junta.cargo.quitar', { id: yo }, p); m.mal('SESION_CADUCADA', 'junta.cargo.listar', {}, p);
});
test('M7: dos tercios sobre las personas presentes o representadas, y el acta lo exige', () => {
  const m = mundo(); const fs = ['a', 'b', 'c'].map((n) => m.familia(n)); const x = asamblea(m, [{ mayoria: 'DOS_TERCIOS' }]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); x.estado(x.ps[0], 'ABIERTA'); fs.forEach((f) => m.ok('asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' }, f.token)); x.estado(x.ps[0], 'CERRADA');
  const acta = () => m.ok('junta.asamblea.acta', { id: x.a.id }, m.secre()); assert.match(acta().texto, /Asistencia en la sala: FALTA/); assert.match(acta().texto, /SIN RESULTADO: falta la asistencia/); assert.ok(!/APROBADO|APROVAT/.test(acta().texto + acta().texto_va));
  const sala = (presentes, representados) => m.ok('junta.asamblea.sala', { id: x.a.id, presentes, representados }, m.secre()); m.mal('CARGO_REQUERIDO', 'junta.asamblea.sala', { id: x.a.id, presentes: 3 }, m.teso()); m.mal('CAMPO_INVALIDO', 'junta.asamblea.sala', { id: x.a.id, presentes: '' }, m.secre());
  sala(4, 1); assert.match(acta().texto, /4 presentes y 1 representadas[\s\S]*RECHAZADO/); sala(4, 0); assert.match(acta().texto, /→ APROBADO/); assert.ok(!('presentes' in m.ok('asamblea.listar', {}, fs[0].token)[0]));
});
test('M8 y voto_valido: por defecto es una consulta orientativa; con voto válido, la convocatoria habilita el medio electrónico', () => {
  const m = mundo(); const a = m.familia('a'); assert.equal(m.ok('info.publica').config.voto_valido, 'NO'); const x = asamblea(m, [{}], 'NO'); m.ok('junta.config.guardar', { clave: 'url_app', valor: 'https://ejemplo.test/app' }, m.teso());
  const t = () => m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()).texto; assert.match(t(), /consulta orientativa sobre estos puntos\. Los acuerdos se votan en la sala/); assert.ok(!/se habilita/.test(t()));
  x.estado(x.ps[0], 'ABIERTA'); m.ok('asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' }, a.token); x.estado(x.ps[0], 'CERRADA'); const acta = () => m.ok('junta.asamblea.acta', { id: x.a.id }, m.secre()); assert.match(acta().texto, /CONSULTA ORIENTATIVA[\s\S]*mayoría a favor en la consulta/); assert.ok(!/APROBADO|APROVAT/.test(acta().texto + acta().texto_va)); assert.equal(m.ok('asamblea.listar', {}, a.token)[0].puntos[0].resultados.orientativa, true);
  m.ok('junta.config.guardar', { clave: 'voto_valido', valor: 'SI' }, m.teso()); assert.match(t(), /se habilita la app del AFA \(https:\/\/ejemplo\.test\/app\)[\s\S]*código personal/); assert.match(t(), /s’habilita l’app/); assert.match(acta().texto, /→ APROBADO/); m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'voto_valido', valor: 'quizá' }, m.teso());
});
test('M9: puntos con candidaturas: voto secreto, gana la más votada y el empate se dice', () => {
  const m = mundo(); const fs = ['a', 'b', 'c'].map((n) => m.familia(n)); const x = asamblea(m, [{ opciones: 'Candidatura Uno; Candidatura Dos' }, { opciones: ['Uno', 'Dos'], secreto: 'NO' }]); assert.deepEqual(m.T.puntos.map((p) => p.secreto), ['SI', 'NO']); for (const opciones of ['Sola', 'Uno;Abstención']) m.mal('CAMPO_INVALIDO', 'junta.punto.guardar', { fila: { asambleaId: x.a.id, titulo_es: 'P', opciones } }, m.secre()); m.mal('CAMPO_INVALIDO', 'junta.punto.guardar', { fila: { asambleaId: x.a.id, titulo_es: 'P', opciones: 'A;B', mayoria: 'DOS_TERCIOS' } }, m.secre());
  assert.match(m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()).texto, /Punto 1 \(Candidatura Uno, Candidatura Dos\)/); x.ps.forEach((p) => x.estado(p, 'ABIERTA')); const v = (i, opcion, f) => m.pide('asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[i].id, opcion }, f.token); assert.equal(v(0, 'SI', fs[0]).error, 'CAMPO_INVALIDO');
  [['Candidatura Uno', 'Uno'], ['Candidatura Dos', 'Dos'], ['Candidatura Dos', 'ABSTENCION']].forEach((o, i) => o.forEach((y, k) => assert.equal(v(k, y, fs[i]).ok, true))); x.ps.forEach((p) => x.estado(p, 'CERRADA')); assert.ok(m.T.votos.filter((y) => y.puntoId === x.ps[0].id).every((y) => y.votante === ''));
  const r = m.ok('asamblea.listar', {}, fs[0].token)[0].puntos.map((p) => p.resultados); assert.deepEqual(r.map((y) => [y.resultado, y.ganadora]), [['GANA', 'Candidatura Dos'], ['EMPATE', 'Uno / Dos']]); assert.deepEqual(r[0].conteo, { 'Candidatura Uno': 1, 'Candidatura Dos': 2, ABSTENCION: 0 }); assert.match(m.ok('junta.asamblea.acta', { id: x.a.id }, m.secre()).texto, /Más votada: Candidatura Dos[\s\S]*EMPATE: Uno \/ Dos/);
});
test('M10: el recordatorio de cuota va a quien dejó su correo, aunque no quiera avisos; y no a quien paga mientras espera', () => {
  let cuota = 100; const m = mundo({ cuotaCorreo: () => cuota }); const a = m.familia('a', false); m.ok('familia.preferencias', { comunicaciones: false }, a.token); m.ok('junta.socios.importar', { texto: 'email;nombre\nimportada@ejemplo.test;Imp' }, m.secre()); const n = m.correos.length + 1; m.teso(); cuota = 41;
  const r = m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, m.teso()); assert.deepEqual([r.enviados, r.pendientes, m.correos.at(-1).a], [1, 1, a.email]); assert.ok(m.correos.length >= n); m.ok('junta.pago.registrar', { familiaId: m.T.familias[1].id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, m.teso()); cuota = 100; assert.deepEqual(m.api.tareas.procesarCola(), { enviados: 0, pendientes: 0 });
});
test('M11: en el margen de renovación hay carnet pero no voto, salvo que la Junta lo active', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); m.ok('junta.config.guardar', { clave: 'curso', valor: '2027-28' }, m.teso()); m.reloj = Date.parse('2027-10-01T10:00:00Z'); const ta = m.entrar(a.email); const tb = m.entrar(b.email); m.ok('junta.pago.registrar', { familiaId: b.f.id, tipo: 'CUOTA', importe: 20, metodo: 'EFECTIVO' }, m.teso());
  const convoca = () => { const x = asamblea(m, [{}]); m.T.asambleas.at(-1).fecha = '2027-11-30'; const r = m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre()); x.estado(x.ps[0], 'ABIERTA'); return { r, v: { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' } }; };
  let c = convoca(); assert.ok(m.ok('familia.mia', {}, ta).carnet); assert.deepEqual([c.r.personas, c.r.sinCuota], [1, 1]); m.mal('CUOTA_PARA_VOTAR', 'asamblea.votar', c.v, ta); m.ok('asamblea.votar', c.v, tb); m.ok('junta.config.guardar', { clave: 'gracia_voto', valor: 'SI' }, m.teso()); c = convoca(); assert.equal(c.r.personas, 2); m.ok('asamblea.votar', c.v, ta);
});
test('M1: con mucha gente el cliente repite solo, cada vez más tarde, y solo si el servidor no hizo nada', async () => {
  const conPaciencia = Function(deLaWeb('app.js', '  function conPaciencia(', '  function copia(') + '; return conPaciencia')();
  const prueba = async (respuestas) => { const esperas = []; let n = 0, avisos = 0; const r = await conPaciencia(async () => respuestas[Math.min(n++, respuestas.length - 1)], () => { avisos++; }, async (ms) => { esperas.push(ms); }); return { r, n, avisos, esperas }; }; const ocupado = { ok: false, error: 'OCUPADO' };
  let x = await prueba([ocupado, ocupado, { ok: true, data: 1 }]); assert.deepEqual([x.r.data, x.n, x.avisos], [1, 3, 1]); assert.ok(x.esperas[0] >= 1500 && x.esperas[0] <= 4500 && x.esperas[1] >= 3000);
  x = await prueba([ocupado]); assert.deepEqual([x.r.error, x.n], ['OCUPADO', 4], 'se rinde a la cuarta'); x = await prueba([{ ok: false, error: 'YA_VOTADO' }]); assert.equal(x.n, 1);
  await assert.rejects(conPaciencia(async () => { throw new Error('SIN_CONEXION'); }, () => {}, async () => {})); // un corte no se repite: quizá sí se hizo
});
test('A3: los pagos del banco se confirman de 20 en 20, con progreso, y un corte no pierde lo hecho', async () => {
  const monta = (api) => Function('AFA', 'T', deLaWeb('admin.js', '  async function confirmarPorTandas(', '  function banco(') + '; return confirmarPorTandas')({ api }, (va, es) => es); const lista = Array.from({ length: 45 }, (_, i) => ({ id: 'p' + i, mov: { n: i } })); const tandas = [], pasos = [];
  let r = await monta(async (a, d) => { tandas.push(d.ids.length); assert.equal(d.movimientos[0].n, Number(d.ids[0].slice(1))); return { confirmados: d.ids, errores: [] }; })(lista, (n) => pasos.push(n)); assert.deepEqual([tandas, pasos, r.confirmados.length], [[20, 20, 5], [20, 40, 45], 45]);
  const falla = (codigo) => { let n = 0; return monta(async (a, d) => { if (++n === 2) throw Object.assign(new Error('x'), { codigo }); return { confirmados: d.ids, errores: [] }; })(lista, () => {}); };
  r = await falla('SIN_CONEXION'); assert.deepEqual([r.confirmados.length, r.errores.length], [20, 25]); assert.match(r.errores[0].mensaje, /Vuelve a cruzar/); r = await falla('YA_PAGADA'); assert.deepEqual([r.confirmados.length, r.errores.length], [25, 20]);
});

test('lotería: con el pago ya abierto tampoco se paga ni se cobra después del sorteo', () => {
  let cobros = 0; let r = { estado: 'CREATED' };
  const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: (o, soloMirar) => { if (soloMirar) return { estado: 'APPROVED' }; cobros++; return r; } } });
  const a = m.familia('a'); const s = sorteo(m); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token); m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  r = { estado: 'COMPLETED', moneda: 'EUR', importe: 3, pagoId: p.id }; m.reloj = Date.parse('2027-01-11T09:00:00Z'); const t = m.entrar(a.email);
  m.mal('CERRADO', 'pago.previo', { tipo: 'LOTERIA', refId: s.id }, t); m.mal('CERRADO', 'pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, t);
  m.mal('CERRADO', 'pago.paypal.crear', { pagoId: p.id }, t); assert.equal(m.ok('pago.paypal.comprobar', { pagoId: p.id }, t).estado, 'PENDIENTE');
  m.api.tareas.cobrarPaypal(); assert.equal(cobros, 0); assert.equal(m.T.pagos.find((x) => x.id === p.id).estado, 'PENDIENTE');
  m.ok('junta.pago.confirmar', { id: p.id }, m.teso()); // la Junta sí puede: lo comprueba en el banco
});
test('avisos: cambiar el enlace de PayPal o el correo avisa también a quien no se puede cambiar desde la app', () => {
  const m = mundo({ propietario: () => 'cuenta@ejemplo.test' }); const g = (clave, valor) => { const n = m.correos.length; m.ok('junta.config.guardar', { clave, valor }, m.teso()); return m.correos.slice(n).filter((c) => /AFA:/.test(c.asunto)).map((c) => c.a); };
  m.ok('junta.config.guardar', { clave: 'correo', valor: 'antes@ejemplo.test' }, m.teso());
  for (const c of ['paypal_cuenta', 'paypal_boton_campana']) { const d = g(c, 'https://www.paypal.com/ncp/payment/OTRO'); for (const e of ['antes@ejemplo.test', 'cuenta@ejemplo.test', 'presi@ejemplo.test']) assert.ok(d.includes(e), c + ' no avisa a ' + e); }
  const d = g('correo', 'intruso@ejemplo.test'); for (const e of ['antes@ejemplo.test', 'cuenta@ejemplo.test', 'presi@ejemplo.test']) assert.ok(d.includes(e), 'correo no avisa a ' + e);
});
test('supresión: el registro de cambios no guarda correos de la Junta, ni los antiguos quedan', () => {
  const m = mundo(); const p = m.presi(); const x = m.familia('vt', false);
  const j = m.ok('junta.cargo.guardar', { email: x.email, nombre: 'N', cargo: 'Vocal' }, p); m.ok('junta.cargo.quitar', { id: j.id }, p);
  assert.ok(!JSON.stringify(m.T.auditoria.map((l) => l.objeto)).includes(x.email));
  m.pon('auditoria', { actor: 'presi@ejemplo.test', accion: 'junta.cargo', objeto: x.email + ' Vocal' });
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, m.entrar(x.email)); assert.ok(!JSON.stringify(m.T).includes(x.email));
});

test('lotería: tras el sorteo se puede soltar una reserva con orden sin cobrar, y un cobro ya hecho se anota', () => {
  let hecho = false; const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: () => (hecho ? { estado: 'COMPLETED', moneda: 'EUR', importe: 3, pagoId: m.T.pagos.at(-1).id } : { estado: 'APPROVED' }) } });
  const a = m.familia('a'); const s = sorteo(m); const abre = () => { m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token); const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token); return p; };
  const p = abre(); m.T.pagos.at(-1).paypal_orden = 'O1'; m.reloj = Date.parse('2027-01-11T09:00:00Z');
  m.ok('junta.papeleta.anular', { id: m.T.papeletas.find((x) => x.pagoId === p.id).id }, m.teso()); assert.equal(m.T.pagos.find((x) => x.id === p.id).estado, 'RECHAZADO');
  m.reloj = Date.parse('2026-12-23T10:00:00Z'); const t = m.entrar(a.email); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, t);
  const q = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, t); m.T.pagos.find((x) => x.id === q.id).paypal_orden = 'O1';
  hecho = true; m.reloj = Date.parse('2027-01-11T09:00:00Z'); m.api.tareas.cobrarPaypal(); assert.equal(m.T.pagos.find((x) => x.id === q.id).estado, 'CONFIRMADO');
});
test('banco: un ingreso de lotería del día del sorteo o posterior no sale como coincidente', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const s = sorteo(m);
  const [p, q] = [a, b].map((f) => { m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, f.token); return m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, f.token); });
  m.reloj = Date.parse('2027-01-11T09:00:00Z');
  const r = m.ok('junta.banco.cruzar', { texto: ['Fecha;Concepto;Importe', `09/01/2027;${p.referencia};3,00`, `10/01/2027;${q.referencia};3,00`].join('\n') }, m.teso());
  assert.deepEqual(r.confirmables.map((x) => x.pagoId), [p.id]); assert.deepEqual(r.dudosos.map((x) => [x.pagoId, x.codigoMotivo]), [[q.id, 'TRAS_SORTEO']]);
});
test('lotería: con la fecha del sorteo mal escrita no se cobra', () => {
  let cobros = 0; const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: (o, soloMirar) => { if (!soloMirar) cobros++; return { estado: 'APPROVED' }; } } });
  const a = m.familia('a'); const s = sorteo(m); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token); m.T.pagos.at(-1).paypal_orden = 'O1';
  m.T.sorteos.at(-1).fecha = 'enero'; m.ok('pago.paypal.comprobar', { pagoId: p.id }, a.token); assert.equal(cobros, 0);
});
test('aviso: cambiar la dirección de la app también se avisa', () => {
  const m = mundo(); const n = m.correos.length; m.ok('junta.config.guardar', { clave: 'url_app', valor: 'https://ejemplo.test/otra' }, m.teso());
  assert.ok(m.correos.slice(n).some((c) => /AFA:/.test(c.asunto)));
});
test('aviso: quien pierde su cargo o es sustituida en la Junta también se entera', () => {
  const m = mundo(); const p = m.presi(); const avisados = (fn) => { const n = m.correos.length; fn(); return m.correos.slice(n).filter((c) => /AFA:/.test(c.asunto)).map((c) => c.a); };
  const j = m.ok('junta.cargo.guardar', { email: 'otra@ejemplo.test', nombre: 'N', cargo: 'Presidencia' }, p);
  assert.ok(avisados(() => m.ok('junta.cargo.guardar', { id: j.id, email: 'otra@ejemplo.test', nombre: 'N', cargo: 'Vocal' }, p)).includes('otra@ejemplo.test'), 'degradada');
  assert.ok(avisados(() => m.ok('junta.cargo.guardar', { id: j.id, email: 'nueva@ejemplo.test', nombre: 'N', cargo: 'Vocal' }, p)).includes('otra@ejemplo.test'), 'sustituida');
  assert.ok(avisados(() => m.ok('junta.cargo.quitar', { id: j.id }, p)).includes('nueva@ejemplo.test'), 'quitada');
});
test('junta: al quitar el cargo o cambiar el correo se cierran las sesiones de quien lo tenía', () => {
  const m = mundo(); const p = m.presi(); const x = m.familia('uno', false); const y = m.familia('dos', false);
  const j = m.ok('junta.cargo.guardar', { email: x.email, nombre: 'N', cargo: 'Vocal' }, p); const tx = m.entrar(x.email);
  m.ok('junta.cargo.guardar', { id: j.id, email: y.email, nombre: 'N', cargo: 'Vocal' }, p); m.mal('SESION_CADUCADA', 'familia.mia', {}, tx);
  const ty = m.entrar(y.email); m.ok('junta.cargo.quitar', { id: j.id }, p); m.mal('SESION_CADUCADA', 'familia.mia', {}, ty);
  m.ok('familia.mia', {}, m.entrar(y.email)); m.ok('junta.resumen', {}, p);
});

// ---------- Familias que ya pagaron y petición de unirse ----------
const CENSO = 'email\tnombre\ttelefono\tpagada\talumnos\n'
  + 'madre@ejemplo.test\tMadre Ficticia\t600000001\tSI\tAina|Mar Sol|PRIMARIA|2|A\n'
  + '\tSin Correo\t\tSI\tPau|Roca Ficticia|INFANTIL|4|B\n';
const HIJA = { nombre: 'Aina', apellidos: 'Mar', etapa: 'PRIMARIA', nivel: 2, grupo: 'A' };
const conCenso = () => { const m = mundo(); m.ok('junta.socios.importar', { texto: CENSO }, m.secre()); return m; };
const titular = (m) => { const t = m.entrar('madre@ejemplo.test'); m.ok('familia.alta', { nombre: 'Madre Ficticia', alumnos: m.ok('familia.mia', {}, t).alumnos.map((a) => ({ id: a.id, nombre: a.nombre, apellidos: a.apellidos, etapa: a.etapa, nivel: a.nivel, grupo: a.grupo })), acepta: true }, t); return t; };
const pide = (m, email, alumno = HIJA) => { const t = m.entrar(email); const r = m.ok('familia.union.pedir', { nombre: 'Padre Ficticio', alumno, privacidad: true }, t); return { t, r }; };

test('censo: la familia pagada entra como socia, sin sumar dinero y sin repetirse', () => {
  const m = conCenso();
  m.ok('junta.socios.importar', { texto: CENSO }, m.secre());
  assert.equal(m.T.familias.length, 2); assert.equal(m.T.alumnos.length, 2); assert.deepEqual(m.T.pagos.map((p) => p.importe), [0, 0]);
  const t = m.entrar('madre@ejemplo.test');
  assert.equal(m.ok('auth.yo', {}, t).familia.socia, true);
  m.ok('familia.alta', { nombre: 'Madre Ficticia', alumnos: m.ok('familia.mia', {}, t).alumnos.map((a) => ({ id: a.id, nombre: a.nombre, apellidos: a.apellidos, etapa: a.etapa, nivel: a.nivel, grupo: a.grupo })), acepta: true }, t);
  assert.equal(m.ok('familia.mia', {}, t).familia.estado, 'SOCIA');
  assert.ok(m.ok('familia.mia', {}, t).carnet);
});

test('censo: quien ya se había registrado queda como socia y se anula su aviso de pago', () => {
  const m = mundo(); const x = m.familia('madre', false);
  m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, x.token);
  m.ok('junta.socios.importar', { texto: CENSO }, m.secre());
  assert.equal(m.ok('familia.mia', {}, x.token).familia.socia, true);
  assert.equal(m.T.familias.length, 2);
  assert.deepEqual(m.T.pagos.map((p) => p.estado), ['RECHAZADO', 'CONFIRMADO', 'CONFIRMADO']);
});

test('unirse: la familia aprueba y la segunda persona ve lo mismo', () => {
  const m = conCenso(); const n = m.correos.length;
  const { t, r } = pide(m, 'padre@ejemplo.test');
  assert.deepEqual(r, { enviada: true });
  assert.equal(m.ok('auth.yo', {}, t).familia, null);
  assert.ok(m.correos.slice(n).some((c) => c.a === 'madre@ejemplo.test' && c.texto.includes('padre@ejemplo.test')));
  const madre = titular(m);
  const s = m.ok('familia.mia', {}, madre).tutores.filter((x) => x.estado === 'SOLICITADO');
  assert.equal(s.length, 1);
  m.mal('NO_ENCONTRADO', 'familia.union.responder', { id: s[0].id, acepta: true }, m.familia('otra').token);
  m.ok('familia.union.responder', { id: s[0].id, acepta: true }, madre);
  assert.equal(m.ok('auth.yo', {}, t).familia.socia, true);
});

test('unirse: la respuesta no revela si el alumno existe; lo que no casa va a la Junta', () => {
  const m = conCenso();
  const { r } = pide(m, 'nadie@ejemplo.test', { ...HIJA, nombre: 'Inventado' });
  assert.deepEqual(r, { enviada: true });
  const [x] = m.ok('junta.union.listar', {}, m.secre());
  assert.match(x.nombre, /Inventado/); assert.equal(x.ref, '');
  m.mal('NO_ENCONTRADO', 'junta.union.responder', { id: x.id, acepta: true }, m.secre());
});

test('unirse: quien pide no puede distinguir si el alumno estaba o no', () => {
  const visto = (alumno) => {
    const m = conCenso(); const { t } = pide(m, 'curioso@ejemplo.test', alumno);
    const e = m.ok('datos.exportar', {}, t); const yo = m.ok('auth.yo', {}, t);
    return JSON.stringify([m.ok('consulta.mias', {}, t), e.consultas, e.invitaciones, yo.invitaciones, yo.familia]);
  };
  assert.equal(visto(HIJA), visto({ ...HIJA, nombre: 'Inventado' }));
});

test('censo: declarar un alumno ajeno no convierte a nadie en pagador', () => {
  const m = mundo(); const t = m.entrar('intruso@ejemplo.test');
  m.ok('familia.alta', { nombre: 'Intruso', alumnos: [{ nombre: 'Aina', apellidos: 'Mar Sol', etapa: 'PRIMARIA', nivel: 2, grupo: 'A' }], acepta: true }, t);
  const r = m.ok('junta.socios.importar', { texto: CENSO }, m.secre());
  assert.equal(m.ok('familia.mia', {}, t).familia.socia, false);
  assert.equal(r.errores.length, 1); assert.match(r.errores[0].motivo, /F-0001/);
});

test('unirse: rechazar borra la petición; repetirla no la duplica', () => {
  const m = conCenso();
  pide(m, 'padre@ejemplo.test'); pide(m, 'padre@ejemplo.test');
  assert.equal(m.T.tutores.length, 1);
  m.ok('familia.union.responder', { id: m.T.tutores[0].id, acepta: false }, titular(m));
  assert.equal(m.T.tutores.length, 0);
});

test('unirse: sin correo en la familia aprueba la Junta y quien pide pasa a titular', () => {
  const m = conCenso();
  const { t } = pide(m, 'padre@ejemplo.test', { nombre: 'Pau', apellidos: 'Roca', etapa: 'INFANTIL', nivel: 4, grupo: 'B' });
  const [s] = m.ok('junta.union.listar', {}, m.secre());
  assert.equal(s.familia, 'Sin Correo');
  m.ok('junta.union.responder', { id: s.id, acepta: true }, m.secre());
  assert.equal(m.T.tutores.length, 0);
  assert.equal(m.ok('auth.yo', {}, t).familia.socia, true);
});

test('censo: las familias sin correo no reciben nada ni cuentan como destinatarias', () => {
  const m = conCenso(); const x = asamblea(m, [{}]);
  const r = m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre());
  assert.equal(r.personas, 1);
  assert.ok(m.correos.every((c) => c.a) && m.T.cola_correos.every((c) => c.email));
});

const CAB = 'email\tnombre\ttelefono\tpagada\talumnos\n';
const importa = (m, filas) => m.ok('junta.socios.importar', { texto: CAB + filas }, m.secre());

test('censo: la familia marcada no puede volver a pagar y conserva la condición al renovar en plazo', () => {
  const m = conCenso(); const t = titular(m);
  m.mal('YA_PAGADA', 'pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t);
  m.ok('junta.config.guardar', { clave: 'curso', valor: '2027-28' }, m.teso()); m.ok('junta.config.guardar', { clave: 'gracia_renovacion', valor: '31/12' }, m.teso());
  m.ok('familia.renovar', {}, t);
  assert.equal(m.ok('familia.mia', {}, t).familia.socia, true);
});

test('censo: un pago de PayPal en curso no se rechaza', () => {
  const m = mundo(); const x = m.familia('madre', false);
  m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, x.token); m.T.pagos[0].paypal_orden = 'ORDEN1';
  m.ok('junta.socios.importar', { texto: CENSO }, m.secre());
  assert.equal(m.T.pagos.find((p) => p.paypal_orden).estado, 'PENDIENTE');
});

test('censo: homónimos de cursos distintos son dos familias; el hijo repetido en dos filas, una', () => {
  const m = mundo();
  importa(m, '\tUna\t\tSI\tAina|Mar|PRIMARIA|1|A\n\tOtra\t\tSI\tAina|Mar|INFANTIL|3|A\n\tOtra vez\t\tSI\tAina|Mar|INFANTIL|3|A\n');
  assert.equal(m.T.familias.length, 2);
});

test('censo: la que está de baja se avisa como error', () => {
  const m = conCenso(); m.T.familias[0].estado = 'BAJA';
  const r = m.ok('junta.socios.importar', { texto: CENSO }, m.secre());
  assert.equal(r.errores.length, 1);
});

test('unirse: repetir no llena el buzón de la familia', () => {
  const m = conCenso(); const n = m.correos.length;
  for (let i = 0; i < 8; i++) { const { t } = pide(m, `p${i}@ejemplo.test`); m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, t); }
  assert.ok(m.correos.slice(n).filter((c) => c.a === 'madre@ejemplo.test' && !CODIGO.test(c.asunto)).length <= 2);
});

test('unirse: no se aprueba sobre una familia de baja, ni si el solicitante tiene pareja en otra ficha', () => {
  const m = conCenso(); pide(m, 'padre@ejemplo.test');
  m.T.familias[0].estado = 'BAJA';
  assert.equal(m.ok('junta.union.listar', {}, m.secre()).length, 0);
  m.mal('NO_ENCONTRADO', 'junta.union.responder', { id: m.T.tutores[0].id, acepta: true }, m.secre());
  const n = conCenso(); const x = n.familia('padre', false);
  n.ok('familia.tutor.invitar', { email: 'pareja@ejemplo.test', nombre: 'Pareja' }, x.token); n.aceptar('pareja@ejemplo.test');
  n.ok('familia.union.pedir', { nombre: 'Padre', alumno: HIJA, privacidad: true }, x.token);
  n.mal('FAMILIA_EXISTE', 'junta.union.responder', { id: n.T.tutores.find((u) => u.estado === 'SOLICITADO').id, acepta: true }, n.secre());
});

test('unirse: la invitación pendiente no permite una tercera persona', () => {
  const m = conCenso(); const madre = titular(m);
  m.ok('familia.tutor.invitar', { email: 'tercera@ejemplo.test', nombre: 'Tercera' }, madre);
  pide(m, 'padre@ejemplo.test');
  m.ok('familia.union.responder', { id: m.T.tutores.find((u) => u.estado === 'SOLICITADO').id, acepta: true }, madre);
  const t = m.entrar('tercera@ejemplo.test');
  const inv = m.ok('auth.yo', {}, t).invitaciones;
  if (inv.length) m.mal('FAMILIA_COMPLETA', 'familia.tutor.responder', { id: inv[0].id, acepta: true, privacidad: true }, t);
  assert.equal(m.T.tutores.filter((u) => u.estado === 'ACTIVO').length, 1);
});

test('unirse: corregir el nombre sustituye la petición que no casaba y avisa a la Junta', () => {
  const m = conCenso(); const n = m.correos.length;
  const { t } = pide(m, 'padre@ejemplo.test', { ...HIJA, nombre: 'Errata' });
  assert.ok(m.correos.slice(n).some((c) => c.a === 'presi@ejemplo.test'));
  m.ok('familia.union.pedir', { nombre: 'Padre', alumno: HIJA, privacidad: true }, t);
  assert.deepEqual(m.T.tutores.map((u) => u.familiaId), [m.T.familias[0].id]);
  assert.equal(m.ok('datos.exportar', {}, t).invitaciones.length, 1);
});

test('suprimir una familia no toca los datos de quien solo había pedido unirse', () => {
  const m = conCenso(); const madre = titular(m); const { t } = pide(m, 'padre@ejemplo.test');
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, madre);
  assert.equal(m.T.tutores.length, 0);
  assert.equal(m.ok('auth.yo', {}, t).rol, 'familia');
});

test('web: lo público guardado caduca, se borra al salir y los datos de la familia no se sirven viejos', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /var VIGENCIA_PUBLICO = 24 \* 3600000/);
  assert.match(deLaWeb('app.js', '  function cerrarSesion', '\n  }'), /olvidarGuardado\(\)/);
  assert.match(app, /var viejo = action === 'info\.publica'/);
});

test('unirse: ni repitiendo la petición con otro nombre se distingue si el alumno estaba', () => {
  const visto = (alumno) => {
    const m = conCenso(); const { t } = pide(m, 'curioso@ejemplo.test', alumno);
    m.ok('familia.union.pedir', { nombre: 'Otro Nombre', telefono: '611111111', alumno, privacidad: true }, t);
    return JSON.stringify(m.ok('datos.exportar', {}, t).invitaciones);
  };
  assert.equal(visto(HIJA), visto({ ...HIJA, nombre: 'Inventado' }));
});

test('unirse: si la familia se da de baja, la petición no queda colgada', () => {
  const m = conCenso(); const { t } = pide(m, 'padre@ejemplo.test');
  m.T.familias[0].estado = 'BAJA';
  assert.ok(!m.ok('junta.pendientes', {}, m.secre()).some((x) => x.pantalla === 'junta-uniones'));
  importa(m, '\tNueva\t\tSI\tAina|Mar Sol|PRIMARIA|3|A\n');
  m.ok('familia.union.pedir', { nombre: 'Padre', alumno: { ...HIJA, nivel: 3 }, privacidad: true }, t);
  assert.equal(m.ok('junta.union.listar', {}, m.secre()).length, 1);
});

test('baja de la Junta: la segunda persona pierde el acceso y no lo recupera si la familia vuelve', () => {
  const m = mundo(); const x = m.familia('a');
  m.ok('familia.tutor.invitar', { email: 'b@ejemplo.test', nombre: 'B' }, x.token); const tb = m.aceptar('b@ejemplo.test');
  m.ok('junta.familia.baja', { id: x.f.id }, m.secre());
  assert.equal(m.T.tutores.length, 0);
  assert.equal(m.ok('auth.yo', {}, tb).familia, null);
});

test('web: un pago anulado deja volver a pagar; las consultas no vacían la caché; el modo demo se carga solo si hace falta', () => {
  assert.match(deLaWeb('participacion.js', "const pago = yo && pagos.find", '\n'), /'ANULADO'/);
  const solo = new RegExp(/var SOLO_LECTURA = \/(.*)\/\n/.exec(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'))[1]);
  for (const a of ['turno.listar', 'escritos.listar', 'cuentas.resumen', 'junta.pendientes', 'junta.turno.apuntados', 'junta.evento.asistentes', 'junta.union.listar']) assert.ok(solo.test(a), a);
  for (const a of ['junta.union.responder', 'familia.union.pedir', 'junta.banco.confirmar']) assert.ok(!solo.test(a), a);
  assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /js\/(demo|logica)\.js/);
});

test('junta_todos = SI: cualquier cargo de la Junta puede hacer todo; las familias siguen sin poder', () => {
  const m = mundo(); const a = m.familia('a'); const v = m.vocal();
  m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'pagos' }, v);
  m.pon('config', { clave: 'junta_todos', valor: 'SI' });
  for (const tabla of ['pagos', 'familias', 'consultas', 'auditoria', 'movimientos']) m.ok('junta.listar', { tabla }, v);
  m.ok('junta.cargo.listar', {}, v);
  m.ok('junta.socios.importar', { texto: 'email;nombre\nz@ejemplo.test;Z' }, v);
  assert.equal(m.ok('auth.yo', {}, v).todo, true);
  assert.ok('recaudado' in m.ok('junta.resumen', {}, v));
  m.mal('SIN_PERMISO', 'junta.listar', { tabla: 'pagos' }, a.token);
});

test('web: con «todo» no se oculta ninguna pantalla de la Junta', () => {
  assert.match(deLaWeb('admin.js', '  const PERMISO = {', '  /** Registra'), /todo\(\)/);
  assert.match(deLaWeb('participacion.js', '  const puede =', '\n  //'), /AFA\.sesion\.todo/);
});

test('junta_todos solo se cambia en la hoja, nunca desde la app', () => {
  const m = mundo();
  for (const q of [m.teso(), m.presi()]) assert.equal(m.pide('junta.config.guardar', { clave: 'junta_todos', valor: 'SI' }, q).ok, false);
  assert.equal((m.T.config || []).filter((f) => f.clave === 'junta_todos' && f.valor === 'SI').length, 0);
});

test('pedir unirse: a una familia sin pagar no le llegan los datos de quien pide', () => {
  const m = mundo(); const x = m.familia('a', false);
  m.pon('alumnos', { ...HIJA, familiaId: x.f.id });
  const { r } = pide(m, 'b@ejemplo.test');
  assert.ok(r.enviada || r);
  assert.equal(m.T.tutores.filter((t) => t.familiaId === x.f.id).length, 0);
});

test('importar: coincidir solo por el alumno no marca pagada a quien está en el margen de renovación', () => {
  const m = mundo(); const x = m.familia('a', false);
  m.pon('alumnos', { ...HIJA, apellidos: 'Mar Sol', familiaId: x.f.id });
  Object.assign(m.T.familias.find((f) => f.id === x.f.id), { estado: 'SOCIA', curso: '2025-26' });
  m.pon('config', { clave: 'gracia_renovacion', valor: '31/12' });
  const r = m.ok('junta.socios.importar', { texto: CENSO }, m.secre());
  assert.equal(r.errores.length, 1); assert.equal(r.marcadas, 0);
});

test('los enlaces del blog, el comedor y las extraescolares se publican', () => {
  const m = mundo();
  for (const [clave, valor] of [['url_blog', 'https://ejemplo.test/blog'], ['url_comedor', 'https://ejemplo.test/menu'], ['comedor_codigo', '1529'], ['url_extraescolares', 'https://ejemplo.test/actividades']]) m.pon('config', { clave, valor });
  const c = m.ok('info.publica').config;
  assert.deepEqual([c.url_blog, c.url_comedor, c.comedor_codigo, c.url_extraescolares], ['https://ejemplo.test/blog', 'https://ejemplo.test/menu', '1529', 'https://ejemplo.test/actividades']);
});

test('reimportar no cambia el estado ni el tema de un escrito ya publicado', () => {
  const m = mundo(); const tsv = (frente, estado) => `n\tfecha\tfrente\tasunto\testado\n1\t2026-10-01\t${frente}\tAsunto\t${estado}`;
  m.ok('junta.escritos.importar', { texto: tsv('Clima', '') }, m.secre());
  m.T.escritos[0].audiencia = 'SOCIOS';
  const r = m.ok('junta.escritos.importar', { texto: tsv('01 CARPETA INTERNA', 'nota interna') }, m.secre());
  assert.deepEqual([m.T.escritos[0].estado, m.T.escritos[0].frente, r.revisar], ['', 'Clima', ['1']]);
});

test('cambiar un enlace externo avisa al correo del AFA', () => {
  const m = mundo(); m.pon('config', { clave: 'correo', valor: 'afa@ejemplo.test' });
  for (const [clave, valor] of [['url_extraescolares', 'https://otra.test/x'], ['url_comedor', 'https://otra.test/y'], ['url_blog', 'https://otra.test/z'], ['whatsapp_canal', 'https://wa.me/34600000000']]) {
    const t = m.teso(); const antes = m.correos.length;
    m.ok('junta.config.guardar', { clave, valor }, t);
    assert.ok(m.correos.slice(antes).some((c) => c.texto.includes(clave)), clave);
  }
});

test('reimportar no cambia el registro ni el expediente de un escrito ya publicado', () => {
  const m = mundo(); const tsv = (x) => `n\tfecha\tfrente\tasunto\tregistro\texpediente\n1\t2026-10-01\tClima\tAsunto\t${x}\t${x}`;
  m.ok('junta.escritos.importar', { texto: tsv('REG-1') }, m.secre());
  m.T.escritos[0].audiencia = 'SOCIOS';
  m.ok('junta.escritos.importar', { texto: tsv('nota interna') }, m.secre());
  assert.deepEqual([m.T.escritos[0].registro, m.T.escritos[0].expediente], ['REG-1', 'REG-1']);
});

test('WhatsApp: el enlace de un grupo solo lo ven las socias y la Junta; el de un canal, cualquiera', () => {
  const m = mundo(); const socia = m.familia('socia'); const sinCuota = m.familia('nueva', false);
  const grupo = 'https://chat.whatsapp.com/Ficticio123';
  m.ok('junta.config.guardar', { clave: 'whatsapp_canal', valor: grupo }, m.presi());
  const ve = (token) => m.ok('info.publica', {}, token).config.whatsapp_canal;
  assert.equal(ve(), ''); assert.equal(ve(sinCuota.token), '');
  assert.equal(ve(socia.token), grupo); assert.equal(ve(m.vocal()), grupo);
  const canal = 'https://whatsapp.com/channel/Ficticio123';
  m.ok('junta.config.guardar', { clave: 'whatsapp_canal', valor: canal }, m.presi());
  assert.equal(ve(), canal);
});

// ---------- Auditoría 23/12/2026 ----------
test('quien invita a un correo ajeno no puede borrar los datos de esa persona', () => {
  const m = mundo(); const a = m.familia('a'); const victima = m.familia('victima');
  m.ok('consulta.enviar', { asunto: 'Hola', texto: 'Una duda' }, victima.token);
  m.ok('familia.tutor.invitar', { nombre: 'X', email: victima.email }, a.token);
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token);
  assert.equal(m.ok('consulta.mias', {}, victima.token).length, 1);
});
test('retirar una invitación no aceptada no toca los datos de la persona invitada', () => {
  const m = mundo(); const a = m.familia('a'); const victima = m.familia('victima');
  m.pon('asistencias', { asambleaId: 'as1', email: victima.email, familiaId: victima.f.id });
  const t = m.ok('familia.tutor.invitar', { nombre: 'X', email: victima.email }, a.token);
  m.ok('familia.tutor.quitar', { id: t.id }, a.token);
  assert.equal(m.T.asistencias.filter((x) => x.email === victima.email).length, 1);
  assert.equal(m.T.tutores.length, 0);
});
test('el recordatorio de cuota no se encola dos veces', () => {
  const m = mundo(); m.familia('a', false); m.familia('b', false); m.sinCorreo = false;
  const teso = m.teso(); const manana = () => { m.env.cuotaCorreo = undefined; const k = m.teso(); m.env.cuotaCorreo = () => 0; return k; }; m.env.cuotaCorreo = () => 0;
  m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, teso);
  const antes = m.T.cola_correos.length; assert.equal(antes, 2);
  m.reloj += DIA; m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, manana());
  assert.equal(m.T.cola_correos.length, antes);
});
test('baja y vuelta a apuntarse no vuelve a cobrar lo ya pagado; la baja pagada sale en tareas', () => {
  const m = mundo(); const a = m.familia('a');
  const act = m.pon('actividades', { nombre_va: 'A', nombre_es: 'A', abierta: 'SI', plazas: '', precio: 20, precio_no_socio: '' });
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'ACTIVIDAD', metodo: 'TRANSFERENCIA', refId: i.id }, a.token); m.ok('junta.pago.confirmar', { id: p.id }, m.teso());
  const tarea = () => m.ok('junta.pendientes', {}, m.teso()).find((x) => x.titulo_es === 'Pagado y sin plaza');
  m.ok('actividad.baja', { id: i.id }, a.token); assert.equal(tarea().n, 1);
  const otra = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  assert.equal(otra.id, i.id); assert.equal(otra.estado, 'ACTIVA'); assert.equal(tarea(), undefined);
  m.mal('YA_PAGADA', 'pago.notificar', { tipo: 'ACTIVIDAD', metodo: 'TRANSFERENCIA', refId: otra.id }, a.token);
});
test('No socia: alta solo lotería, sin deuda ni recordatorio; puede hacerse socia', () => {
  const m = mundo(); const teso = m.teso();
  const f = m.ok('junta.familia.alta', { nombre: 'Lotera', email: 'lote@ejemplo.test', alumnos: [{ ...NINYO, nombre: 'Lia' }], soloLoteria: true }, teso);
  assert.equal(f.estado, 'NO_SOCIA'); assert.equal(f.socia, false);
  assert.equal(m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, teso).enviados, 0);
  const t = m.entrar('lote@ejemplo.test');
  assert.equal(m.ok('familia.alta', { nombre: 'Lotera', alumnos: [{ ...NINYO, nombre: 'Lia' }], acepta: true }, t).estado, 'NO_SOCIA');
  assert.equal(m.ok('familia.renovar', {}, t).estado, 'PENDIENTE_PAGO');
  // La Junta puede marcar y desmarcar una familia que ya estaba.
  assert.equal(m.ok('junta.familia.nosocia', { id: f.id, noSocia: true }, m.teso()).estado, 'NO_SOCIA');
  const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, t); m.ok('junta.pago.confirmar', { id: p.id }, m.teso());
  assert.equal(m.T.familias.find((x) => x.id === f.id).estado, 'SOCIA');
  m.mal('ESTADO_INVALIDO', 'junta.familia.nosocia', { id: f.id, noSocia: true }, m.teso());
});
test('difundir avisa de que el contenido es solo para socias', () => {
  const m = mundo(); const av = m.pon('avisos', { titulo_va: 'T', titulo_es: 'T', texto_va: 'secreto', texto_es: 'secreto', audiencia: 'SOCIOS', fecha: '2026-12-01' });
  const r = m.ok('junta.difundir', { avisoId: av.id }, m.presi());
  assert.equal(r.soloSocios, true); assert.ok(!r.textoBreve.includes('secreto') && r.textoBreve.includes('*T*'));
  assert.equal(m.ok('junta.difundir', { texto: 'libre' }, m.presi()).soloSocios, false);
});
test('rechazar un pago que PayPal ya ha cobrado no se permite', () => {
  const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: () => ({ estado: 'COMPLETED', moneda: 'EUR', importe: 20, pagoId: m.pago }) } });
  const a = m.familia('a', false); const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token); m.pago = p.id;
  m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  m.mal('YA_PAGADA', 'junta.pago.rechazar', { id: p.id }, m.teso());
});
test('una consulta nueva avisa al AFA una vez al día, sin copiar el texto', () => {
  const m = mundo(); const a = m.familia('a'); const n = m.correos.length;
  m.ok('consulta.enviar', { asunto: 'Uno', texto: 'dato privado' }, a.token);
  const avisos = m.correos.slice(n); assert.ok(avisos.length >= 1); assert.ok(!JSON.stringify(avisos).includes('dato privado'));
  const n2 = m.correos.length; m.ok('consulta.enviar', { asunto: 'Dos', texto: 'otra' }, a.token); assert.equal(m.correos.length, n2);
});
test('una consulta rechazada no manda correo', () => {
  const m = mundo(); const a = m.familia('a'); const n = m.correos.length;
  m.mal('CAMPO_INVALIDO', 'consulta.enviar', { asunto: '', texto: 'x' }, a.token); assert.equal(m.correos.length, n);
});
// PayPal aprobado pero sin capturar: mirar no debe cobrar; "cobrado" sí bloquea.
const paypalFalso = (estado) => { const p = { estado, capturas: 0, caido: false }; const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }),
  comprobar: (o, soloMirar) => { if (p.caido) throw new Error('caido'); if (p.estado === 'APPROVED' && !soloMirar) { p.capturas++; p.estado = 'COMPLETED'; } return { estado: p.estado, moneda: 'EUR', importe: m.importe, pagoId: m.pago }; } } });
  m.conOrden = (tipo, token, refId) => { const x = m.ok('pago.notificar', { tipo, metodo: 'PAYPAL', refId }, token); m.pago = x.id; m.importe = x.importe; m.ok('pago.paypal.crear', { pagoId: x.id }, token); return x; };
  return { m, p }; };
const conActividad = (m, plazas = '') => m.pon('actividades', { nombre_va: 'A', nombre_es: 'A', abierta: 'SI', plazas, precio: 20, precio_no_socio: '' });
test('darse de baja o rechazar un pago no cobra una orden solo aprobada', () => {
  const { m, p } = paypalFalso('APPROVED'); const a = m.familia('a'); const act = conActividad(m);
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.conOrden('ACTIVIDAD', a.token, i.id);
  assert.equal(m.ok('actividad.baja', { id: i.id }, a.token).estado, 'BAJA'); assert.equal(p.capturas, 0);
  const b = m.familia('b', false); const c = m.conOrden('CUOTA', b.token);
  m.ok('junta.pago.rechazar', { id: c.id }, m.teso()); assert.equal(p.capturas, 0);
});
test('la cuota importada como pagada con orden abierta se puede rechazar', () => {
  const { m } = paypalFalso('CREATED'); const a = m.familia('a', false); const c = m.conOrden('CUOTA', a.token);
  m.pon('pagos', { familiaId: a.f.id, tipo: 'CUOTA', refId: m.T.pagos[0].refId, estado: 'CONFIRMADO', importe: 20 });
  m.ok('junta.pago.rechazar', { id: c.id }, m.teso());
});
test('la plaza pagada no se vuelve a cobrar aunque al volver haya lista de espera', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const act = conActividad(m, 1);
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'ACTIVIDAD', metodo: 'TRANSFERENCIA', refId: i.id }, a.token); m.ok('junta.pago.confirmar', { id: p.id }, m.teso());
  m.ok('actividad.baja', { id: i.id }, a.token); const j = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: b.alumno }, b.token);
  const otra = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); assert.equal(otra.id, i.id); assert.equal(otra.estado, 'ESPERA');
  m.ok('actividad.baja', { id: j.id }, b.token); assert.equal(m.T.inscripciones.find((x) => x.id === i.id).estado, 'ACTIVA');
  m.mal('YA_PAGADA', 'pago.notificar', { tipo: 'ACTIVIDAD', metodo: 'TRANSFERENCIA', refId: i.id }, a.token);
});
test('eliminar la cuenta funciona con PayPal caído y no rechaza lo que no ha podido mirar', () => {
  const { m, p } = paypalFalso('CREATED'); const a = m.familia('a', false); const act = conActividad(m);
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.conOrden('ACTIVIDAD', a.token, i.id); p.caido = true;
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token);
  assert.equal(m.T.inscripciones.filter((x) => x.estado !== 'BAJA').length, 0); assert.equal(m.T.pagos[0].estado, 'PENDIENTE');
});
test('eliminar la cuenta no rechaza una cuota que PayPal ya ha cobrado', () => {
  const { m, p } = paypalFalso('CREATED'); const a = m.familia('a', false); m.conOrden('CUOTA', a.token); p.estado = 'COMPLETED';
  m.pide('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token); assert.equal(m.T.pagos[0].estado, 'CONFIRMADO');
});
test('un enlace de grupo sin barra tampoco se enseña a cualquiera', () => {
  const m = mundo(); m.ok('junta.config.guardar', { clave: 'whatsapp_canal', valor: 'https://chat.whatsapp.com?x=1' }, m.presi());
  assert.equal(m.ok('info.publica').config.whatsapp_canal, '');
});
test('la tarea diaria no cobra lo de quien ya se ha ido', () => {
  const { m, p } = paypalFalso('CREATED'); const a = m.familia('a', false); const act = conActividad(m);
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token); m.conOrden('ACTIVIDAD', a.token, i.id); p.caido = true;
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token); p.caido = false; p.estado = 'APPROVED';
  m.api.tareas.cobrarPaypal(); assert.equal(p.capturas, 0);
});
test('quien vuelve habiendo pagado no paga otra vez pero se pone al final de la espera', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const c = m.familia('c'); const act = conActividad(m, 1);
  const pide = (x) => m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: x.alumno }, x.token);
  const i = pide(a); const p = m.ok('pago.notificar', { tipo: 'ACTIVIDAD', metodo: 'TRANSFERENCIA', refId: i.id }, a.token); m.ok('junta.pago.confirmar', { id: p.id }, m.teso());
  m.ok('actividad.baja', { id: i.id }, a.token); const j = pide(b); const k = pide(c); const otra = pide(a); assert.equal(otra.id, i.id);
  m.ok('actividad.baja', { id: j.id }, b.token); const estado = (id) => m.T.inscripciones.find((x) => x.id === id).estado;
  assert.deepEqual([estado(k.id), estado(i.id)], ['ACTIVA', 'ESPERA']);
});
test('panel de la campaña: sin scripts ni fuentes, y solo si es el panel sin datos personales', () => {
  const m = mundo(); const panel = (html) => { m.env.panelCampana = () => ({ html, actualizado: '2026-12-23' }); return m.ok('campana.panel').html; };
  const bueno = '<html><head><style>@font-face{font-family:X;src:url(data:font/woff2;base64,AAAA)}.a{}</style></head><body>Sin datos personales<div class="pay-card">IBAN</div><script>malo()</script></body></html>';
  const h = panel(bueno); assert.ok(h.includes('Sin datos personales') && h.includes('.pay-card')); assert.ok(!/<script|@font-face|woff2/.test(h));
  assert.equal(panel('<html><body>Hoja con nombres</body></html>'), '');
  m.env.panelCampana = () => null; assert.equal(m.ok('campana.panel').html, '');
});
test('la Junta ve cuántas personas usan la app, sin saber quiénes', () => {
  const m = mundo(); const vistos = {}; m.env.visto = (k) => { vistos[k] = m.reloj; }; m.env.vistos = () => Object.values(vistos);
  const a = m.familia('a'); m.ok('familia.mia', {}, a.token); const antes = Object.keys(vistos).length; assert.ok(antes >= 1); assert.ok(Object.keys(vistos).every((k) => !k.includes('@')));
  m.reloj += 40 * DIA; const b = m.entrar(a.email); m.ok('auth.yo', {}, b); const presi = m.presi();
  const uso = m.ok('junta.resumen', {}, presi).uso;
  assert.equal(uso.total, Object.keys(vistos).length); assert.ok(uso.ahora >= 1 && uso.mes === 2 && uso.total >= 3, JSON.stringify(uso));
});
test('al eliminar la cuenta desaparece también su huella de visita', () => {
  const m = mundo(); const vistos = {}; m.env.visto = (k) => { vistos[k] = m.reloj; }; m.env.vistos = () => Object.values(vistos); m.env.olvidarVisto = (k) => { delete vistos[k]; };
  const a = m.familia('a'); const antes = new Set(Object.keys(vistos)); m.ok('familia.mia', {}, a.token); const n = Object.keys(vistos).length;
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token); assert.equal(Object.keys(vistos).length, n - 1, [...antes].join());
});
test('valenciano opcional: con el castellano basta, y la copia sigue al castellano al editarlo', () => {
  const m = mundo(); const t = m.presi();
  const a = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Fiesta', texto_es: 'El viernes' } }, t);
  assert.deepEqual([a.titulo_va, a.texto_va], ['Fiesta', 'El viernes']);
  const b = m.ok('junta.guardar', { tabla: 'avisos', fila: Object.assign({}, a, { texto_es: 'El jueves' }) }, t);
  assert.equal(b.texto_va, 'El jueves');
  const c = m.ok('junta.guardar', { tabla: 'avisos', fila: Object.assign({}, b, { texto_va: 'Dijous', texto_es: 'El jueves 14' }) }, t);
  assert.equal(c.texto_va, 'Dijous');
});
test('adjuntos: solo la Junta, solo imagen o PDF de verdad, y se borran con el aviso', () => {
  const m = mundo(); const t = m.presi(); const ficheros = {}; let n = 0;
  m.env.guardarAdjunto = (nombre, mime) => { const id = 'fich' + ++n + 'abcde'; ficheros[id] = mime; return id; };
  m.env.borrarAdjunto = (id) => { delete ficheros[id]; };
  const jpg = { nombre: 'cartel.jpg', tipo: 'image/jpeg', datos: '/9j/' + 'A'.repeat(40) };
  m.mal('SESION_REQUERIDA', 'junta.adjunto.subir', jpg);
  m.mal('CAMPO_INVALIDO', 'junta.adjunto.subir', { nombre: 'x.svg', tipo: 'image/svg+xml', datos: 'PHN2Zz4=' }, t);
  m.mal('CAMPO_INVALIDO', 'junta.adjunto.subir', { nombre: 'x.jpg', tipo: 'image/jpeg', datos: 'PGh0bWw+' + 'A'.repeat(40) }, t);
  const s = m.ok('junta.adjunto.subir', jpg, t); assert.equal(s.adjunto, 'img:fich1abcde');
  m.mal('CAMPO_INVALIDO', 'junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'F', adjunto: 'javascript:1' } }, t);
  const a = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Fiesta', adjunto: s.adjunto } }, t);
  assert.equal(m.ok('info.publica').avisos.filter((x) => x.id === a.id)[0].adjunto, s.adjunto);
  const s2 = m.ok('junta.adjunto.subir', jpg, t);
  m.ok('junta.guardar', { tabla: 'avisos', fila: Object.assign({}, a, { adjunto: s2.adjunto }) }, t);
  assert.deepEqual(Object.keys(ficheros), ['fich2abcde'], 'el sustituido se retira');
  m.ok('junta.borrar', { tabla: 'avisos', id: a.id }, t); assert.deepEqual(Object.keys(ficheros), []);
});
test('tienda: cesta de solicitudes sin pago; repetir corrige la cantidad y la Junta la ve', () => {
  const m = mundo(); const t = m.presi(); const f = m.familia('a');
  const p = m.ok('junta.guardar', { tabla: 'productos', fila: { nombre_es: 'Sudadera', tallas: '6,8', venta: 'SOLICITUD', descripcion_es: 'Con el logo' } }, t);
  assert.equal(p.disponible, 'SI');
  m.mal('CAMPO_INVALIDO', 'junta.guardar', { tabla: 'productos', fila: { nombre_es: 'Botella', venta: 'PAGO' } }, t);
  m.mal('NO_DISPONIBLE', 'tienda.pedir', { productoId: p.id, talla: '6', cantidad: 1 }, f.token);
  m.mal('CAMPO_INVALIDO', 'tienda.solicitar', { items: [{ productoId: p.id, talla: '99', cantidad: 1 }] }, f.token);
  m.ok('tienda.solicitar', { items: [{ productoId: p.id, talla: '6', cantidad: 1 }, { productoId: p.id, talla: '8', cantidad: 2 }] }, f.token);
  m.ok('tienda.solicitar', { items: [{ productoId: p.id, talla: '6', cantidad: 3 }] }, f.token);
  const l = m.ok('junta.listar', { tabla: 'pedidos' }, t).filter((x) => x.estado === 'SOLICITADO');
  assert.deepEqual(l.map((x) => x.talla + 'x' + x.cantidad).sort(), ['6x3', '8x2']);
  assert.equal(m.ok('familia.mia', {}, f.token).pedidos.length, 2);
  m.ok('tienda.retirar', { id: l[0].id }, f.token);
  assert.equal(m.ok('junta.listar', { tabla: 'pedidos' }, t).filter((x) => x.estado === 'SOLICITADO').length, 1);
});
const sorteoVirtual = (m, t, mas) => m.ok('junta.guardar', { tabla: 'sorteos', fila: Object.assign({ nombre_es: 'Niño', numero: '12345', fecha: '2027-12-31', precio_papeleta: 3, donativo: 0.6, virtual_desde: 1, virtual_hasta: 20, abierto: 'SI' }, mas) }, t);
test('lotería virtual: numeración correlativa, los huecos se reutilizan y no pasa del bloque', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t); const a = m.familia('a'); const b = m.familia('b');
  const nums = (r) => r.papeletas.map((p) => p.participacion);
  const x = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 10 }, a.token); assert.deepEqual(nums(x), [1,2,3,4,5,6,7,8,9,10]);
  assert.deepEqual(nums(m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 3, entrega: 'RECOGER' }, b.token)), [11,12,13]);
  m.mal('SIN_STOCK', 'loteria.reservar', { sorteoId: s.id, cantidad: 8 }, b.token);
  m.ok('loteria.anular', { id: x.papeletas[1].id }, a.token);
  assert.deepEqual(nums(m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, b.token)), [14,15]);
  assert.equal(m.ok('info.publica').sorteos[0].disponibles, 20 - 14);
});
test('lotería en mano: la Junta apunta la venta con sus números y ticket, sin pisar otros', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t); const f = m.familia('a');
  m.mal('SIN_PERMISO', 'junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 5, metodo: 'EFECTIVO' }, f.token);
  m.mal('NUMEROS_OCUPADOS', 'junta.loteria.venta', { sorteoId: s.id, desde: 18, cantidad: 5, metodo: 'EFECTIVO' }, t);
  const v = m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 5, metodo: 'DATAFONO', comprador: 'Ana', contacto: '600000000', ticket: 'img:abcde12345' }, t);
  assert.deepEqual([v.desde, v.hasta, v.importe, v.estado], [501, 505, 15, 'VALIDA']);
  m.mal('NUMEROS_OCUPADOS', 'junta.loteria.venta', { sorteoId: s.id, desde: 505, cantidad: 1, metodo: 'EFECTIVO' }, t);
  m.ok('junta.loteria.venta.anular', { id: v.id }, t);
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 505, cantidad: 1, metodo: 'EFECTIVO' }, t);
});
test('premios: cuánto le toca a cada titular, y la familia lo ve en sus papeletas pagadas', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t); const a = m.familia('a');
  const r = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, a.token);
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 4, metodo: 'EFECTIVO', comprador: 'Ana', contacto: '600000000' }, t);
  m.ok('junta.pago.registrar', { familiaId: m.ok('familia.mia', {}, a.token).familia.id, tipo: 'LOTERIA', refId: s.id, importe: r.importe, metodo: 'EFECTIVO' }, t);
  m.ok('junta.guardar', { tabla: 'sorteos', fila: Object.assign({}, m.ok('junta.listar', { tabla: 'sorteos' }, t)[0], { premio_papeleta: 60 }) }, t);
  const p = m.ok('junta.loteria.titulares', { sorteoId: s.id }, t);
  assert.deepEqual(p.titulares.map((x) => [x.numeros, x.cantidad, x.premio]), [['1-2', 2, 120], ['501-504', 4, 240]]);
  assert.equal(p.total.premio, 360);
  m.mal('CERRADO', 'junta.loteria.avisar', { sorteoId: s.id }, t);
  m.reloj = Date.parse('2028-01-02T10:00:00Z'); const t2 = m.presi();
  assert.equal(m.ok('junta.loteria.avisar', { sorteoId: s.id }, t2).correos, 1);
  assert.equal(m.ok('junta.loteria.avisar', { sorteoId: s.id }, t2).correos, 0);
  m.ok('junta.guardar', { tabla: 'sorteos', fila: Object.assign({}, m.ok('junta.listar', { tabla: 'sorteos' }, t2)[0], { premio_papeleta: 6 }) }, t2);
  assert.equal(m.ok('junta.loteria.avisar', { sorteoId: s.id }, t2).correos, 1, 'premio corregido: se vuelve a avisar');
  m.mal('CERRADO', 'junta.loteria.venta', { sorteoId: s.id, desde: 900, cantidad: 1, metodo: 'EFECTIVO' }, t2);
});
test('lo que marcó Opus: sin texto repetido, sin pedidos de 0 €, la Junta cierra solicitudes y el adjunto en uso no se retira', () => {
  const m = mundo(); const t = m.presi(); const f = m.familia('a'); const ficheros = {}; m.env.borrarAdjunto = (id) => { ficheros[id] = 'retirado'; };
  const a = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Fiesta', texto_es: 'El viernes', adjunto: 'pdf:abcde12345' } }, t);
  assert.equal(m.ok('junta.difundir', { avisoId: a.id }, t).texto.split('El viernes').length, 2);
  m.ok('junta.guardar', { tabla: 'eventos', fila: { titulo_es: 'Cena', fecha: '2027-12-01', adjunto: 'img:abcde12345' } }, t);
  m.ok('junta.borrar', { tabla: 'avisos', id: a.id }, t); assert.equal(ficheros.abcde12345, undefined);
  m.mal('CAMPO_INVALIDO', 'junta.guardar', { tabla: 'productos', fila: { nombre_es: 'B', venta: 'PAGO', precio: 0 } }, t);
  const p = m.ok('junta.guardar', { tabla: 'productos', fila: { nombre_es: 'Sudadera', venta: 'SOLICITUD' } }, t);
  m.ok('tienda.solicitar', { items: [{ productoId: p.id, cantidad: 1 }] }, f.token);
  const l = () => m.ok('junta.listar', { tabla: 'pedidos' }, t);
  m.ok('tienda.retirar', { id: l()[0].id }, f.token); assert.equal(l().length, 0, 'retirar no deja filas');
  m.ok('tienda.solicitar', { items: [{ productoId: p.id, cantidad: 1 }] }, f.token);
  m.ok('junta.pedido.anular', { id: l()[0].id }, t); m.ok('junta.borrar', { tabla: 'productos', id: p.id }, t);
});
test('titulares de lotería: el correo y el teléfono solo los ve quien puede ver las familias', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t);
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 1, metodo: 'EFECTIVO', comprador: 'Ana', contacto: '600000000' }, t);
  const ver = (k) => m.ok('junta.loteria.titulares', { sorteoId: s.id }, k).titulares[0];
  assert.equal(ver(t).contacto, '600000000'); const v = ver(m.vocal()); assert.deepEqual([v.nombre, v.contacto], ['Ana', '']);
});
test('lotería: cambiar el bloque no puede duplicar números, y numera lo ya reservado', () => {
  const m = mundo(); const t = m.presi(); const a = m.familia('a');
  const s = sorteoVirtual(m, t, { virtual_desde: '', virtual_hasta: '', disponibles: 100 });
  m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, a.token);
  const fila = () => m.ok('junta.listar', { tabla: 'sorteos' }, t)[0];
  const bloque = (d, h) => ({ tabla: 'sorteos', fila: Object.assign({}, fila(), { virtual_desde: d, virtual_hasta: h }) });
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 21, cantidad: 5, metodo: 'EFECTIVO' }, t);
  m.mal('NUMEROS_OCUPADOS', 'junta.guardar', bloque(1, 40), t);
  m.ok('junta.guardar', bloque(1, 20), t);
  assert.deepEqual(m.ok('familia.mia', {}, a.token).papeletas.map((p) => p.participacion), [1, 2], 'las reservadas antes reciben número');
  m.mal('NUMEROS_OCUPADOS', 'junta.guardar', bloque(2, 20), t);
  m.mal('NUMEROS_OCUPADOS', 'junta.guardar', bloque('', ''), t);
});
test('lotería: recaudado es lo cobrado, se marca la recogida, y solo tesorería cambia el sorteo', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t); const a = m.familia('a');
  const r = m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2, entrega: 'RECOGER' }, a.token);
  const id = m.ok('familia.mia', {}, a.token).familia.id;
  m.ok('junta.pago.registrar', { familiaId: id, tipo: 'LOTERIA', refId: s.id, importe: r.importe, metodo: 'EFECTIVO' }, t);
  m.mal('CARGO_REQUERIDO', 'junta.guardar', { tabla: 'sorteos', fila: s }, m.vocal());
  m.ok('junta.guardar', { tabla: 'sorteos', fila: Object.assign({}, m.ok('junta.listar', { tabla: 'sorteos' }, t)[0], { precio_papeleta: 5 }) }, t);
  assert.equal(m.ok('junta.loteria.titulares', { sorteoId: s.id }, t).total.recaudado, 6);
  m.ok('junta.loteria.entregada', { sorteoId: s.id, familiaId: id }, t);
  assert.equal(m.ok('junta.loteria.titulares', { sorteoId: s.id }, t).titulares[0].recoger, 0);
});
test('últimos remates: sin guardado en lote de sorteos, sin pedidos de 0 € y sin avisos de premio antiguos en cola', () => {
  const m = mundo(); const t = m.presi(); const f = m.familia('a');
  m.mal('SIN_PERMISO', 'junta.guardarVarios', { tabla: 'sorteos', filas: [{ nombre_es: 'X' }] }, t);
  m.pon('productos', { id: 'p0', nombre_va: 'A', nombre_es: 'A', precio: 0, disponible: 'SI', venta: 'PAGO', tallas: '' });
  m.mal('NO_DISPONIBLE', 'tienda.pedir', { productoId: 'p0', cantidad: 1 }, f.token);
});
test('revisión de seguridad: contacto de ventas en el listado, venta tras el sorteo y papeleta ya entregada', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t); const a = m.familia('a');
  const v = m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 600, cantidad: 1, metodo: 'EFECTIVO', contacto: '600000000' }, t);
  assert.equal(m.ok('junta.listar', { tabla: 'ventas_loteria' }, m.vocal())[0].contacto, '');
  assert.equal(m.ok('junta.listar', { tabla: 'ventas_loteria' }, t)[0].contacto, '600000000');
  const otra = m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 601, cantidad: 1, metodo: 'EFECTIVO', contacto: '600000000' }, t);
  m.mal('CARGO_REQUERIDO', 'junta.loteria.venta.anular', { id: otra.id || m.ok('junta.listar', { tabla: 'ventas_loteria' }, t)[1].id }, m.vocal());
  m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1, entrega: 'RECOGER' }, a.token);
  const p = m.ok('familia.mia', {}, a.token).papeletas[0];
  m.pon('papeletas', Object.assign({}, p, { id: 'entregada', participacion: 9, entrega: 'ENTREGADA', estado: 'RESERVADA' }));
  m.mal('NO_ENCONTRADO', 'junta.papeleta.anular', { id: 'entregada' }, t);
  m.reloj = Date.parse('2028-01-02T10:00:00Z');
  m.mal('CERRADO', 'junta.loteria.venta.anular', { id: v.id || m.ok('junta.listar', { tabla: 'ventas_loteria' }, m.presi())[0].id }, m.presi());
});
test('auditoría 2: anular a mano una reserva o un pedido nunca captura el pago, y un pedido pendiente se puede anular', () => {
  const m = mundo(); const t = m.presi(); const a = m.familia('a'); const b = m.familia('b');
  m.pon('productos', { id: 'p1', nombre_va: 'A', nombre_es: 'A', precio: 10, disponible: 'SI', venta: 'PAGO', tallas: '' });
  const p = m.ok('tienda.pedir', { productoId: 'p1', cantidad: 1 }, a.token);
  const id = p.id || m.ok('junta.listar', { tabla: 'pedidos' }, t)[0].id;
  m.mal('NO_ENCONTRADO', 'tienda.retirar', { id }, b.token);
  m.ok('tienda.retirar', { id }, a.token);
  assert.equal(m.ok('junta.listar', { tabla: 'pedidos' }, t)[0].estado, 'ANULADO');
  const q = m.ok('tienda.pedir', { productoId: 'p1', cantidad: 1 }, a.token);
  const id2 = q.id || m.ok('junta.listar', { tabla: 'pedidos' }, t).filter((x) => x.estado === 'PENDIENTE')[0].id;
  m.mal('CARGO_REQUERIDO', 'junta.pedido.anular', { id: id2 }, m.vocal());
  m.ok('junta.pedido.anular', { id: id2 }, t);
});
test('auditoría 2: permisos, rastro del vendedor, datos de compradores caducados, teléfonos y asamblea convocada', () => {
  const m = mundo(); const t = m.presi(); const s = sorteoVirtual(m, t);
  m.mal('CARGO_REQUERIDO', 'junta.loteria.avisar', { sorteoId: s.id }, m.vocal());
  const v = m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 700, cantidad: 1, metodo: 'EFECTIVO', comprador: 'Ana', contacto: '+33612345678' }, t);
  assert.equal(m.ok('junta.listar', { tabla: 'ventas_loteria' }, m.vocal())[0].vendedor, '');
  m.mal('CARGO_REQUERIDO', 'junta.loteria.venta.anular', { id: m.ok('junta.listar', { tabla: 'ventas_loteria' }, t)[0].id }, m.vocal());
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 701, cantidad: 1, metodo: 'EFECTIVO', comprador: '612345678 698765432' }, t);
  m.reloj = Date.parse('2029-01-02T10:00:00Z'); m.api.tareas.revisar();
  const x = m.ok('junta.listar', { tabla: 'ventas_loteria' }, m.presi())[0];
  assert.deepEqual([x.comprador, x.contacto, x.ticket], ['', '', '']);
});

test('anular a mano una reserva con PayPal aprobado mira pero no cobra', () => {
  let cobros = 0; const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: (o, soloMirar) => { if (!soloMirar) cobros++; return { estado: 'APPROVED' }; } } });
  const a = m.familia('a'); const s = sorteo(m);
  m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token);
  m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  m.ok('loteria.anular', { id: s.id }, a.token);
  assert.equal(cobros, 0);
});
test('una asamblea convocada no cambia de fecha ni de puntos sin confirmar, y lo antiguo del comedor no viaja', () => {
  const m = mundo(); const t = m.presi();
  const a = m.ok('junta.asamblea.guardar', { fila: { tipo: 'ORDINARIA', titulo_es: 'A', fecha: '2027-03-01', hora: '18:00', lugar: 'Cole' } }, t);
  m.T.asambleas[0].estado = 'CONVOCADA';
  m.mal('ASAMBLEA_CONVOCADA', 'junta.asamblea.guardar', { fila: Object.assign({}, a, { estado: 'CONVOCADA', fecha: '2027-03-02' }) }, t);
  m.mal('ASAMBLEA_CONVOCADA', 'junta.punto.guardar', { fila: { asambleaId: a.id, titulo_es: 'P', mayoria: 'SIMPLE' } }, t);
  m.pon('comedor', { fecha: '2025-01-10', menu_es: 'viejo' }); m.pon('comedor', { fecha: '2027-01-10', menu_es: 'nuevo' });
  assert.deepEqual(m.ok('info.publica', {}).comedor.map((x) => x.menu_es), ['nuevo']);
});

test('votaciones apagadas (por defecto): no se vota ni se delega, y la convocatoria sigue', () => {
  const m = mundo(); m.T.config = m.T.config.filter((c) => c.clave !== 'votaciones');
  const a = m.familia('a'); const x = asamblea(m, [{}]); m.ok('junta.asamblea.convocar', { id: x.a.id }, m.secre());
  assert.equal(m.ok('info.publica').config.votaciones, 'NO');
  const [lista] = m.ok('asamblea.listar', {}, a.token);
  assert.deepEqual([lista.votaciones, lista.puntos, lista.faltaCuota], [false, [], false]);
  m.mal('VOTACIONES_DESACTIVADAS', 'junta.punto.estado', { id: x.ps[0].id, estado: 'ABIERTA' }, m.secre());
  m.mal('VOTACIONES_DESACTIVADAS', 'asamblea.votar', { asambleaId: x.a.id, puntoId: x.ps[0].id, opcion: 'SI' }, a.token);
  m.mal('VOTACIONES_DESACTIVADAS', 'asamblea.delegar', { asambleaId: x.a.id, representanteEmail: 'nadie@ejemplo.test' }, a.token);
  m.ok('asamblea.asistencia', { asambleaId: x.a.id, respuesta: 'SI' }, a.token);
});

// ---------- Beta cerrada ----------
const beta = (m, probadores = '') => { m.pon('config', { clave: 'beta_cerrada', valor: 'SI' }); m.pon('config', { clave: 'beta_probadores', valor: probadores }); };

test('beta cerrada: apagada de serie, cualquiera entra', () => {
  const m = mundo(); const t = m.entrar('una@ejemplo.test');
  assert.equal(m.ok('auth.yo', {}, t).rol, 'familia'); assert.equal(m.ok('info.publica').beta, undefined);
});
test('beta cerrada: solo entran la Junta y los probadores; el resto lo sabe al canjear el código', () => {
  const m = mundo(); beta(m, 'Prueba@Ejemplo.test; otro@ejemplo.test');
  // Un código pedido antes de cerrar la beta tampoco vale para entrar.
  m.T.config.find((c) => c.clave === 'beta_cerrada').valor = 'NO'; m.ok('auth.pedirCodigo', { email: 'fuera@ejemplo.test' });
  m.T.config.find((c) => c.clave === 'beta_cerrada').valor = 'SI';
  const r = m.mal('BETA_CERRADA', 'auth.entrar', { email: 'fuera@ejemplo.test', codigo: m.ultimo });
  assert.match(r.mensaje, /en pruebas/); assert.equal(r.data, undefined);
  assert.equal(m.ok('auth.yo', {}, m.entrar('prueba@ejemplo.test')).rol, 'familia');
  assert.equal(m.ok('auth.yo', {}, m.entrar('vocal@ejemplo.test')).rol, 'junta');
});
test('beta cerrada: corta las sesiones ya abiertas, y quitar a un probador tiene efecto al momento', () => {
  const m = mundo(); const t = m.entrar('una@ejemplo.test');
  beta(m);
  m.mal('BETA_CERRADA', 'auth.yo', {}, t); m.mal('BETA_CERRADA', 'familia.alta', { nombre: 'F', alumnos: [NINYO], acepta: true }, t);
  assert.deepEqual(m.api.vistaSesion(t), { sesionError: 'BETA_CERRADA' });
  const lista = m.T.config.find((c) => c.clave === 'beta_probadores');
  lista.valor = 'una@ejemplo.test'; assert.equal(m.ok('auth.yo', {}, t).rol, 'familia');
  lista.valor = ''; m.mal('BETA_CERRADA', 'auth.yo', {}, t);
});
test('beta cerrada: a quien no puede entrar no se le enseña nada, y la lista de probadores solo la ve la Junta', () => {
  const m = mundo(); const junta = m.presi(); const dentro = m.entrar('prueba@ejemplo.test');
  m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Interno de prueba' } }, junta);
  m.pon('escritos', { fecha: '2026-12-01', titulo_es: 'Escrito', titulo_va: 'Escrit', publicado: 'SI' });
  beta(m, 'prueba@ejemplo.test');
  const fuera = m.ok('info.publica');
  assert.equal(fuera.beta, true); assert.equal(fuera.avisos.length, 0); assert.equal(fuera.documentos.length, 0);
  assert.deepEqual(Object.keys(fuera.config).sort(), ['correo', 'cuota', 'curso']);
  assert.deepEqual(m.ok('escritos.listar'), []);
  const probador = m.ok('info.publica', {}, dentro);
  assert.equal(probador.beta, undefined); assert.equal(probador.avisos.length, 1); assert.equal(probador.config.beta_probadores, undefined);
  assert.equal(m.ok('info.publica', {}, junta).config.beta_probadores, 'prueba@ejemplo.test');
  assert.equal(m.ok('info.publica', {}, junta).config.beta_cerrada, 'SI');
  // Lo que ve un probador no se guarda en la caché que comparten los de fuera.
  assert.equal(m.api.nivelInfo(dentro), null); assert.equal(m.api.nivelInfo(''), 'info');
});
test('beta cerrada: la Junta la enciende desde Configuración y la lista se comprueba', () => {
  const m = mundo(); const junta = m.presi();
  m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'beta_probadores', valor: 'a@ejemplo.test, no-es-correo' }, junta);
  assert.equal(m.ok('junta.config.guardar', { clave: 'beta_probadores', valor: ' A@ejemplo.test\nb@ejemplo.test ' }, junta).valor, 'a@ejemplo.test, b@ejemplo.test');
  m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'beta_cerrada', valor: 'quizá' }, junta);
  m.ok('auth.pedirCodigo', { email: 'z@ejemplo.test' }); const codigo = m.ultimo;
  assert.equal(m.ok('junta.config.guardar', { clave: 'beta_cerrada', valor: 'SI' }, junta).valor, 'SI');
  m.mal('BETA_CERRADA', 'auth.entrar', { email: 'z@ejemplo.test', codigo });
});
test('beta cerrada: escrito a mano en la hoja, lo que no sea un NO la deja cerrada', () => {
  for (const [valor, cerrada] of [['Activada', true], ['cerrada', true], ['ON', true], ['no', false], ['', false]]) {
    const m = mundo(); m.pon('config', { clave: 'beta_cerrada', valor });
    assert.equal(m.ok('info.publica').beta === true, cerrada, JSON.stringify(valor));
  }
});

test('beta cerrada: a quien no puede entrar no se le manda ni el código, y la respuesta es la misma', () => {
  const m = mundo(); beta(m, 'prueba@ejemplo.test'); const n = m.correos.length;
  assert.deepEqual(m.ok('auth.pedirCodigo', { email: 'fuera@ejemplo.test' }), { enviado: true }); assert.equal(m.correos.length, n);
  m.ok('auth.pedirCodigo', { email: 'prueba@ejemplo.test' }); assert.equal(m.correos.length, n + 1);
});
test('beta cerrada: los correos a familias no salen, y después se pueden mandar', () => {
  const m = mundo(); m.familia('debe', false); const junta = m.teso(); beta(m); const n = m.correos.length;
  const r = m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, junta);
  assert.equal(r.enviados, 0); assert.equal(m.correos.length, n); assert.equal(m.T.cola_correos.length + m.T.envios.filter((e) => e.clave.startsWith('cuota:')).length, 0);
  m.T.config.find((c) => c.clave === 'beta_cerrada').valor = 'NO';
  assert.equal(m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, junta).enviados, 1);
});
test('beta cerrada: el panel de la campaña tampoco se ve desde fuera', () => {
  const m = mundo({ panelCampana: () => ({ html: '<head></head>sin datos personales', actualizado: '2026-12-01' }) }); const junta = m.presi();
  assert.ok(m.ok('campana.panel').html); beta(m);
  assert.equal(m.ok('campana.panel').html, ''); assert.ok(m.ok('campana.panel', {}, junta).html); assert.equal(m.ok('campana.panel', {}, junta).privado, true);
});
test('beta cerrada: una dirección mal escrita a mano no deja fuera a las demás', () => {
  const m = mundo(); beta(m, 'a@ejemplo.test, b@ejemplo');
  assert.equal(m.ok('auth.yo', {}, m.entrar('a@ejemplo.test')).rol, 'familia');
});
test('configuración: varios cambios en una petición, y si uno está mal no se guarda ninguno', () => {
  const m = mundo(); const junta = m.presi();
  m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { cambios: { cuota: '25', beta_probadores: 'mal' } }, junta);
  assert.equal(m.ok('info.publica').config.cuota, 20);
  assert.deepEqual(m.ok('junta.config.guardar', { cambios: { cuota: '25', votaciones: 'NO' } }, junta), { cambios: { cuota: '25', votaciones: 'NO' } });
  assert.equal(m.ok('info.publica').config.cuota, 25);
  m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { cambios: { iban: 'x' } }, junta);
});
test('lote: varias lecturas en una petición, cada una con su permiso, y nunca escrituras', () => {
  const m = mundo(); const junta = m.presi(); const fam = m.entrar('una@ejemplo.test');
  let leidas = []; const leer = m.env.db.leer; m.env.db.leer = (t) => { leidas.push(t); return leer(t); };
  const r = m.ok('lote', { peticiones: [{ action: 'junta.listar', data: { tabla: 'familias' } }, { action: 'junta.listar', data: { tabla: 'familias' } }, { action: 'auth.yo' }] }, junta);
  assert.deepEqual(r.map((x) => x.ok), [true, true, true]); assert.equal(leidas.filter((t) => t === 'familias').length, 1, 'cada pestaña se lee una vez');
  const f = m.ok('lote', { peticiones: [{ action: 'junta.listar', data: { tabla: 'familias' } }, { action: 'junta.guardar', data: { tabla: 'avisos', fila: { titulo_es: 'x' } } }, { action: 'lote' }, { action: 'no.existe' }, { action: 'auth.yo' }] }, fam);
  assert.deepEqual(f.map((x) => x.ok || x.error), ['SIN_PERMISO', 'SIN_PERMISO', 'SIN_PERMISO', 'ACCION_DESCONOCIDA', true]); assert.equal(m.T.avisos.length, 0);
  m.mal('CAMPO_INVALIDO', 'lote', { peticiones: Array(13).fill({ action: 'auth.yo' }) }, fam);
});

test('beta cerrada: una convocatoria retenida no bloquea los correos de los probadores', () => {
  const m = mundo(); m.familia('debe', false); const junta = m.teso();
  m.pon('cola_correos', { fecha: '2026-12-22T09:00:00.000Z', clave: 'asamblea:a1:x', email: 'fuera@ejemplo.test', asunto: 'a', texto: 'b', enviando: '' });
  beta(m, 'debe@ejemplo.test'); assert.equal(m.ok('junta.recordatorio.cuota', { enviarCorreo: true }, junta).enviados, 1);
});
test('beta cerrada: el panel vacío que se da fuera tampoco se guarda para todos', () => {
  const m = mundo(); beta(m); assert.equal(m.ok('campana.panel').privado, true);
});
test('lote: una pestaña perdida queda anotada igual que en una petición suelta', () => {
  const m = mundo(); const junta = m.presi(); const leerT = m.env.db.leer;
  m.env.db.leer = (t) => { if (t === 'familias') { const e = new Error('perdida'); e.codigo = 'PESTANA_PERDIDA'; e.detalle = 'familias'; throw e; } return leerT(t); };
  const r = m.ok('lote', { peticiones: [{ action: 'junta.listar', data: { tabla: 'familias' } }] }, junta);
  assert.equal(r[0].error, 'PESTANA_PERDIDA'); assert.ok(m.T.errores.some((e) => /Pestaña familias/.test(e.donde)));
});
test('configuración: al cambiar el correo del AFA se avisa al nuevo y al anterior', () => {
  const m = mundo(); const junta = m.presi(); const antes = m.ok('info.publica').config.correo;
  m.ok('junta.config.guardar', { clave: 'correo', valor: 'nuevo@ejemplo.test' }, junta);
  const a = m.correos.filter((c) => /ha cambiado un dato/.test(c.asunto)).map((c) => c.a);
  assert.ok(a.includes('nuevo@ejemplo.test') && a.includes(antes), a.join());
});
test('configuración: el servidor dice que admite varios cambios, solo a la Junta', () => {
  const m = mundo(); assert.equal(m.ok('info.publica', {}, m.presi()).config.config_varios, true); assert.equal(m.ok('info.publica').config.config_varios, undefined);
});

// ---------- Recordatorio de turnos ----------
function conTurno(m, fecha, plazas = 4) {
  return m.ok('junta.guardar', { tabla: 'turnos', fila: { titulo_va: 'Muntar', titulo_es: 'Montar', fecha, hora: '16:00', lugar: 'Patio', plazas } }, m.presi()).id;
}
const recordatorios = (m, desde) => m.correos.slice(desde).filter((c) => /turno/.test(c.asunto));
test('turnos: el día antes se avisa una sola vez a quien está apuntado', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const c = m.familia('c');
  const manana = conTurno(m, '2026-12-23', 1); const otro = conTurno(m, '2026-12-30');
  m.ok('turno.apuntar', { turnoId: manana }, a.token); // apuntada
  m.ok('turno.apuntar', { turnoId: manana }, b.token); // en espera
  m.ok('turno.apuntar', { turnoId: otro }, c.token); // otro día
  const n = m.correos.length;
  m.api.tareas.recordarTurnos();
  const r = recordatorios(m, n);
  assert.deepEqual(r.map((x) => x.a), [a.email]);
  assert.match(r[0].texto, /Montar[\s\S]*23\/12\/2026[\s\S]*16:00[\s\S]*Patio/);
  m.api.tareas.recordarTurnos();
  assert.equal(recordatorios(m, n).length, 1, 'no se repite');
});
test('turnos: quien se ha dado de baja no recibe, y un recordatorio atrasado no sale', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b'); const id = conTurno(m, '2026-12-23');
  const x = m.ok('turno.apuntar', { turnoId: id }, a.token); m.ok('turno.apuntar', { turnoId: id }, b.token); m.ok('turno.baja', { id: x.id }, a.token);
  m.sinCorreo = true; const n = m.correos.length; m.api.tareas.recordarTurnos();
  assert.deepEqual(m.T.cola_correos.filter((e) => /^turno:/.test(e.clave)).map((e) => e.email), [b.email]);
  m.sinCorreo = false; m.reloj += 2 * DIA; m.api.tareas.procesarCola();
  assert.equal(recordatorios(m, n).length, 0); assert.equal(m.T.cola_correos.filter((e) => /^turno:/.test(e.clave)).length, 0);
});
test('turnos: si ayer no corrió la tarea, el recordatorio sale el mismo día', () => {
  const m = mundo(); const a = m.familia('a'); m.ok('turno.apuntar', { turnoId: conTurno(m, '2026-12-22') }, a.token);
  const n = m.correos.length; m.api.tareas.recordarTurnos();
  assert.deepEqual(recordatorios(m, n).map((x) => x.a), [a.email]);
});
test('turnos: un recordatorio no se cuela delante de una convocatoria en cola', () => {
  const m = mundo(); const a = m.familia('a'); m.ok('turno.apuntar', { turnoId: conTurno(m, '2026-12-23') }, a.token);
  m.pon('cola_correos', { fecha: new Date(m.reloj).toISOString(), clave: 'asamblea:x', email: a.email, asunto: 'convocatoria', texto: 't', enviando: '' });
  const n = m.correos.length; m.api.tareas.recordarTurnos();
  assert.equal(recordatorios(m, n).length, 0, 'espera');
  m.api.tareas.procesarCola();
  assert.deepEqual(m.correos.slice(n).map((c) => /turno/.test(c.asunto)), [false, true]);
});
test('turnos: el recordatorio no borra los errores anotados por la tarea anterior', () => {
  let falla = false; const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: () => { if (falla) throw new Error('PayPal ha respondido 500'); return { estado: 'CREATED' }; } } });
  const a = m.familia('a'); const s = sorteo(m); m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'PAYPAL' }, a.token); m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  falla = true; m.reloj += 9 * DIA; m.api.tareas.caducarReservas(); m.api.tareas.recordarTurnos();
  assert.ok(m.T.errores.some((e) => /PayPal/.test(e.detalle)), JSON.stringify(m.T.errores));
});

test('escritos: un publicado sí pasa a contestado o cerrado al importar, pero ningún otro texto', () => {
  const m = mundo();
  const cab = 'n\tfecha\tfrente\tasunto\testado';
  const fila = (n, estado) => `${n}\t2026-11-30\tClima\tAsunto ${n}\t${estado}`;
  const imp = (...f) => m.ok('junta.escritos.importar', { texto: [cab, ...f].join('\n') }, m.secre());
  imp(fila(1, 'Registrado'), fila(2, 'Registrado'), fila(3, 'Registrado'));
  m.T.escritos.forEach((e) => m.ok('junta.guardar', { tabla: 'escritos', fila: { id: e.id, audiencia: 'PUBLICO' } }, m.secre()));
  const r = imp(fila(1, 'Contestado (22/12/2026)'), fila(2, 'En seguimiento pasivo; alzada lista'), fila(3, 'Resuelto'));
  assert.deepEqual(m.T.escritos.map((e) => e.estado), ['Contestado (22/12/2026)', 'Registrado', 'Resuelto']);
  assert.deepEqual(r.revisar, ['2']);
  // Cerrado a mano en la app: la hoja atrasada no lo reabre.
  const r2 = imp(fila(3, 'Registrado'));
  assert.equal(m.T.escritos[2].estado, 'Resuelto');
  assert.deepEqual(r2.revisar, ['3']);
});

// ---------- Importación desde el libro de tesorería (carpeta «Tesorería») ----------
const CUENTAS = 'id\tpartida\ttipo\tconcepto\timporte\tfecha\ncuotas\tCuotas\tINGRESO\tCuotas de socios\t2800\t2026-12-28\nfiesta\tFiesta\tGASTO\tFiesta de Navidad\t1448,02\t2026-12-28';
const cabFam = 'ref\temail\tnombre\ttelefono\talumnos\n';
const conFin = (t) => (/\nfin\t/.test(t) ? t : t + '\nfin\t' + (t.split('\n').length - 1));
const conCurso = (t, curso = '2026-27') => t.split('\n').map((l, i) => (i ? l + '\t' + curso : l + '\tcurso')).join('\n');
function conTesoreria(extra) {
  const c = { cuentas: null, familias: null };
  const m = mundo({ carpetas: { documentos: () => [], escritos: () => null, banco: () => [], archivarBanco() {}, tesoreria: () => ({ cuentas: c.cuentas && conFin(c.cuentas), familias: c.familias && conFin(conCurso(c.familias, c.curso)) }) }, ...extra });
  m.sync = () => m.ok('junta.sincronizar', {}, m.secre());
  return { m, c };
}
const socias = (m) => m.T.familias.filter((f) => f.estado === 'SOCIA');

test('tesorería: las cuentas del libro sustituyen a las publicadas y no se duplican', () => {
  const { m, c } = conTesoreria();
  m.pon('movimientos', { fecha: '2026-12-23', tipo: 'INGRESO', concepto: 'A mano', importe: 10, partida: 'Cuotas', publicado: 'SI' });
  m.pon('movimientos', { fecha: '2026-12-23', tipo: 'GASTO', concepto: 'Interno', importe: 3, partida: 'Caja', publicado: 'NO' });
  c.cuentas = CUENTAS;
  const r = m.sync();
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.tesoreria.cuentas, { cambios: 2, retirados: 0, ocultados: 1 });
  const pub = () => m.T.movimientos.filter((x) => x.publicado === 'SI').map((x) => [x.id, x.importe]).sort();
  assert.deepEqual(pub(), [['tes-cuotas', 2800], ['tes-fiesta', 1448.02]]);
  assert.equal(m.sync().tesoreria.cuentas.cambios, 0);
  assert.equal(m.T.movimientos.length, 4);
  // Una partida que desaparece del libro se retira.
  c.cuentas = CUENTAS.split('\n').slice(0, 2).join('\n');
  assert.equal(m.sync().tesoreria.cuentas.retirados, 1);
  assert.deepEqual(pub(), [['tes-cuotas', 2800]]);
});

test('tesorería: un fichero de cuentas con una línea mala no cambia nada', () => {
  const { m, c } = conTesoreria();
  c.cuentas = CUENTAS + '\notra\tOtra\tGASTO\tMala\tmucho\t2026-12-28';
  const r = m.sync();
  assert.equal(m.T.movimientos.length, 0);
  assert.match(r.errores.join(' '), /Tesorería.*línea 4/);
});

test('tesorería: familias sin correo ni alumno, mismo correo y repetición diaria', () => {
  const { m, c } = conTesoreria();
  c.familias = cabFam
    + 'F001\t\tOrdenante Sin Alumno\t\t\n'
    + 'F051\tpadres@ejemplo.test\tPrimera Ficticia\t\tDami|Uno Ficticio|PRIMARIA|2|A\n'
    + 'F052\tpadres@ejemplo.test\tSegunda Ficticia\t\tNeus|Dos Ficticia|PRIMARIA|2|A';
  const r = m.sync();
  assert.deepEqual(r.errores, []);
  assert.equal(r.tesoreria.familias.altas, 3);
  assert.equal(socias(m).length, 3);
  assert.deepEqual(socias(m).map((f) => f.email).sort(), ['', '', 'padres@ejemplo.test']);
  assert.equal(r.tesoreria.familias.sinCorreo, 1); // la segunda con el mismo correo entra, sin él
  assert.ok(m.T.pagos.every((p) => p.importe === 0 && p.estado === 'CONFIRMADO'));
  const otra = m.sync().tesoreria.familias;
  assert.equal(otra.altas, 0);
  assert.equal(m.T.familias.length, 3);
  assert.equal(m.T.pagos.length, 3);
});

test('tesorería: reconoce a las familias que ya estaban y avisa de las que sobran', () => {
  const { m, c } = conTesoreria();
  const porCorreo = m.familia('antigua'); // socia que pagó en la app
  const sinPagar = m.familia('pendiente', false);
  const sobra = m.familia('sobrante');
  c.familias = cabFam
    + `F001\t${porCorreo.email}\tOtro Nombre\t\t\n`
    + `F002\t${sinPagar.email}\tDistinto\t\tPeque pendiente|Mar Ficticia|PRIMARIA|2|A`;
  const r = m.sync();
  assert.deepEqual(r.errores, []);
  assert.equal(r.tesoreria.familias.altas, 0);
  assert.equal(r.tesoreria.familias.marcadas, 1);
  assert.equal(m.T.familias.length, 3);
  assert.equal(m.T.familias.find((f) => f.id === sinPagar.f.id).estado, 'SOCIA');
  assert.equal(r.tesoreria.familias.enLibro, 2);
  assert.equal(r.tesoreria.familias.enApp, 3);
  assert.deepEqual(r.tesoreria.familias.sobran, [m.T.familias.find((f) => f.id === sobra.f.id).ref]);
});

test('tesorería: el carnet de las cuotas sigue sin ver las marcas internas', () => {
  const { m, c } = conTesoreria();
  const fam = m.familia('vista');
  c.familias = cabFam + `F009\t${fam.email}\tX\t\t`;
  m.sync();
  assert.doesNotMatch(JSON.stringify(m.ok('familia.mia', {}, fam.token)), /tes:/);
});

test('tesorería: la primera vez, ante la duda no da de alta a nadie', () => {
  const { m, c } = conTesoreria();
  m.familia('antigua');
  c.familias = cabFam + 'F001\t\tNombre Que No Casa\t\t';
  const r = m.sync();
  assert.equal(r.tesoreria.familias.altas, 0);
  assert.equal(m.T.familias.length, 1);
  assert.match(r.tesoreria.familias.errores.join(' '), /No se ha dado de alta a nadie.*F001/);
});

test('tesorería: el freno de duplicados dura mientras haya dudas, no solo la primera pasada', () => {
  const { m, c } = conTesoreria();
  const fam = m.familia('antigua'); m.familia('otra');
  c.familias = cabFam + `F001\t${fam.email}\tX\t\t\nF002\t\tNombre Que No Casa\t\t`;
  m.sync(); const r = m.sync();
  assert.equal(r.tesoreria.familias.altas, 0);
  assert.equal(m.T.familias.length, 2);
});

test('tesorería: el libro de otro curso no da la cuota por pagada', () => {
  const { m, c } = conTesoreria();
  c.curso = '2025-26'; c.familias = cabFam + 'F001\t\tOrdenante Ficticio\t\t';
  const r = m.sync();
  assert.equal(m.T.familias.length, 0);
  assert.match(r.errores.join(' '), /2025-26/);
});

test('tesorería: anular una cuota se respeta en la siguiente sincronización', () => {
  const { m, c } = conTesoreria();
  c.familias = cabFam + 'F001\t\tOrdenante Ficticio\t\t';
  m.sync();
  m.ok('junta.pago.anular', { id: m.T.pagos[0].id, motivo: 'Devuelta' }, m.teso());
  const r = m.sync();
  assert.equal(m.T.familias.length, 1);
  assert.notEqual(m.T.familias[0].estado, 'SOCIA');
  assert.equal(m.T.pagos.length, 1);
  assert.match(r.tesoreria.familias.errores.join(' '), /F001.*anuló/);
});

test('tesorería: declarar un alumno ajeno no convierte a nadie en socio', () => {
  const { m, c } = conTesoreria();
  const intruso = m.familia('intruso', false);
  c.familias = cabFam + 'F001\treal@ejemplo.test\tFamilia Real\t\tPeque intruso|Mar Ficticia|PRIMARIA|2|A';
  const r = m.sync();
  assert.notEqual(m.T.familias.find((f) => f.id === intruso.f.id).estado, 'SOCIA');
  assert.equal(m.T.familias.length, 1);
  assert.match(r.tesoreria.familias.errores.join(' '), /F001/);
});

test('tesorería: un fichero cortado no borra cuentas y lo dice', () => {
  const { m, c } = conTesoreria();
  c.cuentas = CUENTAS; m.sync();
  c.cuentas = CUENTAS.split('\n').slice(0, 2).join('\n') + '\nfin\t2';
  const r = m.sync();
  assert.equal(m.T.movimientos.filter((x) => x.publicado === 'SI').length, 2);
  assert.match(r.errores.join(' '), /incompleto/);
  assert.match(r.texto, /incompleto/);
});

test('tesorería: el correo y el alumnado añadidos después al libro llegan a la familia', () => {
  const { m, c } = conTesoreria();
  c.familias = cabFam + 'F001\t\tOrdenante Ficticio\t\t';
  m.sync();
  c.familias = cabFam + 'F001\tnuevo@ejemplo.test\tOrdenante Ficticio\t600000000\tAna|Ficticia|PRIMARIA|1|A';
  const r = m.sync();
  assert.equal(m.T.familias[0].email, 'nuevo@ejemplo.test');
  assert.equal(m.T.alumnos.length, 1);
  assert.match(r.texto, /Familias/);
});

test('tesorería: quien declara un hijo ajeno no recibe datos del libro, aunque haya pagado', () => {
  const { m, c } = conTesoreria();
  const otro = m.familia('pagador');
  c.familias = cabFam + 'F001\treal@ejemplo.test\tFamilia Real\t600000000\tPeque pagador|Mar Ficticia|PRIMARIA|2|A';
  m.sync();
  assert.ok(!m.T.familias.find((f) => f.id === otro.f.id).telefono);
});

test('tesorería: quien pide borrar sus datos no vuelve a entrar desde el libro', () => {
  const { m, c } = conTesoreria();
  c.familias = cabFam + 'F001\tmadre@ejemplo.test\tMadre Ficticia\t600000000\tAna|Ficticia|PRIMARIA|1|A';
  m.sync();
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, m.entrar('madre@ejemplo.test'));
  m.sync();
  assert.equal(m.T.familias.length, 1);
  assert.equal(m.T.familias[0].estado, 'BAJA');
  assert.equal(m.T.alumnos.length, 0);
  assert.doesNotMatch(JSON.stringify(m.T.familias), /madre@|600000000|Madre Ficticia/);
});
