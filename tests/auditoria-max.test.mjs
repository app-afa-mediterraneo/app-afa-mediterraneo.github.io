// Fallos de la auditoría completa del 24/12/2026. Datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import '../js/logica.js';
import '../js/demo.js';

const fuente = readFileSync(new URL('./logica.test.mjs', import.meta.url), 'utf8');
const trozo = fuente.slice(fuente.indexOf('const DIA'), fuente.indexOf('// ---------- Acceso ----------'));
const mundo = new Function('createHmac', 'randomBytes', 'assert', 'const { crearApi, TABLAS } = globalThis.AFALogica;\n' + trozo + '\nreturn mundo')(createHmac, randomBytes, assert);

// Un hijo o hija más en la familia, como si lo hubiera añadido ella.
const hermano = (m, a, nombre = 'Germà') => m.pon('alumnos', { familiaId: a.f.id, nombre, apellidos: 'Mar Ficticia', etapa: 'PRIMARIA', nivel: 4, grupo: 'A' }).id;

// ---------- Dinero ----------
test('cobro en mano: dos cosas iguales se enlazan de una en una; con distintas se elige cuál', () => {
  const m = mundo(); const a = m.familia('a'); const t = m.teso();
  const reg = (x) => ({ familiaId: a.f.id, metodo: 'EFECTIVO', ...x });
  const act = m.pon('actividades', { nombre_va: 'Escacs', nombre_es: 'Ajedrez', precio: 12, abierta: 'SI' });
  const uno = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  const dos = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: hermano(m, a) }, a.token);
  const p1 = m.ok('junta.pago.registrar', reg({ tipo: 'ACTIVIDAD', importe: 12 }), t);
  const p2 = m.ok('junta.pago.registrar', reg({ tipo: 'ACTIVIDAD', importe: 12 }), t);
  assert.deepEqual([p1.refId, p2.refId].sort(), [uno.id, dos.id].sort());
  assert.ok(!p1.sinEnlazar && !p2.sinEnlazar);
  // Dos artículos distintos del mismo precio: no se adivina, pero la Junta los ve y puede elegir.
  const prenda = m.pon('productos', { nombre_va: 'Samarreta', nombre_es: 'Camiseta', precio: 5, disponible: 'SI', tallas: '6, 8' });
  const s = m.ok('tienda.pedir', { productoId: prenda.id, cantidad: 1, talla: '6' }, a.token);
  const o = m.ok('tienda.pedir', { productoId: prenda.id, cantidad: 1, talla: '8' }, a.token);
  assert.equal(m.ok('junta.pago.registrar', reg({ tipo: 'TIENDA', importe: 5 }), t).sinEnlazar, true);
  const lista = m.ok('junta.pago.porcobrar', { familiaId: a.f.id, tipo: 'TIENDA' }, t);
  assert.deepEqual(lista.map((x) => [x.refId, x.importe]), [[s.id, 5], [o.id, 5]]);
  assert.match(lista[1].detalle, /Camiseta.*8/);
  assert.equal(m.ok('junta.pago.registrar', reg({ tipo: 'TIENDA', importe: 5, refId: o.id }), t).refId, o.id);
  m.mal('CARGO_REQUERIDO', 'junta.pago.porcobrar', { familiaId: a.f.id, tipo: 'TIENDA' }, m.vocal());
  m.mal('SIN_PERMISO', 'junta.pago.porcobrar', { familiaId: a.f.id, tipo: 'TIENDA' }, a.token);
});

// ---------- Correo ----------
// Gmail: 100 correos al día, 40 se reservan. Con cuota 42 salen 2 y el resto queda en cola.
const conCola = (cuota = 42) => { const m = mundo({ cuotaCorreo: () => cuota }); const t = m.presi(); for (const n of ['a', 'b', 'c', 'd', 'e', 'f']) m.familia(n); m.correos.length = 0; return { m, t }; };
const sinTexto = (m, t) => [...m.correos, ...m.T.cola_correos].filter((c) => c.texto.includes(t)).length;

test('una dirección que Gmail rechaza no bloquea la cola: el resto sale y queda anotada', () => {
  const m = mundo(); const t = m.presi(); for (const n of ['a', 'b', 'c']) m.familia(n);
  const real = m.env.enviarCorreo;
  m.env.enviarCorreo = (a, asunto, texto) => { if (a === 'a@ejemplo.test') throw new Error('Invalid email'); real(a, asunto, texto); };
  m.correos.length = 0;
  const r = m.ok('junta.difundir', { texto: 'Hola', asunto: 'Aviso', enviarCorreo: true }, t);
  assert.deepEqual(m.correos.map((c) => c.a).sort(), ['b@ejemplo.test', 'c@ejemplo.test']);
  assert.deepEqual([r.enviados, r.pendientes], [2, 1]);
  assert.deepEqual(m.T.cola_correos.map((c) => c.email), ['a@ejemplo.test']);
  assert.ok(m.T.errores.some((e) => e.donde === 'Correo' && /aviso:|texto:/.test(e.detalle)), JSON.stringify(m.T.errores));
});

test('sin cupo, un fallo no sigue insistiendo con los demás', () => {
  let quedan = 100; const m = mundo({ cuotaCorreo: () => quedan }); const t = m.presi(); for (const n of ['a', 'b', 'c']) m.familia(n);
  let intentos = 0; m.env.enviarCorreo = () => { intentos++; quedan = 0; throw new Error('Service invoked too many times'); };
  m.ok('junta.difundir', { texto: 'Hola', asunto: 'Aviso', enviarCorreo: true }, t);
  assert.equal(intentos, 1);
  assert.equal(m.T.cola_correos.length, 3);
});

test('una dirección mal escrita en la hoja no entra en la cola, y si ya estaba se quita', () => {
  const m = mundo(); const t = m.presi(); m.familia('a');
  m.pon('familias', { ref: 'F-9000', email: 'mal@gmail,com', nombre: 'M', estado: 'SOCIA', curso: '2026-27', consentimiento: 'v', comunicaciones: 'SI' });
  m.pon('cola_correos', { id: 'vieja', fecha: '2026-12-20', clave: 'aviso:z', email: 'otra mal@ejemplo.test', asunto: 'x', texto: 'y', enviando: '' });
  m.correos.length = 0;
  m.ok('junta.difundir', { texto: 'Hola', asunto: 'Aviso', enviarCorreo: true }, t);
  assert.deepEqual(m.correos.map((c) => c.a), ['a@ejemplo.test']);
  assert.ok(m.T.errores.some((e) => /mal@gmail,com/.test(e.detalle)), 'queda anotada con la dirección');
  m.api.tareas.procesarCola();
  assert.equal(m.T.cola_correos.length, 0);
});

test('borrar un aviso, evento, sorteo o encuesta retira lo que seguía en cola', () => {
  const { m, t } = conCola();
  const hacer = (tabla, fila, campo) => {
    const f = m.ok('junta.guardar', { tabla, fila }, t);
    m.ok('junta.difundir', { [campo]: f.id, asunto: 'x', enviarCorreo: true }, t);
    assert.ok(m.T.cola_correos.length > 0, tabla + ': queda algo en cola');
    m.ok('junta.borrar', { tabla, id: f.id }, t);
    assert.equal(m.T.cola_correos.length, 0, tabla);
  };
  hacer('eventos', { titulo_es: 'Cena', fecha: '2027-03-01' }, 'eventoId');
  hacer('avisos', { titulo_es: 'Aviso', texto_es: 'x' }, 'avisoId');
  hacer('sorteos', { nombre_es: 'Niño', numero: '1', fecha: '2027-03-01', precio_papeleta: 3, disponibles: 5, abierto: 'SI' }, 'sorteoId');
  hacer('encuestas', { pregunta_es: '¿Sí?', opciones: 'Sí;No', abierta: 'SI' }, 'encuestaId');
});

test('corregir un aviso y reenviarlo cambia lo que seguía en cola; copiar para WhatsApp no la vacía', () => {
  const { m, t } = conCola();
  const av = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Reunión', texto_es: 'a las 17:00' } }, t);
  m.ok('junta.difundir', { avisoId: av.id, asunto: 'Reunión', enviarCorreo: true }, t);
  m.ok('junta.guardar', { tabla: 'avisos', fila: Object.assign({}, av, { texto_es: 'a las 18:00' }) }, t);
  const antes = m.T.cola_correos.length;
  m.ok('junta.difundir', { avisoId: av.id }, t);
  assert.equal(m.T.cola_correos.length, antes, 'sin enviarCorreo no se toca la cola');
  m.correos.length = 0;
  m.ok('junta.difundir', { avisoId: av.id, asunto: 'Reunión', enviarCorreo: true }, t);
  assert.ok(m.T.cola_correos.length > 0 && m.correos.length > 0);
  assert.equal(sinTexto(m, '17:00'), 0, 'nadie recibe ya la hora antigua');
  assert.equal(sinTexto(m, '18:00'), m.correos.length + m.T.cola_correos.length);
});

test('volver a convocar con otra hora retira la convocatoria antigua que seguía en cola', () => {
  const { m, t } = conCola();
  const a = m.ok('junta.asamblea.guardar', { fila: { titulo_es: 'A', fecha: '2027-06-01', hora: '17:00', lugar: 'Cole', orden_del_dia_es: 'Cuentas' } }, t);
  m.ok('junta.asamblea.convocar', { id: a.id, enviarCorreo: true }, t);
  assert.ok(m.T.cola_correos.length > 0);
  m.ok('junta.asamblea.guardar', { fila: Object.assign({}, a, { estado: 'CONVOCADA', hora: '18:00' }), confirmar: true }, t);
  const antes = m.T.cola_correos.length;
  m.ok('junta.asamblea.convocar', { id: a.id, previo: true, enviarCorreo: true }, t);
  assert.equal(m.T.cola_correos.length, antes, 'la previsualización no toca la cola');
  m.correos.length = 0;
  m.ok('junta.asamblea.convocar', { id: a.id, enviarCorreo: true }, t);
  assert.ok(m.T.cola_correos.length > 0 && m.correos.length > 0);
  assert.equal(sinTexto(m, '17:00'), 0, 'nadie recibe ya la hora antigua');
});

