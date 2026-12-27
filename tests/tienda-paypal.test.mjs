// Pruebas del flujo de tienda con fecha límite, redondeo al alza sin pérdidas y envío de enlace PayPal por correo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import '../js/logica.js';

const { crearApi, TABLAS } = globalThis.AFALogica;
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
    ahora: () => new Date(m.reloj),
    aleatorio: () => randomBytes(16).toString('hex'),
    firmar: (t) => createHmac('sha256', 'prueba').update(t).digest('hex'),
    enviarCorreo: (a, asunto, texto) => {
      const c = CODIGO.exec(asunto);
      if (c) m.ultimo = c[0];
      m.correos.push({ a, asunto, texto });
    },
    ...extra,
  };
  m.api = crearApi(m.env);
  m.pide = (action, data = {}, token) => m.api.ejecutar({ action, token, data: { lang: 'es', ...data } });
  m.ok = (action, data, token) => { const r = m.pide(action, data, token); assert.equal(r.ok, true, `${action}: ${r.error} ${r.mensaje}`); return r.data; };
  m.mal = (codigo, action, data, token) => { const r = m.pide(action, data, token); assert.equal(r.ok, false, `${action} debía fallar`); assert.equal(r.error, codigo, r.mensaje); return r; };
  m.entrar = (email) => { m.reloj += 16 * 60000; m.ok('auth.pedirCodigo', { email }); return m.ok('auth.entrar', { email, codigo: m.ultimo }).token; };
  m.pon = (t, o) => { const f = { id: 'x' + ++m.n, ...o }; T[t].push(f); return f; };
  for (const [e, cargo] of [['presi', 'Presidenta'], ['teso', 'Tesorera'], ['secre', 'Secretario'], ['vocal', 'Vocal']]) {
    m.pon('junta', { email: `${e}@ejemplo.test`, nombre: e, cargo });
  }
  m.pon('config', { clave: 'url_app', valor: 'https://afa.ejemplo.test/app/' });
  m.familia = (n) => {
    const token = m.entrar(`${n}@ejemplo.test`);
    const f = m.ok('familia.alta', { nombre: 'Familia ' + n, alumnos: [{ ...NINYO, nombre: 'Peque ' + n }], acepta: true, comunicaciones: true }, token);
    const p = m.ok('pago.notificar', { tipo: 'CUOTA', metodo: 'TRANSFERENCIA' }, token);
    m.ok('junta.pago.confirmar', { id: p.id }, m.teso());
    return { token, f, email: `${n}@ejemplo.test` };
  };
  const fijas = {};
  for (const r of ['presi', 'teso', 'secre', 'vocal']) {
    m[r] = () => { if (!fijas[r] || m.reloj - fijas[r].t > 7 * 3600000) fijas[r] = { t: m.reloj + 16 * 60000, k: m.entrar(`${r}@ejemplo.test`) }; return fijas[r].k; };
  }
  return m;
}

test('tienda: fecha_limite permite pedir hasta ese día y bloquea al día siguiente', () => {
  const m = mundo();
  const fam = m.familia('ana');
  const prod = m.ok('junta.guardar', {
    tabla: 'productos',
    fila: { nombre_es: 'Chándal AFA', precio: 26.5, tallas: '4, 6, 8', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: '2026-12-22' },
  }, m.teso());
  assert.equal(prod.fecha_limite, '2026-12-22');

  // El mismo día límite todavía se puede solicitar
  m.ok('tienda.solicitar', { items: [{ productoId: prod.id, talla: '6', cantidad: 1 }] }, fam.token);

  // Al día siguiente ya está cerrado
  m.reloj = Date.parse('2026-12-23T09:00:00Z');
  m.mal('CERRADO', 'tienda.solicitar', { items: [{ productoId: prod.id, talla: '8', cantidad: 1 }] }, fam.token);
});

