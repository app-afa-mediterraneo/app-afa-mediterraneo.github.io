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

const csv = (f) => leer(f).trim().split('\n').slice(1).map((l) => l.split(';'));

test('las cifras de junio salen de las 1.825 lecturas publicadas', () => {
  const filas = csv('mediciones-junio-2026.csv');
  assert.equal(filas.length, 1825);
  const sobre = filas.filter((f) => Number(f[1]) > 27).length;
  assert.equal(sobre, 1128);
  const lectivas = filas.filter((f) => {
    const dia = new Date(f[0].slice(0, 10) + 'T12:00:00Z').getUTCDay();
    const hora = Number(f[0].slice(11, 13));
    return dia > 0 && dia < 6 && hora >= 9 && hora < 17;
  });
  assert.equal((100 * lectivas.filter((f) => Number(f[1]) > 27).length / lectivas.length).toFixed(1), '60.7');
  const html = leer('index.html');
  for (const m of ['61,8', '60,7', '57,1', '1.128', '5 días', '5 dies']) assert.ok(html.includes(m), `falta ${m}`);
});

test('en septiembre las 303 lecturas superan 27 °C', () => {
  const filas = csv('mediciones-septiembre-2026.csv');
  assert.equal(filas.length, 303);
  assert.ok(filas.every((f) => Number(f[1]) > 27));
  assert.equal(filas.filter((f) => Number(f[3]) < 27).length, 295);
});

test('las gráficas y la tabla diaria están en los dos idiomas', () => {
  const html = leer('index.html');
  for (const g of ['junio', 'dias', 'septiembre']) {
    for (const l of ['es', 'va']) {
      const f = `grafica-${g}-${l}.svg`;
      assert.ok(statSync(new URL(f, base)).size > 1000, f);
      assert.ok(html.includes(`src="${f}"`), `index.html no usa ${f}`);
    }
  }
  assert.equal((html.match(/<td>09\/06<\/td>/g) || []).length, 2);
  assert.ok(html.indexOf('id="mediciones-es"') > html.indexOf('class="cronologia"'), 'el bloque va debajo de lo oficial');
});

test('arriba se ve lo anunciado frente a lo que consta por escrito, en los dos idiomas', () => {
  const html = leer('index.html');
  for (const m of ['Hay anuncios. Las aulas no tienen fecha.', 'Hi ha anuncis. Les aules no tenen data.']) assert.ok(html.includes(m), m);
  for (const m of ['en proceso de elaboración o no existe', 'no ha sido establecida todavía secuencia ni plazos de ejecución', 'class="camino"']) {
    assert.ok(html.split(m).length - 1 >= 2, `falta en ES o VA: ${m}`);
  }
  assert.ok(html.indexOf('class="contraste"') < html.indexOf('id="img-invassat"'));
});

test('la página no promete ni afirma más de lo probado', () => {
  const html = leer('index.html');
  assert.doesNotMatch(html, /cientos de centros|centenars de centres|fecha y calendario\.|data i calendari\.|electoral/i);
});

test('el bloque para otros colegios va destacado, en condicional y sin prometer efectos sobre terceros', () => {
  const html = leer('index.html');
  assert.equal(html.split('class="seccion destacado"').length - 1, 1);
  for (const m of ['No es solo para nuestro colegio', 'No és només per al nostre col·legi', 'Si el juez nos da la razón', 'Si el jutge ens dona la raó']) assert.ok(html.includes(m), m);
  assert.doesNotMatch(html, /jurisprudencia|jurisprudència/i);
});

test('la titularidad del edificio va destacada, con sus pruebas y la sentencia sin estirarla', () => {
  const html = leer('index.html');
  assert.equal(html.split('class="seccion titular"').length - 1, 1);
  for (const m of ['El edificio es de la Generalitat', 'L’edifici és de la Generalitat']) assert.ok(html.includes(m), m);
  for (const m of ['al tratarse de un inmueble de su propiedad', 'ubicados en edificios de su titularidad', '1377/2021', 'inclosa la seua administració, defensa i conservació']) assert.equal(html.split(m).length - 1, 2, m);
  for (const m of ['Ley 8/2010', 'Llei 8/2010', 'no trataba de climatización', 'no tractava de climatització']) assert.ok(html.includes(m), m);
});

test('los 9.500 euros se explican: hoy no se puede instalar nada, y por qué', () => {
  const html = leer('index.html');
  assert.doesNotMatch(html, /estrictamente provisionales|permite comprar aparatos de aire|permet comprar aparells d’aire/i);
  for (const m of ['Hoy no se puede instalar aire acondicionado, ni portátil', 'Hui no es pot instal·lar aire condicionat, ni portàtil', 'memoria técnica', 'memòria tècnica', 'recuperador de calor', 'por encima de la potencia contratada', 'per damunt de la potència contractada', 'norma general']) assert.ok(html.includes(m), m);
  assert.equal(html.split('class="lista-hechos limites"').length - 1, 2);
});