// ---------- Privacidad ----------
test('eliminar la cuenta borra también la ficha antigua que quedó en baja al unirse a otra familia', () => {
  const m = mundo(); const a = m.familia('a'); const b = m.familia('b', false);
  m.ok('familia.union.pedir', { nombre: 'Persona B', telefono: '600000001', alumno: { nombre: 'Peque a', apellidos: 'Mar Ficticia', etapa: 'PRIMARIA', nivel: 2 }, privacidad: true }, b.token);
  const s = m.T.tutores.find((x) => x.email === 'b@ejemplo.test');
  m.pon('tutores', { familiaId: b.f.id, email: 'invitada@ejemplo.test', nombre: 'Invitada', telefono: '600000002', estado: 'INVITADO', consentimiento: '' });
  m.ok('familia.union.responder', { id: s.id, acepta: true }, a.token);
  assert.equal(m.T.familias.find((f) => f.id === b.f.id).estado, 'BAJA');
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, b.token);
  const vieja = m.T.familias.find((f) => f.id === b.f.id);
  assert.deepEqual([vieja.email, vieja.nombre, vieja.telefono, vieja.consentimiento], ['', 'Familia suprimida', '', '']);
  assert.ok(!m.T.alumnos.some((x) => x.familiaId === b.f.id), 'sin alumnado de la ficha antigua');
  assert.ok(!m.T.tutores.some((x) => x.familiaId === b.f.id), 'sin invitaciones colgando de la ficha antigua');
  assert.ok(m.T.alumnos.some((x) => x.familiaId === a.f.id), 'la familia de la otra persona no se toca');
  assert.equal(m.T.familias.find((f) => f.id === a.f.id).email, 'a@ejemplo.test');
});

// ---------- Seguridad ----------
const DIA = 86400000;
const sorteo = (m, o = {}) => m.pon('sorteos', { nombre_va: 'S', nombre_es: 'S', numero: '12345', fecha: '2027-01-10', precio_papeleta: 3, disponibles: 5, abierto: 'SI', ...o });
const sorteoVirtual = (m, t) => m.ok('junta.guardar', { tabla: 'sorteos', fila: { nombre_es: 'Niño', numero: '1', fecha: '2027-12-31', precio_papeleta: 3, virtual_desde: 1, virtual_hasta: 20, abierto: 'SI' } }, t);
// Pide códigos y entra hasta que el servidor diga que no.
const entradas = (m, email) => {
  for (let n = 0; n < 40; n++) {
    m.reloj += 16 * 60000;
    const r = m.pide('auth.pedirCodigo', { email });
    if (!r.ok) return [n, r.error];
    m.ok('auth.entrar', { email, codigo: m.ultimo });
  }
  return [40, null];
};

test('pedir un código y entrar sin parar no agota el correo de todo el AFA', () => {
  const m = mundo(); const a = m.familia('a'); m.reloj += DIA + 60000;
  assert.deepEqual(entradas(m, 'a@ejemplo.test'), [8, 'DEMASIADAS_ENTRADAS']);
  m.reloj += DIA + 60000;
  assert.deepEqual(entradas(m, 'presi@ejemplo.test'), [20, 'DEMASIADAS_ENTRADAS']);
  // Eliminar la cuenta no pone el contador a cero, y el correo no queda escrito.
  m.reloj += DIA + 60000; const tk = m.entrar('a@ejemplo.test');
  for (let i = 0; i < 6; i++) { m.reloj += 16 * 60000; m.ok('auth.pedirCodigo', { email: 'a@ejemplo.test' }); m.ok('auth.entrar', { email: 'a@ejemplo.test', codigo: m.ultimo }); }
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, tk);
  assert.ok(!m.T.accesos.some((x) => x.email === 'a@ejemplo.test'));
  assert.deepEqual(entradas(m, 'a@ejemplo.test'), [1, 'DEMASIADAS_ENTRADAS']);
});

test('un vocal no puede rechazar un pago dando de baja la inscripción', () => {
  const m = mundo(); const a = m.familia('a');
  const act = m.pon('actividades', { nombre_va: 'X', nombre_es: 'X', precio: 12, abierta: 'SI' });
  const i = m.ok('actividad.inscribir', { actividadId: act.id, alumnoId: a.alumno }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'ACTIVIDAD', refId: i.id, metodo: 'TRANSFERENCIA' }, a.token);
  m.mal('CARGO_REQUERIDO', 'junta.inscripcion.baja', { id: i.id }, m.vocal());
  assert.equal(m.T.pagos.find((x) => x.id === p.id).estado, 'PENDIENTE');
  assert.equal(m.ok('junta.inscripcion.baja', { id: i.id }, m.teso()).estado, 'BAJA');
});

test('la foto del tiquet de una venta no se retira por borrar un aviso que la use', () => {
  const m = mundo(); const t = m.presi(); const retirados = []; m.env.borrarAdjunto = (id) => { retirados.push(id); };
  const s = sorteoVirtual(m, t);
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 1, metodo: 'DATAFONO', ticket: 'img:tiquet12345' }, t);
  const a = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'x', adjunto: 'img:tiquet12345' } }, m.vocal());
  m.ok('junta.borrar', { tabla: 'avisos', id: a.id }, m.vocal());
  assert.deepEqual(retirados, []);
});

// ---------- Dinero ----------
test('quien cambia de PayPal a transferencia no es cobrado también por PayPal', () => {
  let cobros = 0;
  const m = mundo({ paypal: { crear: () => ({ ordenId: 'O1', url: 'https://www.paypal.com/x' }), comprobar: (o, soloMirar) => { if (!soloMirar) cobros++; return { estado: 'APPROVED' }; } } });
  const a = m.familia('a', false);
  const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token);
  m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, a.token);
  m.api.tareas.cobrarPaypal();
  assert.equal(cobros, 0);
});

test('si se corta justo al confirmar, no se revenden las papeletas ni se paga dos veces el pedido', () => {
  const m = mundo(); const a = m.familia('a'); const s = sorteo(m);
  const prod = m.pon('productos', { nombre_va: 'P', nombre_es: 'P', precio: 5, disponible: 'SI' });
  m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 2 }, a.token);
  const lo = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token);
  const pe = m.ok('tienda.pedir', { productoId: prod.id, cantidad: 1 }, a.token);
  const pg = m.ok('pago.notificar', { tipo: 'TIENDA', refId: pe.id, metodo: 'TRANSFERENCIA' }, a.token);
  // El pago quedó confirmado, pero la segunda escritura no llegó a hacerse.
  for (const id of [lo.id, pg.id]) m.T.pagos.find((x) => x.id === id).estado = 'CONFIRMADO';
  m.mal('YA_PAGADA', 'pago.notificar', { tipo: 'TIENDA', refId: pe.id, metodo: 'TRANSFERENCIA' }, a.token);
  m.reloj += 10 * DIA;
  m.api.tareas.revisar();
  m.api.tareas.caducarReservas();
  assert.deepEqual(m.T.papeletas.map((x) => x.estado), ['PAGADA', 'PAGADA']);
  assert.equal(m.T.pedidos[0].estado, 'PAGADO');
});

test('con dos órdenes de PayPal, la que está en trámite se mira primero y no se cobran las dos', () => {
  const estados = {}; const capturadas = []; let n = 0; let pid = '';
  const m = mundo({ paypal: {
    crear: () => { const o = 'O' + (++n); estados[o] = 'CREATED'; return { ordenId: o, url: 'https://www.paypal.com/x' }; },
    comprobar: (o, soloMirar) => {
      if (estados[o] !== 'APPROVED') return { estado: estados[o] };
      if (soloMirar) return { estado: 'APPROVED' };
      capturadas.push(o); return { estado: 'COMPLETED', moneda: 'EUR', importe: '20.00', pagoId: pid };
    },
  } });
  const a = m.familia('a', false);
  const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'PAYPAL' }, a.token); pid = p.id;
  m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  m.ok('pago.paypal.crear', { pagoId: p.id }, a.token);
  estados.O2 = 'PENDING'; m.api.tareas.cobrarPaypal();
  estados.O1 = 'APPROVED'; m.api.tareas.cobrarPaypal();
  assert.deepEqual(capturadas, []);
  assert.match(m.T.pagos[0].paypal_orden, /^O2 /);
});

test('tareas pendientes: avisa de una transferencia de lotería a punto de caducar, salvo que ya esté en el banco', () => {
  const m = mundo(); const a = m.familia('a'); const s = sorteo(m, { fecha: '2027-06-01' });
  m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 1 }, a.token);
  const p = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: s.id, metodo: 'TRANSFERENCIA' }, a.token);
  const tarea = () => m.ok('junta.pendientes', {}, m.teso()).filter((x) => /Lotería por transferencia a punto de caducar/.test(x.titulo_es)).map((x) => x.n);
  assert.deepEqual(tarea(), []);
  m.reloj += 5 * DIA;
  assert.deepEqual(tarea(), [1]);
  m.pon('banco', { fecha: '2026-12-23', importe: 3, referencia: p.referencia, estado: 'PENDIENTE' });
  assert.deepEqual(tarea(), []);
});

// ---------- Correo ----------
test('el plazo de la convocatoria cuenta que hoy quedan menos envíos que un día entero', () => {
  const m = mundo(); const t = m.presi();
  for (let i = 0; i < 100; i++) m.pon('familias', { ref: 'F-' + (1000 + i), email: `f${i}@ejemplo.test`, nombre: 'F', estado: 'SOCIA', curso: '2026-27' });
  const a = m.ok('junta.asamblea.guardar', { fila: { titulo_es: 'A', fecha: '2027-06-01', hora: '17:00', lugar: 'Cole', orden_del_dia_es: 'x' } }, t);
  assert.equal(m.ok('junta.asamblea.convocar', { id: a.id, previo: true, enviarCorreo: true }, t).dias, 2);
  assert.equal(m.ok('junta.asamblea.convocar', { id: a.id, previo: true }, t).dias, 0);
});