test('tienda: junta.tienda.cobrar cobra el precio anunciado, sin recargo, crea pago y envía email con enlace PayPal', () => {
  let seq = 0;
  const ordenesCreadas = [];
  const paypal = {
    sandbox: true,
    crear: ({ pagoId, importe, concepto, referencia }) => {
      const ordenId = 'PP-ORD-' + (++seq);
      ordenesCreadas.push({ ordenId, pagoId, importe, concepto, referencia });
      return { ordenId, url: `https://www.sandbox.paypal.com/checkoutnow?token=${ordenId}` };
    },
    comprobar: () => ({ estado: 'APPROVED' }),
  };
  const m = mundo({ paypal });
  const fam1 = m.familia('uno');
  const fam2 = m.familia('dos');

  const chandal = m.ok('junta.guardar', {
    tabla: 'productos',
    fila: { nombre_va: 'Xandall AFA', nombre_es: 'Chándal AFA', precio: 26.5, tallas: '6, 8, 10', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: '2026-12-25' },
  }, m.teso());
  const camiseta = m.ok('junta.guardar', {
    tabla: 'productos',
    fila: { nombre_va: 'Samarreta tècnica', nombre_es: 'Camiseta técnica', precio: 10, tallas: '6, 8', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: '2026-12-25' },
  }, m.teso());

  // Familia 1 pide 1 chándal (26.50 €) + 1 camiseta (10.00 €)
  m.ok('tienda.solicitar', {
    items: [
      { productoId: chandal.id, talla: '8', cantidad: 1 },
      { productoId: camiseta.id, talla: '8', cantidad: 1 },
    ],
  }, fam1.token);
  // Familia 2 pide 2 camisetas (20.00 €)
  m.ok('tienda.solicitar', {
    items: [{ productoId: camiseta.id, talla: '6', cantidad: 2 }],
  }, fam2.token);

  // Solo Tesorería / Presidencia puede abrir el cobro
  m.mal('CARGO_REQUERIDO', 'junta.tienda.cobrar', {}, m.vocal());
  m.mal('CARGO_REQUERIDO', 'junta.tienda.cobrar', {}, m.secre());

  const correosAntes = m.correos.length;
  const r = m.ok('junta.tienda.cobrar', { fechaLimitePago: '2026-12-30' }, m.teso());

  assert.equal(r.pedidos, 3);
  assert.equal(r.familias, 2);
  assert.equal(r.enviados, 2);
  assert.equal(r.pendientes, 0);

  assert.equal(r.importeTotal, 26.5 + 10 + 20);
  assert.equal(ordenesCreadas.length, 3);

  // Todos los pedidos han pasado a PENDIENTE y tienen pago PENDIENTE con orden PayPal
  const peds = m.T.pedidos;
  assert.ok(peds.every((p) => p.estado === 'PENDIENTE'));
  const pagosTienda = m.T.pagos.filter((p) => p.tipo === 'TIENDA');
  assert.equal(pagosTienda.length, 3);
  assert.ok(pagosTienda.every((p) => p.metodo === 'PAYPAL' && p.paypal_orden.startsWith('PP-ORD-')));

  // Se ha enviado 1 correo por familia con sus enlaces directos de PayPal y la fecha límite
  const nuevos = m.correos.slice(correosAntes);
  assert.equal(nuevos.length, 2);
  const mailUno = nuevos.find((c) => c.a === fam1.email);
  assert.ok(mailUno);
  assert.match(mailUno.texto, /Chándal AFA \(8\) — 26,50 €/);
  assert.match(mailUno.texto, /Camiseta técnica \(8\) — 10,00 €/);
  assert.match(mailUno.texto, /Total a pagar: 36,50 €/);
  assert.match(mailUno.texto, /30\/12\/2026/);
  assert.match(mailUno.texto, /https:\/\/www\.sandbox\.paypal\.com\/checkoutnow\?token=PP-ORD-/);

  // Si se vuelve a lanzar sin nuevas solicitudes, avisa que no hay nada pendiente
  m.mal('NADA_QUE_PAGAR', 'junta.tienda.cobrar', {}, m.teso());
});

test('tienda: sin PayPal automático envía enlace directo a #/pago?pagoId=... en la app', () => {
  const m = mundo();
  const fam = m.familia('tres');
  const prod = m.ok('junta.guardar', {
    tabla: 'productos',
    fila: { nombre_es: 'Sudadera AFA', precio: 15.2, tallas: '10', disponible: 'SI', venta: 'SOLICITUD' },
  }, m.teso());
  m.ok('tienda.solicitar', { items: [{ productoId: prod.id, talla: '10', cantidad: 1 }] }, fam.token);

  const presiToken = m.presi();
  const antes = m.correos.length;
  const r = m.ok('junta.tienda.cobrar', { productoId: prod.id }, presiToken);
  assert.equal(r.pedidos, 1);
  assert.equal(r.importeTotal, 15.2);

  const pago = m.T.pagos.find((p) => p.tipo === 'TIENDA');
  const mail = m.correos.slice(antes).find((c) => c.a === fam.email);
  assert.ok(mail);
  assert.ok(mail.texto.includes(`https://afa.ejemplo.test/app/#/pago?pagoId=${pago.id}`));
});

// Pedido sin pago → la Junta confirma → 7 días para pagar → sin pago se anula.
function pedido(m, fam, precio = 30) {
  const prod = m.ok('junta.guardar', { tabla: 'productos', fila: { nombre_es: 'Chándal AFA', precio, tallas: '6', disponible: 'SI', venta: 'SOLICITUD' } }, m.teso());
  m.ok('tienda.solicitar', { items: [{ productoId: prod.id, talla: '6', cantidad: 1 }] }, fam.token);
  return prod;
}
const dia = (m, iso) => { m.reloj = Date.parse(iso + 'T05:00:00Z'); };
const tiendaDe = (m, fam) => ({ ped: m.T.pedidos.find((p) => p.familiaId === fam.f.id), pago: m.T.pagos.find((p) => p.familiaId === fam.f.id && p.tipo === 'TIENDA') });

