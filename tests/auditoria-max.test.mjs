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