test('caducar muchas reservas apunta el rastro de una vez', () => {
  const m = mundo(); const a = m.familia('a'); const s = sorteo(m, { disponibles: 10 });
  m.ok('loteria.reservar', { sorteoId: s.id, cantidad: 6 }, a.token);
  let lotes = 0; let filas = 0;
  m.env.db.insertarVarios = (t, l) => { if (t === 'auditoria') { lotes++; filas += l.length; } l.forEach((f) => m.T[t].push({ ...f })); };
  const antes = m.T.auditoria.length; m.reloj += 8 * DIA;
  assert.equal(m.api.tareas.caducarReservas().caducadas, 6);
  assert.deepEqual([lotes, filas, m.T.auditoria.length - antes], [1, 6, 6]);
});

// ---------- Privacidad ----------
test('las peticiones para unirse sin resolver se borran a los 90 días', () => {
  const m = mundo();
  const pon = (email, estado, consentimiento) => m.pon('tutores', { familiaId: '', email, nombre: 'N · pide: Hija', telefono: '600000000', estado, consentimiento });
  pon('vieja@ejemplo.test', 'SOLICITADO', 'v1 2026-08-01T10:00:00.000Z');
  pon('nueva@ejemplo.test', 'SOLICITADO', 'v1 2026-12-01T10:00:00.000Z');
  pon('sinfecha@ejemplo.test', 'SOLICITADO', '');
  pon('activa@ejemplo.test', 'ACTIVO', 'v1 2026-08-01T10:00:00.000Z');
  m.api.tareas.revisar();
  assert.deepEqual(m.T.tutores.map((x) => x.email).sort(), ['activa@ejemplo.test', 'nueva@ejemplo.test', 'sinfecha@ejemplo.test']);
});

test('los datos de compradores de un sorteo borrado también se purgan', () => {
  const m = mundo(); const retirados = []; m.env.borrarAdjunto = (id) => { retirados.push(id); return true; };
  m.pon('ventas_loteria', { fecha: '2026-08-01', sorteoId: 'ya-no-existe', comprador: 'Ana', contacto: '600000000', ticket: 'img:tiquet99999', estado: 'ANULADA' });
  m.pon('ventas_loteria', { fecha: '2026-12-01', sorteoId: 'tampoco', comprador: 'Bea', contacto: '600000001', ticket: '', estado: 'ANULADA' });
  m.api.tareas.revisar();
  assert.deepEqual(m.T.ventas_loteria.map((v) => [v.comprador, v.contacto, v.ticket]), [['', '', ''], ['Bea', '600000001', '']]);
  assert.deepEqual(retirados, ['tiquet99999']);
});

// ---------- Rendimiento ----------
test('inicio: el servidor dice a las socias si hay asamblea convocada o encuesta abierta', () => {
  const m = mundo(); const a = m.familia('a');
  const dato = (tk) => { const i = m.ok('info.publica', {}, tk); return [i.hayAsamblea, i.hayEncuesta]; };
  assert.deepEqual(dato(), [undefined, undefined]);
  assert.deepEqual(dato(a.token), [false, false]);
  m.pon('asambleas', { titulo_es: 'A', estado: 'CONVOCADA', fecha: '2027-01-10', hora: '17:00', lugar: 'Cole' }); m.pon('encuestas', { pregunta_es: 'E', opciones: 'Sí;No', abierta: 'SI' });
  assert.deepEqual(dato(a.token), [true, true]);
});

test('la app trata como lectura todo lo que el servidor trata como lectura', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const re = new RegExp(app.match(/var SOLO_LECTURA = \/(.+)\/\r?\n/)[1]);
  assert.deepEqual(globalThis.AFALogica.LECTURAS.filter((a) => !re.test(a)), []);
});

test('cobro en mano: «otra cosa» no enlaza con nada aunque el importe coincida', () => {
  const m = mundo(); const a = m.familia('a'); const t = m.teso();
  const prod = m.pon('productos', { nombre_va: 'P', nombre_es: 'P', precio: 5, disponible: 'SI' });
  const pe = m.ok('tienda.pedir', { productoId: prod.id, cantidad: 1 }, a.token);
  const p = m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo: 'TIENDA', importe: 5, metodo: 'EFECTIVO', sinEnlazar: true }, t);
  assert.deepEqual([p.sinEnlazar, p.refId], [true, '']);
  assert.equal(m.ok('junta.pago.porcobrar', { familiaId: a.f.id, tipo: 'TIENDA' }, t)[0].refId, pe.id);
});

// ---------- Pantallas ----------
test('un dato no válido se nombra como lo ve la persona, en su idioma', () => {
  const m = mundo(); const a = m.familia('a');
  assert.equal(m.mal('CAMPO_INVALIDO', 'familia.rectificar', { telefono: '1234' }, a.token).mensaje, 'Dato no válido (teléfono)');
  assert.equal(m.mal('CAMPO_INVALIDO', 'familia.rectificar', { telefono: '1234', lang: 'va' }, a.token).mensaje, 'Dada no vàlida (telèfon)');
  assert.equal(m.mal('CAMPO_INVALIDO', 'familia.rectificar', { nombre: '' }, a.token).mensaje, 'Dato no válido (nombre)');
  assert.equal(m.mal('CAMPO_INVALIDO', 'junta.guardar', { tabla: 'avisos', fila: {} }, m.vocal()).mensaje, 'Dato no válido (título)');
  // Un nombre sin traducción se deja como está.
  assert.equal(m.mal('CAMPO_INVALIDO', 'junta.config.guardar', { clave: 'voto_valido', valor: 'quizá' }, m.teso()).mensaje, 'Dato no válido (voto_valido)');
});

// ---------- Revisión de la v31 (24/12) ----------
test('«Tareas pendientes» no se cae si un pago de lotería tiene la fecha vacía o mal escrita', () => {
  const m = mundo(); const a = m.familia('a'); const t = m.teso();
  for (const fecha of ['', 'el lunes', '2026-13-01']) m.pon('pagos', { familiaId: a.f.id, tipo: 'LOTERIA', metodo: 'TRANSFERENCIA', estado: 'PENDIENTE', importe: 3, fecha });
  assert.ok(Array.isArray(m.ok('junta.pendientes', {}, t)));
});

test('reenviar «solo socias» no borra de la cola lo que aún no ha salido a las demás familias', () => {
  const m = mundo({ cuotaCorreo: () => 42 }); const t = m.presi(); m.familia('a'); m.familia('b'); m.familia('c', false); m.familia('d', false); m.correos.length = 0;
  const av = m.ok('junta.guardar', { tabla: 'avisos', fila: { titulo_es: 'Aviso', texto_es: 'Texto inicial', audiencia: 'PUBLICO', fecha: '2027-01-10' } }, t);
  const enCola = () => m.T.cola_correos.map((c) => c.email).sort();
  m.ok('junta.difundir', { avisoId: av.id, asunto: 'Aviso', enviarCorreo: true }, t);
  assert.deepEqual(enCola(), ['c@ejemplo.test', 'd@ejemplo.test']);
  m.ok('junta.difundir', { avisoId: av.id, asunto: 'Aviso', enviarCorreo: true, soloSocios: true }, t);
  assert.deepEqual(enCola(), ['c@ejemplo.test', 'd@ejemplo.test']);
  // Si se corrige el texto, el antiguo ya no sale.
  m.ok('junta.guardar', { tabla: 'avisos', fila: { id: av.id, texto_es: 'Texto corregido' } }, t);
  m.ok('junta.difundir', { avisoId: av.id, asunto: 'Aviso', enviarCorreo: true, soloSocios: true }, t);
  assert.ok(!m.T.cola_correos.some((c) => c.texto.includes('Texto inicial')), JSON.stringify(m.T.cola_correos));
});

test('cobro en mano de lotería: el pago ya avisado se puede elegir aunque haya otra reserva sin pagar', () => {
  const m = mundo(); const a = m.familia('a'); const t = m.teso();
  const so = m.pon('sorteos', { nombre_va: 'Nadal', nombre_es: 'Navidad', numero: '12345', fecha: '2099-01-01', precio_papeleta: 3, disponibles: 50, abierto: 'SI' });
  m.ok('loteria.reservar', { sorteoId: so.id, cantidad: 2 }, a.token);
  const avisado = m.ok('pago.notificar', { tipo: 'LOTERIA', refId: so.id, metodo: 'TRANSFERENCIA' }, a.token);
  m.ok('loteria.reservar', { sorteoId: so.id, cantidad: 1 }, a.token);
  const lista = m.ok('junta.pago.porcobrar', { familiaId: a.f.id, tipo: 'LOTERIA' }, t);
  assert.deepEqual(lista.map((x) => x.importe).sort(), [3, 6]);
  const p = m.ok('junta.pago.registrar', { familiaId: a.f.id, tipo: 'LOTERIA', importe: 6, metodo: 'EFECTIVO', refId: lista.find((x) => x.importe === 6).refId }, t);
  assert.equal(p.id, avisado.id);
  assert.equal(p.estado, 'CONFIRMADO');
  assert.deepEqual(m.T.papeletas.map((x) => x.estado).sort(), ['PAGADA', 'PAGADA', 'RESERVADA']);
});

test('extracto: un ingreso con «saldo» y año de dos cifras no se pierde', () => {
  const m = mundo();
  const r = m.ok('junta.banco.cruzar', { texto: 'Fecha;Concepto;Importe\n20/12/26;Transferencia saldo cuota;20,00\n21/12/2026;Ingreso;25,00' }, m.teso());
  assert.equal(r.confirmables.length + r.dudosos.length + r.sinPago.length, 2);
});