test('tienda: sin fecha, hay 7 días para pagar; una fecha pasada no vale', () => {
  const m = mundo(); const fam = m.familia('ana'); pedido(m, fam);
  m.mal('CAMPO_INVALIDO', 'junta.tienda.cobrar', { fechaLimitePago: '2026-12-01' }, m.teso());
  m.ok('junta.tienda.cobrar', {}, m.teso());
  assert.equal(tiendaDe(m, fam).ped.limite_pago, '2026-12-29');
  assert.match(m.correos.at(-1).texto, /29\/12\/2026/);
});

test('tienda: vencido el plazo se anula lo no pagado y se avisa; lo pagado se queda', () => {
  const m = mundo(); const a = m.familia('ana'); const b = m.familia('bea');
  pedido(m, a); pedido(m, b);
  m.ok('junta.tienda.cobrar', {}, m.teso());
  m.ok('junta.pago.confirmar', { id: tiendaDe(m, b).pago.id }, m.teso());
  dia(m, '2026-12-29'); m.api.tareas.caducarTienda();
  assert.equal(tiendaDe(m, a).ped.estado, 'PENDIENTE', 'el último día todavía se puede pagar');
  dia(m, '2026-12-30'); const antes = m.correos.length;
  assert.equal(m.api.tareas.caducarTienda().caducados, 1);
  assert.equal(tiendaDe(m, a).ped.estado, 'ANULADO');
  assert.equal(tiendaDe(m, a).pago.estado, 'RECHAZADO');
  assert.equal(tiendaDe(m, b).ped.estado, 'PAGADO');
  assert.deepEqual(m.correos.slice(antes).map((c) => c.a), [a.email]);
});

test('tienda: no se anula si la transferencia está en el banco, y quien avisó de transferencia tiene 3 días más', () => {
  const m = mundo(); const a = m.familia('ana'); const b = m.familia('bea');
  pedido(m, a); pedido(m, b);
  m.ok('junta.tienda.cobrar', {}, m.teso());
  m.pon('banco', { fecha: '2026-12-28', importe: 30, referencia: tiendaDe(m, a).pago.referencia, movimiento: 'm1', estado: 'PENDIENTE' });
  m.ok('pago.notificar', { tipo: 'TIENDA', refId: tiendaDe(m, b).ped.id, metodo: 'TRANSFERENCIA' }, b.token);
  dia(m, '2027-01-01'); m.api.tareas.caducarTienda();
  assert.equal(tiendaDe(m, a).ped.estado, 'PENDIENTE');
  assert.equal(tiendaDe(m, b).ped.estado, 'PENDIENTE', 'día 3 de margen');
  dia(m, '2027-01-02'); m.api.tareas.caducarTienda();
  assert.equal(tiendaDe(m, a).ped.estado, 'PENDIENTE');
  assert.equal(tiendaDe(m, b).ped.estado, 'ANULADO');
});

test('tienda: lo que PayPal ya tiene aprobado se cobra, no se anula', () => {
  let cobro;
  const m = mundo({ paypal: { crear: (d) => { cobro = d; return { ordenId: 'O1', url: 'https://www.paypal.com/x' }; }, comprobar: () => ({ estado: 'COMPLETED', moneda: 'EUR', importe: cobro.importe, pagoId: cobro.pagoId }) } });
  const a = m.familia('ana'); pedido(m, a);
  m.ok('junta.tienda.cobrar', {}, m.teso());
  dia(m, '2027-01-05'); m.api.tareas.caducarTienda();
  assert.equal(tiendaDe(m, a).ped.estado, 'PAGADO');
});

test('tienda: recordatorio dos días antes, una sola vez y solo a quien no ha pagado', () => {
  const m = mundo(); const a = m.familia('ana'); const b = m.familia('bea');
  pedido(m, a); pedido(m, b);
  m.ok('junta.tienda.cobrar', {}, m.teso());
  m.ok('junta.pago.confirmar', { id: tiendaDe(m, b).pago.id }, m.teso());
  const antes = m.correos.length;
  dia(m, '2026-12-26'); m.api.tareas.recordarPagosTienda();
  assert.equal(m.correos.length, antes, 'aún faltan tres días');
  dia(m, '2026-12-27'); m.api.tareas.recordarPagosTienda(); m.api.tareas.recordarPagosTienda();
  dia(m, '2026-12-28'); m.api.tareas.recordarPagosTienda();
  assert.deepEqual(m.correos.slice(antes).map((c) => c.a), [a.email]);
  assert.match(m.correos.at(-1).texto, /29\/12\/2026/);
});

