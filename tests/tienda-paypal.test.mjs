// Pruebas del flujo de tienda con fecha límite, redondeo al alza sin pérdidas y envío de enlace PayPal por correo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import '../web/js/logica.js';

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

test('tienda: junta.tienda.cobrar redondea al alza cubriendo PayPal, crea pago y envía email con enlace PayPal', () => {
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
  const r = m.ok('junta.tienda.cobrar', { fechaLimitePago: '2026-12-30', cubrirPaypal: true }, m.teso());

  assert.equal(r.pedidos, 3);
  assert.equal(r.familias, 2);
  assert.equal(r.enviados, 2);
  assert.equal(r.pendientes, 0);

  // Comprobar que el redondeo al alza garantiza cero pérdidas tras comisión PayPal (2,9% + 0,35 €):
  // - Chándal 26,50 € -> (26.50 + 0.35) / 0.971 = 27.65 -> 28 € (neto: 28 - 1.162 = 26.838 >= 26.50)
  // - Camiseta 10,00 € -> (10.00 + 0.35) / 0.971 = 10.659 -> 11 € (neto: 11 - 0.669 = 10.331 >= 10.00)
  // - 2 Camisetas 20,00 € -> (20.00 + 0.35) / 0.971 = 20.958 -> 21 € (neto: 21 - 0.959 = 20.041 >= 20.00)
  assert.equal(r.importeTotal, 28 + 11 + 21);
  assert.equal(ordenesCreadas.length, 3);

  for (const [costeBase, esperado] of [[26.5, 28], [10, 11], [20, 21]]) {
    const neto = esperado - (esperado * 0.029 + 0.35);
    assert.ok(neto >= costeBase, `El neto (${neto}) debe cubrir el coste base (${costeBase})`);
  }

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
  assert.match(mailUno.texto, /Chándal AFA \(8\) — 28,00 €/);
  assert.match(mailUno.texto, /Camiseta técnica \(8\) — 11,00 €/);
  assert.match(mailUno.texto, /Total a pagar: 39,00 €/);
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
  const r = m.ok('junta.tienda.cobrar', { productoId: prod.id, cubrirPaypal: true }, presiToken);
  assert.equal(r.pedidos, 1);
  // (15.20 + 0.35) / 0.971 = 16.014 -> 17 €
  assert.equal(r.importeTotal, 17);

  const pago = m.T.pagos.find((p) => p.tipo === 'TIENDA');
  const mail = m.correos.slice(antes).find((c) => c.a === fam.email);
  assert.ok(mail);
  assert.ok(mail.texto.includes(`https://afa.ejemplo.test/app/#/pago?pagoId=${pago.id}`));
});