test('la pestaña de errores, que puede llevar correos de familias, solo la lee quien gestiona', () => {
  const m = mundo();
  m.mal('CARGO_REQUERIDO', 'junta.listar', { tabla: 'errores' }, m.vocal());
  m.ok('junta.listar', { tabla: 'errores' }, m.presi());
});

test('al suprimir una cuenta, la auditoría dice si se borró la familia entera o solo una persona', () => {
  const m = mundo(); const a = m.familia('a');
  m.ok('familia.tutor.invitar', { nombre: 'Pareja', email: 'pareja@ejemplo.test' }, a.token);
  const otra = m.aceptar('pareja@ejemplo.test');
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, a.token);
  m.ok('datos.suprimir', { confirmar: 'SUPRIMIR' }, otra);
  assert.deepEqual(m.T.auditoria.filter((x) => x.accion === 'datos.suprimir').map((x) => x.objeto.replace(/^\S+ /, '')), ['solo una persona', 'familia entera']);
});

test('quién soy, de paso: la misma respuesta que auth.yo, y avisa si la sesión ya no vale', () => {
  const vistos = []; const m = mundo({ visto: (h) => vistos.push(h) }); const a = m.familia('a'); vistos.length = 0;
  assert.deepEqual(m.api.vistaSesion(a.token), { sesion: m.ok('auth.yo', {}, a.token) });
  assert.equal(vistos.length, 2, 'cuenta como persona vista');
  assert.deepEqual(m.api.vistaSesion('token-falso'), { sesionError: 'SESION_REQUERIDA' });
});

// ---------- Aplicación web ----------
const web = (f) => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const bloque = (s, n) => s.split(`/* ini:${n} */`)[1].split(`/* fin:${n} */`)[0];
const paciencia = () => Function(web('app.js').split('  function conPaciencia(')[1].split('  function copia(')[0].replace(/^/, 'function conPaciencia(') + '; return conPaciencia')();

test('si Google rechaza la petición, la app reintenta sola, pero solo lo que no puede duplicarse', async () => {
  const conPaciencia = paciencia();
  const corte = (reintentable = true) => Object.assign(new Error('SIN_CONEXION'), { reintentable });
  let n = 0; const alTercero = async () => { if (n++ < 2) throw corte(); return { ok: true }; };
  assert.deepEqual(await conPaciencia(alTercero, () => {}, async () => {}, true), { ok: true });
  assert.equal(n, 3);
  n = 0; await assert.rejects(conPaciencia(alTercero, () => {}, async () => {}, false)); assert.equal(n, 1);
  n = 0; await assert.rejects(conPaciencia(async () => { n++; throw corte(); }, () => {}, async () => {}, true)); assert.equal(n, 3, 'se rinde al tercero');
  n = 0; await assert.rejects(conPaciencia(async () => { n++; throw corte(false); }, () => {}, async () => {}, true)); assert.equal(n, 1, 'una espera agotada no se repite');
});

test('se repiten las lecturas y los envíos con identificador; pedir o canjear el código, no', () => {
  const app = web('app.js'); const re = new RegExp(app.match(/var SOLO_LECTURA = \/(.+)\/\r?\n/)[1]);
  const seRepite = new Function('SOLO_LECTURA', bloque(app, 'repetir') + '\nreturn seRepite')(re);
  assert.ok(seRepite('info.publica', false) && seRepite('familia.mia', false) && seRepite('auth.yo', false));
  assert.ok(!seRepite('auth.pedirCodigo', false) && !seRepite('auth.entrar', false), 'gastaría correos o el código');
  assert.ok(seRepite('tienda.pedir', true) && !seRepite('tienda.pedir', false));
});

test('la cesta de la tienda se conserva al entrar y no pasa a otra persona', () => {
  const cestaAlCambiar = new Function(bloque(web('familia.js'), 'cesta') + '\nreturn cestaAlCambiar')();
  const cesta = [{ n: 1 }];
  assert.equal(cestaAlCambiar(cesta, '', 'a@ejemplo.test'), cesta, 'quien entra para enviarla no la pierde');
  assert.equal(cestaAlCambiar(cesta, 'a@ejemplo.test', 'a@ejemplo.test'), cesta);
  assert.deepEqual(cestaAlCambiar(cesta, 'a@ejemplo.test', 'b@ejemplo.test'), []);
  assert.deepEqual(cestaAlCambiar(cesta, 'a@ejemplo.test', ''), []);
});

test('tras entrar desde una pantalla, un solo «Volver» lleva a la anterior', () => {
  const pila = [{ hash: '', state: null }]; let i = 0; const oyentes = [];
  const location = { get hash() { return pila[i].hash; } };
  const history = { get state() { return pila[i].state; }, replaceState(s, _, url) { pila[i] = { hash: url || pila[i].hash, state: s }; }, back() { i--; oyentes.forEach((f) => f()); } };
  const ir = (hash) => { pila.splice(i + 1); pila.push({ hash, state: null }); i++; oyentes.forEach((f) => f()); };
  const AFA = {}; let pintadas = 0;
  const anotar = new Function('AFA', 'history', 'location', 'pintar', bloque(web('app.js'), 'historial') + '\nreturn anotarProfundidad')(AFA, history, location, () => pintadas++);
  anotar(); oyentes.push(anotar);
  ir('#/pagos'); ir('#/acceso'); AFA.sustituir('#/pagos');
  assert.equal(location.hash, '#/pagos');
  history.back();
  assert.equal(location.hash, '', 'vuelve a Inicio a la primera');
  // Si el destino no es la pantalla anterior, sustituye como siempre.
  ir('#/acceso'); AFA.sustituir('#/cuenta'); assert.equal(location.hash, '#/cuenta'); history.back(); assert.equal(location.hash, '');
});

test('extracto: la cabecera «Saldo disponible» con año corto sigue sin ser un ingreso', () => {
  const m = mundo();
  const r = m.ok('junta.banco.cruzar', { texto: 'Saldo disponible;20/12/26;1.234,56\nFecha;Concepto;Importe\n21/12/2026;Ingreso;25,00' }, m.teso());
  assert.equal(r.confirmables.length + r.dudosos.length + r.sinPago.length, 1);
});

test('sesión caducada: se avisa aunque otra petición la haya cerrado antes', async () => {
  const fuenteApp = web('app.js');
  const codigo = 'function confirmarSesion() {' + fuenteApp.split('  function confirmarSesion() {')[1].split('  AFA.esSocia')[0];
  const probar = async (alResponder) => {
    const avisos = [];
    const f = new Function('AFA', 'DEMO', 'SIN_SESION', 'avisoFlotante', 'cerrarSesion', 'ponerSesion', 'alResponder', 'var token = "t"\n' + codigo
      + 'AFA.api = function () { return Promise.resolve().then(function () { token = alResponder; return { sesionError: "SESION_CADUCADA" } }) }\nreturn confirmarSesion');
    await f({ t: (va, es) => es }, false, /^SESION/, (x) => avisos.push(x), () => {}, () => {}, alResponder)();
    return avisos.length;
  };
  assert.equal(await probar('t'), 1);
  assert.equal(await probar(null), 1, 'ya cerrada por otra petición');
  assert.equal(await probar('otra'), 0, 'entró otra persona');
});

test('la demo (beta) no comparte almacén con la app real en la misma dirección', () => {
  const trozo = web('app.js').split('  var almacen = {')[1].split('  AFA.almacen = almacen')[0];
  const claves = (DEMO) => { const usadas = []; const ls = { getItem: (k) => usadas.push(k), setItem: (k) => usadas.push(k), removeItem: (k) => usadas.push(k) };
    const a = new Function('DEMO', 'localStorage', 'var almacen = {' + trozo + '\nreturn almacen')(DEMO, ls); a.leer('token'); a.poner('token', 'x'); a.poner('token', null); return usadas; };
  assert.deepEqual(claves(false), ['afa_app_token', 'afa_app_token', 'afa_app_token']);
  assert.ok(claves(true).every((k) => !k.startsWith('afa_app_')), 'la demo pisa la sesión real');
});

test('sin window.confirm nativo en la web (usa ui.confirmar)', () => {
  for (const f of ['app.js', 'familia.js', 'admin.js', 'expedientes.js', 'participacion.js']) {
    assert.ok(!web(f).includes('window.confirm('), `window.confirm en ${f}`);
  }
});

test('Codigo.gs cachea info.publica 1 h, frena visto() con caché y poda en tareaDiaria', () => {
  const gs = readFileSync(new URL('../apps-script/Codigo.gs', import.meta.url), 'utf8');
  assert.ok(gs.includes('guardarTrozos_(cache, nivelInfo, version, salida, 3600)'), 'TTL de info.publica debe ser 1 h');
  const vistoFn = gs.split('visto: function (huella) {')[1].split('vistos: function () {')[0];
  assert.ok(vistoFn.includes('CacheService.getScriptCache()'), 'visto() debe frenar lecturas repetidas con CacheService');
  assert.ok(gs.includes('function podarVistos_()'), 'falta podarVistos_()');
  const diaria = gs.split('function tareaDiaria() {')[1].split('function podarVistos_() {')[0];
  assert.ok(diaria.includes('podarVistos_'), 'tareaDiaria debe ejecutar podarVistos_');
});

// ---------- Auditoría v40: seguridad, lógica, rendimiento y móvil ----------
import vm from 'node:vm';