test('agenda: cuenta una por hijo o hija de Primaria de las familias socias, este curso y el que viene', () => {
  const m = mundo(); const a = m.familia('ana'); const b = m.familia('bea'); const c = m.familia('cris');
  const al = (f, etapa, nivel) => m.pon('alumnos', { familiaId: f.f.id, nombre: 'x', apellidos: 'Ficticia', etapa, nivel, grupo: 'A' });
  al(a, 'INFANTIL', 5); al(a, 'INFANTIL', 5); al(b, 'PRIMARIA', 6); al(b, 'INFANTIL', 3); al(c, 'PRIMARIA', 1);
  m.T.familias.find((f) => f.id === c.f.id).estado = 'PENDIENTE_PAGO';
  const r = m.ok('junta.agendas', {}, m.vocal());
  // Cada familia trae de alta una hija en 2.º; la que no ha pagado no cuenta.
  assert.equal(r.esteCurso, 3, 'los dos de 2.º y el de 6.º');
  assert.equal(r.cursoQueViene, 4, 'los dos de 2.º siguen, entran los dos de Infantil 5 y sale el de 6.º');
  assert.equal(r.familias, 2);
  m.mal('SIN_PERMISO', 'junta.agendas', {}, a.token);
});

// Casos en los que no se puede anular (revisión del 25/12).
function dos(m, fam) { pedido(m, fam, 30); pedido(m, fam, 20); m.ok('junta.tienda.cobrar', {}, m.teso()); return m.T.pagos.filter((p) => p.tipo === 'TIENDA'); }
const vivos = (m) => m.T.pedidos.filter((p) => p.estado === 'PENDIENTE').length;
for (const [caso, refs] of [['las dos referencias en una transferencia', (p) => p[0].referencia + ' ' + p[1].referencia], ['una sola referencia con el total', (p) => p[0].referencia]]) {
  test('tienda: no se anula si en el banco hay ' + caso, () => {
    const m = mundo(); const a = m.familia('ana'); const p = dos(m, a);
    m.pon('banco', { fecha: '2026-12-28', importe: 50, referencia: refs(p), movimiento: 'm1', estado: 'PENDIENTE' });
    dia(m, '2027-01-05'); m.api.tareas.caducarTienda();
    assert.equal(vivos(m), 2);
  });
}
test('tienda: no se anula a quien tiene un cobro de tienda confirmado sin enlazar', () => {
  const m = mundo(); const a = m.familia('ana'); dos(m, a);
  m.pon('pagos', { fecha: '2026-12-28', familiaId: a.f.id, tipo: 'TIENDA', refId: '', importe: 50, metodo: 'EFECTIVO', estado: 'CONFIRMADO' });
  dia(m, '2027-01-05'); m.api.tareas.caducarTienda();
  assert.equal(vivos(m), 2);
});
test('tienda: un segundo cierre el mismo día también manda su correo', () => {
  const m = mundo(); const a = m.familia('ana'); pedido(m, a, 30); m.ok('junta.tienda.cobrar', {}, m.teso());
  pedido(m, a, 20);
  assert.equal(m.ok('junta.tienda.cobrar', {}, m.teso()).enviados, 1);
});
test('tienda: una fecha escrita a mano en la hoja no rompe la tarea ni anula antes de tiempo', () => {
  const m = mundo(); const a = m.familia('ana'); const b = m.familia('bea'); pedido(m, a); pedido(m, b); m.ok('junta.tienda.cobrar', {}, m.teso());
  tiendaDe(m, a).ped.limite_pago = '10/01/2027'; tiendaDe(m, b).ped.limite_pago = 'mañana';
  dia(m, '2027-01-05'); m.api.tareas.caducarTienda();
  assert.equal(vivos(m), 2);
  dia(m, '2027-01-11'); assert.equal(m.api.tareas.caducarTienda().caducados, 1);
});
test('tienda: al deshacer un cobro el plazo vuelve a empezar', () => {
  const m = mundo(); const a = m.familia('ana'); pedido(m, a); m.ok('junta.tienda.cobrar', {}, m.teso());
  const id = tiendaDe(m, a).pago.id;
  m.ok('junta.pago.confirmar', { id }, m.teso());
  dia(m, '2027-01-05'); m.ok('junta.pago.anular', { id, motivo: 'error' }, m.teso());
  m.api.tareas.caducarTienda();
  assert.equal(tiendaDe(m, a).ped.estado, 'PENDIENTE');
  assert.equal(tiendaDe(m, a).ped.limite_pago, '2027-01-12');
});
test('tienda: no se recuerda el pago a quien ya tiene la transferencia en el banco', () => {
  const m = mundo(); const a = m.familia('ana'); pedido(m, a); m.ok('junta.tienda.cobrar', {}, m.teso());
  m.pon('banco', { fecha: '2026-12-26', importe: 30, referencia: tiendaDe(m, a).pago.referencia, movimiento: 'm1', estado: 'PENDIENTE' });
  const antes = m.correos.length; dia(m, '2026-12-27'); m.api.tareas.recordarPagosTienda();
  assert.equal(m.correos.length, antes);
});