test('el coste orientativo de climatizar cuadra con sus fuentes', () => {
  const html = leer('index.html');
  const split = 1070.44;
  const ventilacion = (89729.49 / (14445 + 7155)) * 1125;
  const aula = (split + ventilacion) * 1.21;
  assert.equal(Math.round(ventilacion), 4673);
  assert.equal(Math.round((split + ventilacion) * 0.21), 1206);
  assert.equal(Math.round(aula), 6950);
  assert.equal(Math.round((22 * aula + 4 * split * 1.21) / 1000), 158);
  assert.equal(Math.round((9500 / 26 / aula) * 100), 5);
  for (const m of ['1.070 €', '4.673 €', '1.206 €', '<strong>6.950 €</strong>', '<strong>158.000 €</strong>', '21.600 m³/h']) assert.equal(html.split(m).length - 1, 2, m);
  for (const m of ['24 meses como poco', '24 mesos com a mínim', 'obligue a la Conselleria a ejecutar la obra con urgencia', 'obligue la Conselleria a executar l’obra amb urgència']) assert.ok(html.includes(m), m);
  assert.doesNotMatch(html, /Split con unidad exterior móvil|Split amb unitat exterior mòbil|<td[^>]*>No hace falta/);
});

test('los 9.500 euros: el AFA dice que son una trampa, como opinión y con los hechos', () => {
  const html = leer('index.html');
  for (const m of ['9.500 € para aparentar que se actúa', '9.500 € per a aparentar que s’actua', 'no falta voluntad', 'no falta voluntat', 'mal y tarde', 'mal i tard', '17 de julio', '17 de juliol', 'pregunta 23', 'Creemos que ni esta dotación ni el Plan EduClima', 'Creiem que ni esta dotació ni el Pla EduClima']) assert.ok(html.includes(m), m);
});

test('las cifras de los 26 locales salen de los datos del INVASSAT', () => {
  const filas = csv('mediciones-invassat-2026.csv');
  const t = filas.map((f) => Number(f[2]));
  assert.equal(filas.length, 26);
  assert.equal(Math.min(...t), 28.2);
  assert.equal(Math.max(...t), 30.8);
  assert.equal(t.filter((v) => v >= 30).length, 12);
  assert.ok(filas.filter((f) => f[0].startsWith('2.ª')).every((f) => Number(f[2]) >= 30));
  assert.equal(t.filter((v) => v > 29.3).length, 22);
  assert.ok(filas.every((f) => Number(f[3]) >= 30 && Number(f[3]) <= 70));
  assert.equal(Math.round(9500 / 26), 365);
  const html = leer('index.html');
  for (const m of ['<strong>12 de 26</strong>', '<strong>22 de 26</strong>', '<strong>+3,2 °C</strong>', '<strong>365 €</strong>']) assert.equal(html.split(m).length - 1, 2, m);
  for (const l of ['es', 'va']) for (const g of ['invassat', 'mapa']) assert.ok(html.includes(`src="grafica-${g}-${l}.svg"`));
});

test('el índice, el WhatsApp y la imagen para compartir funcionan en los dos idiomas', () => {
  const html = leer('index.html');
  const anclas = [...html.matchAll(/href="#([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(anclas.length >= 16);
  for (const a of anclas) assert.equal(html.split(`id="${a}"`).length - 1, 1, a);
  const wa = [...html.matchAll(/https:\/\/wa\.me\/\?text=([^"]+)/g)].map((m) => decodeURIComponent(m[1]));
  assert.equal(wa.length, 6);
  for (const t of wa) assert.match(t, /https:\/\/app-afa-mediterraneo\.github\.io\/climatizacion\//);
  assert.match(html, /og:image" content="[^"]+compartir\.png"/);
  assert.ok(statSync(new URL('compartir.png', base)).size < 300000);
  assert.doesNotMatch(html, /\sstyle=/, 'la CSP bloquea los estilos en línea');
});

test('la historia cita a la Conselleria y deja la falta de voluntad como opinión', () => {
  const html = leer('index.html');
  const h = html.slice(html.indexOf('id="historia"'), html.indexOf('id="anuncio"'));
  for (const m of ['todavía están por concretar', 'en proceso de elaboración o no existe', 'naturaleza exclusivamente informativa', 'no ha sido establecida todavía secuencia ni plazos de ejecución', '30,7 °C']) assert.equal(h.split(m).length - 1, 2, m);
  for (const m of ['Creemos que no hay voluntad', 'Creiem que no hi ha voluntat', 'la Asamblea lo aprueba', 'l’Assemblea ho aprova']) assert.ok(h.includes(m), m);
});
