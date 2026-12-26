/* Escritos y reclamaciones del AFA (CONTRATO.md, Ampliación 4).
   Familia: línea de tiempo, estado, plazos y filtros.
   Junta: importar el registro, publicar fila a fila, editar resúmenes y reclamaciones.
   Los datos se pintan siempre como texto; nunca con innerHTML. */
(function () {
  'use strict';
  const AFA = window.AFA;
  if (!AFA || !AFA.pantalla) return;

  const t = (va, es) => AFA.t(va, es);
  const COLUMNAS = ['n', 'fecha', 'hora', 'frente', 'destinatario', 'asunto', 'registro', 'expediente',
    'justificante', 'estado', 'vencimiento', 'notas', 'carpeta'];
  const PRIVADAS = ['notas', 'carpeta', 'justificante'];
  const CAMPOS_ESCRITO = ['id', 'n', 'fecha', 'frente', 'destinatario', 'asunto', 'registro', 'expediente',
    'estado', 'vencimiento', 'resumen_va', 'resumen_es', 'enlace', 'audiencia'];
  const CAMPOS_RECLAMACION = ['id', 'frente', 'titulo_va', 'titulo_es', 'situacion_va', 'situacion_es',
    'siguiente_paso_va', 'siguiente_paso_es', 'actualizado', 'audiencia'];
  const COLOR = { azul: '#17647F', verde: '#3F7E64', coral: '#B94F3E', gris: '#5A5A5A' };

  // ---------- Estilos propios ----------
  const CSS = `
.exp-filtros{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.75rem;margin:.75rem 0}
.exp-linea{list-style:none;margin:0;padding:0 0 0 1.1rem;border-left:3px solid #F1E3CB}
.exp-linea>li{position:relative;padding:0 0 1.25rem;overflow-wrap:anywhere}
.exp-linea>li::before{content:"";position:absolute;left:-1.6rem;top:.35rem;width:.75rem;height:.75rem;border-radius:50%;background:var(--exp-punto,#17647F);border:2px solid #FFFDF7}
.exp-cab{display:flex;flex-wrap:wrap;gap:.4rem .6rem;align-items:center}
.exp-asunto{font-weight:700;margin:.25rem 0}
.exp-sub{margin:.2rem 0;color:#5A5A5A;font-size:.92em}
.exp-texto{white-space:pre-line;margin:.4rem 0;overflow-wrap:anywhere}
.exp-acciones{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.6rem}
.exp-item{padding:.9rem 0;border-top:1px solid #F1E3CB;overflow-wrap:anywhere}
.exp-nota{background:#F1E3CB;color:#2E2E2E;border-left:4px solid #B94F3E;padding:.7rem .9rem;border-radius:6px;margin:.75rem 0}
.exp-estado:empty{display:none}
.exp-estado{margin:.75rem 0;font-weight:700;color:#0F485C;white-space:pre-line}
.exp-estado.error{color:#B94F3E}
.exp-check{display:flex;gap:.6rem;align-items:flex-start;margin:.9rem 0}
.exp-check input{width:1.25rem;height:1.25rem;flex:none}
.exp-dialogo{width:min(640px,calc(100vw - 2rem));max-height:88vh;max-height:88dvh;overflow:auto;border:0;border-radius:12px;padding:1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom,0px));background:#FFFDF7;color:#2E2E2E}
.exp-dialogo::backdrop{background:rgba(15,72,92,.55)}
.exp-dialogo textarea,.exp textarea{width:100%;box-sizing:border-box;min-height:5.5rem;font:inherit}
.exp-dialogo input:not([type=checkbox]),.exp-dialogo select{width:100%;box-sizing:border-box;font:inherit}
.exp-datos{display:grid;grid-template-columns:auto 1fr;gap:.25rem .8rem;margin:.75rem 0}
.exp-datos dt{font-weight:700}.exp-datos dd{margin:0;white-space:pre-line;overflow-wrap:anywhere}`;
  let conEstilos = false;
  function estilos() {
    if (conEstilos) return;
    conEstilos = true;
    try {
      const hoja = new CSSStyleSheet();
      hoja.replaceSync(CSS);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, hoja];
    } catch (e) {
      const s = document.createElement('style');
      s.textContent = CSS;
      document.head.append(s);
    }
  }

  // ---------- DOM ----------
  function el(tag, clase, ...hijos) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    hijos.flat(Infinity).forEach((x) => {
      if (x === null || x === undefined || x === false || x === '') return;
      n.append(x instanceof Node ? x : document.createTextNode(String(x)));
    });
    return n;
  }
  function insignia(texto, color) {
    const n = el('span', 'insignia', texto);
    n.style.backgroundColor = COLOR[color] || COLOR.gris;
    n.style.color = '#FFFFFF';
    return n;
  }
  const boton = (texto, fn, variante) => {
    const b = AFA.ui.boton(texto, fn, variante || 'secundario');
    if (b.tagName === 'BUTTON') b.type = 'button';
    return b;
  };
  function control({ etiqueta, tipo, valor, opciones, requerido, filas }) {
    let c;
    if (opciones) {
      c = el('select');
      opciones.forEach(([v, texto]) => {
        const o = el('option', '', texto);
        o.value = v;
        c.append(o);
      });
    } else if (tipo === 'area') {
      c = el('textarea');
      c.rows = filas || 4;
    } else {
      c = el('input');
      c.type = tipo || 'text';
    }
    const val = valor === undefined || valor === null ? '' : String(valor);
    c.value = val;
    if (opciones) Array.prototype.forEach.call(c.options, (o) => { o.defaultSelected = o.value === val; });
    else c.defaultValue = val;
    if (requerido) c.required = true;
    return { nodo: el('label', 'campo', el('span', '', etiqueta), c), c };
  }
  function casilla(texto) {
    const c = el('input');
    c.type = 'checkbox';
    c.required = true;
    return { nodo: el('label', 'exp-check', c, el('span', '', texto)), c };
  }
  function zonaEstado() {
    const nodo = el('div', 'exp-estado');
    nodo.setAttribute('role', 'status');
    return {
      nodo,
      decir(texto, error) {
        nodo.textContent = texto || '';
        nodo.classList.toggle('error', !!error);
      },
    };
  }
  const mensaje = (e) => (e && e.message) || t('No s\'ha pogut completar. Torna-ho a provar.', 'No se ha podido completar. Vuelve a intentarlo.');

  /* Diálogo con formulario. `alEnviar` puede fallar: el error se ve dentro y no se pierde lo escrito. */
  function dialogo(titulo, cuerpo, textoEnviar, variante, alEnviar) {
    const d = el('dialog', 'exp-dialogo');
    // También al cambiar de pantalla: un diálogo no debe quedar sobre otra sección.
    function cerrar() {
      window.removeEventListener('hashchange', cerrar);
      if (d.open) d.close();
      d.remove();
    }
    const est = zonaEstado();
    const enviar = boton(textoEnviar, () => {}, variante || 'primario');
    enviar.type = 'submit';
    const cancelar = boton(t('Cancel·lar', 'Cancelar'), cerrar);
    const h = el('h2', '', titulo);
    h.id = 'exp-dialogo-titulo';
    d.setAttribute('aria-labelledby', h.id);
    const f = el('form', '', h, cuerpo, est.nodo, el('div', 'exp-acciones', enviar, cancelar));
    let ocupado = false;
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (ocupado) return;
      ocupado = true;
      enviar.disabled = true;
      est.decir(t('Guardant…', 'Guardando…'));
      try {
        await alEnviar();
        cerrar();
      } catch (e) {
        est.decir(mensaje(e), true);
      } finally {
        ocupado = false;
        enviar.disabled = false;
      }
    });
    d.addEventListener('close', cerrar);
    window.addEventListener('hashchange', cerrar);
    d.append(f);
    document.body.append(d);
    d.showModal();
  }

  // ---------- Datos ----------
  const txt = (v) => (v === undefined || v === null ? '' : String(v).trim());
  const clave = (v) => txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
  const bi = (fila, campo) => {
    const va = txt(fila[campo + '_va']);
    const es = txt(fila[campo + '_es']);
    return AFA.lang === 'es' ? es || va : va || es;
  };
  const audiencia = (f) => {
    const a = txt(f.audiencia).toUpperCase();
    return ['SOCIOS', 'PUBLICO', 'JUNTA'].includes(a) ? a : 'OCULTO';
  };
  const visibleFamilias = (f) => ['SOCIOS', 'PUBLICO'].includes(audiencia(f));
  const elegir = (fila, campos) => {
    const o = {};
    campos.forEach((c) => { if (fila[c] !== undefined && fila[c] !== null) o[c] = fila[c]; });
    return o;
  };
  function iso(v) {
    const s = txt(v);
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[0];
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s);
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
  }
  const fecha = (v) => (iso(v) ? AFA.ui.fecha(iso(v)) : txt(v));
  function diasHasta(v) {
    const f = iso(v);
    if (!f) return null;
    const [a, m, d] = f.split('-').map(Number);
    const h = new Date();
    return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())) / 86400000);
  }
  const ordenar = (filas) => filas.slice().sort((a, b) =>
    iso(b.fecha).localeCompare(iso(a.fecha)) || txt(b.n).localeCompare(txt(a.n), undefined, { numeric: true }));
  function enlaceSeguro(v) {
    if (typeof AFA.enlaceSeguro === 'function') return AFA.enlaceSeguro(txt(v)) || '';
    try {
      const u = new URL(txt(v));
      return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
    } catch (e) { return ''; }
  }

  const ESTADO_VA = {
    pendiente: 'Pendent', registrado: 'Registrat', registrada: 'Registrada', 'en tramite': 'En tràmit',
    'en plazo': 'En termini', resuelto: 'Resolt', resuelta: 'Resolta', respondido: 'Respost', respondida: 'Resposta',
    contestado: 'Contestat', contestada: 'Contestada', estimado: 'Estimat', estimada: 'Estimada',
    desestimado: 'Desestimat', desestimada: 'Desestimada', archivado: 'Arxivat', archivada: 'Arxivada',
    cerrado: 'Tancat', cerrada: 'Tancada', vencido: 'Vençut', enviado: 'Enviat', presentado: 'Presentat',
  };
  function nombreEstado(v) {
    const s = txt(v);
    if (!s) return t('Sense estat', 'Sin estado');
    return AFA.lang === 'es' ? s : ESTADO_VA[clave(s)] || s;
  }
  function tipoEstado(v) {
    const s = clave(v);
    if (/pendient|sin res|sin cont|no res|no cont|parcial/.test(s)) return { color: 'azul', cerrado: false };
    if (/desestim|inadmi|deneg|vencid/.test(s)) return { color: 'coral', cerrado: false };
    if (/resuelt|estimad|respondid|contestad/.test(s)) return { color: 'verde', cerrado: true };
    if (/archivad|cerrad|finaliz|desistid/.test(s)) return { color: 'gris', cerrado: true };
    return { color: 'azul', cerrado: false };
  }
  function textoPlazo(f) {
    if (!txt(f.vencimiento)) return '';
    const base = `${t('Termini', 'Plazo')}: ${fecha(f.vencimiento)}`;
    const d = diasHasta(f.vencimiento);
    if (d === null || tipoEstado(f.estado).cerrado) return base;
    if (d < 0) return `${base} · ${t('data passada', 'fecha pasada')}`;
    if (d === 0) return `${base} · ${t('hui', 'hoy')}`;
    return `${base} · ${d === 1 ? t('queda 1 dia', 'queda 1 día') : t(`queden ${d} dies`, `quedan ${d} días`)}`;
  }
  /* Valores distintos de una columna, sin duplicar por mayúsculas o acentos. */
  function opcionesDe(filas, campo, todos, nombre) {
    const m = new Map();
    filas.forEach((f) => { if (txt(f[campo])) m.set(clave(f[campo]), m.get(clave(f[campo])) || txt(f[campo])); });
    return [['', todos], ...[...m].map(([k, v]) => [k, nombre ? nombre(v) : v]).sort((a, b) => a[1].localeCompare(b[1]))];
  }
  const coincide = (f, q) => !q || clave([f.n, f.asunto, f.destinatario, f.registro, f.expediente, f.frente,
    f.resumen_va, f.resumen_es].map(txt).join(' ')).includes(q);

  function filtros(filas, inicial, alCambiar, extra) {
    const frente = control({ etiqueta: t('Tema', 'Tema'), valor: inicial.frente || '',
      opciones: opcionesDe(filas, 'frente', t('Tots els temes', 'Todos los temas')) });
    const estado = control({ etiqueta: t('Estat', 'Estado'), valor: inicial.estado || '',
      opciones: opcionesDe(filas, 'estado', t('Tots els estats', 'Todos los estados'), nombreEstado) });
    const buscar = control({ etiqueta: t('Buscar', 'Buscar'), tipo: 'search', valor: inicial.q || '' });
    // Un filtro inicial sin coincidencias dejaría el select vacío.
    [frente.c, estado.c].forEach((c) => {
      if (c.selectedIndex < 0) {
        c.value = '';
        Array.prototype.forEach.call(c.options, (o, i) => { o.defaultSelected = i === 0; });
      }
    });
    const controles = [frente, estado, buscar].concat(extra || []);
    controles.forEach((x) => x.c.addEventListener('input', alCambiar));
    return {
      nodo: el('div', 'exp-filtros', controles.map((x) => x.nodo)),
      frente: frente.c,
      estado: estado.c,
      buscar: buscar.c,
      pasa: (f) => (!frente.c.value || clave(f.frente) === frente.c.value)
        && (!estado.c.value || clave(f.estado) === estado.c.value) && coincide(f, clave(buscar.c.value)),
      valores: () => ({ frente: frente.c.value, estado: estado.c.value, q: buscar.c.value }),
    };
  }

  // ---------- Pantalla de familia ----------
  function filaLinea(f) {
    const est = tipoEstado(f.estado);
    const url = enlaceSeguro(f.enlace);
    let a = null;
    if (url) {
      a = el('a', 'btn btn-secundario', t('Obrir el document', 'Abrir el documento'));
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    const li = el('li', '',
      el('div', 'exp-cab', el('strong', '', fecha(f.fecha)), txt(f.estado) && insignia(nombreEstado(f.estado), est.color), txt(f.frente) && el('span', 'exp-sub', f.frente)),
      el('p', 'exp-asunto', txt(f.asunto)),
      txt(f.destinatario) && el('p', 'exp-sub', `${t('A', 'A')}: ${txt(f.destinatario)}`),
      bi(f, 'resumen') && el('p', 'exp-texto', bi(f, 'resumen')),
      txt(f.registro) && el('p', 'exp-sub', `${t('Núm. de registre', 'N.º de registro')}: ${txt(f.registro)}`),
      txt(f.expediente) && el('p', 'exp-sub', `${t('Expedient', 'Expediente')}: ${txt(f.expediente)}`),
      textoPlazo(f) && el('p', 'exp-sub', textoPlazo(f)),
      a && el('div', 'exp-acciones', a));
    li.style.setProperty('--exp-punto', COLOR[est.color]);
    return li;
  }

  function compartirReclamacion(x) {
    const titulo = bi(x, 'titulo');
    const ruta = '#/escritos?frente=' + encodeURIComponent(txt(x.frente));
    const url = AFA.enlaceApp ? AFA.enlaceApp(ruta) : '';
    const aud = audiencia(x);
    const breve = ['*' + titulo + '*', t('Més informació per a les famílies sòcies en l\'app.', 'Más información para las familias socias en la app.'), url, 'AFA CEIP Mediterráneo'].filter(Boolean).join('\n\n');
    const completo = ['*' + titulo + '*', bi(x, 'situacion'), bi(x, 'siguiente_paso') ? `${t('Pas següent', 'Siguiente paso')}: ${bi(x, 'siguiente_paso')}` : '', url, 'AFA CEIP Mediterráneo'].filter(Boolean).join('\n\n');
    return AFA.ui.compartir(titulo, completo, { soloSocios: aud !== 'PUBLICO', breve });
  }

  async function pintarFamilia(contenedor, params) {
    estilos();
    const raiz = el('div', 'exp');
    contenedor.append(raiz);
    const est = zonaEstado();
    raiz.append(est.nodo);
    est.decir(t('Carregant…', 'Cargando…'));
    let r;
    try {
      r = await AFA.api('escritos.listar', {});
    } catch (e) {
      est.decir(mensaje(e), true);
      raiz.append(boton(t('Tornar a provar', 'Reintentar'), () => { raiz.remove(); pintarFamilia(contenedor, params); }));
      return;
    }
    est.decir('');
    const esJunta = !!AFA.sesion && AFA.sesion.rol === 'junta';
    // Segunda barrera: aunque la API fallase, una fila oculta no se pinta.
    const visible = (f) => visibleFamilias(f) || (esJunta && audiencia(f) === 'JUNTA');
    const escritos = ordenar((Array.isArray(r) ? r : (r && r.escritos) || []).filter(visible));
    const reclamaciones = ((!Array.isArray(r) && r && r.reclamaciones) || []).filter(visible)
      .sort((a, b) => iso(b.actualizado).localeCompare(iso(a.actualizado)));

    raiz.append(el('p', '', t('Què ha demanat l\'AFA, a qui i en quin punt està.', 'Qué ha pedido el AFA, a quién y en qué punto está.')));
    if (!AFA.sesion) {
      raiz.append(el('p', 'exp-sub', t('Si eres família sòcia, entra per a veure també els escrits reservats a les sòcies.',
        'Si eres familia socia, entra para ver también los escritos reservados a las socias.')));
    }
    if (!escritos.length && !reclamaciones.length) {
      raiz.append(AFA.ui.tarjeta(t('Encara no hi ha res publicat', 'Todavía no hay nada publicado'),
        el('p', '', t('La Junta publicarà ací els escrits i les reclamacions.', 'La Junta publicará aquí los escritos y las reclamaciones.'))));
      return;
    }

    const cuenta = el('p', 'exp-sub');
    cuenta.setAttribute('role', 'status');
    const linea = el('div');
    const f = filtros(escritos, { frente: clave(params && params.frente), estado: clave(params && params.estado) }, pintar);
    const tLinea = AFA.ui.tarjeta(t('Escrits presentats', 'Escritos presentados'), f.nodo, cuenta, linea);

    if (reclamaciones.length) {
      raiz.append(AFA.ui.tarjeta(t('Reclamacions en marxa', 'Reclamaciones en marcha'), reclamaciones.map((x) => {
        const suyos = txt(x.frente) ? escritos.filter((e) => clave(e.frente) === clave(x.frente)) : [];
        const aud = audiencia(x);
        const compartible = aud === 'PUBLICO' || aud === 'SOCIOS';
        return el('article', 'exp-item',
          el('h3', '', bi(x, 'titulo')),
          bi(x, 'situacion') && el('p', 'exp-texto', bi(x, 'situacion')),
          bi(x, 'siguiente_paso') && el('p', 'exp-texto', el('strong', '', `${t('Pas següent', 'Siguiente paso')}: `), bi(x, 'siguiente_paso')),
          txt(x.actualizado) && el('p', 'exp-sub', `${t('Actualitzat', 'Actualizado')}: ${fecha(x.actualizado)}`),
          (suyos.length > 0 || compartible) && el('div', 'exp-acciones',
            suyos.length > 0 && boton(`${t('Veure els seus escrits', 'Ver sus escritos')} (${suyos.length})`, () => {
              f.frente.value = clave(x.frente);
              f.estado.value = '';
              f.buscar.value = '';
              pintar();
              tLinea.scrollIntoView({ block: 'start' });
              f.frente.focus({ preventScroll: true });
            }),
            compartible && boton('Compartir', () => compartirReclamacion(x))));
      })));
    }

    const plazos = escritos.filter((e) => !tipoEstado(e.estado).cerrado && diasHasta(e.vencimiento) !== null && diasHasta(e.vencimiento) >= 0)
      .sort((a, b) => iso(a.vencimiento).localeCompare(iso(b.vencimiento))).slice(0, 5);
    if (plazos.length) {
      raiz.append(AFA.ui.tarjeta(t('Pròxims terminis', 'Próximos plazos'), plazos.map((e) => el('div', 'exp-item',
        el('strong', '', textoPlazo(e)), el('p', 'exp-sub', txt(e.asunto))))));
    }
    raiz.append(tLinea);

    function pintar() {
      const filas = escritos.filter(f.pasa);
      cuenta.textContent = t(`${filas.length} de ${escritos.length} escrits`, `${filas.length} de ${escritos.length} escritos`);
      linea.replaceChildren();
      let anyo = null;
      let ul = null;
      filas.forEach((e) => {
        const a = iso(e.fecha).slice(0, 4) || t('Sense data', 'Sin fecha');
        if (a !== anyo) {
          anyo = a;
          ul = el('ol', 'exp-linea');
          linea.append(el('h3', '', a), ul);
        }
        ul.append(filaLinea(e));
      });
      if (!filas.length) linea.append(el('p', '', t('Cap escrit amb aquests filtres.', 'Ningún escrito con estos filtros.')));
    }
    pintar();
  }

  // ---------- Junta: lectura del registro pegado ----------
  function celdas(texto, conComillas) {
    const filas = [];
    let fila = [];
    let c = '';
    let dentro = false;
    for (let i = 0; i < texto.length; i++) {
      const x = texto[i];
      if (dentro) {
        if (x === '"' && texto[i + 1] === '"') { c += '"'; i++; }
        else if (x === '"') dentro = false;
        else c += x;
      } else if (conComillas && x === '"' && c === '') dentro = true;
      else if (x === '\t') { fila.push(c); c = ''; }
      else if (x === '\n') { fila.push(c); filas.push(fila); fila = []; c = ''; }
      else c += x;
    }
    fila.push(c);
    filas.push(fila);
    return dentro ? null : filas;
  }
  function leerRegistro(texto) {
    const limpio = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    // Una comilla suelta sin cerrar no es entrecomillado: se lee como texto corriente.
    const filas = (celdas(limpio, true) || celdas(limpio, false)).filter((f) => f.some((c) => c.trim()));
    const cab = (filas.shift() || []).map(clave);
    const faltan = ['n', 'fecha', 'asunto'].filter((c) => !cab.includes(c));
    if (faltan.length) {
      throw new Error(t('Falta la fila de capçaleres. Copia la taula sencera, amb la primera fila. No trobe: ',
        'Falta la fila de cabeceras. Copia la tabla entera, con la primera fila. No encuentro: ') + faltan.join(', '));
    }
    const vistos = new Set();
    const res = { filas: [], sinNumero: 0, repetidos: [] };
    filas.forEach((f) => {
      const o = {};
      COLUMNAS.forEach((c) => {
        const i = cab.indexOf(c);
        // Las columnas internas se vacían aquí: no salen de este dispositivo.
        let v = i < 0 || PRIVADAS.includes(c) ? '' : txt(f[i]).replace(/\s+/g, ' ');
        if (v.startsWith('"')) v = v.replace(/"([^"]*)"/g, '«$1»').replace(/^"/, '');
        o[c] = v;
      });
      if (!o.n) { res.sinNumero++; return; }
      if (vistos.has(o.n)) { res.repetidos.push(o.n); return; }
      vistos.add(o.n);
      res.filas.push(o);
    });
    if (!res.filas.length) throw new Error(t('No hi ha cap fila amb número.', 'No hay ninguna fila con número.'));
    return res;
  }
  const aTSV = (filas) => [COLUMNAS.join('\t')].concat(filas.map((f) => COLUMNAS.map((c) => f[c]).join('\t'))).join('\n');

  /* Ayuda para revisar, no garantía: la decisión es de quien publica. */
  function sospechas(fila, campos) {
    const s = campos.map((c) => txt(fila[c])).join(' \n ');
    const k = clave(s);
    const r = [];
    if (/\b\d{8}[ -]?[A-Za-z]\b|\b[XYZ]-?\d{7}-?[A-Z]\b/i.test(s)) r.push(t('un DNI o NIE', 'un DNI o NIE'));
    if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(s)) r.push(t('un correu', 'un correo'));
    if (/(^|[^\d/-])[6789]\d{2}[ .]?\d{3}[ .]?\d{3}(?!\d)/.test(s)) r.push(t('un possible telèfon', 'un posible teléfono'));
    if (/\b[A-Z]{2}\d{2}[ ]?(\d{4}[ ]?){4,}/i.test(s)) r.push(t('un compte bancari', 'una cuenta bancaria'));
    if (/\b(don|dona|sr|sra|d|dna)\.? [a-z]+/.test(k) && /\b([Dd]on|[Dd]oña|[Ss]ra?\.|D\.|D(ñ)?a\.|Dª)\s*[A-ZÀ-Ý]/.test(s)) r.push(t('el nom d\'una persona', 'el nombre de una persona'));
    if (/\b(menor|menores|menors|alumn[oae]s?|hij[oa]s?|fill|filla|fills|filles)\b/.test(k)) r.push(t('una referència a menors', 'una referencia a menores'));
    if (/\b(salud|salut|nee|neae|discapaci\w*|medic[oa]s?|enfermedad\w*|malalti\w*|diagnostic\w*|alergi\w*|al·lergi\w*|tea|tdah)\b/.test(k)) r.push(t('una referència a salut o NEE', 'una referencia a salud o NEE'));
    if (/\b(abogad\w*|advoca\w*|estrategi\w*|contencios\w*|demanda|demandar|borrador|esborrany)\b/.test(k)) r.push(t('possible estratègia jurídica', 'posible estrategia jurídica'));
    return r;
  }
  function notaSospechas(fila, campos) {
    const s = sospechas(fila, campos);
    return s.length ? el('p', 'exp-nota', `${t('Revisa-ho bé. El text sembla contindre', 'Revísalo bien. El texto parece contener')}: ${s.join(', ')}.`) : null;
  }
  const AVISO = () => el('p', 'exp-nota', t(
    'Abans de publicar, comprova que no hi haja dades personals, de menors o de salut, ni estratègia jurídica.',
    'Antes de publicar, comprueba que no haya datos personales, de menores o de salud, ni estrategia jurídica.'));
  const REVISADO = () => casilla(t('He llegit el text complet i es pot publicar.', 'He leído el texto completo y se puede publicar.'));

  const NOMBRE_AUD = (a) => ({
    OCULTO: t('Ocult', 'Oculto'),
    JUNTA: t('Només Junta', 'Solo Junta'),
    SOCIOS: t('Famílies sòcies', 'Familias socias'),
    PUBLICO: t('Públic', 'Público'),
  }[a]);
  const COLOR_AUD = { OCULTO: 'gris', JUNTA: 'azul', SOCIOS: 'verde', PUBLICO: 'coral' };

  // Datos ficticios, solo para probar en modo demo.
  const EJEMPLO = [
    COLUMNAS.join('\t'),
    ['901', '2026-09-10', '10:00', 'Pati (exemple)', 'Administració de prova', 'Petició d\'ombra per al pati', 'PROVA-0001', 'EXP-DEMO-1', '', 'PENDIENTE', '2027-03-10', 'nota interna fictícia', 'carpeta fictícia'].join('\t'),
    ['902', '2026-10-02', '12:30', 'Biblioteca (exemple)', 'Ajuntament de prova', 'Sol·licitud de llibres per a la biblioteca', 'PROVA-0002', 'EXP-DEMO-2', '', 'RESUELTO', '', '', ''].join('\t'),
  ].join('\n');

  const puedeEscritos = () => Boolean(AFA.sesion && (AFA.sesion.todo || /presid|secret/i.test(String(AFA.sesion.cargo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''))));

  // ---------- Pantalla de Junta ----------
  async function pintarJunta(contenedor) {
    estilos();
    if (!puedeEscritos()) {
      contenedor.append(AFA.ui.aviso(t('Els escrits i reclamacions els porten Presidència i Secretaria.', 'Los escritos y reclamaciones los llevan Presidencia y Secretaría.'), 'alerta'));
      return;
    }
    const raiz = el('div', 'exp adm');
    const est = zonaEstado();
    const zonaImportar = el('div');
    const zonaEscritos = el('div');
    const zonaReclamaciones = el('div');
    raiz.append(est.nodo, zonaImportar, zonaEscritos, zonaReclamaciones);
    contenedor.append(raiz);
    let escritos = [];
    let reclamaciones = [];
    let filtroPrevio = {};

    async function cargar() {
      const [e, r] = await Promise.all([
        AFA.api('junta.listar', { tabla: 'escritos' }), AFA.api('junta.listar', { tabla: 'reclamaciones' })]);
      escritos = ordenar(e || []);
      reclamaciones = r || [];
      pintarEscritos();
      pintarReclamaciones();
    }
    /* El cambio ya está guardado: si solo falla la recarga, se dice eso y no «no se ha guardado». */
    async function recargar(hecho) {
      try {
        await cargar();
        est.decir(hecho);
      } catch (e) {
        est.decir(`${hecho} ${t('Però no s\'ha pogut actualitzar la llista: torna a obrir la pantalla.', 'Pero no se ha podido actualizar la lista: vuelve a abrir la pantalla.')}`, true);
      }
    }
    async function guardar(tabla, fila, campos, hecho) {
      await AFA.api('junta.guardar', { tabla, fila: elegir(fila, campos) });
      await recargar(hecho);
    }

    // Publicar: una fila cada vez, viendo exactamente lo que verán las familias.
    function publicar(tabla, fila, campos, datos, revisar) {
      const actual = audiencia(fila);
      const quien = control({ etiqueta: t('Qui ho podrà veure', 'Quién lo podrá ver'), valor: actual === 'OCULTO' ? 'SOCIOS' : actual,
        opciones: ['SOCIOS', 'PUBLICO', 'JUNTA'].map((a) => [a, NOMBRE_AUD(a)]) });
      const ok = REVISADO();
      const dl = el('dl', 'exp-datos');
      datos.forEach(([k, v]) => { if (txt(v)) dl.append(el('dt', '', k), el('dd', '', txt(v))); });
      dialogo(t('Publicar esta fila', 'Publicar esta fila'),
        [el('p', '', t('Això és el que es veurà:', 'Esto es lo que se verá:')), dl, notaSospechas(fila, revisar), AVISO(), quien.nodo, ok.nodo],
        t('Publicar', 'Publicar'), 'coral',
        () => guardar(tabla, { ...fila, audiencia: quien.c.value }, campos, `${t('Fet. Visibilitat', 'Hecho. Visibilidad')}: ${NOMBRE_AUD(quien.c.value)}.`));
    }
    function botonOcultar(tabla, fila, campos) {
      const b = boton(t('Ocultar', 'Ocultar'), async () => {
        b.disabled = true;
        try {
          await guardar(tabla, { ...fila, audiencia: 'OCULTO' }, campos, t('Fila oculta.', 'Fila oculta.'));
        } catch (e) {
          est.decir(mensaje(e), true);
        }
        b.disabled = false;
      });
      return b;
    }
    /* Edición. Si la fila ya se ve, guardar equivale a publicar y exige la misma revisión. */
    function editar(titulo, tabla, fila, campos, defs, revisar, extra) {
      const cs = defs.map((d) => ({ d, ...control({ ...d, valor: fila[d.nombre] }) }));
      const publicada = visibleFamilias(fila);
      const ok = publicada ? REVISADO() : null;
      const avisoVivo = el('div');
      const leer = () => {
        const o = { ...fila };
        cs.forEach((x) => { o[x.d.nombre] = x.c.value.trim(); });
        return o;
      };
      const revisarVivo = () => avisoVivo.replaceChildren(...[notaSospechas(leer(), revisar)].filter(Boolean));
      cs.forEach((x) => x.c.addEventListener('input', revisarVivo));
      revisarVivo();
      dialogo(titulo, [extra, cs.map((x) => x.nodo), avisoVivo,
        publicada && el('p', 'exp-nota', t('Esta fila ja està publicada: el canvi es veurà de seguida.', 'Esta fila ya está publicada: el cambio se verá enseguida.')),
        ok && ok.nodo], t('Guardar', 'Guardar'), 'primario', async () => {
        const o = leer();
        if (o.enlace && !enlaceSeguro(o.enlace)) throw new Error(t('L\'enllaç ha de començar per https://', 'El enlace debe empezar por https://'));
        if (tabla === 'reclamaciones') {
          if (!o.titulo_va && !o.titulo_es) throw new Error(t('Escriu el títol.', 'Escribe el título.'));
          const h = new Date();
          o.actualizado = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
          o.audiencia = audiencia(fila);
        }
        await guardar(tabla, o, campos, t('Guardat.', 'Guardado.'));
      });
    }

    // --- Importar ---
    function pintarImportar() {
      const btnSync = boton(t('Sincronitzar amb Drive', 'Sincronizar con Drive'), async () => {
        btnSync.disabled = true;
        est.decir(t('Sincronitzant amb Drive…', 'Sincronizando con Drive…'));
        try {
          const x = await AFA.api('junta.sincronizar', {});
          if (typeof AFA.limpiarCache === 'function') AFA.limpiarCache();
          await recargar((x && x.texto) || t('Sincronització feta.', 'Sincronización hecha.'));
        } catch (e) {
          est.decir(mensaje(e), true);
        } finally {
          btnSync.disabled = false;
        }
      }, 'primario');
      const area = control({ etiqueta: t('Pega ací la taula del registre, amb la fila de capçaleres', 'Pega aquí la tabla del registro, con la fila de cabeceras'), tipo: 'area', filas: 6 });
      const previa = el('div');
      const eImp = zonaEstado();
      area.c.addEventListener('input', () => { previa.replaceChildren(); eImp.decir(''); });
      const revisar = boton(t('Revisar', 'Revisar'), () => {
        previa.replaceChildren();
        eImp.decir('');
        let r;
        try { r = leerRegistro(area.c.value); } catch (e) { eImp.decir(mensaje(e), true); return; }
        const porN = new Map(escritos.map((e) => [txt(e.n), e]));
        const nuevas = r.filas.filter((f) => !porN.has(f.n)).length;
        const visibles = ['fecha', 'frente', 'destinatario', 'asunto', 'registro', 'expediente', 'estado', 'vencimiento'];
        const norm = (c, v) => (c === 'fecha' || c === 'vencimiento' ? iso(v) || txt(v) : txt(v).replace(/\s+/g, ' '));
        const cambian = r.filas.filter((f) => {
          const a = porN.get(f.n);
          return a && visibleFamilias(a) && visibles.some((c) => norm(c, a[c]) !== norm(c, f[c]));
        });
        const ok = cambian.length ? casilla(t('He revisat els textos nous d\'aquestes files publicades.', 'He revisado los textos nuevos de estas filas publicadas.')) : null;
        const importar = boton(t(`Importar ${r.filas.length} files`, `Importar ${r.filas.length} filas`), async () => {
          if (ok && !ok.c.checked) { eImp.decir(t('Marca abans la casella de revisió.', 'Marca antes la casilla de revisión.'), true); ok.c.focus(); return; }
          importar.disabled = true;
          eImp.decir(t('Important…', 'Importando…'));
          try {
            await AFA.api('junta.escritos.importar', { texto: aTSV(r.filas) });
          } catch (e) {
            eImp.decir(mensaje(e), true);
            importar.disabled = false;
            return;
          }
          area.c.value = '';
          previa.replaceChildren();
          eImp.decir('');
          await recargar(t(`Importat: ${nuevas} noves (ocultes) i ${r.filas.length - nuevas} que ja existien.`,
            `Importado: ${nuevas} nuevas (ocultas) y ${r.filas.length - nuevas} que ya existían.`));
        }, 'primario');
        previa.append(...[
          el('p', '', t(`${nuevas} files noves, que entraran ocultes. ${r.filas.length - nuevas} ja existeixen i s'actualitzaran.`,
            `${nuevas} filas nuevas, que entrarán ocultas. ${r.filas.length - nuevas} ya existen y se actualizarán.`)),
          r.sinNumero > 0 && el('p', 'exp-sub', t(`${r.sinNumero} files sense número: no s'importen.`, `${r.sinNumero} filas sin número: no se importan.`)),
          r.repetidos.length > 0 && el('p', 'exp-sub', `${t('Números repetits, només s\'importa la primera fila', 'Números repetidos, solo se importa la primera fila')}: ${r.repetidos.join(', ')}`),
          cambian.length > 0 && el('div', 'exp-nota',
            el('p', '', t('Estes files ja estan publicades i canviaran a la vista de les famílies:', 'Estas filas ya están publicadas y cambiarán a la vista de las familias:')),
            el('ul', '', cambian.map((f) => el('li', '', `${f.n} · ${visibles.map((c) => f[c]).filter(Boolean).join(' · ')}`, notaSospechas(f, visibles))))),
          ok && ok.nodo,
          el('div', 'exp-acciones', importar)].filter(Boolean));
      }, 'primario');
      const demo = !(window.AFA_CONFIG && window.AFA_CONFIG.apiUrl);
      const manual = el('details', 'plegable',
        el('summary', '', t('Importar enganxant el registre a mà', 'Importar pegando el registro a mano')),
        el('p', '', t('Tot entra ocult. Les notes, la carpeta i el justificant s\'esborren abans d\'enviar.', 'Todo entra oculto. Las notas, la carpeta y el justificante se borran antes de enviar.')),
        area.nodo,
        el('div', 'exp-acciones', revisar, demo && boton(t('Posar un exemple fictici', 'Poner un ejemplo ficticio'), () => {
          area.c.value = EJEMPLO;
          previa.replaceChildren();
          eImp.decir('');
        })),
        eImp.nodo, previa);
      zonaImportar.append(AFA.ui.tarjeta(t('Sincronitzar i importar el registre', 'Sincronizar e importar el registro'),
        el('p', 'exp-sub', t('Llig el fitxer «00 REGISTRO DE ESCRITOS» del Drive de l\'AFA i de la carpeta «Escritos». Les files noves entren ocultes.',
          'Lee el fichero «00 REGISTRO DE ESCRITOS» del Drive del AFA y de la carpeta «Escritos». Las filas nuevas entran ocultas.')),
        el('div', 'exp-acciones', btnSync),
        manual));
    }

    // --- Escritos ---
    const REVISAR_ESCRITO = ['asunto', 'destinatario', 'expediente', 'resumen_va', 'resumen_es'];
    function pintarEscritos() {
      const lista = el('div');
      const cuenta = el('p', 'exp-sub');
      cuenta.setAttribute('role', 'status');
      const vis = control({ etiqueta: t('Visibilitat', 'Visibilidad'), valor: filtroPrevio.vis || '',
        opciones: [['', t('Totes', 'Todas')], ...['OCULTO', 'JUNTA', 'SOCIOS', 'PUBLICO'].map((a) => [a, NOMBRE_AUD(a)])] });
      const nOcultos = escritos.filter((e) => audiencia(e) === 'OCULTO').length;
      const nPublicados = escritos.filter(visibleFamilias).length;
      const btnsRapidos = [
        ['', `${t('Tots', 'Todos')} (${escritos.length})`],
        ['OCULTO', `${t('Ocults', 'Ocultos')} (${nOcultos})`],
        ['PUBLICADOS', `${t('Publicats', 'Publicados')} (${nPublicados})`],
      ].map(([val, label]) => {
        const b = el('button', 'adm-pestana', label);
        b.type = 'button';
        b.dataset.vis = val;
        b.addEventListener('click', () => {
          vis.c.value = val === 'PUBLICADOS' ? '' : val;
          filtroPrevio.rapido = val;
          pintar();
        });
        return b;
      });
      const barraRapida = el('div', 'adm-pestanas', btnsRapidos);
      barraRapida.setAttribute('role', 'group');
      const f = filtros(escritos, filtroPrevio, (ev) => { if (ev && ev.target === vis.c) filtroPrevio.rapido = vis.c.value; pintar(); }, [vis]);
      function pintar() {
        const rapido = filtroPrevio.rapido !== undefined ? filtroPrevio.rapido : (vis.c.value || '');
        filtroPrevio = { ...f.valores(), vis: vis.c.value, rapido };
        btnsRapidos.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vis === rapido)));
        const filas = escritos.filter((e) => f.pasa(e) && (rapido === 'PUBLICADOS' ? visibleFamilias(e) : (!vis.c.value || audiencia(e) === vis.c.value)));
        cuenta.textContent = t(`${filas.length} de ${escritos.length} escrits`, `${filas.length} de ${escritos.length} escritos`);
        lista.replaceChildren(...filas.map(filaJunta));
        if (!filas.length) lista.append(el('p', '', escritos.length ? t('Cap escrit amb aquests filtres.', 'Ningún escrito con estos filtros.')
          : t('Encara no hi ha escrits. Importa el registre.', 'Todavía no hay escritos. Importa el registro.')));
      }
      zonaEscritos.replaceChildren(AFA.ui.tarjeta(t('Escrits', 'Escritos'), barraRapida, f.nodo, cuenta, lista));
      pintar();
    }
    function filaJunta(e) {
      const aud = audiencia(e);
      return el('article', 'exp-item',
        el('div', 'exp-cab', el('strong', '', `${txt(e.n)} · ${fecha(e.fecha)}`), insignia(NOMBRE_AUD(aud), COLOR_AUD[aud]), insignia(nombreEstado(e.estado), tipoEstado(e.estado).color)),
        el('p', 'exp-asunto', txt(e.asunto)),
        el('p', 'exp-sub', [e.frente, e.destinatario, e.registro].map(txt).filter(Boolean).join(' · ')),
        textoPlazo(e) && el('p', 'exp-sub', textoPlazo(e)),
        bi(e, 'resumen') ? el('p', 'exp-texto', bi(e, 'resumen')) : el('p', 'exp-sub', t('Sense resum', 'Sin resumen')),
        el('div', 'exp-acciones',
          boton(t('Editar resum', 'Editar resumen'), () => editar(`${t('Escrit', 'Escrito')} ${txt(e.n)}`, 'escritos', e, CAMPOS_ESCRITO, [
            { nombre: 'asunto', etiqueta: t('Assumpte', 'Asunto'), requerido: true },
            { nombre: 'resumen_va', etiqueta: t('Resum en valencià', 'Resumen en valenciano'), tipo: 'area' },
            { nombre: 'resumen_es', etiqueta: t('Resum en castellà', 'Resumen en castellano'), tipo: 'area' },
            { nombre: 'enlace', etiqueta: t('Enllaç al document (Drive)', 'Enlace al documento (Drive)'), tipo: 'url' },
          ], REVISAR_ESCRITO, el('p', 'exp-sub', t('Si tornes a importar el registre, l\'assumpte torna a ser el del registre. El resum es manté.',
            'Si vuelves a importar el registro, el asunto vuelve a ser el del registro. El resumen se mantiene.')))),
          boton(aud === 'OCULTO' ? t('Publicar…', 'Publicar…') : t('Canviar visibilitat…', 'Cambiar visibilidad…'), () => publicar('escritos', e, CAMPOS_ESCRITO, [
            [t('Data', 'Fecha'), fecha(e.fecha)], [t('Tema', 'Tema'), e.frente], [t('Destinatari', 'Destinatario'), e.destinatario],
            [t('Assumpte', 'Asunto'), e.asunto], [t('Registre', 'Registro'), e.registro], [t('Expedient', 'Expediente'), e.expediente],
            [t('Estat', 'Estado'), nombreEstado(e.estado)], [t('Termini', 'Plazo'), fecha(e.vencimiento)],
            [t('Resum (valencià)', 'Resumen (valenciano)'), e.resumen_va], [t('Resum (castellà)', 'Resumen (castellano)'), e.resumen_es],
            [t('Enllaç', 'Enlace'), e.enlace]], REVISAR_ESCRITO), 'primario'),
          aud !== 'OCULTO' && botonOcultar('escritos', e, CAMPOS_ESCRITO)));
    }

    // --- Reclamaciones ---
    const REVISAR_RECL = CAMPOS_RECLAMACION.filter((c) => /_(va|es)$/.test(c));
    function editarReclamacion(r) {
      const temas = [...new Set(escritos.map((e) => txt(e.frente)).filter(Boolean))].sort();
      editar(r.id ? t('Editar reclamació', 'Editar reclamación') : t('Nova reclamació', 'Nueva reclamación'), 'reclamaciones', r, CAMPOS_RECLAMACION, [
        { nombre: 'frente', etiqueta: t('Tema (igual que en els escrits, per a enllaçar-los)', 'Tema (igual que en los escritos, para enlazarlos)'), requerido: true },
        { nombre: 'titulo_va', etiqueta: t('Títol en valencià', 'Título en valenciano') },
        { nombre: 'titulo_es', etiqueta: t('Títol en castellà', 'Título en castellano') },
        { nombre: 'situacion_va', etiqueta: t('Situació en valencià', 'Situación en valenciano'), tipo: 'area' },
        { nombre: 'situacion_es', etiqueta: t('Situació en castellà', 'Situación en castellano'), tipo: 'area' },
        { nombre: 'siguiente_paso_va', etiqueta: t('Pas següent en valencià', 'Siguiente paso en valenciano'), tipo: 'area', filas: 2 },
        { nombre: 'siguiente_paso_es', etiqueta: t('Pas següent en castellà', 'Siguiente paso en castellano'), tipo: 'area', filas: 2 },
      ], REVISAR_RECL, temas.length ? el('p', 'exp-sub', `${t('Temes dels escrits', 'Temas de los escritos')}: ${temas.join(' · ')}`) : null);
    }
    function pintarReclamaciones() {
      const existentes = new Set(reclamaciones.map((r) => clave(r.frente)).filter(Boolean));
      const sinFichaMap = new Map();
      escritos.forEach((e) => {
        const nom = txt(e.frente);
        const k = clave(nom);
        if (nom && k && !existentes.has(k) && !sinFichaMap.has(k)) sinFichaMap.set(k, nom);
      });
      const chipsSinFicha = [...sinFichaMap.values()].sort().map((frente) =>
        boton(`+ ${t('Crear fitxa', 'Crear ficha')}: ${frente}`, () => editarReclamacion({ frente, audiencia: 'OCULTO' })));
      const filas = reclamaciones.map((r) => {
        const aud = audiencia(r);
        const n = escritos.filter((e) => txt(r.frente) && clave(e.frente) === clave(r.frente));
        return el('article', 'exp-item',
          el('div', 'exp-cab', el('strong', '', bi(r, 'titulo')), insignia(NOMBRE_AUD(aud), COLOR_AUD[aud])),
          el('p', 'exp-sub', `${txt(r.frente)} · ${t(`${n.length} escrits, ${n.filter(visibleFamilias).length} publicats`, `${n.length} escritos, ${n.filter(visibleFamilias).length} publicados`)}`),
          bi(r, 'situacion') && el('p', 'exp-texto', bi(r, 'situacion')),
          el('div', 'exp-acciones',
            boton(t('Editar', 'Editar'), () => editarReclamacion(r)),
            boton(aud === 'OCULTO' ? t('Publicar…', 'Publicar…') : t('Canviar visibilitat…', 'Cambiar visibilidad…'), () => publicar('reclamaciones', r, CAMPOS_RECLAMACION, [
              [t('Tema', 'Tema'), r.frente],
              [t('Títol (valencià)', 'Título (valenciano)'), r.titulo_va], [t('Títol (castellà)', 'Título (castellano)'), r.titulo_es],
              [t('Situació (valencià)', 'Situación (valenciano)'), r.situacion_va], [t('Situació (castellà)', 'Situación (castellano)'), r.situacion_es],
              [t('Pas següent (valencià)', 'Siguiente paso (valenciano)'), r.siguiente_paso_va], [t('Pas següent (castellà)', 'Siguiente paso (castellano)'), r.siguiente_paso_es],
            ], REVISAR_RECL), 'primario'),
            aud !== 'OCULTO' && botonOcultar('reclamaciones', r, CAMPOS_RECLAMACION),
            (aud === 'PUBLICO' || aud === 'SOCIOS') && boton('Compartir', () => compartirReclamacion(r)),
            boton(t('Esborrar', 'Borrar'), () => dialogo(t('Esborrar la reclamació', 'Borrar la reclamación'),
              el('p', '', `${bi(r, 'titulo')}. ${t('No es pot desfer. Els escrits no s\'esborren.', 'No se puede deshacer. Los escritos no se borran.')}`),
              t('Esborrar', 'Borrar'), 'coral', async () => {
                await AFA.api('junta.borrar', { tabla: 'reclamaciones', id: r.id });
                await recargar(t('Reclamació esborrada.', 'Reclamación borrada.'));
              }))));
      });
      zonaReclamaciones.replaceChildren(AFA.ui.tarjeta(t('Reclamacions', 'Reclamaciones'),
        el('p', '', t('Expliquen a les famílies la situació de cada tema i el pas següent.', 'Explican a las familias la situación de cada tema y el siguiente paso.')),
        el('div', 'exp-acciones', boton(t('Nova reclamació', 'Nueva reclamación'), () => editarReclamacion({ audiencia: 'OCULTO' }), 'primario'), chipsSinFicha),
        filas.length ? filas : el('p', '', t('Encara no n\'hi ha cap.', 'Todavía no hay ninguna.'))));
    }

    est.decir(t('Carregant…', 'Cargando…'));
    try {
      await cargar();
      pintarImportar();
      est.decir('');
    } catch (e) {
      est.decir(mensaje(e), true);
      raiz.append(boton(t('Tornar a provar', 'Reintentar'), () => { raiz.remove(); pintarJunta(contenedor); }));
    }
  }

  // Sin devolver la promesa: la pantalla pinta su propia carga y sus errores.
  AFA.pantalla('escritos', { zona: 'familia', titulo: { va: 'Escrits i reclamacions', es: 'Escritos y reclamaciones' }, icono: 'documentos', menu: true, orden: 75,
    render(contenedor, params) { pintarFamilia(contenedor, params); } });
  AFA.pantalla('junta-escritos', { zona: 'junta', titulo: { va: 'Escrits i reclamacions', es: 'Escritos y reclamaciones' }, icono: 'documentos', orden: 75,
    get menu() { return AFA.esJunta() && puedeEscritos(); },
    render(contenedor) { pintarJunta(contenedor); } });
})();