test('tienda: admin.js incluye la carga en 1 clic de las 12 referencias AFA-01 a AFA-12 sin id ni precio inventado', () => {
  const admin = readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
  const m = /const ROPA_AFA = (\[[\s\S]*?\]);/.exec(admin);
  assert.ok(m, 'falta la constante ROPA_AFA en admin.js');
  const lista = new Function('return ' + m[1])();
  assert.equal(lista.length, 12);
  const refs = lista.map((p) => p.nombre_es.slice(0, 6));
  assert.deepEqual(refs, Array.from({ length: 12 }, (_, i) => `AFA-${String(i + 1).padStart(2, '0')}`));
  for (const p of lista) {
    assert.equal(p.id, undefined, `la prenda ${p.nombre_es} no debe llevar id para evitar NO_ENCONTRADO`);
    assert.equal(p.venta, 'SOLICITUD');
    assert.equal(p.fecha_limite, '2027-03-31');
    assert.equal(p.precio, '');
    assert.match(p.descripcion_es, /Precio pendiente de presupuesto\.$/);
    assert.ok(readFileSync(new URL('../img/' + p.adjunto.slice(4), import.meta.url)).length > 10000);
    assert.equal(p.disponible, 'SI');
    assert.match(p.descripcion_es, /^Ref\. AFA-\d{2} · /);
    assert.match(p.adjunto, /^web:tienda\/[a-z0-9_-]+\.jpg$/);
  }
  assert.match(admin, /Cargar ropa deportiva AFA/);
  assert.match(admin, /AFA\.api\('junta\.guardar', \{ tabla: 'productos', fila/);
  // Comprobar que la lógica acepta guardar todas las prendas sin error.
  const sim = mundo();
  for (const fila of lista) {
    const g = sim.ok('junta.guardar', { tabla: 'productos', fila }, sim.teso());
    assert.equal(g.nombre_es, fila.nombre_es);
    assert.equal(g.venta, 'SOLICITUD');
    assert.equal(g.fecha_limite, '2027-03-31');
  }
});

test('tienda: familia.js explica el procedimiento completo cuando hay productos con reserva previa', () => {
  const fam = readFileSync(new URL('../js/familia.js', import.meta.url), 'utf8');
  assert.match(fam, /p\.venta === 'SOLICITUD' && si\(p\.disponible\)/);
  assert.match(fam, /Es un sondeo/);
  assert.match(fam, /No es un pedido, no se paga nada y no te compromete/);
});

test('tienda: etapas post-pago de la Junta (PAGADO -> ENCARGADO -> LISTO -> ENTREGADO) con permisos y correos', () => {
  const m = mundo();
  const a = m.familia('ana');
  const b = m.familia('bea');
  const c = m.familia('cris');
  const prod1 = m.ok('junta.guardar', { tabla: 'productos', fila: { nombre_va: 'Xandall AFA', nombre_es: 'Chándal AFA', precio: 30, tallas: '6, 8', disponible: 'SI', venta: 'SOLICITUD' } }, m.teso());
  const prod2 = m.ok('junta.guardar', { tabla: 'productos', fila: { nombre_va: 'Samarreta AFA', nombre_es: 'Camiseta AFA', precio: 10, tallas: '8', disponible: 'SI', venta: 'SOLICITUD' } }, m.teso());

  m.ok('tienda.solicitar', { items: [{ productoId: prod1.id, talla: '6', cantidad: 1 }, { productoId: prod2.id, talla: '8', cantidad: 2 }] }, a.token);
  m.ok('tienda.solicitar', { items: [{ productoId: prod1.id, talla: '8', cantidad: 1 }] }, b.token);
  m.ok('tienda.solicitar', { items: [{ productoId: prod1.id, talla: '6', cantidad: 1 }] }, c.token);
  m.ok('junta.tienda.cobrar', {}, m.teso());

  // Pagan A y B; C se queda en PENDIENTE.
  m.T.pagos.filter((p) => p.tipo === 'TIENDA' && (p.familiaId === a.f.id || p.familiaId === b.f.id)).forEach((p) => {
    m.ok('junta.pago.confirmar', { id: p.id }, m.teso());
  });
  const pedA1 = m.T.pedidos.find((p) => p.familiaId === a.f.id && p.productoId === prod1.id);
  const pedA2 = m.T.pedidos.find((p) => p.familiaId === a.f.id && p.productoId === prod2.id);
  const pedB1 = m.T.pedidos.find((p) => p.familiaId === b.f.id);
  const pedC1 = m.T.pedidos.find((p) => p.familiaId === c.f.id);

  // Permisos: Vocal y familia no pueden confirmar ni avisar recogida.
  m.mal('CARGO_REQUERIDO', 'junta.tienda.encargar', {}, m.vocal());
  m.mal('SIN_PERMISO', 'junta.tienda.encargar', {}, a.token);
  m.mal('CARGO_REQUERIDO', 'junta.tienda.listo', {}, m.vocal());
  m.mal('SIN_PERMISO', 'junta.tienda.listo', {}, a.token);

  // Confirmar pedido al proveedor (sin correo por defecto, solo PAGADO).
  const secreToken = m.secre();
  const correosAntesEnc = m.correos.length;
  const rEnc = m.ok('junta.tienda.encargar', { productoId: prod1.id }, secreToken);
  assert.equal(rEnc.pedidos, 2);
  assert.equal(rEnc.familias, 2);
  assert.equal(rEnc.enviados, 0);
  assert.equal(m.correos.length, correosAntesEnc);
  assert.equal(m.T.pedidos.find((x) => x.id === pedA1.id).estado, 'ENCARGADO');
  assert.equal(m.T.pedidos.find((x) => x.id === pedB1.id).estado, 'ENCARGADO');
  assert.equal(m.T.pedidos.find((x) => x.id === pedA2.id).estado, 'PAGADO', 'prod2 no se toca aún');
  assert.equal(m.T.pedidos.find((x) => x.id === pedC1.id).estado, 'PENDIENTE', 'pendiente de pago no se toca');
  assert.ok(m.T.auditoria.some((x) => x.accion === 'tienda.encargar'));

  // Confirmar individual con envío de correo opcional.
  const correosAntesA2 = m.correos.length;
  const rEncA2 = m.ok('junta.tienda.encargar', { id: pedA2.id, enviarCorreo: true }, m.teso());
  assert.equal(rEncA2.pedidos, 1);
  assert.equal(rEncA2.enviados, 1);
  assert.equal(m.T.pedidos.find((x) => x.id === pedA2.id).estado, 'ENCARGADO');
  assert.match(m.correos[correosAntesA2].texto, /local de[l ]AFA|local de l’AFA/i);
  // No se puede volver a confirmar algo que ya está ENCARGADO.
  m.mal('ESTADO_INVALIDO', 'junta.tienda.encargar', { id: pedA2.id }, m.teso());

  // Dejar un pedido PAGADO extra para comprobar que el lote de listo solo toca ENCARGADO salvo incluirPagados:true.
  const d = m.familia('dani');
  m.ok('tienda.solicitar', { items: [{ productoId: prod1.id, talla: '8', cantidad: 1 }] }, d.token);
  m.ok('junta.tienda.cobrar', {}, m.teso());
  const pD = m.T.pagos.find((p) => p.tipo === 'TIENDA' && p.familiaId === d.f.id);
  m.ok('junta.pago.confirmar', { id: pD.id }, m.teso());
  const pedD = m.T.pedidos.find((p) => p.familiaId === d.f.id);

  // Avisar recogida en el local del AFA: 1 correo agrupado por familia (A recibe 1 con sus 2 prendas, B recibe 1), D sigue PAGADO.
  const correosAntesListo = m.correos.length;
  const rListo = m.ok('junta.tienda.listo', { horario: 'Martes y jueves de 16:30 a 17:30' }, m.secre());
  assert.equal(rListo.pedidos, 3);
  assert.equal(rListo.familias, 2);
  assert.equal(rListo.enviados, 2);
  const mailsListo = m.correos.slice(correosAntesListo);
  assert.equal(mailsListo.length, 2);
  const mailA = mailsListo.find((x) => x.a === a.email);
  assert.ok(mailA);
  assert.match(mailA.texto, /Chándal AFA/);
  assert.match(mailA.texto, /Camiseta AFA/);
  assert.match(mailA.texto, /local del AFA/i);
  assert.match(mailA.texto, /Martes y jueves de 16:30 a 17:30/);
  assert.equal(m.T.pedidos.find((x) => x.id === pedD.id).estado, 'PAGADO', 'no toca PAGADO en lote sin incluirPagados');
  assert.ok(m.T.auditoria.some((x) => x.accion === 'tienda.listo'));

  // resumen y pendientes reflejan ambas etapas.
  const res = m.ok('junta.resumen', {}, m.teso());
  assert.equal(res.pedidosPendientes, 5, 'C pendiente + D pagado + A1/A2/B1 listos');
  const pend = m.ok('junta.pendientes', {}, m.teso());
  assert.ok(pend.some((x) => /confirmar al proveedor/i.test(x.titulo_es) && x.n === 1));
  assert.ok(pend.some((x) => /listos para entregar/i.test(x.titulo_es) && x.n === 3));

  // Entregar acepta LISTO (y también PAGADO directo para compatibilidad).
  assert.equal(m.ok('junta.pedido.entregar', { id: pedA1.id }, m.vocal()).estado, 'ENTREGADO');
  assert.equal(m.ok('junta.pedido.entregar', { id: pedD.id }, m.vocal()).estado, 'ENTREGADO');
});

test('tienda: admin.js y familia.js muestran las etapas ENCARGADO y LISTO en el local del AFA', () => {
  const admin = readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
  const fam = readFileSync(new URL('../js/familia.js', import.meta.url), 'utf8');
  assert.match(admin, /ENCARGADO:/);
  assert.match(admin, /LISTO:/);
  assert.match(admin, /junta\.tienda\.encargar/);
  assert.match(admin, /junta\.tienda\.listo/);
  assert.match(admin, /Confirmar pedido al proveedor/);
  assert.match(admin, /listo para recoger en el local del AFA/i);
  assert.match(fam, /ENCARGADO:/);
  assert.match(fam, /LISTO:/);
  assert.match(fam, /Tienes un pedido listo para recoger/);
  assert.match(fam, /Pasa por el local del AFA a recogerlo/);
});

// Revisión del 27/12.
for (const etapa of ['encargar', 'listo']) {
  test('tienda: anular el cobro de un pedido ya en «' + etapa + '» lo deja pendiente y sin caducidad', () => {
    const m = mundo(); const a = m.familia('ana'); pedido(m, a); m.ok('junta.tienda.cobrar', {}, m.teso());
    const id = tiendaDe(m, a).pago.id; m.ok('junta.pago.confirmar', { id }, m.teso());
    const pid = tiendaDe(m, a).ped.id;
    m.ok('junta.tienda.encargar', { id: pid }, m.presi());
    if (etapa === 'listo') m.ok('junta.tienda.listo', { id: pid }, m.presi());
    m.ok('junta.pago.anular', { id, motivo: 'cobro equivocado' }, m.teso());
    assert.equal(tiendaDe(m, a).ped.estado, 'PENDIENTE');
    dia(m, '2027-02-01'); m.api.tareas.caducarTienda();
    assert.equal(tiendaDe(m, a).ped.estado, 'PENDIENTE', 'la prenda ya está pedida: no se anula sola');
  });
}
test('tienda: anular una prenda no borra de la cola la petición de pago de las demás', () => {
  let falla = false;
  const m = mundo({ enviarCorreo: (x, asunto, texto) => { if (falla) throw new Error('cupo'); const c = CODIGO.exec(asunto); if (c) m.ultimo = c[0]; m.correos.push({ a: x, asunto, texto }); } });
  const a = m.familia('ana'); pedido(m, a, 30); pedido(m, a, 20);
  falla = true; m.ok('junta.tienda.cobrar', {}, m.teso()); falla = false;
  assert.equal(m.T.cola_correos.length, 1);
  m.ok('tienda.retirar', { id: m.T.pedidos[0].id }, a.token);
  const antes = m.correos.length; m.reloj += 3600000; m.api.tareas.procesarCola();
  assert.equal(m.correos.length, antes + 1);
});

test('sondeo: cuenta familias, unidades y tallas por prenda, sin anulados ni productos de venta directa', () => {
  const admin = readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
  const bloque = /\/\* ini:sondeo \*\/([\s\S]*?)\/\* fin:sondeo \*\//.exec(admin);
  assert.ok(bloque, 'falta el bloque ini:sondeo');
  const resumen = new Function(bloque[1] + '\nreturn resumenSondeo')();
  const prods = [{ id: 'a', venta: 'SOLICITUD', nombre_es: 'A' }, { id: 'b', venta: 'SOLICITUD', nombre_es: 'B' }, { id: 'c', venta: 'PAGO', nombre_es: 'C' }];
  const ped = (familiaId, productoId, talla, cantidad, estado = 'SOLICITADO') => ({ familiaId, productoId, talla, cantidad, estado });
  const r = resumen([ped('f1', 'b', '7-8', 1), ped('f1', 'b', '9-10', 2), ped('f2', 'b', '7-8', 1), ped('f3', 'a', '', 1), ped('f4', 'a', '', 5, 'ANULADO'), ped('f5', 'c', '', 1, 'PENDIENTE')], prods);
  assert.equal(r.familias, 3);
  assert.deepEqual(r.lista.map((f) => [f.producto.id, f.familias, f.unidades]), [['b', 2, 4], ['a', 1, 1]]);
  assert.deepEqual(r.lista[0].tallas, { '7-8': 2, '9-10': 2 });
});

test('catálogo: las 10 prendas publicadas en la v51 se actualizan sin tocar foto, precio cambiado ni plazo propio', () => {
  const admin = readFileSync(new URL('../js/admin.js', import.meta.url), 'utf8');
  const bloque = admin.slice(admin.indexOf('  const ROPA_AFA = ['), admin.indexOf('  const cargarRopa ='));
  const { ROPA_AFA, cambiosCatalogo, TEXTO_ANTIGUO } = new Function('texto', bloque + 'return { ROPA_AFA, cambiosCatalogo, TEXTO_ANTIGUO };')((v) => String(v ?? ''));
  ROPA_AFA.forEach((p) => assert.doesNotMatch(p.descripcion_es, TEXTO_ANTIGUO));
  const v51 = [
    ['AFA-01 · Chaqueta Chándal Azul', 21, 'Ref. AFA-01 · Cremallera completa con tirador coral, banda arena en hombros y escudo circular. Sin capucha ni cordones (EN 14682).', 'web:tienda/prenda_afa01_chaqueta_azul.jpg'],
    ['AFA-02 · Pantalón Jogger Grafito', 12, 'Ref. AFA-02 · Grafito sufrido para patio con bandas laterales azul/arena y onda bordada. Cintura elástica sin cordones sueltos.', 'web:tienda/prenda_afa04_jogger_grafito.jpg'],
    ['AFA-03 · Mallas Escolares Azules', 12, 'Ref. AFA-03 · Algodón-elastano con cintura elástica sin cordones, vivo coral/arena y onda. Cómodas para Ed. Física y diario.', 'web:tienda/prenda_afa06_mallas_azules.jpg'],
    ['AFA-04 · Sudadera Escolar Arena', 17, 'Ref. AFA-04 · Felpa cómoda de cuello redondo, SIN capucha ni cordones (norma EN 14682), logo AFA en el pecho.', 'web:tienda/prenda_afa07_sudadera_arena.jpg'],
    ['AFA-05 · Camiseta Técnica Azul', 9, 'Ref. AFA-05 · Tejido transpirable de Ed. Física con ribetes arena/coral y logo AFA en el pecho.', 'web:tienda/prenda_afa08_camiseta_azul.jpg'],
    ['AFA-06 · Pantalón Corto Grafito', 9, 'Ref. AFA-06 · Ligero y transpirable con panel lateral azul, cintura elástica y onda en la pernera.', 'web:tienda/prenda_afa09_short_grafito.jpg'],
    ['AFA-07 · Chaqueta Infantil Ondulada (3–5 años)', 19, 'Ref. AFA-07 · Gama destacada Infantil: felpa bicolor arena/azul con corte ondulado, cremallera y remates en coral.', 'web:tienda/prenda_afa10_chaqueta_infantil.jpg'],
    ['AFA-08 · Jogger Infantil con Rodilleras (3–5 años)', 13, 'Ref. AFA-08 · Azul Mediterráneo con rodilleras reforzadas en grafito, onda en el muslo y cintura 100 % elástica sin cordones sueltos.', 'web:tienda/prenda_afa11_jogger_infantil.jpg'],
    ['AFA-09 · Camiseta Infantil Multicolor (3–5 años)', 9, 'Ref. AFA-09 · Algodón blanco cálido con onda multicolor (Blau, Coral, Arena y Verd) y lema en el pecho.', 'web:tienda/prenda_afa12_camiseta_infantil.jpg'],
    ['AFA-10 · Bolsa de Deporte AFA', 5, 'Ref. AFA-10 · Mochila de cuerdas en Azul Mediterráneo con cordones coral y logo frontal. Ideal para muda y excursiones.', 'web:tienda/prenda_afa14_bolsa_deporte.jpg'],
  ].map(([nombre_es, precio, descripcion_es, adjunto], i) => ({ id: 'p' + i, nombre_es, precio, descripcion_es, adjunto, fecha_limite: '2027-06-15' }));
  v51.forEach((f) => {
    const c = cambiosCatalogo(f);
    assert.ok(c, f.nombre_es);
    assert.equal(c.precio, '', f.nombre_es);
    assert.equal(c.fecha_limite, '2027-03-31');
    assert.equal('adjunto' in c, false);
  });
  const tocada = cambiosCatalogo({ ...v51[0], precio: 25, fecha_limite: '2027-05-01' });
  assert.equal('precio' in tocada, false);
  assert.equal('fecha_limite' in tocada, false);
  // Misma referencia pero otra prenda (catálogos anteriores) o foto propia de la Junta: no se toca.
  assert.equal(cambiosCatalogo({ ...v51[8], adjunto: 'web:tienda/prenda_afa14_bolsa_deporte.jpg' }), null);
  assert.equal(cambiosCatalogo({ ...v51[0], adjunto: 'ID_DE_DRIVE' }), null);
});

test('el catálogo de ropa no publica horquillas de precio (sin presupuesto)', () => {
  for (const f of ['../js/admin.js', '../js/demo.js']) {
    const texto = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(texto, /Precio orientativo|Preu orientatiu/, f);
    assert.equal(texto.match(/Precio pendiente de presupuesto\./g).length, texto.match(/Preu pendent de pressupost\./g).length, f);
    assert.ok(texto.match(/Precio pendiente de presupuesto\./g).length >= 12, f);
  }
});
