import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const base = new URL('../climatizacion/', import.meta.url);
const leer = (f) => readFileSync(new URL(f, base), 'utf8');

test('la landing de climatización contiene todos los ficheros necesarios', () => {
  for (const f of ['index.html', 'campana.css', 'campana.js', 'invassat-es.png', 'invassat-va.png']) {
    const st = statSync(new URL(f, base));
    assert.ok(st.size > 1000, `${f} demasiado pequeño (${st.size} bytes)`);
  }
});

test('la landing externa no expone ningún IBAN ni exige mínimo de 30 €', () => {
  for (const f of ['index.html', 'campana.css', 'campana.js']) {
    const txt = leer(f);
    assert.doesNotMatch(txt, /\bES\d{2}\b/, `${f} contiene un posible IBAN`);
    assert.doesNotMatch(txt, /\b3159\b/, `${f} contiene dígitos de cuenta bancaria`);
    assert.doesNotMatch(txt, /m[ií]n(?:imo|im|\.)?\s*(?:recomendado\s*)?30\s*€/i, `${f} no debe recomendar mínimo de 30 €`);
  }
});

test('la landing usa el enlace oficial de PayPal y la URL canónica pública', () => {
  const html = leer('index.html');
  const js = leer('campana.js');
  assert.ok(html.includes('https://www.paypal.com/ncp/payment/MJ8MSXVM9NAUA'));
  assert.ok(html.includes('https://app-afa-mediterraneo.github.io/climatizacion/'));
  assert.ok(js.includes('https://app-afa-mediterraneo.github.io/climatizacion/'));
});

test('la landing aplica CSP estricta sin scripts en línea ni atributos on*', () => {
  const html = leer('index.html');
  const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html);
  assert.ok(csp, 'falta meta CSP');
  assert.doesNotMatch(csp[1], /unsafe-inline|unsafe-eval/i);
  assert.match(csp[1], /default-src 'none'/);
  assert.match(csp[1], /script-src 'self'/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, 'no debe haber scripts en línea');
  assert.doesNotMatch(html, /\s+on[a-z]+\s*=/i, 'no debe haber manejadores on* en HTML');
});

test('la landing incluye los hechos y descargos legales obligatorios en ES y VA', () => {
  const html = leer('index.html');
  const js = leer('campana.js');
  for (const m of [
    'EVR/2026/2226/46',
    '28,2',
    '30,8',
    '486/1997',
    '132/2010',
    '6.000',
    'G46277703',
    '49/2002',
    '14/2008',
    'ampa.mediterraneo.pto@gmail.com',
    'GVRTE 5530540',
    'GVRTE/2026/5788424',
    '2603943',
    '202636912',
    'data-lang="es"',
    'data-lang="va"'
  ]) {
    assert.ok(html.includes(m), `falta "${m}" en index.html`);
  }
  assert.ok(js.includes('invassat-es.png') && js.includes('invassat-va.png'));
});