function crearDomSimulado(opciones = {}) {
  class NodoTexto {
    constructor(t) { this.nodeType = 3; this.data = String(t); this.parentNode = null; }
    get textContent() { return this.data; }
    set textContent(v) { this.data = String(v ?? ''); }
    remove() { if (this.parentNode) this.parentNode._quitar(this); }
  }
  const casaSimple = (n, s) => {
    if (!n || n.nodeType !== 1) return false;
    s = s.trim();
    if (s === 'dialog[open]') return n.tagName === 'DIALOG' && !!n.open;
    if (s === 'option[selected]') return n.tagName === 'OPTION' && n.hasAttribute('selected');
    if (s === 'input.codigo') return n.tagName === 'INPUT' && n.classList.contains('codigo');
    if (s.startsWith('#')) return n.id === s.slice(1);
    if (s.startsWith('.')) return n.classList.contains(s.slice(1));
    return n.tagName === s.toUpperCase();
  };
  const casa = (n, sel) => sel.split(',').some((parte) => {
    const trozos = parte.trim().split(/\s+/);
    let cur = n;
    if (!casaSimple(cur, trozos[trozos.length - 1])) return false;
    for (let i = trozos.length - 2; i >= 0; i--) {
      cur = cur.parentNode;
      while (cur && !casaSimple(cur, trozos[i])) cur = cur.parentNode;
      if (!cur) return false;
    }
    return true;
  });
  class Elemento {
    constructor(tag) {
      this.nodeType = 1;
      this.tagName = String(tag).toUpperCase();
      this.id = '';
      this.className = '';
      this.dataset = {};
      this.attrs = {};
      this.oyentes = {};
      this.childNodes = [];
      this.parentNode = null;
      this.hidden = false;
      this.disabled = false;
      this.required = false;
      this.open = false;
      this.type = this.tagName === 'BUTTON' ? 'submit' : '';
      this.name = '';
      this._val = '';
      this.defaultValue = '';
      this.checked = false;
      this.defaultChecked = false;
      this._sel = false;
      this.defaultSelected = false;
      const st = {};
      this.style = new Proxy(st, {
        get: (o, k) => (k === 'setProperty' ? (p, v) => { o[p] = String(v); } : (o[k] ?? '')),
        set: (o, k, v) => { o[k] = String(v ?? ''); return true; },
      });
      this.classList = {
        _s: () => new Set(String(this.className || '').split(/\s+/).filter(Boolean)),
        add: (...cs) => { const s = this.classList._s(); cs.forEach((c) => c && s.add(c)); this.className = [...s].join(' '); },
        remove: (...cs) => { const s = this.classList._s(); cs.forEach((c) => s.delete(c)); this.className = [...s].join(' '); },
        contains: (c) => this.classList._s().has(c),
        toggle: (c, f) => { const s = this.classList._s(); const on = f === undefined ? !s.has(c) : !!f; on ? s.add(c) : s.delete(c); this.className = [...s].join(' '); return on; },
      };
    }
    get isConnected() { let p = this; while (p.parentNode) p = p.parentNode; return p.tagName === 'DOCUMENT' || p.tagName === 'BODY'; }
    get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    get options() { return this.tagName === 'SELECT' ? this.children.filter((c) => c.tagName === 'OPTION') : []; }
    get selected() {
      if (this.tagName !== 'OPTION') return this._sel;
      const p = this.parentNode;
      if (p && p.tagName === 'SELECT' && !p.options.some((o) => o._sel)) return p.options[0] === this;
      return this._sel;
    }
    set selected(v) { this._sel = !!v; }
    get selectedIndex() { return this.options.findIndex((o) => o.selected); }
    get value() {
      if (this.tagName === 'SELECT') { const o = this.options.find((x) => x.selected); return o ? o.value : ''; }
      return this._val;
    }
    set value(v) {
      const s = v == null ? '' : String(v);
      if (this.tagName === 'SELECT') {
        let hit = false;
        this.options.forEach((o) => { o._sel = !hit && o.value === s; if (o._sel) hit = true; });
        if (!hit) this.options.forEach((o) => { o._sel = false; });
      } else this._val = s;
    }
    get elements() { return this.querySelectorAll('input, select, textarea, button'); }
    get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
    set textContent(v) { this.replaceChildren(...(v === '' || v == null ? [] : [new NodoTexto(v)])); }
    _quitar(c) { const i = this.childNodes.indexOf(c); if (i >= 0) { this.childNodes.splice(i, 1); c.parentNode = null; } }
    appendChild(c) {
      if (!c) return c;
      if (c.parentNode) c.parentNode._quitar(c);
      c.parentNode = this;
      this.childNodes.push(c);
      return c;
    }
    append(...xs) { xs.forEach((x) => { if (x != null) this.appendChild(x instanceof Elemento || x instanceof NodoTexto ? x : new NodoTexto(x)); }); }
    replaceChildren(...xs) { this.childNodes.slice().forEach((c) => { c.parentNode = null; }); this.childNodes = []; this.append(...xs); }
    remove() { if (this.parentNode) this.parentNode._quitar(this); }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
      if (k === 'href') this.href = String(v);
      if (k === 'name') this.name = String(v);
      if (k === 'type') this.type = String(v);
    }
    getAttribute(k) { return k === 'id' ? this.id : k === 'class' ? this.className : (this.attrs[k] ?? null); }
    removeAttribute(k) { delete this.attrs[k]; }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); }
    addEventListener(t, fn) { (this.oyentes[t] = this.oyentes[t] || []).push(fn); }
    removeEventListener(t, fn) { this.oyentes[t] = (this.oyentes[t] || []).filter((x) => x !== fn); }
    dispatchEvent(ev) {
      ev.target = ev.target || this;
      ev.currentTarget = this;
      ev.preventDefault = ev.preventDefault || (() => { ev.defaultPrevented = true; });
      (this.oyentes[ev.type] || []).slice().forEach((fn) => fn.call(this, ev));
      return !ev.defaultPrevented;
    }
    click() { this.dispatchEvent({ type: 'click' }); }
    focus() {}
    select() {}
    scrollIntoView() {}
    showModal() { this.open = true; }
    close() { if (!this.open) return; this.open = false; this.dispatchEvent({ type: 'close' }); }
    closest(sel) { let cur = this; while (cur && cur.nodeType === 1) { if (casa(cur, sel)) return cur; cur = cur.parentNode; } return null; }
    querySelectorAll(sel) {
      const out = [];
      const rec = (n) => { n.children.forEach((c) => { if (casa(c, sel)) out.push(c); rec(c); }); };
      rec(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }
  class ElementoLI extends Elemento {}
  const doc = new Elemento('document');
  const head = doc.appendChild(new Elemento('head'));
  const body = doc.appendChild(new Elemento('body'));
  doc.documentElement = { lang: 'es', clientWidth: 375 };
  doc.head = head;
  doc.body = body;
  doc.adoptedStyleSheets = [];
  doc.visibilityState = 'visible';
  doc.createElement = (t) => (String(t).toLowerCase() === 'li' ? new ElementoLI('li') : new Elemento(t));
  doc.createElementNS = (_, t) => new Elemento(t);
  doc.createTextNode = (t) => new NodoTexto(t);
  doc.getElementById = (id) => doc.querySelector('#' + id);
  ['cinta', 'cabecera', 'principal', 'barra', 'lateral', 'avisos-flotantes', 'tirar', 'saltar'].forEach((id) => {
    const e = doc.createElement('div'); e.id = id; body.appendChild(e);
  });
  const ls = {};
  Object.assign(ls, opciones.localStorage || {});
  const winOyentes = {};
  let hashActual = opciones.hash || '#/inicio';
  let stateActual = null;
  const location = {
    protocol: 'https:', origin: 'https://app-afa-mediterraneo.github.io', pathname: '/', search: opciones.search || '',
    get href() { return this.origin + this.pathname + this.search + hashActual; },
    get hash() { return hashActual; },
    set hash(v) { const nuevo = v.startsWith('#') ? v : '#' + v; if (nuevo === hashActual) return; hashActual = nuevo; (winOyentes.hashchange || []).slice().forEach((f) => f({ type: 'hashchange' })); },
    assign(u) { this.asignada = u; },
    reload() { this.recargada = true; },
  };
  const history = {
    get state() { return stateActual; },
    replaceState(s, _, url) { stateActual = s; if (url && url.startsWith('#')) hashActual = url; },
    back() {},
  };
  const ctx = vm.createContext({
    Node: Elemento, HTMLLIElement: ElementoLI, CSSStyleSheet: class { replaceSync() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    URL, URLSearchParams, TextDecoder, Intl, Blob, AbortController, Math, Date, JSON, Promise, Object, Array, String, Number, Boolean, RegExp, Map, Set, Error,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    console: { log() {}, warn() {}, error() {} },
    setTimeout: (fn) => { if (opciones.ejecutarTimers) fn(); return 1; }, clearTimeout() {},
    scrollY: 0,
    matchMedia: () => ({ matches: false }),
    navigator: { standalone: false, clipboard: { writeText: async () => {} } },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
    sessionStorage: { getItem: () => null, setItem() {} },
    document: doc, location, history,
    fetch: opciones.fetch || (async () => ({ ok: true, text: async () => JSON.stringify({ ok: true, data: {} }) })),
    AFA_CONFIG: opciones.config || { apiUrl: 'https://script.google.com/macros/s/ficticio/exec' },
    AFAQR: { crear: () => ({ size: 1, get: () => false }) },
    addEventListener: (t, fn) => { (winOyentes[t] = winOyentes[t] || []).push(fn); },
    removeEventListener: (t, fn) => { winOyentes[t] = (winOyentes[t] || []).filter((x) => x !== fn); },
    scrollTo() {},
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx._disparar = (t, ev = {}) => (winOyentes[t] || []).slice().forEach((fn) => fn(Object.assign({ type: t }, ev)));
  ctx._ls = ls;
  return ctx;
}
const esperar = () => new Promise((r) => setImmediate(r));

test('v40: compartir reclamación en Junta no falla por ReferenceError y protege las de solo socias', async () => {
  const ctx = crearDomSimulado();
  vm.runInContext(web('app.js'), ctx);
  vm.runInContext(web('expedientes.js'), ctx);

  const compartidos = [];
  ctx.AFA.sesion = { email: 'secre@ejemplo.test', rol: 'junta', cargo: 'Secretaría', todo: false };
  ctx.AFA.urlApp = 'https://app-afa-mediterraneo.github.io/';
  ctx.AFA.ui.compartir = (titulo, texto, ops) => { compartidos.push({ titulo, texto, ops }); };
  const datos = {
    escritos: [{ id: 'e1', n: '1', fecha: '2026-11-10', frente: 'Climatización', asunto: 'Escrito clima', estado: 'PENDIENTE', audiencia: 'SOCIOS' }],
    reclamaciones: [
      { id: 'r1', frente: 'Climatización', titulo_es: 'Clima aulas', situacion_es: 'Detalle interno socias', siguiente_paso_es: 'Reunión', audiencia: 'SOCIOS', actualizado: '2026-12-01' },
      { id: 'r2', frente: 'Patio', titulo_es: 'Sombra patio', situacion_es: 'Detalle público', audiencia: 'PUBLICO', actualizado: '2026-12-02' },
    ],
  };
  ctx.AFA.api = async (action, d) => (action === 'escritos.listar' ? datos : datos[d.tabla]);
  ctx.AFA.iniciar();

  // Vista Junta: pulsar Compartir en ambas reclamaciones no lanza ReferenceError y marca soloSocios cuando toca.
  ctx.AFA.ir('junta-escritos');
  await esperar(); await esperar();
  const botonesJunta = ctx.document.getElementById('principal').querySelectorAll('button').filter((b) => b.textContent === 'Compartir');
  assert.equal(botonesJunta.length, 2);
  botonesJunta[0].click();
  botonesJunta[1].click();
  assert.equal(compartidos.length, 2);
  assert.equal(compartidos[0].ops && compartidos[0].ops.soloSocios, true);
  assert.ok(compartidos[0].texto.includes('#/escritos?frente=Climatizaci%C3%B3n'));
  assert.equal(compartidos[1].ops && compartidos[1].ops.soloSocios, false);

  // Vista Familia con filtro inicial: también protege soloSocios y los controles nacen con su valor por defecto.
  compartidos.length = 0;
  ctx.AFA.ir('escritos', { frente: 'climatizacion' });
  await esperar(); await esperar();
  const botonesFam = ctx.document.getElementById('principal').querySelectorAll('button').filter((b) => b.textContent === 'Compartir');
  botonesFam[0].click();
  botonesFam[1].click();
  assert.equal(compartidos[0].ops && compartidos[0].ops.soloSocios, false, 'la más reciente es PUBLICO');
  assert.equal(compartidos[1].ops && compartidos[1].ops.soloSocios, true, 'la segunda es SOCIOS');
  const selFrente = ctx.document.getElementById('principal').querySelector('select');
  assert.ok(selFrente.options.every((o) => o.selected === o.defaultSelected), 'control() debe fijar defaultSelected');
  assert.match(web('expedientes.js'), /max-height:88dvh/);
  assert.match(web('expedientes.js'), /safe-area-inset-bottom/);
});

test('v40: importar censo descarta columnas sensibles en el navegador y eventos avisan si falta el IBAN', async () => {
  const ctx = crearDomSimulado();
  vm.runInContext(web('app.js'), ctx);
  vm.runInContext(web('participacion.js'), ctx);
  ctx.AFA.sesion = { email: 'secre@ejemplo.test', rol: 'junta', cargo: 'Secretaría', todo: false };
  let enviado = '';
  ctx.AFA.api = async (action, d) => {
    if (action === 'junta.socios.importar') { enviado = d.texto; return { altas: 1, existentes: 0, marcadas: 0, errores: [] }; }
    if (action === 'info.publica') return { config: {}, eventos: [{ id: 'ev1', titulo_es: 'Cena', fecha: '2099-05-10', inscripcion: 'SI', precio: 5, plazas: 20 }] };
    if (action === 'familia.mia') return { asistentes: [{ id: 'as1', eventoId: 'ev1', estado: 'APUNTADO', personas: 1, importe: 5 }], pagos: [{ id: 'p1', tipo: 'EVENTO', refId: 'as1', metodo: 'TRANSFERENCIA', estado: 'PENDIENTE', importe: 5, referencia: 'AFA-EV' }] };
    if (action === 'pago.datos') return { titular: 'AFA CEIP Mediterráneo', iban: '' };
    return {};
  };
  ctx.AFA.iniciar();

  // 1) Censo con Pagada + Apellidos + IBAN + Observaciones: las columnas extra no salen del navegador.
  ctx.AFA.ir('junta-importar-socios');
  await esperar(); await esperar();
  const area = ctx.document.getElementById('principal').querySelector('textarea');
  area.value = 'Correo;Nombre;Apellidos;Teléfono;Pagada;IBAN;Observaciones\nana@ejemplo.test;Ana;Ficticia Mar;600111222;SI;ES9900000000000000000000;Dato médico ficticio';
  ctx.document.getElementById('principal').querySelectorAll('button').find((b) => b.textContent === 'Revisar').click();
  ctx.document.getElementById('principal').querySelectorAll('button').find((b) => b.textContent === 'Importar').click();
  await esperar();
  assert.ok(enviado && !enviado.includes('ES990000') && !enviado.includes('Dato médico') && !enviado.toLowerCase().includes('iban'), 'no debe enviar columnas extra: ' + enviado);
  assert.ok(enviado.includes('Ana Ficticia Mar'), 'une Nombre y Apellidos: ' + enviado);
  const m = mundo();
  const r = m.ok('junta.socios.importar', { texto: enviado }, m.secre());
  assert.equal(r.altas, 1);
  assert.equal(m.T.familias.find((f) => f.email === 'ana@ejemplo.test').estado, 'SOCIA');

  // 2) Lista sin cabecera cuyo primer correo empieza por «pagado@» no entra por error como censo crudo.
  enviado = '';
  area.value = 'pagado@ejemplo.test;Familia Ficticia;600111333;Nota privada que no debe salir';
  ctx.document.getElementById('principal').querySelectorAll('button').find((b) => b.textContent === 'Revisar').click();
  ctx.document.getElementById('principal').querySelectorAll('button').find((b) => b.textContent === 'Importar').click();
  await esperar();
  assert.ok(enviado && !enviado.includes('Nota privada'), 'no debe filtrar notas en lista sin cabecera: ' + enviado);

  // 3) Diálogo de transferencia en eventos sin IBAN configurado muestra aviso claro.
  ctx.AFA.ir('inscripciones-eventos');
  await esperar(); await esperar();
  ctx.document.getElementById('principal').querySelectorAll('button').find((b) => b.textContent === 'Ver cómo pagar').click();
  await esperar(); await esperar();
  const dlg = ctx.document.querySelector('dialog[open]');
  assert.ok(dlg && /todavía no ha puesto la cuenta/i.test(dlg.textContent), dlg && dlg.textContent);
});

test('v40: un Vocal no ve el ticket de ventas ajenas y el enlace al ticket valida el identificador de Drive', () => {
  const m = mundo(); const presi = m.presi(); const vocal = m.vocal();
  const s = sorteoVirtual(m, presi);
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 501, cantidad: 1, metodo: 'DATAFONO', ticket: 'img:tiquetAjeno123' }, presi);
  m.ok('junta.loteria.venta', { sorteoId: s.id, desde: 502, cantidad: 1, metodo: 'DATAFONO', ticket: 'img:tiquetPropio45' }, vocal);
  const paraVocal = m.ok('junta.listar', { tabla: 'ventas_loteria' }, vocal);
  assert.equal(paraVocal.find((v) => v.desde === 501).ticket, '');
  assert.equal(paraVocal.find((v) => v.desde === 502).ticket, 'img:tiquetPropio45');
  assert.equal(m.ok('junta.listar', { tabla: 'ventas_loteria' }, presi).find((v) => v.desde === 501).ticket, 'img:tiquetAjeno123');

  const adminSrc = web('admin.js');
  assert.doesNotMatch(adminSrc, /texto\(v\.ticket\)\.split\(':'\)\[1\]/, 'admin.js debe validar el id del ticket antes de formar la URL');
  assert.match(adminSrc, /noopener noreferrer/);
});

test('v40: Codigo.gs no guarda ok:true en la caché de idempotencia si SpreadsheetApp.flush() falla', () => {
  const codigo = readFileSync(new URL('../apps-script/Codigo.gs', import.meta.url), 'utf8');
  const logica = readFileSync(new URL('../apps-script/Logica.gs', import.meta.url), 'utf8');
  const cache = {}; const props = { HOJA_ID: 'h1', SECRETO: 'sec1', SECRETO_SESION: 'sec2' }; const hojas = {};
  for (const [t, cols] of Object.entries(globalThis.AFALogica.TABLAS)) {
    const c = [cols.slice()];
    hojas[t] = {
      c, gid: Object.keys(hojas).length + 1,
      getName: () => t, getSheetId: () => hojas[t].gid, getMaxRows: () => 200, getMaxColumns: () => Math.max(26, cols.length + 5),
      getLastRow: () => c.length, getLastColumn: () => Math.max(1, ...c.map((r) => r.length)),
      getDataRange: () => ({ getValues: () => c.map((r) => r.slice()) }),
      getRange: (f, col, a = 1, b = 1) => ({
        getValues: () => Array.from({ length: a }, (_, i) => Array.from({ length: b }, (_, j) => (c[f - 1 + i] || [])[col - 1 + j] ?? '')),
        getValue: () => ((c[f - 1] || [])[col - 1] ?? ''),
        setValues: (v) => { v.forEach((r, i) => { while (c.length < f + i) c.push([]); r.forEach((x, j) => { c[f - 1 + i][col - 1 + j] = typeof x === 'string' ? x.replace(/^'/, '') : x; }); }); },
        setNumberFormat() { return this; }, setNumberFormats() { return this; }, setValue(v) { this.setValues([[v]]); return this; },
      }),
      insertRowsAfter() {}, insertColumnsAfter() {},
    };
  }
  hojas.config.c.push(['curso', 'curso', '2026-27', '']);
  hojas.junta.c.push(['j1', 'junta@ejemplo.test', 'Junta', 'Presidencia']);
  let fallaFlush = true;
  const ss = { getSpreadsheetTimeZone: () => 'Europe/Madrid', getSheetByName: (n) => hojas[n] || null, getSheets: () => Object.values(hojas) };
  const ctx = vm.createContext({
    console: { log() {}, error() {} },
    SpreadsheetApp: { openById: () => ss, flush: () => { if (fallaFlush) throw new Error('Fallo temporal de Sheets'); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'JSON' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => randomBytes(16).toString('hex'), Charset: { UTF_8: 'utf8' }, computeHmacSha256Signature: (t, k) => [...createHmac('sha256', k).update(t, 'utf8').digest()].map((x) => (x > 127 ? x - 256 : x)), formatDate: (d) => d.toISOString().slice(0, 10) },
  });
  vm.runInContext(logica, ctx); vm.runInContext(codigo, ctx);
  const t = Date.now();
  const hex = Buffer.from('junta@ejemplo.test').toString('latin1').split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  const cuerpo = `v2.${hex}.${t}.${t + 3600000}.1`;
  const tk = `${cuerpo}.${createHmac('sha256', props.SECRETO_SESION).update('TOKEN|' + cuerpo).digest('hex')}`;
  const pedir = (peticion) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'junta.guardar', token: tk, data: { lang: 'es', peticion, tabla: 'avisos', fila: { titulo_es: 'Aviso prueba' } } }) } }).t);

  const r1 = pedir('peticionfalla1');
  assert.equal(r1.ok, false);
  assert.equal(r1.error, 'ERROR_INTERNO');
  fallaFlush = false;
  const r2 = pedir('peticionfalla1');
  assert.equal(r2.ok, false, 'no debe devolver ok:true si flush() falló');
  assert.equal(r2.error, 'COMPROBAR');

  const ok1 = pedir('peticionbien2');
  assert.equal(ok1.ok, true);
  const ok2 = pedir('peticionbien2');
  assert.deepEqual(ok2, ok1);
});

test('v40: al arrancar con sesión y caché que cambian a la vez no repinta dos veces ni con la sesión vieja, ni falla si había una lectura en vuelo', async () => {
  const sesionVieja = { email: 'a@ejemplo.test', rol: 'familia', familia: { id: 'f1', nombre: 'Familia A', estado: 'PENDIENTE_PAGO', socia: false, consentimiento: 'v1' } };
  const sesionNueva = { email: 'a@ejemplo.test', rol: 'familia', familia: { id: 'f1', nombre: 'Familia A', estado: 'SOCIA', socia: true, consentimiento: 'v1' } };
  const publicoGuardado = { t: Date.now() - 120000, d: { config: { curso: '2026-27' }, avisos: [{ id: 'av1', fecha: '2026-12-20', titulo_es: 'Viejo' }], eventos: [], sorteos: [], documentos: [] } };
  const ctx = crearDomSimulado({
    ejecutarTimers: false,
    localStorage: {
      afa_app_token: 'tok-ficticio',
      afa_app_sesion: JSON.stringify(sesionVieja),
      'afa_app_info.publicaes': JSON.stringify(publicoGuardado),
    },
    fetch: async (url) => {
      if (String(url) === 'sw.js') return { ok: true, text: async () => '' };
      const resp = {
        ok: true,
        data: { config: { curso: '2026-27' }, avisos: [{ id: 'av2', fecha: '2026-12-25', titulo_es: 'Nuevo' }], eventos: [], sorteos: [], documentos: [] },
        sesion: sesionNueva,
      };
      return { ok: true, json: async () => resp, text: async () => JSON.stringify(resp) };
    },
  });
  vm.runInContext(web('app.js'), ctx);
  const pintadas = [];
  ctx.AFA.pantalla('inicio', {
    zona: 'familia', titulo: 'Inicio', icono: 'inicio', menu: true,
    render: (c) => ctx.AFA.api('info.publica').then((d) => { pintadas.push([d.avisos[0].titulo_es, ctx.AFA.esSocia()]); c.append(d.avisos[0].titulo_es); }),
  });
  ctx.AFA.iniciar();
  for (let i = 0; i < 6; i++) await esperar();
  // 1.ª pintada al instante con lo guardado; 2.ª y única tras llegar el servidor, ya con socia=true (nunca ['Nuevo', false] ni triple pintada).
  assert.deepEqual(pintadas, [['Viejo', false], ['Nuevo', true]]);

  // Si una petición de info.publica sigue en vuelo (!ok) y falla, una llamada con yo:true no la trata como copia vieja resuelta.
  ctx.AFA.limpiarCache();
  let llamada = 0;
  ctx.fetch = async () => {
    llamada++;
    const resp = llamada === 1
      ? { ok: false, error: 'ERROR_INTERNO', mensaje: 'Fallo' }
      : { ok: true, data: { config: { curso: '2026-27' }, avisos: [], eventos: [], sorteos: [], documentos: [] }, sesion: sesionNueva };
    return { ok: true, json: async () => resp, text: async () => JSON.stringify(resp) };
  };
  let sinCapturar = false;
  const onRej = () => { sinCapturar = true; };
  process.on('unhandledRejection', onRej);
  try {
    const p1 = ctx.AFA.api('info.publica').catch(() => 'fallo1');
    const p2 = ctx.AFA.api('info.publica', null, true);
    assert.equal(await p1, 'fallo1');
    const r2 = await p2;
    await esperar();
    assert.equal(r2.sesion.familia.socia, true);
    assert.equal(sinCapturar, false, 'no debe dejar una promesa rechazada sin capturar');
  } finally {
    process.off('unhandledRejection', onRej);
  }
});

test('v40: móvil: filtros de listado no bloquean cambio de idioma ni recarga, y tirar para actualizar limpia en touchcancel', async () => {
  const ctx = crearDomSimulado();
  vm.runInContext(web('app.js'), ctx);
  ctx.AFA.pantalla('inicio', {
    zona: 'familia', titulo: 'Inicio', icono: 'inicio', menu: true,
    render(c) {
      const barra = ctx.document.createElement('div'); barra.className = 'adm-barra';
      const s1 = ctx.document.createElement('select');
      ['', 'SOCIA'].forEach((v, i) => { const o = ctx.document.createElement('option'); o.value = v; o.defaultSelected = i === 0; s1.appendChild(o); });
      barra.appendChild(s1);
      const filtros = ctx.document.createElement('div'); filtros.className = 'exp-filtros';
      const s2 = ctx.document.createElement('select');
      ['', 'clima'].forEach((v, i) => { const o = ctx.document.createElement('option'); o.value = v; o.defaultSelected = i === 0; s2.appendChild(o); });
      filtros.appendChild(s2);
      c.append(barra, filtros);
    },
  });
  ctx.AFA.iniciar();
  await esperar();
  const selects = ctx.document.getElementById('principal').querySelectorAll('select');
  selects[0].value = 'SOCIA';
  selects[1].value = 'clima';
  ctx.AFA.ponerIdioma('va');
  assert.equal(ctx.AFA.lang, 'va', 'cambiar un filtro de listado no debe abrir confirmación de pérdida de datos');
  assert.equal(ctx.document.querySelector('dialog[open]'), null);

  // Tirar para actualizar: touchcancel, subir de vuelta y arrastre horizontal ocultan el indicador.
  const tirar = ctx.document.getElementById('tirar');
  ctx._disparar('touchstart', { touches: [{ clientX: 100, clientY: 40 }] });
  ctx._disparar('touchmove', { touches: [{ clientX: 102, clientY: 140 }] });
  assert.ok(Number(tirar.style.opacity) > 0);
  ctx._disparar('touchcancel', { touches: [] });
  assert.equal(Number(tirar.style.opacity), 0, 'touchcancel debe ocultar #tirar');
  assert.equal(tirar.style.transform, '');

  ctx._disparar('touchstart', { touches: [{ clientX: 100, clientY: 40 }] });
  ctx._disparar('touchmove', { touches: [{ clientX: 100, clientY: 140 }] });
  ctx._disparar('touchmove', { touches: [{ clientX: 100, clientY: 45 }] });
  assert.equal(Number(tirar.style.opacity), 0, 'subir el dedo de vuelta debe ocultar #tirar');

  ctx._disparar('touchstart', { touches: [{ clientX: 50, clientY: 40 }] });
  ctx._disparar('touchmove', { touches: [{ clientX: 190, clientY: 100 }] });
  assert.equal(Number(tirar.style.opacity), 0, 'un gesto horizontal no debe activar tirar para actualizar');
});

test('v40: sw.js entrega la copia guardada si el servidor de archivos responde 502 o 503', async () => {
  const oyentes = {};
  const self = { addEventListener: (n, f) => { oyentes[n] = f; }, location: { origin: 'https://x' }, skipWaiting() {}, clients: { claim() {} } };
  const guardadas = { 'https://x/js/app.js': 'COPIA_APP' };
  const caches = { match: async (u) => guardadas[u], open: async () => ({ put: async () => {}, add: async () => {} }), keys: async () => [], delete: async () => {} };
  const fallo503 = { ok: false, status: 503, redirected: false };
  new Function('self', 'caches', 'fetch', 'setTimeout', 'clearTimeout', 'Request', 'Response', readFileSync(new URL('../sw.js', import.meta.url), 'utf8'))(
    self, caches, async () => fallo503, () => 1, () => {}, class {}, { error: () => 'ERROR' }
  );
  let promesa;
  oyentes.fetch({ request: { method: 'GET', url: 'https://x/js/app.js', mode: 'cors' }, respondWith: (p) => { promesa = p; }, waitUntil() {} });
  assert.equal(await promesa, 'COPIA_APP');
});

test('v40: una familia NO_SOCIA que acepta la privacidad no acaba obligada a pagar la cuota, y renovar sin consentimiento redirige a alta', async () => {
  const ctx = crearDomSimulado({ hash: '#/renovar' });
  vm.runInContext(web('app.js'), ctx);
  vm.runInContext(web('familia.js'), ctx);
  let consentimiento = '';
  const fam = () => ({ id: 'f1', ref: 'F-0001', nombre: 'Familia Lotería', email: 'lot@ejemplo.test', estado: 'NO_SOCIA', socia: false, curso: '2026-27', consentimiento });
  ctx.AFA.sesion = { email: 'lot@ejemplo.test', rol: 'familia', familia: fam() };
  ctx.AFA.api = async (action) => {
    if (action === 'info.publica') return { config: { curso: '2026-27', cuota: '20' }, avisos: [], eventos: [], sorteos: [], documentos: [] };
    if (action === 'familia.mia') return { familia: fam(), alumnos: [{ id: 'al1', nombre: 'Leo', apellidos: 'Mar Sol', etapa: 'PRIMARIA', nivel: 2, grupo: 'A' }], pagos: [], tutores: [] };
    if (action === 'familia.alta') { consentimiento = 'v1 2026-12-25'; return fam(); }
    if (action === 'auth.yo') return { email: 'lot@ejemplo.test', rol: 'familia', familia: fam() };
    return {};
  };
  ctx.AFA.iniciar();
  await esperar(); await esperar(); await esperar();
  assert.equal(ctx.location.hash, '#/alta', 'renovar sin consentimiento debe llevar antes a #/alta');

  const form = ctx.document.getElementById('principal').querySelector('form');
  assert.ok(form, 'debe pintar el formulario de alta');
  const check = form.querySelectorAll('input').find((i) => i.type === 'checkbox' && i.name === 'acepta');
  check.checked = true;
  form.dispatchEvent({ type: 'submit' });
  await esperar(); await esperar(); await esperar();
  assert.equal(ctx.location.hash, '#/inicio', 'NO_SOCIA no debe acabar en la pantalla de pago de cuota: ' + ctx.location.hash);
});

// ---------- v45: reducción de clics y sincronización de dossiers ----------
test('v45: junta.pendientes incluye params directos a la pestaña o filtro correcto', () => {
  const m = mundo(); const p = m.presi();
  m.pon('banco', { id: 'b1', fecha: '2026-12-20', importe: 20, estado: 'PENDIENTE' });
  m.pon('pedidos', { id: 'p1', familiaId: 'f1', productoId: 'pr1', cantidad: 1, importe: 10, estado: 'PAGADO' });
  m.pon('pedidos', { id: 'p2', familiaId: 'f1', productoId: 'pr1', cantidad: 1, importe: 10, estado: 'LISTO' });
  m.pon('documentos', { id: 'd1', titulo_va: 'Doc', titulo_es: 'Doc', categoria: 'ACTA', audiencia: 'SOCIOS', publicado: 'NO', vigente: 'SI' });
  const pend = m.ok('junta.pendientes', {}, p);
  const de = (re) => pend.find((x) => re.test(x.titulo_es));
  assert.deepEqual(de(/Ingresos del banco por cruzar/).params, { pestana: 'banco' });
  assert.deepEqual(de(/Pedidos pagados por confirmar al proveedor/).params, { estado: 'PAGADO' });
  assert.deepEqual(de(/Pedidos listos para entregar/).params, { estado: 'LISTO' });
  assert.deepEqual(de(/Documentos sin publicar/).params, { sinPublicar: '1' });
});

test('v45: junta-escritos tiene sincronización con Drive, importación plegada, filtros rápidos y chips de frentes sin ficha', async () => {
  const ctx = crearDomSimulado();
  vm.runInContext(web('app.js'), ctx);
  vm.runInContext(web('expedientes.js'), ctx);
  ctx.AFA.sesion = { email: 'secre@ejemplo.test', rol: 'junta', cargo: 'Secretaría', todo: false };
  let sincs = 0;
  const datos = {
    escritos: [
      { id: 'e1', n: '1', fecha: '2026-11-10', frente: 'Climatización', asunto: 'Escrito 1', estado: 'PENDIENTE', audiencia: 'OCULTO' },
      { id: 'e2', n: '2', fecha: '2026-11-11', frente: 'Gimnasio', asunto: 'Escrito 2', estado: 'PENDIENTE', audiencia: 'SOCIOS' },
    ],
    reclamaciones: [
      { id: 'r1', frente: 'Climatización', titulo_es: 'Clima', situacion_es: 'En curso', audiencia: 'SOCIOS', actualizado: '2026-12-01' },
    ],
  };
  ctx.AFA.api = async (action, d) => {
    if (action === 'junta.sincronizar') { sincs++; return { texto: 'Escritos nuevos: 0' }; }
    return datos[d.tabla];
  };
  ctx.AFA.iniciar();
  ctx.AFA.ir('junta-escritos');
  await esperar(); await esperar();
  const root = ctx.document.getElementById('principal');
  const btnSync = root.querySelectorAll('button').find((b) => /Sincronizar con Drive/.test(b.textContent));
  assert.ok(btnSync, 'debe haber botón Sincronizar con Drive en junta-escritos');
  btnSync.click();
  await esperar(); await esperar();
  assert.equal(sincs, 1);
  // La importación manual debe ir plegada dentro de <details>.
  const details = root.querySelector('details');
  assert.ok(details && /Importar/.test(details.textContent), 'importación manual debe estar plegada en <details>');
  // Botones rápidos de filtro: Todos / Ocultos / Publicados.
  const filtrosRapidos = root.querySelectorAll('button').filter((b) => /^(Todos|Ocultos|Publicados) \(\d+\)$/.test(b.textContent));
  assert.equal(filtrosRapidos.length, 3, 'deben existir los 3 filtros rápidos de escritos');
  // Chip rápido para frente sin reclamación (Gimnasio sí falta, Climatización ya existe).
  const chipGim = root.querySelectorAll('button').find((b) => /Crear ficha: Gimnasio/.test(b.textContent));
  const chipClima = root.querySelectorAll('button').find((b) => /Crear ficha: Climatización/.test(b.textContent));
  assert.ok(chipGim && !chipClima, 'debe ofrecer chip rápido solo para frentes sin ficha');
});

test('v45: admin.js enlaza KPI de banco, sincronización con recarga y filtros iniciales de tienda y documentos', () => {
  const adm = web('admin.js');
  assert.match(adm, /const btnSincronizar = \(alTerminar\) =>/);
  assert.match(adm, /if \(alTerminar\) alTerminar\(\)/);
  assert.match(adm, /ingresosBanco/);
  assert.match(adm, /pestana: 'banco'/);
  assert.match(adm, /sinPublicar/);
  assert.match(adm, /def: params\.estado/);
  assert.match(adm, /btnSincronizar\(recargar\)/);
});

test('v45: familia.js reduce clics en tienda, inicio y PayPal y corrige fecha local con AFA.hoy()', () => {
  const fam = web('familia.js');
  const css = readFileSync(new URL('../css/afa.css', import.meta.url), 'utf8');
  assert.doesNotMatch(fam, /new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/, 'tienda debe usar AFA.hoy() en lugar de UTC');
  assert.match(fam, /AFA\.hoy\(\)/);
  assert.match(fam, /cesta-barra/);
  assert.match(css, /\.cesta-barra\b/);
  assert.match(fam, /tipo: 'radio'/);
  assert.match(fam, /x\.estado === 'PENDIENTE'/);
  assert.match(fam, /location\.assign\(u\)/, 'paypalAuto debe redirigir directamente tras crear la orden');
  assert.match(fam, /Pagar amb PayPal|Pagar con PayPal/);
  assert.match(fam, /AFA\.repintar\(\)/);
});

// ---------- v46: segunda verificación sobre v45 ----------
test('v46: en junta-escritos el filtro rápido Publicados se conserva al buscar y .exp-estado respeta saltos de línea', async () => {
  const ctx = crearDomSimulado();
  vm.runInContext(web('app.js'), ctx);
  vm.runInContext(web('expedientes.js'), ctx);
  ctx.AFA.sesion = { email: 'secre@ejemplo.test', rol: 'junta', cargo: 'Secretaría', todo: false };
  const datos = {
    escritos: [
      { id: 'e1', n: '1', fecha: '2026-11-10', frente: 'Climatización', asunto: 'Escrito clima oculto', estado: 'PENDIENTE', audiencia: 'OCULTO' },
      { id: 'e2', n: '2', fecha: '2026-11-11', frente: 'Climatización', asunto: 'Escrito clima publicado', estado: 'PENDIENTE', audiencia: 'SOCIOS' },
    ],
    reclamaciones: [],
  };
  ctx.AFA.api = async (action, d) => datos[d.tabla];
  ctx.AFA.iniciar();
  ctx.AFA.ir('junta-escritos');
  await esperar(); await esperar();
  const root = ctx.document.getElementById('principal');
  const btnPub = root.querySelectorAll('button').find((b) => b.textContent === 'Publicados (1)');
  assert.ok(btnPub);
  btnPub.click();
  const buscar = root.querySelectorAll('input').find((i) => i.type === 'search');
  assert.ok(buscar);
  buscar.value = 'clima';
  buscar.dispatchEvent({ type: 'input' });
  assert.equal(btnPub.getAttribute('aria-pressed'), 'true', 'buscar no debe perder el filtro rápido Publicados');
  const cuenta = root.querySelectorAll('p').find((p) => /de 2 escritos/.test(p.textContent));
  assert.equal(cuenta.textContent, '1 de 2 escritos');
  assert.match(web('expedientes.js'), /\.exp-estado\{[^}]*white-space:pre-line/);
});

test('v46: cesta de tienda evita doble envío simultáneo y banco ya no remite al panel para sincronizar', () => {
  assert.match(web('familia.js'), /enviandoCesta/);
  assert.doesNotMatch(web('admin.js'), /Sincronizar con Drive» en el panel/);
  assert.doesNotMatch(web('admin.js'), /Sincronitzar amb Drive» en el panell/);
});

