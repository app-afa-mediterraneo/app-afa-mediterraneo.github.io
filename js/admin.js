/* Panel de la Junta. Usa los helpers AFA.* de app.js y la API de CONTRATO.md.
   Los permisos de aquí solo ocultan lo que no toca: quien decide es siempre el servidor. */
(function () {
  'use strict';
  const AFA = window.AFA;
  const h = AFA.h, ui = AFA.ui;
  const T = (va, es) => AFA.t(va, es);

  // ---------- Utilidades ----------
  const texto = (v) => (v === undefined || v === null ? '' : String(v));
  const bi = (f, base) => AFA.tr(f, base);
  const norm = (s) => texto(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const coincide = (q, campos) => { const t = norm(campos.map(texto).join(' ')); return norm(q).split(/\s+/).every((p) => t.includes(p)); };
  // «1.200,50» y «3.000» son miles; «12.50» y «0.125», decimales. El mismo criterio que el servidor.
  const decimal = (v) => { const s = texto(v).replace(/€|EUR(?:OS?)?|\s/gi, ''); return s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s; };
  const num = (v) => { const n = typeof v === 'number' ? v : Number(decimal(v)); return Number.isFinite(n) ? n : 0; };
  const coma = (v) => texto(v).replace('.', ',');
  const esSi = (v) => v === true || /^(si|sí|true)$/i.test(texto(v).trim());
  const dia = (f) => texto(f).slice(0, 10);
  const fecha = (f) => (f ? ui.fecha(dia(f)) : '');
  const euros = (n) => ui.euros(num(n));
  const suma = (filas) => filas.reduce((t, p) => t + Math.round(num(p.importe) * 100), 0) / 100;
  const porFecha = (a, b) => texto(b.fecha).localeCompare(texto(a.fecha));
  const porNombre = (a, b) => texto(a.nombre).localeCompare(texto(b.nombre), 'es');
  const indice = (filas) => new Map(filas.map((f) => [texto(f.id), f]));
  const listar = async (tabla) => (await AFA.api('junta.listar', { tabla })) || [];
  // Datos de apoyo: si el cargo no puede verlos, la pantalla sigue funcionando sin ellos.
  const listarO = (tabla) => listar(tabla).catch((e) => { if (e.codigo === 'SIN_CONEXION') throw e; return []; });
  const avisar = (t, tipo) => { ui.aviso(t, tipo || 'ok'); };
  const falla = (va, es) => { throw new Error(T(va, es)); };

  // ---------- Permisos por cargo (Ampliación 6) ----------
  const cargo = () => norm(AFA.sesion && AFA.sesion.cargo);
  const todo = () => Boolean(AFA.sesion && AFA.sesion.todo);
  const PERMISO = {
    todos: () => true,
    presidencia: () => todo() || /presid/.test(cargo()),
    dinero: () => todo() || /presid|tesor/.test(cargo()),
    secretaria: () => todo() || /presid|secret/.test(cargo()),
    familias: () => todo() || /presid|secret|tesor/.test(cargo()),
  };
  /** Registra una pantalla de la Junta que solo sale en el menú de quien puede usarla. */
  function pantalla(id, permiso, def) {
    const visible = def.menu;
    const render = def.render;
    Object.defineProperty(def, 'menu', { get: () => Boolean(visible) && AFA.esJunta() && PERMISO[permiso]() });
    def.zona = 'junta';
    def.render = (cont, params) => (PERMISO[permiso]() ? render(cont, params || {}) : void cont.append(ui.aviso(T('El teu càrrec no té accés a esta part. Parla amb Presidència.', 'Tu cargo no tiene acceso a esta parte. Habla con Presidencia.'), 'alerta')));
    AFA.pantalla(id, def);
  }

  const ETIQ = {
    PENDIENTE_PAGO: ['Falta la quota', 'Falta la cuota'], SOCIA: ['Sòcia', 'Socia'], NO_SOCIA: ['No sòcia', 'No socia'], BAJA: ['Baixa', 'Baja'],
    PENDIENTE: ['Pendent', 'Pendiente'], CONFIRMADO: ['Confirmat', 'Confirmado'], RECHAZADO: ['Rebutjat', 'Rechazado'], ANULADO: ['Anul·lat', 'Anulado'],
    ABIERTA: ['Oberta', 'Abierta'], CERRADA: ['Tancada', 'Cerrada'], RESPONDIDA: ['Resposta', 'Respondida'],
    BORRADOR: ['Esborrany', 'Borrador'], CONVOCADA: ['Convocada', 'Convocada'], CELEBRADA: ['Celebrada', 'Celebrada'],
    CUOTA: ['Alta de soci (quota)', 'Alta de socio (cuota)'], LOTERIA: ['Loteria', 'Lotería'], TIENDA: ['Botiga', 'Tienda'], ACTIVIDAD: ['Activitat', 'Actividad'], CAMPANA: ['Campanya', 'Campaña'], EVENTO: ['Esdeveniment', 'Evento'],
    TRANSFERENCIA: ['Transferència', 'Transferencia'], PAYPAL: ['PayPal', 'PayPal'], DATAFONO: ['Datàfon', 'Datáfono'], EFECTIVO: ['Efectiu', 'Efectivo'],
    INFANTIL: ['Infantil', 'Infantil'], PRIMARIA: ['Primària', 'Primaria'],
    ORDINARIA: ['Ordinària', 'Ordinaria'], EXTRAORDINARIA: ['Extraordinària', 'Extraordinaria'],
    SIMPLE: ['Majoria simple', 'Mayoría simple'], DOS_TERCIOS: ['Majoria de 2/3', 'Mayoría de 2/3'],
    PUBLICO: ['Tothom', 'Todo el mundo'], SOCIOS: ['Només sòcies', 'Solo socias'], JUNTA: ['Només la Junta', 'Solo la Junta'],
    ESTATUTOS: ['Estatuts', 'Estatutos'], REGLAMENTO: ['Reglament', 'Reglamento'], FORMULARIO: ['Formularis', 'Formularios'], ACTA: ['Actes', 'Actas'],
    CUENTAS: ['Comptes', 'Cuentas'], PRIVACIDAD: ['Privacitat', 'Privacidad'], OTRO: ['Altres', 'Otros'],
    AFA: ['AFA', 'AFA'], CENTRO: ['Centre', 'Centro'], AYUNTAMIENTO: ['Ajuntament', 'Ayuntamiento'], URGENCIAS: ['Urgències', 'Urgencias'],
    ENTREGADO: ['Entregat', 'Entregado'], VALIDA: ['Vàlida', 'Válida'], SOLICITADO: ['Sol·licitat', 'Solicitado'], PAGADO: ['Pagat', 'Pagado'], ENCARGADO: ['Confirmat al proveïdor', 'Confirmado al proveedor'], LISTO: ['Llest per a recollir', 'Listo para recoger'], PAGADA: ['Pagada', 'Pagada'], RESERVADA: ['Reservada', 'Reservada'],
    INSCRITA: ['Inscrita', 'Inscrita'], ACTIVA: ['Activa', 'Activa'], ACTIVO: ['Actiu', 'Activo'], INVITADO: ['Convidat', 'Invitado'],
    ESPERA: ['Llista d’espera', 'Lista de espera'], ANULADA: ['Anul·lada', 'Anulada'],
  };
  const etq = (c) => (ETIQ[c] ? T(ETIQ[c][0], ETIQ[c][1]) : texto(c).replace(/_/g, ' ').toLowerCase());
  const VERDES = ['SOCIA', 'CONFIRMADO', 'PAGADA', 'PAGADO', 'LISTO', 'ENTREGADO', 'ABIERTA', 'RESPONDIDA', 'CONVOCADA', 'INSCRITA', 'ACTIVA', 'ACTIVO'];
  const CORALES = ['RECHAZADO', 'ANULADO', 'BAJA', 'ANULADA', 'PENDIENTE', 'PENDIENTE_PAGO', 'ESPERA'];
  const insignia = (c) => (c ? ui.insignia(etq(c), VERDES.includes(c) ? 'verde' : CORALES.includes(c) ? 'coral' : 'azul') : null);
  const ops = (...cs) => cs.map((c) => [c, etq(c)]);
  const opsDe = (filas, k) => [...new Set(filas.map((f) => texto(f[k])).filter(Boolean))].map((v) => [v, etq(v)]);

  const btn = (t, fn, variante, icono) => ui.boton(t, fn, variante || 'secundario', icono);
  const acciones = (...bs) => h('div', { class: 'adm-acciones' }, bs);
  const cab = (titulo, derecha) => h('div', { class: 'adm-cab' }, h('strong', {}, titulo), h('div', {}, derecha));
  const sub = (...t) => { const s = t.filter(Boolean).join(' · '); return s ? h('div', { class: 'adm-sub' }, s) : null; };
  const enDias = (n) => new Date(Date.parse(AFA.hoy() + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const parrafo = (t) => (t ? h('p', { class: 'adm-texto' }, t) : null);
  const nota = (t) => h('p', { class: 'adm-nota' }, t);
  const itemDe = (...n) => h('article', { class: 'adm-item' }, n);

  /** Pregunta y ejecuta; solo avisa de éxito si el servidor lo ha hecho. */
  async function confirmar(titulo, detalle, si, fn, variante) {
    if (await ui.confirmar(titulo, h('span', { class: 'adm-texto' }, detalle), si, variante)) await fn();
  }

  // c = {n, t, et:[va,es], op, req, ay:[va,es], def, max, min, ph}
  function campo(c, valor) {
    if (c.t === 'adjunto') return campoAdjunto(c, valor);
    let v = valor === undefined || valor === null || valor === '' ? (typeof c.def === 'function' ? c.def() : c.def) : valor;
    let opciones = typeof c.op === 'function' ? c.op() : c.op;
    if (c.t === 'sino') v = esSi(v);
    else if (c.t === 'date') v = dia(v);
    else if (c.t === 'euros') v = coma(v);
    if (opciones && texto(v) && !opciones.some((o) => o[0] === texto(v))) opciones = opciones.concat([[texto(v), etq(texto(v))]]);
    return ui.campo({
      etiqueta: T(c.et[0], c.et[1]), nombre: c.n, valor: v, opciones, requerido: c.req, ayuda: c.ay && T(c.ay[0], c.ay[1]), ejemplo: c.ph, maximo: c.max, min: c.min, paso: c.t === 'number' ? 1 : null,
      teclado: c.t === 'euros' ? 'decimal' : null, tipo: c.t === 'sino' ? 'checkbox' : c.t === 'euros' ? 'text' : c.t, autocompletar: 'off',
    });
  }
  // El fichero se sube al guardar, no al elegirlo: si se cierra la ventana no queda nada suelto en el Drive.
  function campoAdjunto(c, valor) {
    const oculto = h('input', { type: 'hidden', name: c.n, value: texto(valor) });
    const estado = h('div', {});
    const elegir = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf', onchange: async () => {
      const f = elegir.files[0]; if (!f) return;
      try { nodo.leyendo = leerAdjunto(f); nodo.pendiente = await nodo.leyendo; estado.replaceChildren(nota(`${f.name} · ${T('es pujarà en guardar', 'se subirá al guardar')}`)); }
      catch (e) { elegir.value = ''; nodo.pendiente = null; estado.replaceChildren(ui.aviso(e.message, 'error')); }
    } });
    const actual = h('div', {}, texto(valor) && !c.privado ? AFA.adjunto(valor) : null);
    const quitar = () => { oculto.value = ''; nodo.pendiente = null; nodo.leyendo = null; elegir.value = ''; actual.replaceChildren(); estado.replaceChildren(); };
    const nodo = h('div', { class: 'campo' }, h('label', { htmlFor: (elegir.id = 'adj-' + c.n) }, T(c.et[0], c.et[1])), actual, elegir, c.ay ? nota(T(c.ay[0], c.ay[1])) : null, texto(valor) ? btn(T('Llevar el fitxer', 'Quitar el fichero'), quitar) : null, estado, oculto);
    nodo.input = oculto;
    return nodo;
  }
  // Las fotos se reducen en el móvil antes de subirlas: un cartel pasa de varios MB a unos cientos de KB.
  async function leerAdjunto(f) {
    const base64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = mal; r.readAsDataURL(blob); });
    if (f.type === 'application/pdf') {
      if (f.size > 3000000) throw new Error(T('El PDF passa de 3 MB.', 'El PDF pasa de 3 MB.'));
      return { nombre: f.name, tipo: f.type, datos: await base64(f) };
    }
    let img;
    try { img = await createImageBitmap(f); } catch (e) { throw new Error(T('No es pot llegir la imatge. Prova amb JPG o PNG.', 'No se puede leer la imagen. Prueba con JPG o PNG.')); }
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const lienzo = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    const g = lienzo.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, lienzo.width, lienzo.height); g.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.82));
    return { nombre: f.name.replace(/\.\w+$/, '') + '.jpg', tipo: 'image/jpeg', datos: await base64(blob) };
  }
  function valida(c, v) {
    const et = T(c.et[0], c.et[1]);
    if (c.t === 'sino') return v ? 'SI' : 'NO';
    if (c.t === 'euros') {
      const s = decimal(v);
      if (s === '' && !c.req) return '';
      if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Error(`${et}: ${T('escriu un import com 12,50', 'escribe un importe como 12,50')}`);
      return Number(s);
    }
    if (c.t === 'url' && v && !AFA.enlaceSeguro(v)) throw new Error(`${et}: ${T('ha de començar per https://', 'debe empezar por https://')}`);
    if (c.req && texto(v) === '') throw new Error(`${et}: ${T('falta omplir-ho', 'falta rellenarlo')}`);
    return v;
  }
  /** Formulario desde una lista de campos. Devuelve {nodo, campos:{nombre: input}}. */
  function formulario(cs, valores, si, alEnviar, extra) {
    const nodos = {};
    const lista = cs.map((c) => { const n = campo(c, (valores || {})[c.n]); nodos[c.n] = n; return n; });
    if (extra) lista.push(extra);
    const nodo = ui.formulario(lista, si, (v) => alEnviar(Object.fromEntries(cs.map((c) => [c.n, valida(c, v[c.n])]))));
    nodo.noValidate = true; // los avisos propios salen en el idioma elegido
    return { nodo, nodos, campos: Object.fromEntries(cs.map((c) => [c.n, nodos[c.n].input])) };
  }

  /** Pide los datos, pinta y devuelve la función de recarga. */
  async function montar(cont, pedir, pintar) {
    const raiz = h('div', {});
    let turno = 0;
    const recargar = async () => {
      const mio = ++turno;
      const d = await pedir();
      if (mio !== turno) return;
      raiz.replaceChildren();
      pintar(raiz, d, () => recargar().catch((e) => avisar(e.message, 'error')));
    };
    await recargar();
    cont.append(raiz);
  }

  /** Buscador, filtros y lista de 50 en 50. */
  function listado({ filas, filtros, busca, pasa, item, vacio, pie }) {
    const e = {};
    let limite = 50;
    const cuerpo = h('div', {});
    const visibles = () => filas.filter((f) => (!e.q || coincide(e.q, busca(f))) && (!pasa || pasa(f, e)));
    const pinta = () => {
      const v = visibles();
      cuerpo.replaceChildren(...[h('p', { class: 'adm-cuenta', role: 'status' }, `${v.length} ${v.length === 1 ? T('resultat', 'resultado') : T('resultats', 'resultados')}`), pie && v.length ? pie(v) : null,
        ...(v.length ? v.slice(0, limite).map(item) : [ui.vacio(vacio)]), v.length > limite ? acciones(btn(T('Mostrar-ne més', 'Mostrar más'), () => { limite += 50; pinta(); })) : null].filter(Boolean));
    };
    const crea = (c, evento) => {
      const n = campo(c, c.def);
      e[c.n] = n.input.value;
      n.input.addEventListener(evento, () => { e[c.n] = n.input.value; limite = 50; pinta(); });
      return n;
    };
    const barra = h('div', { class: 'adm-barra' }, crea({ n: 'q', t: 'search', et: ['Buscar', 'Buscar'] }, 'input'),
      (filtros || []).filter(Boolean).map((f) => crea(Object.assign({}, f, f.op ? { op: [['', T('Tots', 'Todos')], ...f.op] } : null), 'change')));
    pinta();
    return { nodo: h('div', {}, filas.length > 5 || (filtros || []).length ? barra : null, cuerpo), visibles };
  }

  function pestanas(defs, inicial) {
    const zona = h('div', {});
    const bs = defs.map((d) => h('button', { type: 'button', class: 'adm-pestana', onclick: () => activa(d) }, T(d.et[0], d.et[1])));
    function activa(d) {
      bs.forEach((b, i) => b.setAttribute('aria-pressed', String(defs[i] === d)));
      const z = h('div', {}, h('p', { role: 'status' }, T('Carregant…', 'Cargando…')));
      zona.replaceChildren(z);
      const cont = h('div', {});
      Promise.resolve().then(() => d.pinta(cont)).then(() => z.replaceChildren(cont), (e) => z.replaceChildren(ui.aviso(e.message, 'error'), acciones(btn(T('Tornar a provar', 'Reintentar'), () => activa(d)))));
    }
    activa(defs.find((d) => d.id === inicial) || defs[0]);
    return h('div', {}, h('div', { class: 'adm-pestanas', role: 'group' }, bs), zona);
  }

  // ---------- CSV ----------
  /** Un texto que Excel o Numbers pudiera ejecutar como fórmula se antepone con apóstrofo. */
  function celda(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? coma(v) : '';
    let s = texto(v);
    if (/^[\s\u0000-\u001f\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }
  const csv = (cabeceras, filas) => '\ufeff' + [cabeceras, ...filas].map((f) => f.map(celda).join(';')).join('\r\n') + '\r\n';
  const btnCsv = (nombre, cabeceras, filas) => btn(T('Descarregar per a Numbers o Excel', 'Descargar para Numbers o Excel'), () => ui.descargar(`${AFA.hoy()} AFA - ${nombre}.csv`, csv(cabeceras, filas()), 'text/csv;charset=utf-8'), 'secundario', 'descargar');

  const nombreFam = (f) => (f ? `${texto(f.nombre) || texto(f.email)}${f.ref ? ` (${f.ref})` : ''}` : T('Família sense identificar', 'Familia sin identificar'));
  const nombreAl = (a) => (a ? `${texto(a.nombre)} ${texto(a.apellidos)}`.trim() : T('Alumne sense identificar', 'Alumno sin identificar'));
  // Quien no puede ver las fichas recibe el nombre dentro de la propia fila.
  const famDe = (f, x) => (f || !texto(x.familiaNombre) ? nombreFam(f) : texto(x.familiaNombre));
  const aluDe = (a, x) => (a || !texto(x.alumnoNombre) ? nombreAl(a) : texto(x.alumnoNombre));
  const cursoAl = (a) => (a ? `${etq(a.etapa)} ${texto(a.nivel)}${a.etapa === 'INFANTIL' ? ' ' + T('anys', 'años') : 'º'} ${texto(a.grupo)}`.trim() : '');

  // ---------- Resumen ----------
  function textoSincronizacion(x) {
    if (typeof x === 'string') return x;
    if (x && typeof x.texto === 'string') return x.texto;
    if (x && typeof x.mensaje === 'string') return x.mensaje;
    const valor = (v) => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a} ${valor(b)}`).join(', ') : v === null ? '—' : texto(v));
    return Object.entries(x || {}).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${valor(v)}`).join('\n');
  }
  const btnSincronizar = (alTerminar) => btn(T('Sincronitzar amb Drive', 'Sincronizar con Drive'), async () => {
    const x = await AFA.api('junta.sincronizar', {});
    AFA.limpiarCache();
    ui.dialogo(T('Sincronització feta', 'Sincronización hecha'), [parrafo(textoSincronizacion(x) || T('Tot està al dia.', 'Todo está al día.')), h('p', { class: 'adm-sub' }, T('Les actes, els comptes i els ingressos del banc esperen que els reviseu.', 'Las actas, las cuentas y los ingresos del banco esperan a que los reviséis.'))]);
    if (alTerminar) alTerminar();
  }, 'secundario', 'actualizar');

  const kpi = (arriba, va, es, ir, clase, params) => h('a', { class: `adm-kpi ${clase || ''}`, href: `#/${ir}${params ? '?' + new URLSearchParams(params) : ''}` }, typeof arriba === 'string' ? h('strong', {}, arriba) : arriba, h('span', {}, T(va, es)));

  pantalla('junta', 'todos', {
    titulo: { va: 'Panell de la Junta', es: 'Panel de la Junta' }, corto: { va: 'Panell', es: 'Panel' }, icono: 'resumen', menu: true, orden: 1,
    render: (cont) => montar(cont, () => AFA.api('junta.resumen', {}), (r, d, recargar) => {
      const at = (n) => (num(n) > 0 ? 'atencion' : 'bien');
      const n = (v) => texto(v || 0);
      r.append(h('div', { class: 'adm-kpis' },
        PERMISO.dinero() && kpi(n(d.pagosPendientes), 'Pagaments per comprovar', 'Pagos por comprobar', 'junta-tesoreria', at(d.pagosPendientes)),
        PERMISO.dinero() && num(d.ingresosBanco) > 0 && kpi(n(d.ingresosBanco), 'Ingressos del banc per creuar', 'Ingresos del banco por cruzar', 'junta-tesoreria', 'atencion', { pestana: 'banco' }),
        PERMISO.familias() && kpi(n(d.consultasAbiertas), 'Consultes sense resposta', 'Consultas sin responder', 'junta-consultas', at(d.consultasAbiertas)),
        PERMISO.familias() && kpi(n(d.familiasSocias), 'Famílies sòcies', 'Familias socias', 'junta-familias', 'bien', { estado: 'SOCIA' }),
        PERMISO.familias() && kpi(n(d.pendientesPago), 'Famílies sense quota', 'Familias sin cuota', 'junta-familias', at(d.pendientesPago), { estado: 'PENDIENTE_PAGO' }),
        kpi(n(d.pedidosPendientes), 'Comandes pendents', 'Pedidos pendientes', 'junta-tienda', at(d.pedidosPendientes)),
        kpi(n(d.inscripciones), 'Inscripcions a activitats', 'Inscripciones a actividades', 'junta-actividades', '', { pestana: 'inscritos' }),
        PERMISO.dinero() && kpi(euros(d.recaudado), 'Recaptat i confirmat', 'Recaudado y confirmado', 'junta-tesoreria', 'bien', { pestana: 'todos' })));
      const uso = d.uso;
      if (uso) r.append(ui.tarjeta(T('Ús de l’app', 'Uso de la app'), h('div', { class: 'adm-kpis' },
        ...[[uso.ahora, T('Ara (15 min)', 'Ahora (15 min)')], [uso.hoy, T('Últimes 24 h', 'Últimas 24 h')], [uso.semana, T('7 dies', '7 días')], [uso.mes, T('30 dies', '30 días')], [uso.total, T('Des que es compta', 'Desde que se cuenta')]]
          .map(([v, et]) => h('div', { class: 'adm-kpi' }, h('strong', {}, String(v)), h('span', {}, et)))),
        nota(T('Persones que han entrat amb el seu correu. Només es veuen els totals, i no compta qui mira sense entrar.', 'Personas que han entrado con su correo. Solo se ven los totales, y no cuenta quien mira sin entrar.'))));
      const pagadas = num(d.cuotasPagadas); const total = pagadas + num(d.pendientesPago);
      if (total) r.append(ui.tarjeta(T('Quotes del curs', 'Cuotas del curso'), h('p', {}, `${pagadas} ${T('de', 'de')} ${total} ${T('famílies han pagat', 'familias han pagado')} (${Math.round(100 * pagadas / total)} %)`),
        h('progress', { class: 'adm-progreso', max: total, value: pagadas, 'aria-label': T('Quotes pagades', 'Cuotas pagadas') })));
      r.append(ui.tarjeta(T('Què vols fer?', '¿Qué quieres hacer?'), acciones(
        btn(T('Publicar un avís', 'Publicar un aviso'), () => AFA.ir('junta-avisos'), 'primario', 'avisos'),
        PERMISO.dinero() && btn(T('Cobrar en mà', 'Cobrar en mano'), () => AFA.ir('junta-tesoreria', { pestana: 'registrar' }), 'secundario', 'pagos'),
        PERMISO.dinero() && btn(T('Creuar amb el banc', 'Cruzar con el banco'), () => AFA.ir('junta-tesoreria', { pestana: 'banco' }), 'secundario', 'banco'),
        btn(T('Verificar un carnet', 'Verificar un carnet'), () => AFA.ir('junta-carnet'), 'secundario', 'escanear'))));
      if (PERMISO.familias()) r.append(ui.tarjeta(T('Carpetes del Drive', 'Carpetas del Drive'), h('p', {}, T('Es revisen soles cada dia. Si acabes de pujar un fitxer a «APP AFA», polsa el botó per a vore’l ja.', 'Se revisan solas cada día. Si acabas de subir un fichero a «APP AFA», pulsa el botón para verlo ya.')), acciones(btnSincronizar(recargar))));
    }),
  });

  // ---------- Familias ----------
  pantalla('junta-familias', 'familias', {
    titulo: { va: 'Famílies i alumnat', es: 'Familias y alumnado' }, corto: { va: 'Famílies', es: 'Familias' }, icono: 'familia', menu: true, orden: 5,
    render: (cont, params) => montar(cont, () => Promise.all([listar('familias'), listar('alumnos'), listarO('tutores')]), (r, [familias, alumnos, tutores], recargar) => {
      const agrupa = (filas) => { const m = new Map(); filas.forEach((a) => { const k = texto(a.familiaId); if (!m.has(k)) m.set(k, []); m.get(k).push(a); }); return m; };
      const hijos = agrupa(alumnos), tuts = agrupa(tutores);
      const de = (f) => hijos.get(texto(f.id)) || [];
      const tut = (f) => tuts.get(texto(f.id)) || [];
      const l = listado({
        filas: familias.slice().sort(porNombre),
        filtros: [
          { n: 'estado', et: ['Estat', 'Estado'], op: ops('SOCIA', 'PENDIENTE_PAGO', 'NO_SOCIA', 'BAJA'), def: params.estado },
          { n: 'curso', et: ['Curs', 'Curso'], op: [3, 4, 5].map((n) => [`INFANTIL-${n}`, cursoAl({ etapa: 'INFANTIL', nivel: n })]).concat([1, 2, 3, 4, 5, 6].map((n) => [`PRIMARIA-${n}`, cursoAl({ etapa: 'PRIMARIA', nivel: n })])) },
          { n: 'grupo', et: ['Grup', 'Grupo'], op: opsDe(alumnos, 'grupo').map((o) => [o[0], o[0]]).sort() },
        ],
        busca: (f) => [f.nombre, f.ref, f.email, f.telefono, ...de(f).map(nombreAl), ...tut(f).flatMap((t) => [t.nombre, t.email])],
        pasa: (f, e) => (!e.estado || f.estado === e.estado) && ((!e.curso && !e.grupo) || de(f).some((a) => (!e.curso || `${a.etapa}-${a.nivel}` === e.curso) && (!e.grupo || texto(a.grupo) === e.grupo))),
        vacio: T('Cap família coincidix.', 'Ninguna familia coincide.'),
        item: (f) => itemDe(cab(nombreFam(f), insignia(f.estado)), de(f).map((a) => h('div', {}, `${nombreAl(a)} · ${cursoAl(a)}`)), sub(f.email, f.telefono, cuotaPropia(f)),
          acciones(btn(T('Vore fitxa', 'Ver ficha'), () => ficha(f, de(f), tut(f), recargar)), PERMISO.dinero() && f.estado !== 'BAJA' && btn(T('Cobrar', 'Cobrar'), () => AFA.ir('junta-tesoreria', { pestana: 'registrar', familiaId: texto(f.id) })))),
      });
      r.append(ui.tarjeta(null, l.nodo, acciones(btnCsv('Familias y alumnado', ['Ref', 'Familia', 'Correo', 'Teléfono', 'Estado', 'Curso', 'Alta', 'Alumno', 'Etapa', 'Nivel', 'Grupo'],
        () => l.visibles().flatMap((f) => (de(f).length ? de(f) : [null]).map((a) => [f.ref, f.nombre, f.email, f.telefono, f.estado, f.curso, dia(f.alta), a ? nombreAl(a) : '', a && a.etapa, a && texto(a.nivel), a && a.grupo])))),
      h('p', { class: 'adm-sub' }, T('El fitxer porta dades personals: guarda’l només en el Drive de l’AFA.', 'El fichero lleva datos personales: guárdalo solo en el Drive del AFA.'))));
    }),
  });

  // Solo se dice si no paga la cuota general.
  const cuotaPropia = (f) => (typeof f.cuota !== 'number' ? '' : f.cuota === 0 ? T('Exempta de quota', 'Exenta de cuota') : `${T('Quota reduïda', 'Cuota reducida')}: ${euros(f.cuota)}`);
  function cambiarCuota(f, hecho) {
    const x = formulario([
      { n: 'clase', t: 'select', et: ['Quota d’esta família', 'Cuota de esta familia'], op: [['GENERAL', T('La general', 'La general')], ['REDUCIDA', T('Reduïda', 'Reducida')], ['EXENTA', T('Exempta', 'Exenta')]] },
      { n: 'importe', t: 'euros', et: ['Import reduït (€)', 'Importe reducido (€)'] },
    ], { clase: typeof f.cuota !== 'number' ? 'GENERAL' : f.cuota === 0 ? 'EXENTA' : 'REDUCIDA', importe: f.cuota || '' }, T('Guardar', 'Guardar'), async (v) => {
      if (v.clase === 'REDUCIDA' && !(v.importe > 0)) falla('Escriu l’import reduït.', 'Escribe el importe reducido.');
      await AFA.api('junta.familia.cuota', { id: f.id, importe: v.clase === 'GENERAL' ? '' : v.clase === 'EXENTA' ? 0 : v.importe });
      dlg.close(); avisar(T('Quota guardada.', 'Cuota guardada.')); hecho();
    });
    const ver = () => { x.nodos.importe.hidden = x.campos.clase.value !== 'REDUCIDA'; };
    x.campos.clase.addEventListener('change', ver); ver();
    const dlg = ui.dialogo(`${T('Quota', 'Cuota')} · ${nombreFam(f)}`, [x.nodo, nota(T('Ha d’acordar-ho qui ho pot acordar segons els Estatuts. No apuntes el motiu enlloc: pot ser una dada delicada. Es manté fins que la canvies.', 'Debe acordarlo quien puede hacerlo según los Estatutos. No apuntes el motivo en ningún sitio: puede ser un dato delicado. Se mantiene hasta que la cambies.'))]);
  }
  const darDeBaja = (f, hecho) => confirmar(T('Donar de baixa', 'Dar de baja'), `${nombreFam(f)}\n\n${T('Deixa de ser sòcia i perd les places, reserves i pagaments pendents. Les seues dades i rebuts es conserven. Si vol que s’esborren, ha d’usar «Eliminar el meu compte».', 'Deja de ser socia y pierde las plazas, reservas y pagos pendientes. Sus datos y recibos se conservan. Si quiere que se borren, debe usar «Eliminar mi cuenta».')}`, T('Donar de baixa', 'Dar de baja'), async () => { await AFA.api('junta.familia.baja', { id: f.id }); avisar(T('Família donada de baixa.', 'Familia dada de baja.')); hecho(); }, 'coral');

  async function ficha(f, hijos, tutores, recargar) {
    const mia = (x) => texto(x.familiaId) === texto(f.id);
    const [pagos, insc, acts] = await Promise.all([PERMISO.dinero() ? listar('pagos') : [], listarO('inscripciones'), listarO('actividades')]);
    const act = indice(acts), ps = pagos.filter(mia).sort(porFecha), is = insc.filter(mia);
    const hecho = () => { dlg.close(); recargar(); };
    const dlg = ui.dialogo(nombreFam(f), [acciones(insignia(f.estado)), sub(f.email, f.telefono), sub(cuotaPropia(f)), sub(f.alta && `${T('Alta', 'Alta')}: ${fecha(f.alta)}`, f.curso), PERMISO.dinero() && !f.socia && f.estado !== 'BAJA' && acciones(btn(f.estado === 'NO_SOCIA' ? T('Passar a pendent de quota', 'Pasar a pendiente de cuota') : T('Marcar com a no sòcia', 'Marcar como no socia'), async () => { await AFA.api('junta.familia.nosocia', { id: f.id, noSocia: f.estado !== 'NO_SOCIA' }); avisar(T('Guardat.', 'Guardado.')); hecho(); }, 'secundario')), !texto(f.consentimiento) && nota(T('Encara no ha acceptat la política de privacitat.', 'Todavía no ha aceptado la política de privacidad.')),
      h('h3', {}, T('Alumnat', 'Alumnado')), ui.lista(hijos, (a) => `${nombreAl(a)} · ${cursoAl(a)}`),
      tutores.length ? [h('h3', {}, T('Altres tutors', 'Otros tutores')), tutores.map((t) => itemDe(cab(texto(t.nombre) || texto(t.email), insignia(t.estado)), sub(t.email, t.telefono)))] : null,
      PERMISO.dinero() ? [h('h3', {}, T('Pagaments', 'Pagos')), ps.length ? ps.map((p) => itemPago(p, f)) : h('p', {}, T('Sense pagaments.', 'Sin pagos.'))] : null,
      h('h3', {}, T('Activitats', 'Actividades')), is.length ? is.map((i) => itemDe(cab(bi(act.get(texto(i.actividadId)), 'nombre'), insignia(i.estado)))) : h('p', {}, T('Sense inscripcions.', 'Sin inscripciones.')),
      f.estado !== 'BAJA' ? acciones(PERMISO.dinero() && btn(T('Canviar la quota', 'Cambiar la cuota'), () => cambiarCuota(f, hecho)), PERMISO.secretaria() && btn(T('Donar de baixa', 'Dar de baja'), () => darDeBaja(f, hecho), 'secundario', 'papelera')) : null]);
  }

  // ---------- Tesorería ----------
  function itemPago(p, fam, alCambiar) {
    const det = `${nombreFam(fam)}\n${etq(p.tipo)} · ${euros(p.importe)} · ${etq(p.metodo)}${p.referencia ? `\n${p.referencia}` : ''}`;
    const pend = alCambiar && p.estado === 'PENDIENTE';
    return itemDe(cab(nombreFam(fam), h('strong', {}, euros(p.importe))), sub(fecha(p.fecha), etq(p.tipo), etq(p.metodo), p.concepto), sub(p.referencia, p.recibo && `${T('Rebut', 'Recibo')} ${p.recibo}`, p.gestor), acciones(insignia(p.estado),
      pend && btn(T('Ha arribat', 'Ha llegado'), () => confirmar(T('Confirmar pagament', 'Confirmar pago'), `${det}\n\n${T('Mira abans que els diners estan en el compte. Es farà el rebut.', 'Mira antes que el dinero está en la cuenta. Se hará el recibo.')}`, T('Confirmar', 'Confirmar'), async () => { await AFA.api('junta.pago.confirmar', { id: p.id }); avisar(T('Pagament confirmat.', 'Pago confirmado.')); alCambiar(); }, 'verde'), 'verde', 'ok'),
      pend && btn(T('Rebutjar', 'Rechazar'), () => confirmar(T('Rebutjar pagament', 'Rechazar pago'), det, T('Rebutjar', 'Rechazar'), async () => { await AFA.api('junta.pago.rechazar', { id: p.id }); avisar(T('Pagament rebutjat.', 'Pago rechazado.')); alCambiar(); }, 'coral')),
      p.estado === 'CONFIRMADO' && p.recibo && btn(T('Rebut', 'Recibo'), () => { recibo(p, fam); }, 'secundario', 'documentos'),
      alCambiar && p.estado === 'CONFIRMADO' && btn(T('Anul·lar', 'Anular'), () => anularPago(p, det, alCambiar), 'secundario', 'papelera')), p.motivo && nota(`${T('Motiu', 'Motivo')}: ${p.motivo}`));
  }
  function anularPago(p, det, hecho) {
    const f = formulario([{ n: 'motivo', req: true, max: 200, et: ['Per què s’anul·la', 'Por qué se anula'], ph: T('Era d’una altra família', 'Era de otra familia') }], {}, T('Anul·lar el pagament', 'Anular el pago'), async (v) => {
      await AFA.api('junta.pago.anular', { id: p.id, motivo: v.motivo });
      dlg.close(); avisar(T('Pagament anul·lat.', 'Pago anulado.')); hecho();
    });
    const dlg = ui.dialogo(T('Anul·lar un pagament confirmat', 'Anular un pago confirmado'), [h('p', { class: 'adm-texto' }, det), h('p', {}, T('El que s’havia pagat torna a estar pendent. El rebut queda anul·lat i el seu número no es repetix.', 'Lo que se había pagado vuelve a estar pendiente. El recibo queda anulado y su número no se repite.')),
      h('p', {}, p.metodo === 'PAYPAL' ? T('L’app no torna els diners: fes la devolució en PayPal.', 'La app no devuelve el dinero: haz la devolución en PayPal.') : T('L’app no torna els diners.', 'La app no devuelve el dinero.')), f.nodo]);
  }

  function recibo(p, fam) {
    const par = (a, b) => (b ? [h('dt', {}, a), h('dd', {}, b)] : null);
    const quita = () => document.body.classList.remove('adm-imprime');
    ui.dialogo(`${T('Rebut', 'Recibo')} ${p.recibo}`, [h('div', { class: 'adm-recibo' }, h('p', {}, h('strong', {}, 'AMPA del Colegio Público Mediterráneo'), h('br'), 'NIF G46277703'),
      h('dl', {}, par(T('Data', 'Fecha'), fecha(p.fecha)), par(T('Rebut de', 'Recibido de'), nombreFam(fam)), par(T('Concepte', 'Concepto'), texto(p.concepto) || etq(p.tipo)), par(T('Mitjà', 'Medio'), etq(p.metodo)), par(T('Referència', 'Referencia'), texto(p.referencia)), par(T('Import', 'Importe'), euros(p.importe)))),
    acciones(btn(T('Imprimir o guardar en PDF', 'Imprimir o guardar en PDF'), () => { document.body.classList.add('adm-imprime'); addEventListener('afterprint', quita, { once: true }); print(); }, 'primario'))], quita);
  }

  pantalla('junta-tesoreria', 'dinero', {
    titulo: { va: 'Tresoreria', es: 'Tesorería' }, icono: 'pagos', menu: true, orden: 4,
    render(cont, params) {
      let actual = params.pestana || 'pendientes';
      return montar(cont, async () => { const [pagos, familias, info] = await Promise.all([listar('pagos'), listar('familias'), AFA.api('info.publica', {})]); return { pagos: pagos.sort(porFecha), familias, cfg: info.config || {} }; }, (r, d, recargar) => {
        const fam = indice(d.familias);
        const de = (p) => fam.get(texto(p.familiaId));
        const lista = (z, soloPend) => {
          const l = listado({
            filas: soloPend ? d.pagos.filter((p) => p.estado === 'PENDIENTE') : d.pagos,
            filtros: soloPend ? [] : [{ n: 'estado', et: ['Estat', 'Estado'], op: ops('PENDIENTE', 'CONFIRMADO', 'RECHAZADO', 'ANULADO') }, { n: 'tipo', et: ['Tipus', 'Tipo'], op: opsDe(d.pagos, 'tipo') }, { n: 'metodo', et: ['Mitjà', 'Medio'], op: opsDe(d.pagos, 'metodo') }, { n: 'desde', t: 'date', et: ['Des de', 'Desde'] }, { n: 'hasta', t: 'date', et: ['Fins a', 'Hasta'] }],
            busca: (p) => [nombreFam(de(p)), p.referencia, p.recibo, p.concepto, coma(p.importe), etq(p.tipo)],
            pasa: (p, e) => ['estado', 'tipo', 'metodo'].every((k) => !e[k] || p[k] === e[k]) && (!e.desde || dia(p.fecha) >= e.desde) && (!e.hasta || dia(p.fecha) <= e.hasta),
            vacio: soloPend ? T('Tot comprovat. No hi ha pagaments pendents.', 'Todo comprobado. No hay pagos pendientes.') : T('No hi ha pagaments.', 'No hay pagos.'),
            pie: (v) => h('p', {}, h('strong', {}, soloPend ? `${T('Pendent', 'Pendiente')}: ${euros(suma(v))}` : `${T('Confirmat', 'Confirmado')}: ${euros(suma(v.filter((p) => p.estado === 'CONFIRMADO')))} · ${T('Pendent', 'Pendiente')}: ${euros(suma(v.filter((p) => p.estado === 'PENDIENTE')))}`)),
            item: (p) => itemPago(p, de(p), recargar),
          });
          z.append(ui.tarjeta(null, l.nodo, !soloPend && acciones(btnCsv('Pagos', ['Fecha', 'Ref familia', 'Familia', 'Tipo', 'Concepto', 'Referencia', 'Importe', 'Medio', 'Estado', 'Recibo', 'Gestor'],
            () => l.visibles().map((p) => { const f = de(p) || {}; return [dia(p.fecha), f.ref, f.nombre, p.tipo, p.concepto, p.referencia, num(p.importe), p.metodo, p.estado, p.recibo, p.gestor]; })))));
        };
        const def = (id, et, pinta) => ({ id, et, pinta: (z) => { actual = id; return pinta(z); } });
        r.append(pestanas([
          def('pendientes', ['Per comprovar', 'Por comprobar'], (z) => lista(z, true)),
          def('banco', ['Creuar amb el banc', 'Cruzar con el banco'], (z) => banco(z, d, de, recargar)),
          def('registrar', ['Cobrar en mà', 'Cobrar en mano'], (z) => registrar(z, d, params.familiaId, () => { actual = 'todos'; recargar(); }, (id) => { params.familiaId = id; actual = 'registrar'; recargar(); })),
          def('todos', ['Tots i rebuts', 'Todos y recibos'], (z) => lista(z, false)),
        ], actual));
      });
    },
  });

  function nuevaFamilia(hecho) {
    const x = formulario([
      { n: 'nombre', req: true, et: ['Nom de la mare, pare o tutor/a', 'Nombre de la madre, padre o tutor/a'] },
      { n: 'email', t: 'email', req: true, et: ['Correu (amb el que entrarà en l’app)', 'Correo (con el que entrará en la app)'] },
      { n: 'telefono', t: 'tel', et: ['Telèfon (opcional)', 'Teléfono (opcional)'] },
      { n: 'alumno', req: true, et: ['Nom de l’alumne/a', 'Nombre del alumno/a'] },
      { n: 'apellidos', req: true, et: ['Cognoms de l’alumne/a', 'Apellidos del alumno/a'] },
      { n: 'curso', t: 'select', req: true, et: ['Curs', 'Curso'], op: [['', T('Tria el curs', 'Elige el curso')], ...[3, 4, 5].map((n) => [`INFANTIL-${n}`, cursoAl({ etapa: 'INFANTIL', nivel: n })]), ...[1, 2, 3, 4, 5, 6].map((n) => [`PRIMARIA-${n}`, cursoAl({ etapa: 'PRIMARIA', nivel: n })])] },
      { n: 'grupo', et: ['Grup (A, B…)', 'Grupo (A, B…)'] },
      { n: 'soloLoteria', t: 'sino', et: ['No és sòcia (només loteria o compres)', 'No es socia (solo lotería o compras)'], ay: ['No deu quota ni rep recordatoris.', 'No debe cuota ni recibe recordatorios.'] },
    ], {}, T('Crear família', 'Crear familia'), async (v) => {
      const [etapa, nivel] = String(v.curso).split('-');
      const nueva = await AFA.api('junta.familia.alta', { nombre: v.nombre, email: v.email, telefono: v.telefono, alumnos: [{ nombre: v.alumno, apellidos: v.apellidos, etapa, nivel: Number(nivel), grupo: v.grupo || '' }], soloLoteria: v.soloLoteria === 'SI' });
      dlg.close(); avisar(T('Família creada. Ara registra el cobrament.', 'Familia creada. Ahora registra el cobro.')); hecho(texto(nueva.id));
    });
    const dlg = ui.dialogo(T('Nova família', 'Nueva familia'), [x.nodo, nota(T('Per a germans, la família afig la resta des de l’app.', 'Para hermanos, la familia añade el resto desde la app.'))]);
  }

  function registrar(z, d, familiaId, hecho, recargaCon) {
    const activas = d.familias.filter((f) => f.estado !== 'BAJA').sort(porNombre);
    const opc = (q) => activas.filter((f) => !q || coincide(q, [f.nombre, f.ref, f.email])).map((f) => [texto(f.id), nombreFam(f)]);
    const aviso = h('div', {});
    // Lo que la familia tiene pendiente de ese tipo: así el cobro queda enlazado con su pedido, inscripción o papeletas.
    const CON_DETALLE = ['TIENDA', 'ACTIVIDAD', 'EVENTO', 'LOTERIA'];
    const zonaCual = h('div', {});
    let cual = null, turno = 0, puesto = '';
    const f = formulario([
      { n: 'q', t: 'search', et: ['Buscar família', 'Buscar familia'] },
      { n: 'familiaId', t: 'select', req: true, et: ['Família', 'Familia'], op: [['', T('Tria una família', 'Elige una familia')], ...opc('')] },
      { n: 'tipo', t: 'select', req: true, et: ['Què paga', 'Qué paga'], op: [['', T('Tria què paga', 'Elige qué paga')], ...ops('CUOTA', 'LOTERIA', 'TIENDA', 'ACTIVIDAD', 'EVENTO', 'CAMPANA')] },
      { n: 'importe', t: 'euros', req: true, et: ['Import (€)', 'Importe (€)'] },
      { n: 'metodo', t: 'select', et: ['Com ha pagat', 'Cómo ha pagado'], op: ops('DATAFONO', 'EFECTIVO', 'TRANSFERENCIA', 'PAYPAL') },
    ], { familiaId }, T('Registrar cobrament', 'Registrar cobro'), async (v) => {
      if (v.importe <= 0) falla('L’import ha de ser major que zero.', 'El importe debe ser mayor que cero.');
      const fam = activas.find((x) => texto(x.id) === v.familiaId);
      const eleccion = cual ? cual.value : '';
      if (cual && !eleccion) falla('Tria què paga exactament.', 'Elige qué paga exactamente.');
      const enlace = eleccion === '-' ? { sinEnlazar: true } : eleccion ? { refId: eleccion } : {};
      const detalle = eleccion && eleccion !== '-' ? '\n' + cual.options[cual.selectedIndex].text : '';
      await confirmar(T('Registrar cobrament', 'Registrar cobro'), `${nombreFam(fam)}\n${etq(v.tipo)} · ${euros(v.importe)} · ${etq(v.metodo)}${detalle}`, T('Ja està cobrat', 'Ya está cobrado'), async () => {
        const p = await AFA.api('junta.pago.registrar', { familiaId: fam.id, tipo: v.tipo, importe: v.importe, metodo: v.metodo, ...enlace });
        avisar(T('Cobrament registrat.', 'Cobro registrado.')); hecho();
        if (p && p.sinEnlazar && eleccion !== '-') ui.dialogo(T('Cobrat, però sense enllaçar', 'Cobrado, pero sin enlazar'), [h('p', {}, T('El rebut està fet, però no hi ha una única cosa pendent d’eixe import. La comanda, inscripció o papereta de la família seguix com a no pagada.', 'El recibo está hecho, pero no hay una única cosa pendiente de ese importe. El pedido, la inscripción o la papeleta de la familia sigue como no pagada.')), h('p', {}, T('Comprova l’import i què ha pagat la família.', 'Comprueba el importe y qué ha pagado la familia.')), sub(nombreFam(fam), etq(v.tipo), euros(v.importe), p.recibo)]);
      }, 'verde');
    }, h('div', {}, zonaCual, aviso));
    const c = f.campos;
    const poneImporte = (v) => { c.importe.value = puesto = coma(v); };
    async function porCobrar() {
      const mio = ++turno, familiaId = c.familiaId.value, tipo = c.tipo.value;
      if (puesto && c.importe.value === puesto) c.importe.value = '';
      cual = null; puesto = ''; zonaCual.replaceChildren();
      if (!familiaId || !CON_DETALLE.includes(tipo)) return;
      const lista = await AFA.api('junta.pago.porcobrar', { familiaId, tipo }).catch(() => []);
      if (mio !== turno || !lista || !lista.length) return;
      const n = ui.campo({ etiqueta: T('Què paga exactament', 'Qué paga exactamente'), nombre: 'refId', opciones: [
        ...(lista.length > 1 ? [['', T('Tria què paga', 'Elige qué paga')]] : []),
        ...lista.map((x) => [texto(x.refId), `${x.detalle} — ${euros(x.importe)}`]),
        ['-', T('Una altra cosa (sense enllaçar)', 'Otra cosa (sin enlazar)')]] });
      cual = n.input;
      cual.addEventListener('change', () => { const x = lista.find((y) => texto(y.refId) === cual.value); if (x) poneImporte(x.importe); });
      if (lista.length === 1 && !c.importe.value) poneImporte(lista[0].importe); // lo tecleado no se pisa
      zonaCual.replaceChildren(n);
    }
    const revisa = () => aviso.replaceChildren(...(d.pagos.some((p) => p.estado === 'PENDIENTE' && texto(p.familiaId) === c.familiaId.value && p.tipo === c.tipo.value)
      ? [nota(T('Esta família ja té un pagament pendent d’este tipus. Si és el mateix, confirma’l en «Per comprovar» en lloc de registrar-lo ací.', 'Esta familia ya tiene un pago pendiente de este tipo. Si es el mismo, confírmalo en «Por comprobar» en lugar de registrarlo aquí.'))] : []));
    c.q.addEventListener('input', () => {
      const o = opc(c.q.value);
      c.familiaId.replaceChildren(h('option', { value: '' }, o.length ? T('Tria una família', 'Elige una familia') : T('Cap coincidència', 'Sin coincidencias')), ...o.map((x) => h('option', { value: x[0] }, x[1])));
      c.familiaId.value = o.length === 1 ? o[0][0] : ''; if (c.tipo.value === 'CUOTA') pone(); else revisa();
      porCobrar();
    });
    // La cuota que toca es la de esa familia.
    const suya = () => { const x = activas.find((y) => texto(y.id) === c.familiaId.value); return x && typeof x.importeCuota === 'number' ? x.importeCuota : d.cfg.cuota; };
    const pone = () => { puesto = ''; c.importe.value = c.tipo.value === 'CUOTA' ? coma(suya()) : ''; revisa(); };
    c.familiaId.addEventListener('change', () => { if (c.tipo.value === 'CUOTA') pone(); else revisa(); porCobrar(); });
    c.tipo.addEventListener('change', () => { pone(); porCobrar(); });
    if (familiaId) pone();
    revisa();
    z.append(acciones(btn(T('Nova família', 'Nueva familia'), () => nuevaFamilia(recargaCon))));
    z.append(ui.tarjeta(T('Datàfon, efectiu o ingrés que ja has rebut', 'Datáfono, efectivo o ingreso que ya has recibido'), f.nodo));
  }

  // --- extracto (inicio) ---
  // El extracto se lee aquí, en el navegador. Al servidor solo van fecha, importe y referencia de cada
  // ingreso, y cada dato se reconstruye: nunca se copia texto del banco (ni IBAN, ni CCC, ni nombres).
  const separa = (t) => (t.includes('\t') ? '\t' : t.includes(';') ? ';' : ',');
  function trocear(t) {
    const sep = separa(t);
    const filas = [];
    let fila = [], c = '', comillas = false;
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (comillas) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else comillas = false; }
      else if (x === '"' && !c.trim()) { c = ''; comillas = true; }
      else if (x === sep) { fila.push(c.trim()); c = ''; }
      else if (x === '\n') { fila.push(c.trim()); filas.push(fila); fila = []; c = ''; }
      else if (x !== '\r') c += x;
    }
    fila.push(c.trim()); filas.push(fila);
    return filas.filter((f) => f.some(Boolean));
  }
  function aFecha(v) {
    const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(v);
    const n = m || /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?: .*)?$/.exec(v);
    if (!n) return null;
    const [a, me, di] = m ? [m[1], m[2], m[3]] : [n[3].length === 2 ? '20' + n[3] : n[3], n[2], n[1]];
    const iso = `${a}-${me.padStart(2, '0')}-${di.padStart(2, '0')}`;
    const d = new Date(iso + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
  }
  /** Importe en euros o null. Sin decimales solo se acepta si la cabecera dice que es la columna del importe. */
  function aImporte(v, enteros) {
    let s = v.replace(/\s|€|EUR(?:OS?)?/gi, '').replace(/^\+/, '');
    if (/^-?\d{1,3}(\.\d{3})*,\d{1,2}$|^-?\d+,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(,\d{3})*\.\d{1,2}$|^-?\d+\.\d{1,2}$/.test(s)) s = s.replace(/,/g, '');
    else if (enteros && /^-?\d{1,3}(\.\d{3})*$|^-?\d{1,5}$/.test(s)) s = s.replace(/\./g, '');
    else return null;
    const n = Number(s);
    return Math.abs(n) < 100000 ? n : null; // un número tan largo es una cuenta o un teléfono, no un pago
  }
  const pegado = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  /** Devuelve los ingresos legibles. Solo reconoce referencias que la app ya ha emitido. */
  function leerExtracto(t, referencias) {
    const refs = referencias.filter((x) => /^AFA-?[A-Z0-9]{4,10}$/i.test(x)).map((x) => [pegado(x), String(x).toUpperCase()]);
    const filas = trocear(String(t).replace(/^\ufeff/, ''));
    const limpia = (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const colImporte = (f) => f.findIndex((c) => /^(importe?|cantidad|quantitat|abonos?|haber|ingresos?|amount)\b/.test(limpia(c)));
    const cab = filas.findIndex((f) => f.some((c) => /^(fecha|data|f\.? ?(valor|oper))/.test(limpia(c))) && colImporte(f) >= 0);
    const col = cab >= 0 ? colImporte(filas[cab]) : -1;
    const ingresos = [];
    let ilegibles = 0;
    const comas = separa(String(t)) === ',';
    filas.slice(cab + 1).forEach((f) => {
      if (comas && col >= 0) {
        // «20,50» sin comillas queda partido en «20» y «50»: la línea no se usa, para no leer 20 €.
        const i = f.findIndex((c, k) => /^[+-]?(\d+|\d{1,3}(\.\d{3})+)$/.test(c) && /^\d{2}(€|EUR(OS?)?)?$/i.test((f[k + 1] || '').replace(/\s/g, '')));
        if (i >= 0) { if (f[i][0] !== '-') ilegibles++; return; }
        if (f.length !== filas[cab].length && f.some((c) => aFecha(c))) { ilegibles++; return; }
      }
      const iF = f.findIndex((c) => aFecha(c));
      let fecha = iF >= 0 ? aFecha(f[iF]) : null;
      let importe = null, iI = -1;
      if (col >= 0) { iI = col; importe = aImporte(f[col] || '', true); if (importe === null && !f[col]) return; }
      else { iI = f.findIndex((c, i) => i !== iF && aImporte(c, false) !== null); if (iI >= 0) importe = aImporte(f[iI], false); }
      if (col < 0 && (importe === null || !fecha)) {
        // Texto pegado sin columnas: se busca una fecha y el primer importe, tras quitar los números largos.
        const l = f.join(' ; ');
        const mf = /(?:^|[^\d])(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}-\d{2}-\d{2})(?!\d)/.exec(l);
        fecha = mf ? aFecha(mf[1]) : null;
        const resto = f.join(',').replace(mf ? mf[1] : '', ' ').replace(/(?:\d[ -]?){7,}/g, ' ');
        const mi = /(?:^|[^\d.,])[+]?(-?(?:0|[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,4})[,.]\d{2})(?!\d)/.exec(resto.replace(/,(?=[+-]?\d+,\d{2}(?!\d))/g, ' '));
        importe = mi ? aImporte(mi[1], false) : null; iI = -1;
      }
      if (!fecha || importe === null) { ilegibles++; return; }
      if (importe <= 0) return;
      const ref = refs.find(([p]) => f.some((c) => pegado(c).includes(p)));
      ingresos.push({ fecha, importe, referencia: ref ? ref[1] : '', nota: f.filter((c, i) => c && i !== iF && i !== iI && aFecha(c) === null && aImporte(c, true) === null).join(' · ') });
    });
    return { ingresos, ilegibles };
  }
  const paraEnviar = (ingresos) => ingresos.map((m) => `${m.fecha};${m.importe.toFixed(2).replace('.', ',')};${m.referencia}`).join('\n');
  // --- extracto (fin) ---

  /** Confirma de 20 en 20: cada tanda cabe de sobra en el tiempo del servidor. Si una falla se para, y lo ya hecho queda hecho. */
  async function confirmarPorTandas(lista, progreso) {
    const r = { confirmados: [], errores: [] };
    for (let i = 0; i < lista.length; i += 20) {
      const t = lista.slice(i, i + 20);
      progreso(Math.min(i + 20, lista.length));
      try {
        const y = await AFA.api('junta.banco.confirmar', { ids: t.map((x) => x.id), movimientos: t.map((x) => x.mov) });
        r.confirmados.push(...(y.confirmados || [])); r.errores.push(...(y.errores || []));
      } catch (e) {
        const seguir = ['PAGO_CERRADO', 'YA_PAGADA', 'MOVIMIENTO_USADO', 'IMPORTE_NO_COINCIDE', 'NO_ENCONTRADO'].includes(e.codigo); // la tanda entera ya estaba resuelta
        const resto = seguir ? t : lista.slice(i);
        r.errores.push(...resto.map((x) => ({ id: x.id, mensaje: seguir ? e.message : `${T('No sabem si s’ha confirmat. Torna a creuar per a comprovar-ho.', 'No sabemos si se ha confirmado. Vuelve a cruzar para comprobarlo.')} ${e.message}` })));
        if (!seguir) break;
      }
    }
    return r;
  }
  function banco(z, d, de, recargar) {
    const res = h('div', {});
    const pagos = indice(d.pagos);
    const f = formulario([{ n: 'texto', t: 'textarea', et: ['O apega ací els moviments', 'O pega aquí los movimientos'], ay: ['Només s’envien la data, l’import i la referència AFA. Els noms i els números de compte no ixen d’este dispositiu.', 'Solo se envían la fecha, el importe y la referencia AFA. Los nombres y los números de cuenta no salen de este dispositivo.'] }], {}, T('Creuar', 'Cruzar'), async (v) => {
      const { ingresos, ilegibles } = v.texto ? leerExtracto(v.texto, d.pagos.map((p) => texto(p.referencia))) : { ingresos: [], ilegibles: 0 };
      if (v.texto && !ingresos.length && ilegibles) falla('No he pogut llegir cap import amb seguretat. Descarrega els moviments en CSV separat per punt i coma.', 'No he podido leer ningún importe con seguridad. Descarga los movimientos en CSV separado por punto y coma.');
      if (v.texto && !ingresos.length) falla('No he trobat cap ingrés amb data i import. Comprova que és el CSV de moviments del banc.', 'No he encontrado ningún ingreso con fecha e importe. Comprueba que es el CSV de movimientos del banco.');
      const x = await AFA.api('junta.banco.cruzar', ingresos.length ? { texto: paraEnviar(ingresos) } : {});
      f.campos.texto.value = ''; fichero.value = '';
      res.replaceChildren(); resultado(x, ingresos, ilegibles); res.scrollIntoView({ block: 'start' });
    });
    const fichero = h('input', { type: 'file', id: 'adm-banco', accept: '.csv,.txt,.tsv,text/csv,text/plain', onchange: async () => {
      const a = fichero.files[0];
      if (!a) return;
      if (a.size > 2e6 || /\.(xlsx?|pdf|numbers)$/i.test(a.name)) { fichero.value = ''; avisar(T('Eixe fitxer no val. Descarrega els moviments del banc en format CSV.', 'Ese fichero no vale. Descarga los movimientos del banco en formato CSV.'), 'error'); return; }
      const b = await a.arrayBuffer();
      try { f.campos.texto.value = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { f.campos.texto.value = new TextDecoder('windows-1252').decode(b); }
    } });
    z.append(ui.tarjeta(T('Creuar amb el banc', 'Cruzar con el banco'), h('ol', {}, h('li', {}, T('Descarrega els moviments del banc en CSV.', 'Descarga los movimientos del banco en CSV.')), h('li', {}, T('Carrega’ls ací i polsa «Creuar».', 'Cárgalos aquí y pulsa «Cruzar».')), h('li', {}, T('Revisa el resultat i confirma. Res es confirma sol.', 'Revisa el resultado y confirma. Nada se confirma solo.'))),
      nota(T('Si has deixat el fitxer en la carpeta «Banco» del Drive, no cal carregar res: polsa «Creuar».', 'Si has dejado el fichero en la carpeta «Banco» del Drive, no hace falta cargar nada: pulsa «Cruzar».')),
      h('div', { class: 'campo' }, h('label', { htmlFor: 'adm-banco' }, T('Fitxer del banc (CSV)', 'Fichero del banco (CSV)')), fichero), f.nodo, acciones(btnSincronizar(recargar))), res);

    function resultado(x, ingresos, ilegibles) {
      // El concepto del banco solo se enseña en esta pantalla, para ayudar a identificar el ingreso.
      const conceptos = ingresos.filter((m) => !m.referencia);
      const concepto = (m) => { const i = conceptos.findIndex((c) => c.fecha === dia(m.fecha) && c.importe === num(m.importe)); return i < 0 ? null : sub(conceptos.splice(i, 1)[0].nota); };
      const guardados = (x.confirmables || []).concat(x.dudosos || [], x.sinPago || []).filter((i) => i.guardado).length;
      if (guardados) res.append(h('p', { class: 'adm-cuenta' }, `${guardados} ${T('ingressos de la carpeta «Banco»', 'ingresos de la carpeta «Banco»')}`));
      if (!guardados && !ingresos.length) res.append(nota(T('No hi ha ingressos nous en la carpeta «Banco». Si acabes de deixar un fitxer, polsa «Sincronitzar amb Drive».', 'No hay ingresos nuevos en la carpeta «Banco». Si acabas de dejar un fichero, pulsa «Sincronizar con Drive».')));
      if (ingresos.length || ilegibles) res.append(h('p', { class: 'adm-cuenta' }, `${ingresos.length} ${T('ingressos llegits', 'ingresos leídos')}${ilegibles ? ` · ${ilegibles} ${T('línies sense data o import clar, no usades', 'líneas sin fecha o importe claro, no usadas')}` : ''}`));
      const pagoDe = (i) => i.pago || pagos.get(texto(i.pagoId || i.id)) || i;
      const movDe = (i) => i.movimiento || null;
      const linea = (m) => (m ? (typeof m === 'string' ? sub(m) : sub(fecha(m.fecha), m.concepto || m.texto, m.importe !== undefined && euros(m.importe))) : null);
      const quien = (p) => `${nombreFam(de(p))} · ${etq(p.tipo)} · ${euros(p.importe)}`;
      const progreso = h('div', { role: 'status' });
      const conf = (x.confirmables || []).map((i) => { const p = pagoDe(i); const n = ui.campo({ etiqueta: quien(p), nombre: 'p', tipo: 'checkbox', valor: true }); return { i, p, input: n.input, nodo: h('div', { class: 'adm-item' }, n, sub(p.referencia), linea(movDe(i))) }; });
      res.append(ui.tarjeta(`${T('Coincidixen', 'Coinciden')} (${conf.length})`, conf.map((c) => c.nodo), conf.length ? acciones(btn(T('Confirmar els marcats', 'Confirmar los marcados'), async () => {
        const s = conf.filter((c) => c.input.checked);
        if (!s.length) falla('No n’hi ha cap de marcat.', 'No hay ninguno marcado.');
        await confirmar(T('Confirmar pagaments', 'Confirmar pagos'), `${s.length} ${s.length === 1 ? T('pagament', 'pago') : T('pagaments', 'pagos')} · ${euros(suma(s.map((c) => c.p)))}\n${T('Es farà un rebut per cada un.', 'Se hará un recibo por cada uno.')}`, T('Confirmar', 'Confirmar'), async () => {
          const y = await confirmarPorTandas(s.map((c) => ({ id: texto(c.p.id || c.i.pagoId), mov: movDe(c.i) })), (n) => progreso.replaceChildren(nota(`${T('Confirmant', 'Confirmando')} ${n} ${T('de', 'de')} ${s.length}. ${T('No tanques l’app.', 'No cierres la app.')}`)));
          const mal = y.errores;
          progreso.replaceChildren(); recargar();
          if (!mal.length) { avisar(T('Pagaments confirmats.', 'Pagos confirmados.')); return; }
          ui.dialogo(T('Alguns no s’han confirmat', 'Algunos no se han confirmado'), [h('p', {}, `${T('Confirmats', 'Confirmados')}: ${y.confirmados.length}. ${T('Sense confirmar', 'Sin confirmar')}: ${mal.length}.`), mal.map((e) => { const c = s.find((k) => texto(k.p.id || k.i.pagoId) === texto(e.id)); return itemDe(h('strong', {}, c ? quien(c.p) : texto(e.id)), sub(c && c.p.referencia), h('div', {}, texto(e.mensaje) || texto(e.error))); })]);
        }, 'verde');
      }, 'verde', 'ok')) : h('p', {}, T('Cap ingrés coincidix exactament.', 'Ningún ingreso coincide exactamente.')), progreso));
      // Solo lo que llegó por la carpeta se queda guardado, y solo eso se puede descartar.
      const descartar = (i) => i.guardado && btn(T('Descartar', 'Descartar'), () => confirmar(T('Descartar l’ingrés', 'Descartar el ingreso'), `${fecha(i.fecha)} · ${euros(i.importe)}\n\n${T('No és un pagament de l’app. No tornarà a eixir ací. El compte del banc no canvia.', 'No es un pago de la app. No volverá a salir aquí. La cuenta del banco no cambia.')}`, T('Descartar', 'Descartar'), async () => { await AFA.api('junta.banco.descartar', { movimiento: i.movimiento }); avisar(T('Ingrés descartat.', 'Ingreso descartado.')); recargar(); }, 'coral'), 'secundario', 'papelera');
      const bloque = (va, es, ayVa, ayEs, filas) => filas && filas.length && res.append(ui.tarjeta(`${T(va, es)} (${filas.length})`, h('p', { class: 'adm-sub' }, T(ayVa, ayEs)), filas.map((i) => {
        const p = i.pago || pagos.get(texto(i.pagoId || i.id));
        return itemDe(p && h('div', {}, `${quien(p)} · ${texto(p.referencia)}`), linea(movDe(i) || (p ? null : i)), !p && concepto(movDe(i) || i), i.motivo && h('div', {}, texto(i.motivo)), i.guardado && acciones(descartar(i)));
      })));
      bloque('Dubtosos', 'Dudosos', 'Revisa’ls. Si estan bé, confirma’ls en «Per comprovar».', 'Revísalos. Si están bien, confírmalos en «Por comprobar».', x.dudosos);
      bloque('Ingressos sense identificar', 'Ingresos sin identificar', 'No porten cap referència de l’app.', 'No llevan ninguna referencia de la app.', x.sinPago);
      bloque('Encara no han arribat', 'Todavía no han llegado', 'La família diu que ha pagat, però no apareix en estos moviments. Una transferència pot tardar.', 'La familia dice que ha pagado, pero no aparece en estos movimientos. Una transferencia puede tardar.', x.noEncontrados);
    }
  }

  // ---------- Contenidos (editor común) ----------
  // Obligatorio solo el castellano; si el valenciano se deja vacío, se copia.
  const DOS = (n, va, es, extra) => ['es', 'va'].map((l) => Object.assign({ n: `${n}_${l}`, et: [`${va} (${l === 'va' ? 'valencià, opcional' : 'castellà'})`, `${es} (${l === 'va' ? 'valenciano, opcional' : 'castellano'})`] }, extra, l === 'va' ? { req: false } : null));
  const PRECIOS = [{ n: 'precio', t: 'euros', et: ['Preu per a sòcies (€)', 'Precio para socias (€)'] }, { n: 'precio_no_socio', t: 'euros', et: ['Preu per a no sòcies (€)', 'Precio para no socias (€)'], ay: ['Si ho deixes buit, serà el mateix que per a sòcies.', 'Si lo dejas vacío, será el mismo que para socias.'] }];
  const noSocio = (f) => (texto(f.precio_no_socio) === '' ? num(f.precio) : num(f.precio_no_socio));
  const precios = (f) => (num(f.precio) || noSocio(f) ? `${T('Sòcies', 'Socias')} ${euros(f.precio)} · ${T('No sòcies', 'No socias')} ${euros(noSocio(f))}` : T('Gratuït', 'Gratuito'));
  const C = {
    avisos: {
      nuevo: ['Nou avís', 'Nuevo aviso'], tit: (f) => bi(f, 'titulo'), sub: (f) => [fecha(f.fecha), etq(f.audiencia), esSi(f.fijado) && T('Fixat dalt', 'Fijado arriba')], cuerpo: (f) => bi(f, 'texto'), orden: porFecha,
      campos: [...DOS('titulo', 'Títol', 'Título', { req: true, max: 140 }), ...DOS('texto', 'Text', 'Texto', { t: 'textarea' }), { n: 'adjunto', t: 'adjunto', et: ['Cartell, foto o PDF (opcional)', 'Cartel, foto o PDF (opcional)'], ay: ['Qui tinga l’enllaç el pot obrir, també si l’avís és només per a sòcies.', 'Quien tenga el enlace puede abrirlo, también si el aviso es solo para socias.'] }, { n: 'fecha', t: 'date', req: true, def: () => AFA.hoy(), et: ['Data', 'Fecha'] }, { n: 'audiencia', t: 'select', et: ['Qui el veu', 'Quién lo ve'], op: () => ops('PUBLICO', 'SOCIOS') }, { n: 'fijado', t: 'sino', et: ['Fixar dalt de tot', 'Fijar arriba del todo'] }],
      extra: (f) => btn(T('Difondre', 'Difundir'), () => (PERMISO.familias() ? AFA.ir('junta-difusion', { tipo: 'aviso', id: texto(f.id), avisoId: texto(f.id) }) : difundirDirecto(bi(f, 'titulo'), textoItem(f, 'aviso', true), textoItem(f, 'aviso', false), rutaItem(f, 'aviso'), texto(f.audiencia) !== 'PUBLICO')), 'secundario', 'whatsapp'),
    },
    eventos: {
      nuevo: ['Nou esdeveniment', 'Nuevo evento'], tit: (f) => bi(f, 'titulo'), sub: (f) => [fecha(f.fecha), texto(f.hora), f.lugar, esSi(f.inscripcion) && `${T('Amb inscripció', 'Con inscripción')}, ${texto(f.plazas) || T('sense límit de', 'sin límite de')} ${T('places', 'plazas')}, ${precios(f)}`], cuerpo: (f) => bi(f, 'texto'), orden: porFecha,
      campos: [...DOS('titulo', 'Títol', 'Título', { req: true, max: 140 }), { n: 'fecha', t: 'date', req: true, et: ['Data', 'Fecha'] }, { n: 'hora', t: 'time', et: ['Hora', 'Hora'] }, { n: 'lugar', et: ['Lloc', 'Lugar'], max: 140 }, ...DOS('texto', 'Text', 'Texto', { t: 'textarea' }), { n: 'adjunto', t: 'adjunto', et: ['Cartell, foto o PDF (opcional)', 'Cartel, foto o PDF (opcional)'] }, { n: 'inscripcion', t: 'sino', et: ['Cal apuntar-se', 'Hay que apuntarse'] }, { n: 'plazas', t: 'number', min: 0, et: ['Places (si cal apuntar-se)', 'Plazas (si hay que apuntarse)'] }, ...PRECIOS],
      extra: (f) => dia(f.fecha) >= AFA.hoy() && btn(T('Difondre', 'Difundir'), () => (PERMISO.familias() ? AFA.ir('junta-difusion', { tipo: 'evento', id: texto(f.id) }) : difundirDirecto(bi(f, 'titulo'), textoItem(f, 'evento', true), textoItem(f, 'evento', false), rutaItem(f, 'evento'))), 'secundario', 'whatsapp'),
    },
    comedor: {
      nuevo: ['Afegir un dia', 'Añadir un día'], tit: (f) => fecha(f.fecha), sub: () => [], cuerpo: (f) => bi(f, 'menu'), orden: porFecha,
      campos: [{ n: 'fecha', t: 'date', req: true, et: ['Data', 'Fecha'] }, ...DOS('menu', 'Menú', 'Menú', { t: 'textarea', req: true })],
    },
    actividades: {
      nuevo: ['Nova activitat', 'Nueva actividad'], tit: (f) => bi(f, 'nombre'), sub: (f) => [f.horario, precios(f), `${texto(f.plazas)} ${T('places', 'plazas')}`, esSi(f.abierta) ? T('Inscripció oberta', 'Inscripción abierta') : T('Inscripció tancada', 'Inscripción cerrada')],
      campos: [...DOS('nombre', 'Nom', 'Nombre', { req: true, max: 140 }), { n: 'horario', et: ['Horari', 'Horario'], max: 140 }, ...PRECIOS, { n: 'plazas', t: 'number', min: 0, req: true, et: ['Places', 'Plazas'], ay: ['Quan s’omplin, les noves inscripcions passen a la llista d’espera.', 'Cuando se llenen, las nuevas inscripciones pasan a la lista de espera.'] }, { n: 'abierta', t: 'sino', def: 'SI', et: ['Inscripció oberta', 'Inscripción abierta'] }],
    },
    comercios: {
      nuevo: ['Nou comerç', 'Nuevo comercio'], tit: (f) => texto(f.nombre), sub: (f) => [f.direccion], cuerpo: (f) => bi(f, 'descuento'),
      campos: [{ n: 'nombre', req: true, et: ['Nom', 'Nombre'], max: 140 }, ...DOS('descuento', 'Descompte', 'Descuento', { req: true, max: 200 }), { n: 'direccion', et: ['Adreça', 'Dirección'], max: 200 }],
    },
    documentos: {
      permiso: 'secretaria', nuevo: ['Nou document', 'Nuevo documento'], tit: (f) => bi(f, 'titulo'), orden: (a, b) => texto(a.categoria).localeCompare(texto(b.categoria)),
      nota: ['El més fàcil: deixa el fitxer en la carpeta «Documentos» del Drive i polsa «Sincronitzar amb Drive».', 'Lo más fácil: deja el fichero en la carpeta «Documentos» del Drive y pulsa «Sincronizar con Drive».'],
      sub: (f) => [etq(f.categoria), etq(f.audiencia), esSi(f.publicado) ? T('Publicat', 'Publicado') : T('SENSE PUBLICAR', 'SIN PUBLICAR'), !esSi(f.vigente) && T('No vigent', 'No vigente'), !texto(f.enlace) && T('Pendent de pujar', 'Pendiente de subir')],
      campos: [...DOS('titulo', 'Títol', 'Título', { req: true, max: 200 }), { n: 'categoria', t: 'select', et: ['Categoria', 'Categoría'], op: () => ops('ESTATUTOS', 'REGLAMENTO', 'FORMULARIO', 'ACTA', 'CUENTAS', 'PRIVACIDAD', 'OTRO') }, { n: 'audiencia', t: 'select', et: ['Qui el veu', 'Quién lo ve'], op: () => ops('PUBLICO', 'SOCIOS', 'JUNTA') }, { n: 'publicado', t: 'sino', def: 'SI', et: ['Publicat en l’app', 'Publicado en la app'], ay: ['Si no ho marques, només el veu la Junta ací.', 'Si no lo marcas, solo lo ve la Junta aquí.'] }, { n: 'vigente', t: 'sino', def: 'SI', et: ['Vigent', 'Vigente'] },
        { n: 'enlace', t: 'url', et: ['Enllaç de Drive', 'Enlace de Drive'], ay: ['L’obrirà qui tinga permís en Drive: revisa-ho en actes i comptes.', 'Lo abrirá quien tenga permiso en Drive: revísalo en actas y cuentas.'] }],
      alForm: (c) => c.categoria.addEventListener('change', () => { if (['ACTA', 'CUENTAS'].includes(c.categoria.value) && c.audiencia.value === 'PUBLICO') c.audiencia.value = 'SOCIOS'; }),
      filtros: (params) => [{ n: 'publicado', et: ['Publicació', 'Publicación'], op: [['SI', T('Publicats', 'Publicados')], ['NO', T('Sense publicar', 'Sin publicar')]], def: params.sinPublicar === '1' ? 'NO' : '' }],
      pasa: (f, e) => !e.publicado || (e.publicado === 'SI' ? esSi(f.publicado) : !esSi(f.publicado)),
      extra: (f, recargar) => [ui.enlace(T('Obrir', 'Abrir'), f.enlace), !esSi(f.publicado) && btn(T('Publicar', 'Publicar'), () => confirmar(T('Publicar el document', 'Publicar el documento'), `${bi(f, 'titulo')}\n${T('El voran', 'Lo verán')}: ${etq(f.audiencia).toLowerCase()}\n\n${T('Obri’l abans i comprova que és el que toca i que no està emplenat amb les dades de ningú.', 'Ábrelo antes y comprueba que es el que toca y que no está relleno con los datos de nadie.')}`, T('Publicar', 'Publicar'), async () => { await AFA.api('junta.guardar', { tabla: 'documentos', fila: { id: f.id, publicado: 'SI' } }); avisar(T('Publicat.', 'Publicado.')); recargar(); }, 'verde'), 'verde', 'ok')],
    },
    contactos: {
      nuevo: ['Nou contacte', 'Nuevo contacto'], tit: (f) => bi(f, 'nombre'), sub: (f) => [etq(f.categoria), bi(f, 'cargo'), f.correo, f.telefono, f.web], orden: (a, b) => num(a.orden) - num(b.orden),
      nota: ['Només correus i telèfons institucionals o del càrrec. Els voran totes les famílies.', 'Solo correos y teléfonos institucionales o del cargo. Los verán todas las familias.'],
      campos: [...DOS('nombre', 'Nom', 'Nombre', { req: true, max: 140 }), ...DOS('cargo', 'Càrrec', 'Cargo', { max: 140 }), { n: 'categoria', t: 'select', et: ['Categoria', 'Categoría'], op: () => ops('AFA', 'CENTRO', 'AYUNTAMIENTO', 'URGENCIAS', 'OTRO') }, { n: 'correo', t: 'email', et: ['Correu', 'Correo'] }, { n: 'telefono', t: 'tel', et: ['Telèfon', 'Teléfono'] }, { n: 'web', t: 'url', et: ['Web', 'Web'] }, { n: 'orden', t: 'number', min: 0, def: 1, et: ['Posició en la llista', 'Posición en la lista'] }],
    },
    productos: {
      nuevo: ['Nou producte', 'Nuevo producto'], tit: (f) => bi(f, 'nombre'), sub: (f) => [f.venta === 'SOLICITUD' ? T('Només sol·licituds', 'Solo solicitudes') : T('Venda amb pagament', 'Venta con pago'), texto(f.precio) !== '' && euros(f.precio), f.tallas, f.fecha_limite && `${T('Fins al', 'Hasta el')} ${fecha(f.fecha_limite)}`, esSi(f.disponible) ? T('Disponible', 'Disponible') : T('No disponible', 'No disponible')],
      campos: [...DOS('nombre', 'Nom', 'Nombre', { req: true, max: 140 }), ...DOS('descripcion', 'Descripció', 'Descripción', { t: 'textarea' }), { n: 'adjunto', t: 'adjunto', et: ['Foto del producte', 'Foto del producto'] }, { n: 'venta', t: 'select', def: 'SOLICITUD', et: ['Com es demana', 'Cómo se pide'], op: () => [['SOLICITUD', T('Només sol·licitud, sense pagar (per a sondejar)', 'Solo solicitud, sin pagar (para sondear)')], ['PAGO', T('Comanda amb pagament', 'Pedido con pago')]] }, { n: 'precio', t: 'euros', et: ['Preu base (€)', 'Precio base (€)'], ay: ['Obligatori per a cobrar. En tancar sol·licituds es pot arredonir a l’alça cobrint PayPal.', 'Obligatorio para cobrar. Al cerrar solicitudes se puede redondear al alza cubriendo PayPal.'] }, { n: 'tallas', et: ['Talles', 'Tallas'], ay: ['Separades per comes. Buit si no en té.', 'Separadas por comas. Vacío si no tiene.'] }, { n: 'fecha_limite', t: 'date', et: ['Data límit per a demanar (opcional)', 'Fecha límite para pedir (opcional)'], ay: ['Passada esta data no es podran fer més sol·licituds ni comandes.', 'Pasada esta fecha no se podrán hacer más solicitudes ni pedidos.'] }, { n: 'disponible', t: 'sino', def: 'SI', et: ['Disponible', 'Disponible'] }],
    },
    sorteos: {
      nuevo: ['Nou sorteig', 'Nuevo sorteo'], puede: () => PERMISO.familias(), tit: (f) => `${bi(f, 'nombre')}${texto(f.numero) ? ` · ${f.numero}` : ''}`, sub: (f) => [fecha(f.fecha), euros(f.precio_papeleta), `${T('donatiu', 'donativo')} ${euros(f.donativo)}`, texto(f.virtual_desde) !== '' ? `${T('bloc virtual', 'bloque virtual')} ${texto(f.virtual_desde)}-${texto(f.virtual_hasta)}` : `${texto(f.disponibles)} ${T('disponibles', 'disponibles')}`, esSi(f.abierto) ? T('Venda oberta', 'Venta abierta') : T('Venda tancada', 'Venta cerrada')], orden: porFecha,
      campos: [...DOS('nombre', 'Nom', 'Nombre', { req: true, max: 140 }), { n: 'numero', et: ['Número', 'Número'], max: 20 }, { n: 'virtual_desde', t: 'number', min: 0, et: ['Bloc virtual: des de la papereta núm.', 'Bloque virtual: desde la papeleta n.º'], ay: ['Les paperetes que es venen per l’app i queden en custòdia. La resta es venen en mà.', 'Las papeletas que se venden por la app y quedan en custodia. El resto se venden en mano.'] }, { n: 'virtual_hasta', t: 'number', min: 0, et: ['Bloc virtual: fins a la núm.', 'Bloque virtual: hasta la n.º'] }, { n: 'premio_papeleta', t: 'euros', et: ['Premi per papereta (després del sorteig)', 'Premio por papeleta (después del sorteo)'] }, { n: 'fecha', t: 'date', req: true, et: ['Data del sorteig', 'Fecha del sorteo'] }, { n: 'precio_papeleta', t: 'euros', req: true, et: ['Preu de la papereta (€)', 'Precio de la papeleta (€)'] }, { n: 'donativo', t: 'euros', et: ['Part que és donatiu (€)', 'Parte que es donativo (€)'] }, { n: 'disponibles', t: 'number', min: 0, et: ['Paperetes disponibles', 'Papeletas disponibles'] }, { n: 'abierto', t: 'sino', def: 'SI', et: ['Venda oberta', 'Venta abierta'] }],
      extra: (f) => esSi(f.abierto) && btn(T('Difondre', 'Difundir'), () => (PERMISO.familias() ? AFA.ir('junta-difusion', { tipo: 'sorteo', id: texto(f.id) }) : difundirDirecto(bi(f, 'nombre'), textoItem(f, 'sorteo', true), textoItem(f, 'sorteo', false), rutaItem(f, 'sorteo'))), 'secundario', 'whatsapp'),
    },
    encuestas: {
      nuevo: ['Nova enquesta', 'Nueva encuesta'], tit: (f) => bi(f, 'pregunta'), sub: (f) => [esSi(f.abierta) ? T('Oberta', 'Abierta') : T('Tancada', 'Cerrada')], cuerpo: (f) => texto(f.opciones).split(';').map((o) => '• ' + o.trim()).join('\n'),
      nota: ['Són per a conéixer l’opinió. Els acords es voten en «Assemblees».', 'Son para conocer la opinión. Los acuerdos se votan en «Asambleas».'],
      campos: [...DOS('pregunta', 'Pregunta', 'Pregunta', { req: true, max: 240 }), { n: 'opciones', t: 'textarea', req: true, et: ['Opcions, una per línia', 'Opciones, una por línea'], ay: ['No les canvies si ja hi ha vots.', 'No las cambies si ya hay votos.'] }, { n: 'abierta', t: 'sino', def: 'SI', et: ['Oberta', 'Abierta'] }],
      aForm: (f) => Object.assign({}, f, { opciones: texto(f.opciones).split(';').map((o) => o.trim()).join('\n') }),
      deForm: (v) => { const o = [...new Set(v.opciones.split(/[\n;]/).map((x) => x.trim()).filter(Boolean))]; if (o.length < 2) falla('Calen almenys dos opcions.', 'Hacen falta al menos dos opciones.'); return Object.assign(v, { opciones: o.join(';') }); },
      extra: (f) => esSi(f.abierta) && btn(T('Difondre', 'Difundir'), () => (PERMISO.familias() ? AFA.ir('junta-difusion', { tipo: 'encuesta', id: texto(f.id) }) : difundirDirecto(bi(f, 'pregunta'), textoItem(f, 'encuesta', true), textoItem(f, 'encuesta', false), rutaItem(f, 'encuesta'), true)), 'secundario', 'whatsapp'),
    },
  };

  function editar(tabla, fila, hecho) {
    const s = C[tabla];
    const f = formulario(s.campos, fila && s.aForm ? s.aForm(fila) : fila, T('Guardar', 'Guardar'), async (v) => {
      const datos = s.deForm ? s.deForm(v) : v;
      for (const c of s.campos) {
        const n = f.nodos[c.n];
        if (c.t === 'adjunto' && n.leyendo) await n.leyendo.catch(() => {});
        if (c.t === 'adjunto' && n.pendiente) { const r = await AFA.api('junta.adjunto.subir', Object.assign({ privado: Boolean(c.privado) }, n.pendiente)); datos[c.n] = n.input.value = r.adjunto; n.pendiente = null; }
      }
      if ('precio_no_socio' in datos) datos.precio_no_socio = noSocio(datos); // vacío = mismo precio, nunca gratis
      for (const k of ['precio', 'donativo']) if (datos[k] === '' && tabla !== 'productos') datos[k] = 0;
      if (fila) datos.id = fila.id;
      const g = await AFA.api('junta.guardar', { tabla, fila: datos });
      dlg.close(); if (g && g.sinCompartir) avisar(T('Guardat, però Drive no ha deixat canviar els permisos: el fitxer pot seguir obert per enllaç. Comprova-ho en Drive.', 'Guardado, pero Drive no ha dejado cambiar los permisos: el fichero puede seguir abierto por enlace. Compruébalo en Drive.'), 'error'); else avisar(T('Guardat.', 'Guardado.')); hecho();
    });
    if (s.alForm) s.alForm(f.campos);
    const dlg = ui.dialogo(fila ? T('Editar', 'Editar') : T(s.nuevo[0], s.nuevo[1]), f.nodo);
  }

  function gestor(cont, tabla, arriba, params) {
    const s = C[tabla];
    const p = params || {};
    return montar(cont, () => listar(tabla), (r, filas, recargar) => {
      if (s.orden) filas = filas.slice().sort(s.orden);
      const filtros = s.filtros ? s.filtros(p) : [];
      const l = listado({
        filas, filtros, pasa: s.pasa,
        busca: (f) => [s.tit(f), ...s.sub(f), s.cuerpo ? s.cuerpo(f) : ''], vacio: T('Encara no hi ha res. Comença amb el botó de dalt.', 'Todavía no hay nada. Empieza con el botón de arriba.'),
        item: (f) => itemDe(h('strong', {}, s.tit(f)), sub(...s.sub(f)), s.cuerpo && parrafo(s.cuerpo(f)), acciones((!s.puede || s.puede()) && btn(T('Editar', 'Editar'), () => editar(tabla, f, recargar), 'secundario', 'editar'), s.extra && s.extra(f, recargar),
          (!s.puede || s.puede()) && btn(T('Esborrar', 'Borrar'), () => confirmar(T('Esborrar', 'Borrar'), `${s.tit(f)}\n\n${T('No es pot desfer.', 'No se puede deshacer.')}`, T('Esborrar', 'Borrar'), async () => { await AFA.api('junta.borrar', { tabla, id: f.id }); avisar(T('Esborrat.', 'Borrado.')); recargar(); }, 'coral'), 'secundario', 'papelera'))),
      });
      r.append(ui.tarjeta(null, s.nota && nota(T(s.nota[0], s.nota[1])), acciones((!s.puede || s.puede()) && btn(T(s.nuevo[0], s.nuevo[1]), () => editar(tabla, null, recargar), 'primario', 'anadir'), arriba && arriba(filas, recargar)), l.nodo));
    });
  }
  const pantallaGestor = (id, tabla, va, es, icono, extra, arriba) => pantalla(id, C[tabla].permiso || 'todos', Object.assign({ titulo: { va, es }, icono, menu: false, render: (cont, params) => gestor(cont, tabla, arriba, params) }, extra));

  pantallaGestor('junta-avisos', 'avisos', 'Publicar avisos', 'Publicar avisos', 'avisos', { corto: { va: 'Avisos', es: 'Avisos' }, menu: true, orden: 3 }, () => PERMISO.familias() && btn(T('Difondre un text', 'Difundir un texto'), () => AFA.ir('junta-difusion'), 'secundario', 'whatsapp'));
  pantallaGestor('junta-agenda', 'eventos', 'Agenda', 'Agenda', 'agenda');
  pantallaGestor('junta-comedor', 'comedor', 'Menú del menjador', 'Menú del comedor', 'comedor', null, (filas, recargar) => btn(T('Carregar el mes sencer', 'Cargar el mes entero'), () => { cargarMenu(filas, recargar); }));
  pantallaGestor('junta-encuestas', 'encuestas', 'Enquestes', 'Encuestas', 'encuestas');
  pantallaGestor('junta-comercios', 'comercios', 'Comerços amb descompte', 'Comercios con descuento', 'comercios');
  pantallaGestor('junta-documentos', 'documentos', 'Documents', 'Documentos', 'documentos', null, (filas, recargar) => btnSincronizar(recargar));
  pantallaGestor('junta-contactos', 'contactos', 'Contactes', 'Contactos', 'telefono');

  // Un solo acceso en el menú para lo que se toca de vez en cuando.
  const HUB = [['junta-agenda', 'agenda', 'Agenda', 'Agenda'], ['junta-comedor', 'comedor', 'Menú del menjador', 'Menú del comedor'], ['junta-actividades', 'extraescolares', 'Activitats i inscrits', 'Actividades e inscritos'], ['junta-tienda', 'tienda', 'Botiga i comandes', 'Tienda y pedidos'], ['junta-loteria', 'loteria', 'Loteria i paperetes', 'Lotería y papeletas'], ['junta-encuestas', 'encuestas', 'Enquestes', 'Encuestas'], ['junta-documentos', 'documentos', 'Documents', 'Documentos', 'secretaria'], ['junta-contactos', 'telefono', 'Contactes', 'Contactos'], ['junta-comercios', 'comercios', 'Comerços', 'Comercios']];
  pantalla('junta-contenidos', 'todos', {
    titulo: { va: 'Continguts de l’app', es: 'Contenidos de la app' }, corto: { va: 'Continguts', es: 'Contenidos' }, icono: 'editar', menu: true, orden: 8,
    render(cont) { cont.append(h('div', { class: 'adm-kpis' }, HUB.filter((x) => PERMISO[x[4] || 'todos']()).map((x) => kpi(ui.icono(x[1], 28), x[2], x[3], x[0])))); },
  });

  function cargarMenu(filas, recargar) {
    const estado = h('p', { role: 'status' });
    const f = formulario([{ n: 'texto', t: 'textarea', req: true, et: ['Una línia per dia', 'Una línea por día'], ph: '11/01/2027;Arròs al forn;Arroz al horno', ay: ['Dia;menú en valencià;menú en castellà. També pots copiar i apegar tres columnes d’un full de càlcul.', 'Día;menú en valenciano;menú en castellano. También puedes copiar y pegar tres columnas de una hoja de cálculo.'] }], {}, T('Carregar', 'Cargar'), async (v) => {
      const previos = new Map(filas.map((x) => [dia(x.fecha), x.id]));
      const nuevas = v.texto.split(/\r?\n/).filter((x) => x.trim()).map((linea, i) => {
        const p = linea.split(/[;\t]/).map((x) => x.trim());
        const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(p[0]);
        const iso = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : p[0];
        const d = new Date(iso + 'T00:00:00Z');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso || !p[1]) throw new Error(`${T('Línia', 'Línea')} ${i + 1}: ${T('no s’entén la data o falta el menú', 'no se entiende la fecha o falta el menú')}`);
        return Object.assign({ fecha: iso, menu_va: p[1], menu_es: p[2] || p[1] }, previos.has(iso) ? { id: previos.get(iso) } : null);
      });
      if (new Set(nuevas.map((x) => x.fecha)).size !== nuevas.length) falla('Hi ha dies repetits.', 'Hay días repetidos.');
      let n = 0;
      try {
        try {
          await AFA.api('junta.guardarVarios', { tabla: 'comedor', filas: nuevas });
          estado.textContent = `${nuevas.length} / ${nuevas.length}`;
        } catch (e) {
          if (!e || e.codigo !== 'ACCION_DESCONOCIDA') throw e;
          for (const fila of nuevas) { const g = await AFA.api('junta.guardar', { tabla: 'comedor', fila }); if (g && g.id) filas.push(g); estado.textContent = `${++n} / ${nuevas.length}`; }
        }
      } finally { recargar(); }
      dlg.close(); avisar(T('Menú carregat.', 'Menú cargado.'));
    }, estado);
    const dlg = ui.dialogo(T('Carregar el mes sencer', 'Cargar el mes entero'), f.nodo);
  }

  // Pantallas con dos pestañas: el contenido y lo que han pedido las familias.
  const doble = (id, va, es, icono, a, b) => pantalla(id, 'todos', { titulo: { va, es }, icono, menu: false, render(cont, params) { cont.append(pestanas([{ ...a, pinta: (z) => a.pinta(z, params) }, { ...b, pinta: (z) => b.pinta(z, params) }], params.pestana)); } });

  doble('junta-actividades', 'Activitats', 'Actividades', 'extraescolares',
    { id: 'inscritos', et: ['Inscrits', 'Inscritos'], pinta: (z) => montar(z, () => Promise.all([listar('inscripciones'), listar('actividades'), listarO('alumnos'), listarO('familias')]), (r, [ins, acts, als, fams], recargar) => {
      const a = indice(acts), al = indice(als), fa = indice(fams);
      const act = (i) => a.get(texto(i.actividadId)), alu = (i) => al.get(texto(i.alumnoId)), fam = (i) => fa.get(texto(i.familiaId));
      const l = listado({
        filas: ins.slice().sort((x, y) => texto(x.fecha).localeCompare(texto(y.fecha))), filtros: [{ n: 'act', et: ['Activitat', 'Actividad'], op: acts.map((x) => [texto(x.id), bi(x, 'nombre')]) }, { n: 'estado', et: ['Estat', 'Estado'], op: opsDe(ins, 'estado') }],
        busca: (i) => [aluDe(alu(i), i), famDe(fam(i), i), bi(act(i), 'nombre')], pasa: (i, e) => (!e.act || texto(i.actividadId) === e.act) && (!e.estado || i.estado === e.estado),
        vacio: T('Encara no hi ha inscripcions.', 'Todavía no hay inscripciones.'),
        pie: (v) => { const n = v.filter((i) => i.estado === 'ESPERA').length; return n ? nota(`${n} ${T('en llista d’espera, per orde d’arribada. Quan queda una plaça lliure, entra la primera.', 'en lista de espera, por orden de llegada. Cuando queda una plaza libre, entra la primera.')}`) : null; },
        item: (i) => itemDe(cab(aluDe(alu(i), i), insignia(i.estado)), sub(bi(act(i), 'nombre'), cursoAl(alu(i))), sub(famDe(fam(i), i), fam(i) && fam(i).telefono, fecha(i.fecha)), i.estado !== 'BAJA' && acciones(btn(T('Donar de baixa', 'Dar de baja'), () => confirmar(T('Donar de baixa', 'Dar de baja'), `${aluDe(alu(i), i)}\n${bi(act(i), 'nombre')}\n\n${T('La plaça queda lliure per a qui espera i s’anul·la el pagament pendent. Si ja ha pagat, la devolució es fa a part.', 'La plaza queda libre para quien espera y se anula el pago pendiente. Si ya ha pagado, la devolución se hace aparte.')}`, T('Donar de baixa', 'Dar de baja'), async () => { await AFA.api('junta.inscripcion.baja', { id: i.id }); avisar(T('Baixa feta.', 'Baja hecha.')); recargar(); }, 'coral'), 'secundario', 'papelera'))),
      });
      r.append(ui.tarjeta(null, l.nodo, acciones(btnCsv('Inscripciones', ['Fecha', 'Actividad', 'Alumno', 'Etapa', 'Nivel', 'Grupo', 'Familia', 'Correo', 'Teléfono', 'Estado'], () => l.visibles().map((i) => { const x = alu(i) || {}, f = fam(i) || {}; return [dia(i.fecha), (act(i) || {}).nombre_es, aluDe(alu(i), i), x.etapa, texto(x.nivel), x.grupo, f.nombre || i.familiaNombre, f.email, f.telefono, i.estado]; })))));
    }) },
    { id: 'actividades', et: ['Activitats', 'Actividades'], pinta: (z) => gestor(z, 'actividades') });

  /* ini:sondeo */
  // Interés por prenda: cuántas familias, cuántas unidades y en qué tallas. Las prendas sin respuestas también salen.
  function resumenSondeo(pedidos, productos) {
    const filas = new Map(productos.filter((p) => p.venta === 'SOLICITUD').map((p) => [String(p.id), { producto: p, familias: new Set(), unidades: 0, tallas: {} }]));
    const todas = new Set();
    for (const x of pedidos) {
      const f = filas.get(String(x.productoId));
      if (!f || x.estado === 'ANULADO') continue;
      const n = Number(x.cantidad) || 0;
      f.familias.add(x.familiaId); todas.add(x.familiaId); f.unidades += n;
      if (x.talla) f.tallas[x.talla] = (f.tallas[x.talla] || 0) + n;
    }
    const lista = [...filas.values()].map((f) => ({ producto: f.producto, familias: f.familias.size, unidades: f.unidades, tallas: f.tallas }));
    lista.sort((a, b) => b.familias - a.familias || b.unidades - a.unidades || String(a.producto.nombre_es).localeCompare(String(b.producto.nombre_es)));
    return { familias: todas.size, lista };
  }
  /* fin:sondeo */
  const ROPA_AFA = [
    { nombre_va: 'AFA-01 · Jaqueta Xandall Blava', nombre_es: 'AFA-01 · Chaqueta Chándal Azul', precio: '', tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', descripcion_va: 'Ref. AFA-01 · Cremallera completa amb tirador coral, muscles arena i escut AFA. Sense caputxa ni cordons. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-01 · Cremallera completa con tirador coral, hombros arena y escudo AFA. Sin capucha ni cordones. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa01_chaqueta_azul.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-02 · Pantaló Jogger Grafit', nombre_es: 'AFA-02 · Pantalón Jogger Grafito', precio: '', tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', descripcion_va: 'Ref. AFA-02 · Grafit sofert per al pati, bandes laterals blau i arena, cintura elàstica sense cordons. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-02 · Grafito sufrido para el patio, bandas laterales azul y arena, cintura elástica sin cordones. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa04_jogger_grafito.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-03 · Malles Escolars Blaves', nombre_es: 'AFA-03 · Mallas Escolares Azules', precio: '', tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', descripcion_va: 'Ref. AFA-03 · Cotó amb elastà, cintura elàstica, viu coral i arena. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-03 · Algodón con elastano, cintura elástica, vivo coral y arena. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa06_mallas_azules.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-04 · Dessuadora Escolar Arena', nombre_es: 'AFA-04 · Sudadera Escolar Arena', precio: '', tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', descripcion_va: 'Ref. AFA-04 · Coll redó, sense caputxa ni cordons, logo AFA al pit. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-04 · Cuello redondo, sin capucha ni cordones, logo AFA en el pecho. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa07_sudadera_arena.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-05 · Samarreta Tècnica Blava', nombre_es: 'AFA-05 · Camiseta Técnica Azul', precio: '', tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', descripcion_va: 'Ref. AFA-05 · Teixit transpirable per a Educació Física, ribets arena i coral. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-05 · Tejido transpirable para Educación Física, ribetes arena y coral. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa08_camiseta_azul.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-06 · Pantaló Curt Grafit', nombre_es: 'AFA-06 · Pantalón Corto Grafito', precio: '', tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', descripcion_va: 'Ref. AFA-06 · Lleuger, panell lateral blau, cintura elàstica sense cordons. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-06 · Ligero, panel lateral azul, cintura elástica sin cordones. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa09_short_grafito.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-07 · Jaqueta Infantil Ondulada (3–6 anys)', nombre_es: 'AFA-07 · Chaqueta Infantil Ondulada (3–6 años)', precio: '', tallas: '3-4, 5-6', disponible: 'SI', descripcion_va: 'Ref. AFA-07 · Bicolor arena i blau amb tall d’ona i cremallera coral. Feta a mida: només ix si hi ha prou famílies. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-07 · Bicolor arena y azul con corte de ola y cremallera coral. Hecha a medida: solo sale si hay suficientes familias. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa10_chaqueta_infantil.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-08 · Jogger Infantil amb Genolleres (3–6 anys)', nombre_es: 'AFA-08 · Jogger Infantil con Rodilleras (3–6 años)', precio: '', tallas: '3-4, 5-6', disponible: 'SI', descripcion_va: 'Ref. AFA-08 · Genolleres reforçades i cintura 100 % elàstica sense cordons. Fet a mida: només ix si hi ha prou famílies. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-08 · Rodilleras reforzadas y cintura 100 % elástica sin cordones. Hecho a medida: solo sale si hay suficientes familias. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa11_jogger_infantil.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-09 · Samarreta Infantil AFA (3–6 anys)', nombre_es: 'AFA-09 · Camiseta Infantil AFA (3–6 años)', precio: '', tallas: '3-4, 5-6', disponible: 'SI', descripcion_va: 'Ref. AFA-09 · Cotó blanc amb el logo de l’AFA en gran. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-09 · Algodón blanco con el logo del AFA en grande. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa12_camiseta_infantil.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-10 · Bossa d’Esport AFA', nombre_es: 'AFA-10 · Bolsa de Deporte AFA', precio: '', tallas: '', disponible: 'SI', descripcion_va: 'Ref. AFA-10 · Motxilla de cordes blava amb cordons coral. Per a la muda i les excursions. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-10 · Mochila de cuerdas azul con cordones coral. Para la muda y las excursiones. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa14_bolsa_deporte.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-11 · Samarreta Famílies (adults)', nombre_es: 'AFA-11 · Camiseta Familias (adultos)', precio: '', tallas: 'S, M, L, XL, XXL', disponible: 'SI', descripcion_va: 'Ref. AFA-11 · Per a mares, pares i professorat: festes i eixides. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-11 · Para madres, padres y profesorado: fiestas y salidas. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa15_camiseta_familias.jpg', fecha_limite: '2027-03-31' },
    { nombre_va: 'AFA-12 · Pedaç Escut AFA (per a cosir)', nombre_es: 'AFA-12 · Parche Escudo AFA (para coser)', precio: '', tallas: '', disponible: 'SI', descripcion_va: 'Ref. AFA-12 · Escut brodat per a posar-lo en la roba llisa que ja tens. Preu pendent de pressupost.', descripcion_es: 'Ref. AFA-12 · Escudo bordado para ponerlo en la ropa lisa que ya tienes. Precio pendiente de presupuesto.', venta: 'SOLICITUD', adjunto: 'web:tienda/prenda_afa16_parche_escudo.jpg', fecha_limite: '2027-03-31' },
  ];
  const normProd = (s) => texto(s).toLowerCase().replace(/\s+/g, ' ');
  const TEXTO_ANTIGUO = /EN 14682|multicolor|onda bordada|onda en la pernera|arena\/coral|coral\/arena|Mediterráneo con|Gama destacada/i;
  const PRECIO_ANTIGUO = { 'afa-01': 21, 'afa-02': 12, 'afa-03': 12, 'afa-04': 17, 'afa-05': 9, 'afa-06': 9, 'afa-07': 19, 'afa-08': 13, 'afa-09': 9, 'afa-10': 5 };
  // Cada prenda se reconoce por su referencia AFA-NN, aunque se le cambie el nombre; así no se duplica.
  const refProd = (s) => (/afa-\d{2}/.exec(normProd(s)) || [normProd(s)])[0];
  // Fila de un catálogo anterior que sigue siendo la misma prenda (misma referencia y misma foto): qué hay que cambiarle.
  // La foto no se toca, el precio solo se vacía si es el que puso aquel catálogo y el plazo solo si es el suyo.
  const cambiosCatalogo = (f) => {
    const p = ROPA_AFA.find((x) => refProd(x.nombre_es) === refProd(f.nombre_es) && x.adjunto === f.adjunto);
    if (!p || !TEXTO_ANTIGUO.test(f.descripcion_es || '')) return null;
    const fila = { id: f.id, nombre_va: p.nombre_va, nombre_es: p.nombre_es, descripcion_va: p.descripcion_va, descripcion_es: p.descripcion_es, tallas: p.tallas };
    if (Number(f.precio) === PRECIO_ANTIGUO[refProd(p.nombre_es)]) fila.precio = '';
    if (String(f.fecha_limite || '').slice(0, 10) === '2027-06-15') fila.fecha_limite = p.fecha_limite;
    return fila;
  };
  const cargarRopa = (z) => gestor(z, 'productos', (filas, recargar) => {
    const ya = new Set(filas.map((p) => refProd(p.nombre_es || p.nombre_va)));
    const faltan = ROPA_AFA.filter((p) => !ya.has(refProd(p.nombre_es)));
    const cambios = filas.map(cambiosCatalogo).filter(Boolean);
    if (cambios.length) {
      return btn(T(`Actualitzar el catàleg (${cambios.length} peces)`, `Actualizar el catálogo (${cambios.length} prendas)`), () => confirmar(
        T('Actualitzar el catàleg', 'Actualizar el catálogo'),
        `${T('Canviaran el nom, els textos i les talles de:', 'Cambiarán el nombre, los textos y las tallas de:')}\n${cambios.map((f) => f.nombre_es).join('\n')}`,
        T('Actualitzar', 'Actualizar'), async () => {
          try {
            for (const fila of cambios) await AFA.api('junta.guardar', { tabla: 'productos', fila });
            avisar(T('Catàleg actualitzat.', 'Catálogo actualizado.'));
          } finally { recargar(); }
        }, 'primario'), 'secundario', 'tienda');
    }
    const ajenas = filas.filter((f) => TEXTO_ANTIGUO.test(f.descripcion_es || '') && /^afa-\d{2}$/.test(refProd(f.nombre_es)));
    if (ajenas.length) return nota(`${T('Hi ha peces d’un catàleg anterior que no es poden actualitzar soles. Revisa-les o esborra-les abans de carregar les noves:', 'Hay prendas de un catálogo anterior que no se pueden actualizar solas. Revísalas o bórralas antes de cargar las nuevas:')} ${ajenas.map((f) => f.nombre_es).join(' · ')}`);
    if (!faltan.length) return null;
    return btn(T(`Carregar roba esportiva AFA (${faltan.length} peces)`, `Cargar ropa deportiva AFA (${faltan.length} prendas)`), async () => {
      // Si falla a medias se recarga igual: el siguiente intento solo sube lo que falte.
      try {
        for (const fila of faltan) await AFA.api('junta.guardar', { tabla: 'productos', fila });
        avisar(T(`S’han afegit ${faltan.length} peces a la botiga.`, `Se han añadido ${faltan.length} prendas a la tienda.`));
      } finally { recargar(); }
    }, 'secundario', 'tienda');
  });

  doble('junta-tienda', 'Botiga', 'Tienda', 'tienda',
    { id: 'pedidos', et: ['Comandes', 'Pedidos'], pinta: (z, params) => montar(z, () => Promise.all([listar('pedidos'), listar('productos'), listarO('familias')]), (r, [ped, prods, fams], recargar) => {
      const pr = indice(prods), fa = indice(fams);
      const que = (p) => `${bi(pr.get(texto(p.productoId)), 'nombre')} ${texto(p.talla)}`.trim(), fam = (p) => fa.get(texto(p.familiaId));
      const l = listado({
        filas: ped.slice().sort(porFecha), filtros: [{ n: 'prod', et: ['Producte', 'Producto'], op: prods.map((x) => [texto(x.id), bi(x, 'nombre')]) }, { n: 'estado', et: ['Estat', 'Estado'], op: opsDe(ped, 'estado'), def: params.estado }],
        busca: (p) => [famDe(fam(p), p), que(p)], pasa: (p, e) => (!e.prod || texto(p.productoId) === e.prod) && (!e.estado || p.estado === e.estado), vacio: T('Encara no hi ha comandes.', 'Todavía no hay pedidos.'),
        pie: (v) => { const m = new Map(); v.forEach((p) => m.set(que(p), (m.get(que(p)) || 0) + num(p.cantidad))); return nota(`${T('Total', 'Total')}: ${[...m].map(([k, n]) => `${n} × ${k}`).join(' · ')}`); },
        item: (p) => itemDe(cab(`${num(p.cantidad)} × ${que(p)}`, num(p.importe) ? h('strong', {}, euros(p.importe)) : null), sub(famDe(fam(p), p), fecha(p.fecha)), acciones(insignia(p.estado), (p.estado === 'SOLICITADO' || (p.estado === 'PENDIENTE' && PERMISO.dinero())) && btn(p.estado === 'PENDIENTE' ? T('Anul·lar la comanda', 'Anular el pedido') : T('Tancar la sol·licitud', 'Cerrar la solicitud'), async () => { if (p.estado === 'PENDIENTE' && !await ui.confirmar(T('Anul·lar la comanda', 'Anular el pedido'), T('S’anul·larà la comanda i el seu pagament pendent.', 'Se anulará el pedido y su pago pendiente.'), T('Anul·lar', 'Anular'), 'coral')) return; await AFA.api('junta.pedido.anular', { id: p.id }); recargar(); }, 'secundario'), p.estado === 'PAGADO' && PERMISO.familias() && btn(T('Confirmar comanda', 'Confirmar pedido'), () => confirmar(T('Confirmar comanda al proveïdor', 'Confirmar pedido al proveedor'), `${num(p.cantidad)} × ${que(p)}\n${famDe(fam(p), p)}`, T('Confirmar', 'Confirmar'), async () => { await AFA.api('junta.tienda.encargar', { id: p.id, enviarCorreo: false }); avisar(T('Comanda confirmada al proveïdor.', 'Pedido confirmado al proveedor.')); recargar(); }, 'primario'), 'primario', 'ok'), p.estado === 'ENCARGADO' && PERMISO.familias() && btn(T('Llest per a recollir', 'Listo para recoger'), () => confirmar(T('Avisar: llest per a recollir', 'Avisar: listo para recoger'), `${num(p.cantidad)} × ${que(p)}\n${famDe(fam(p), p)}\n\n${T('S’enviarà un correu avisant que pot recollir-ho al local de l’AFA.', 'Se enviará un correo avisando de que puede recogerlo en el local del AFA.')}`, T('Avisar', 'Avisar'), async () => { await AFA.api('junta.tienda.listo', { id: p.id, enviarCorreo: true }); avisar(T('Família avisada per a recollir.', 'Familia avisada para recoger.')); recargar(); }, 'verde'), 'secundario', 'correo'), (p.estado === 'PAGADO' || p.estado === 'ENCARGADO' || p.estado === 'LISTO') && btn(T('Entregat', 'Entregado'), () => confirmar(T('Marcar com a entregat', 'Marcar como entregado'), `${num(p.cantidad)} × ${que(p)}\n${famDe(fam(p), p)}`, T('Ja està entregat', 'Ya está entregado'), async () => { await AFA.api('junta.pedido.entregar', { id: p.id }); avisar(T('Comanda entregada.', 'Pedido entregado.')); recargar(); }, 'verde'), p.estado === 'LISTO' ? 'verde' : 'secundario', 'ok'))),
      });
      // Cuántas unidades se han pedido de cada cosa y talla, para decidir si se encarga.
      const solicitados = ped.filter((x) => x.estado === 'SOLICITADO');
      const total = new Map();
      for (const p of solicitados) total.set(que(p), (total.get(que(p)) || 0) + num(p.cantidad));
      const abrirCobro = () => {
        const prodsConSol = [...new Set(solicitados.map((x) => texto(x.productoId)))].map((id) => pr.get(id)).filter(Boolean);
        const f = formulario([
          { n: 'productoId', t: 'select', et: ['Producte', 'Producto'], op: [['', T('Tots els productes amb preu', 'Todos los productos con precio')]].concat(prodsConSol.map((x) => [texto(x.id), `${bi(x, 'nombre')}${num(x.precio) > 0 ? ` (${euros(x.precio)})` : ` · ${T('sense preu', 'sin precio')}`}`])) },
          { n: 'fechaLimitePago', t: 'date', req: true, et: ['Data límit de pagament', 'Fecha límite de pago'], ay: ['Passada eixa data, el que no s’haja pagat s’anul·la.', 'Pasada esa fecha, lo que no se haya pagado se anula.'] },
        ], { fechaLimitePago: enDias(7) }, T('Confirmar i demanar el pagament', 'Confirmar y pedir el pago'), async (v) => {
          const res = await AFA.api('junta.tienda.cobrar', { productoId: v.productoId || '', fechaLimitePago: v.fechaLimitePago || '', enviarCorreo: true });
          dlg.close();
          avisar(`${res.pedidos} ${T('comandes passades a pagament', 'pedidos pasados a pago')} · ${euros(res.importeTotal)} · ${res.enviados} ${T('correus enviats', 'correos enviados')}${res.pendientes ? ` (${res.pendientes} ${T('en cua', 'en cola')})` : ''}`);
          recargar();
        });
        const dlg = ui.dialogo(T('Confirmar la comanda', 'Confirmar el pedido'), [
          nota(T('Les sol·licituds passaran a «Pendent de pagament» i cada família rebrà un correu amb el que ha de pagar i el seu enllaç de PayPal.', 'Las solicitudes pasarán a «Pendiente de pago» y cada familia recibirá un correo con lo que tiene que pagar y su enlace de PayPal.')),
          f.nodo,
        ]);
      };
      const sondeo = resumenSondeo(ped, prods);
      const tallasDe = (f) => Object.keys(f.tallas).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b)).map((k) => `${k}: ${f.tallas[k]}`).join(' · ');
      if (sondeo.lista.length) r.append(ui.tarjeta(T('Sondeig: interés per peça', 'Sondeo: interés por prenda'),
        nota(`${sondeo.familias} ${sondeo.familias === 1 ? T('família ha contestat', 'familia ha contestado') : T('famílies han contestat', 'familias han contestado')}`),
        nota(T('Descarrega la llista abans de tancar: qui no pague deixa de comptar.', 'Descarga la lista antes de cerrar: quien no pague deja de contar.')),
        ...sondeo.lista.map((f) => h('div', {}, cab(bi(f.producto, 'nombre'), h('strong', {}, `${f.familias} ${T('fam.', 'fam.')} · ${f.unidades} ${T('uts.', 'uds.')}`)), tallasDe(f) && h('p', { class: 'nota' }, tallasDe(f)))),
        acciones(btnCsv('Sondeo ropa', ['Prenda', 'Familias', 'Unidades', 'Tallas'], () => sondeo.lista.map((f) => [f.producto.nombre_es, f.familias, f.unidades, tallasDe(f)])),
          total.size > 0 && PERMISO.dinero() && btn(T('Tancar i confirmar la comanda', 'Cerrar y confirmar el pedido'), abrirCobro, 'paypal', 'pagos'))));
      // Lo pagado es lo que se encarga al proveedor (etapa 1 post-pago).
      const pagadosLista = ped.filter((x) => x.estado === 'PAGADO');
      const pagados = new Map();
      for (const p of pagadosLista) pagados.set(que(p), (pagados.get(que(p)) || 0) + num(p.cantidad));
      const abrirEncargar = () => {
        const prodsConPag = [...new Set(pagadosLista.map((x) => texto(x.productoId)))].map((id) => pr.get(id)).filter(Boolean);
        const f = formulario([
          { n: 'productoId', t: 'select', et: ['Producte', 'Producto'], op: [['', T('Tots els productes pagats', 'Todos los productos pagados')]].concat(prodsConPag.map((x) => [texto(x.id), bi(x, 'nombre')])) },
          { n: 'enviarCorreo', t: 'sino', def: 'NO', et: ['Avisar per correu a les famílies', 'Avisar por correo a las familias'], ay: ['Opcional: confirma que la comanda ja s’ha encarregat al proveïdor.', 'Opcional: confirma que el pedido ya se ha encargado al proveedor.'] },
        ], {}, T('Confirmar comanda al proveïdor', 'Confirmar pedido al proveedor'), async (v) => {
          const res = await AFA.api('junta.tienda.encargar', { productoId: v.productoId || '', enviarCorreo: v.enviarCorreo === 'SI' });
          dlg.close();
          avisar(`${res.pedidos} ${T('comandes confirmades', 'pedidos confirmados')}${v.enviarCorreo === 'SI' ? ` · ${res.enviados} ${T('correus enviats', 'correos enviados')}` : ''}`);
          recargar();
        });
        const dlg = ui.dialogo(T('Confirmar comanda al proveïdor', 'Confirmar pedido al proveedor'), [
          nota(T('Marca les comandes pagades com a confirmades i encarregades al proveïdor.', 'Marca los pedidos pagados como confirmados y encargados al proveedor.')),
          f.nodo,
        ]);
      };
      if (pagados.size) r.append(ui.tarjeta(T('Pagat: per a encarregar al proveïdor', 'Pagado: para encargar al proveedor'), ...[...pagados].sort().map(([nombre, n]) => cab(nombre, h('strong', {}, String(n)))), acciones(PERMISO.familias() && btn(T('Confirmar comanda al proveïdor', 'Confirmar pedido al proveedor'), abrirEncargar, 'primario', 'ok'), btnCsv('Encargo proveedor', ['Producto y talla', 'Unidades'], () => [...pagados].sort()))));
      // Confirmado al proveedor: al llegar al local del AFA se avisa a las familias (etapa 2 post-pago).
      const encargadosLista = ped.filter((x) => x.estado === 'ENCARGADO');
      const encargados = new Map();
      for (const p of encargadosLista) encargados.set(que(p), (encargados.get(que(p)) || 0) + num(p.cantidad));
      const abrirListo = () => {
        const prodsConEnc = [...new Set(encargadosLista.map((x) => texto(x.productoId)))].map((id) => pr.get(id)).filter(Boolean);
        const f = formulario([
          { n: 'productoId', t: 'select', et: ['Producte', 'Producto'], op: [['', T('Tots els productes confirmats', 'Todos los productos confirmados')]].concat(prodsConEnc.map((x) => [texto(x.id), bi(x, 'nombre')])) },
          { n: 'horario', t: 'textarea', et: ['Horari o indicacions de recollida (opcional)', 'Horario o indicaciones de recogida (opcional)'], ay: ['Exemple: Dimarts i dijous de 16:30 a 17:30 al local de l’AFA.', 'Ejemplo: Martes y jueves de 16:30 a 17:30 en el local del AFA.'] },
        ], {}, T('Avisar: llest per a recollir', 'Avisar: listo para recoger'), async (v) => {
          const res = await AFA.api('junta.tienda.listo', { productoId: v.productoId || '', horario: v.horario || '', enviarCorreo: true });
          dlg.close();
          avisar(`${res.pedidos} ${T('comandes llestes', 'pedidos listos')} · ${res.enviados} ${T('correus enviats', 'correos enviados')}${res.pendientes ? ` (${res.pendientes} ${T('en cua', 'en cola')})` : ''}`);
          recargar();
        });
        const dlg = ui.dialogo(T('Llest per a recollir al local de l’AFA', 'Listo para recoger en el local del AFA'), [
          nota(T('Cada família rebrà un correu avisant que la seua comanda ja està llesta per a recollir en el local de l’AFA.', 'Cada familia recibirá un correo avisando de que su pedido ya está listo para recoger en el local del AFA.')),
          f.nodo,
        ]);
      };
      if (encargados.size) r.append(ui.tarjeta(T('Confirmat al proveïdor (en espera)', 'Confirmado al proveedor (en espera)'), ...[...encargados].sort().map(([nombre, n]) => cab(nombre, h('strong', {}, String(n)))), acciones(PERMISO.familias() && btn(T('Avisar: llest per a recollir al local de l’AFA', 'Avisar: listo para recoger en el local del AFA'), abrirListo, 'verde', 'correo'))));
      // Listos para recoger en el local del AFA.
      const listosLista = ped.filter((x) => x.estado === 'LISTO');
      const listos = new Map();
      for (const p of listosLista) listos.set(que(p), (listos.get(que(p)) || 0) + num(p.cantidad));
      if (listos.size) r.append(ui.tarjeta(T('Llestos per a recollir al local de l’AFA', 'Listos para recoger en el local del AFA'), ...[...listos].sort().map(([nombre, n]) => cab(nombre, h('strong', {}, String(n))))));
      const ag = h('div', {});
      r.append(ag);
      AFA.api('junta.agendas', {}).then((a) => ag.append(ui.tarjeta(T('Agendes a imprimir', 'Agendas a imprimir'), cab(T('Curs que ve', 'Curso que viene'), h('strong', {}, String(a.cursoQueViene))), cab(T('Aquest curs', 'Este curso'), h('strong', {}, String(a.esteCurso))), nota(T('Una per cada fill o filla de Primària de les famílies sòcies.', 'Una por cada hijo o hija de Primaria de las familias socias.'))))).catch(() => {});
      r.append(ui.tarjeta(null, l.nodo, acciones(btnCsv('Pedidos', ['Fecha', 'Familia', 'Producto', 'Talla', 'Cantidad', 'Importe', 'Estado'], () => l.visibles().map((p) => [dia(p.fecha), famDe(fam(p), p), (pr.get(texto(p.productoId)) || {}).nombre_es, texto(p.talla), num(p.cantidad), num(p.importe), p.estado])))));
    }) },
    { id: 'productos', et: ['Productes', 'Productos'], pinta: cargarRopa });

  // Venta en mano: quien vende apunta los números, cómo se ha cobrado y, si quiere, la foto del ticket.
  const METODOS_LOTERIA = () => [['EFECTIVO', T('Efectiu', 'Efectivo')], ['DATAFONO', T('Datàfon', 'Datáfono')], ['PAYPAL', 'PayPal'], ['TRANSFERENCIA', T('Transferència', 'Transferencia')]];
  const ventaEnMano = (z) => montar(z, () => Promise.all([listar('sorteos'), listar('ventas_loteria')]), (r, [sor, ventas], recargar) => {
    const so = indice(sor);
    const campos = [{ n: 'sorteoId', t: 'select', req: true, et: ['Sorteig', 'Sorteo'], op: sor.filter((x) => esSi(x.abierto)).map((x) => [texto(x.id), bi(x, 'nombre')]) },
      { n: 'cantidad', t: 'number', min: 1, req: true, def: 1, et: ['Quantes paperetes', 'Cuántas papeletas'] }, { n: 'desde', t: 'number', min: 0, req: true, et: ['Des de la núm.', 'Desde la n.º'] },
      { n: 'metodo', t: 'select', req: true, et: ['Com han pagat', 'Cómo han pagado'], op: METODOS_LOTERIA() }, { n: 'comprador', et: ['Nom de qui compra', 'Nombre de quien compra'], max: 80, ay: ['Per a avisar si toca.', 'Para avisar si toca.'] },
      { n: 'contacto', et: ['Telèfon o correu', 'Teléfono o correo'], max: 80 }, { n: 'ticket', t: 'adjunto', privado: true, et: ['Foto del tiquet (opcional)', 'Foto del ticket (opcional)'] }];
    const f = formulario(campos, {}, T('Apuntar la venda', 'Apuntar la venta'), async (v) => {
      const n = f.nodos.ticket;
      if (n.leyendo) await n.leyendo.catch(() => {});
      if (n.pendiente) { const x = await AFA.api('junta.adjunto.subir', Object.assign({ privado: true }, n.pendiente)); v.ticket = n.input.value = x.adjunto; n.pendiente = null; }
      const x = await AFA.api('junta.loteria.venta', v);
      avisar(`${T('Apuntat', 'Apuntado')}: ${x.desde}-${x.hasta} · ${euros(x.importe)}`); recargar();
    });
    r.append(ui.tarjeta(T('He venut paperetes', 'He vendido papeletas'), f.nodo));
    const idTicket = (v) => { const m = /^(?:img|pdf):([A-Za-z0-9_-]{5,100})$/.exec(texto(v)); return m ? m[1] : ''; };
    const l = listado({
      filas: ventas.slice().sort(porFecha), busca: (v) => [v.comprador, v.contacto, v.vendedor, String(v.desde)], vacio: T('Encara no hi ha vendes en mà.', 'Todavía no hay ventas en mano.'),
      pie: (vis) => { const ok = vis.filter((v) => v.estado === 'VALIDA'); return nota(`${ok.reduce((n, v) => n + num(v.cantidad), 0)} ${T('paperetes', 'papeletas')} · ${euros(ok.reduce((n, v) => n + num(v.importe), 0))}`); },
      item: (v) => itemDe(cab(`${v.desde}-${v.hasta} · ${v.cantidad}`, h('strong', {}, euros(v.importe))), sub(bi(so.get(texto(v.sorteoId)), 'nombre'), etq(v.metodo), v.comprador, v.contacto), sub(fecha(v.fecha), v.vendedor),
        acciones(insignia(v.estado), idTicket(v.ticket) && h('a', { class: 'btn btn-secundario', href: 'https://drive.google.com/file/d/' + idTicket(v.ticket) + '/view', target: '_blank', rel: 'noopener noreferrer' }, T('Vore el tiquet', 'Ver el ticket')),
          v.estado === 'VALIDA' && (PERMISO.familias() || v.vendedor) && btn(T('Anul·lar', 'Anular'), () => confirmar(T('Anul·lar la venda', 'Anular la venta'), `${v.desde}-${v.hasta} · ${euros(v.importe)}`, T('Anul·lar', 'Anular'), async () => { await AFA.api('junta.loteria.venta.anular', { id: v.id }); recargar(); }, 'peligro'), 'secundario'))),
    });
    r.append(ui.tarjeta(T('Vendes en mà', 'Ventas en mano'), l.nodo));
  });
  // Trazabilidad: quién tiene cada número y, tras el sorteo, cuánto le toca.
  const titulares = (z) => montar(z, () => listar('sorteos'), (r, sor) => {
    const zona = h('div', {});
    const sel = ui.campo({ etiqueta: T('Sorteig', 'Sorteo'), nombre: 'sorteo', tipo: 'select', opciones: sor.map((x) => [texto(x.id), bi(x, 'nombre')]) });
    const pinta = async () => {
      if (!sel.input.value) return;
      const d = await AFA.api('junta.loteria.titulares', { sorteoId: sel.input.value });
      const premiado = num(d.sorteo.premio_papeleta) > 0;
      zona.replaceChildren(
        nota(`${d.total.cantidad} ${T('paperetes cobrades', 'papeletas cobradas')} · ${euros(d.total.recaudado)}${premiado ? ` · ${T('premis', 'premios')} ${euros(d.total.premio)}` : ''}${d.total.sinPagar ? ` · ${d.total.sinPagar} ${T('reservades sense pagar', 'reservadas sin pagar')}` : ''}`),
        acciones(btnCsv('Titulares loteria', ['Números', 'Cantidad', 'Titular', 'Contacto', 'Canal', 'Premio'], () => d.titulares.map((t) => [t.numeros, t.cantidad, t.nombre, t.contacto, t.canal === 'APP' ? 'App' : 'En mano', t.premio])),
          premiado && PERMISO.familias() && btn(T('Avisar per correu als premiats de l’app', 'Avisar por correo a los premiados de la app'), () => confirmar(T('Avisar', 'Avisar'), T('S’envia un correu a cada família amb els seus números i l’import.', 'Se envía un correo a cada familia con sus números y el importe.'), T('Enviar', 'Enviar'), async () => { const x = await AFA.api('junta.loteria.avisar', { sorteoId: sel.input.value }); avisar(`${x.correos} ${T('correus', 'correos')}`); }), 'primario')),
        ...d.titulares.map((t) => itemDe(cab(`${t.numeros || t.cantidad} · ${t.nombre || T('Sense nom', 'Sin nombre')}`, premiado ? h('strong', {}, euros(t.premio)) : h('span', {}, String(t.cantidad))), sub(t.canal === 'APP' ? 'App' : T('En mà', 'En mano'), t.contacto, t.recoger ? T('Vol recollir-les', 'Quiere recogerlas') : t.canal === 'APP' ? T('En custòdia de l’AFA o ja entregades', 'En custodia del AFA o ya entregadas') : ''), t.recoger ? acciones(btn(T('Marcar com a recollides', 'Marcar como recogidas'), async () => { await AFA.api('junta.loteria.entregada', { sorteoId: sel.input.value, familiaId: t.familiaId }); await pinta(); })) : null)));
    };
    sel.input.addEventListener('change', () => pinta().catch((e) => avisar(e.message, 'error')));
    r.append(ui.tarjeta(null, sel, zona));
    pinta().catch((e) => avisar(e.message, 'error'));
  });
  pantalla('junta-loteria', 'todos', { titulo: { va: 'Gestió de loteria', es: 'Gestión de lotería' }, corto: { va: 'Loteria', es: 'Lotería' }, icono: 'loteria', menu: true, orden: 4, render(cont, params) { cont.append(pestanas([
    { id: 'vender', et: ['Vendre en mà', 'Vender en mano'], pinta: ventaEnMano },
    { id: 'titulares', et: ['Titulars i premis', 'Titulares y premios'], pinta: titulares },
    { id: 'papeletas', et: ['Paperetes', 'Papeletas'], pinta: (z) => montar(z, () => Promise.all([listar('papeletas'), listar('sorteos'), listarO('familias')]), (r, [pap, sor, fams], recargar) => {
      const so = indice(sor), fa = indice(fams);
      const fam = (p) => fa.get(texto(p.familiaId));
      const cual = (p) => `${[texto(p.numero), texto(p.codigo)].filter(Boolean).join(' · ')}\n${famDe(fam(p), p)}`;
      const juntas = (p) => (num(p.juntas) > 1 ? `\n\n${T('Va en un mateix pagament amb altres paperetes. En total:', 'Va en un mismo pago con otras papeletas. En total:')} ${num(p.juntas)}.` : '');
      const cobrar = (p) => {
        const f = formulario([{ n: 'metodo', t: 'select', et: ['Com ha pagat', 'Cómo ha pagado'], op: ops('EFECTIVO', 'DATAFONO', 'TRANSFERENCIA') }], {}, `${T('Ja està cobrat', 'Ya está cobrado')}: ${euros(p.porCobrar)}`, async (v) => {
          await AFA.api('junta.pago.registrar', { familiaId: p.familiaId, tipo: 'LOTERIA', refId: p.id, importe: num(p.porCobrar), metodo: v.metodo });
          dlg.close(); avisar(T('Cobrament registrat.', 'Cobro registrado.')); recargar();
        });
        const dlg = ui.dialogo(T('Cobrar la reserva', 'Cobrar la reserva'), [parrafo(cual(p) + juntas(p)), f.nodo]);
      };
      const anular = (p) => confirmar(T('Anul·lar la reserva', 'Anular la reserva'), `${cual(p)}\n\n${T('La papereta torna a estar disponible.', 'La papeleta vuelve a estar disponible.')}${texto(p.pagoId) ? ' ' + T('El seu pagament pendent s’anul·la; les altres paperetes seguixen reservades, sense pagar.', 'Su pago pendiente se anula; las otras papeletas siguen reservadas, sin pagar.') : ''}`, T('Anul·lar', 'Anular'), async () => { await AFA.api('junta.papeleta.anular', { id: p.id }); avisar(T('Reserva anul·lada.', 'Reserva anulada.')); recargar(); }, 'coral');
      const l = listado({
        filas: pap.slice().sort(porFecha), filtros: [{ n: 'sor', et: ['Sorteig', 'Sorteo'], op: sor.map((x) => [texto(x.id), bi(x, 'nombre')]) }, { n: 'estado', et: ['Estat', 'Estado'], op: opsDe(pap, 'estado') }],
        busca: (p) => [famDe(fam(p), p), p.codigo, p.numero, texto(p.participacion)], pasa: (p, e) => (!e.sor || texto(p.sorteoId) === e.sor) && (!e.estado || p.estado === e.estado), vacio: T('Encara no hi ha paperetes.', 'Todavía no hay papeletas.'),
        item: (p) => itemDe(cab([texto(p.participacion) && `${T('Núm.', 'N.º')} ${texto(p.participacion)}`, texto(p.numero), texto(p.codigo)].filter(Boolean).join(' · '), insignia(p.estado)), sub(bi(so.get(texto(p.sorteoId)), 'nombre'), famDe(fam(p), p), fecha(p.fecha)), p.estado === 'RESERVADA' && PERMISO.dinero() && acciones(btn(T('Cobrar', 'Cobrar'), () => { cobrar(p); }, 'verde', 'pagos'), btn(T('Anul·lar', 'Anular'), () => anular(p), 'secundario', 'papelera'))),
      });
      r.append(ui.tarjeta(null, l.nodo, acciones(btnCsv('Papeletas', ['Fecha', 'Sorteo', 'Participación', 'Número', 'Código', 'Familia', 'Estado'], () => l.visibles().map((p) => [dia(p.fecha), (so.get(texto(p.sorteoId)) || {}).nombre_es, texto(p.participacion), texto(p.numero), texto(p.codigo), famDe(fam(p), p), p.estado])))));
    }) },
    { id: 'sorteos', et: ['Sortejos', 'Sorteos'], pinta: (z) => gestor(z, 'sorteos') }], params.pestana)); } });

  // ---------- Difusión ----------
  function rutaItem(f, tipo) {
    if (tipo === 'aviso') return `#/canal?id=${encodeURIComponent(texto(f.id))}`;
    if (tipo === 'evento') return esSi(f.inscripcion) ? `#/inscripciones-eventos?id=${encodeURIComponent(texto(f.id))}` : `#/agenda?mes=${dia(f.fecha).slice(0, 7)}`;
    if (tipo === 'sorteo') return '#/loteria';
    if (tipo === 'encuesta') return '#/encuestas';
    return '';
  }
  function textoItem(f, tipo, va) {
    const l = va ? 'va' : 'es';
    const otro = va ? 'es' : 'va';
    const campoBi = (k) => texto(f[`${k}_${l}`] || f[`${k}_${otro}`] || f[k]);
    if (tipo === 'aviso') return [`*${campoBi('titulo')}*`, campoBi('texto')].filter(Boolean).join('\n');
    if (tipo === 'evento') {
      const d = dia(f.fecha).split('-').reverse().join('/') + (texto(f.hora) ? ` · ${f.hora}` : '');
      return [`*${campoBi('titulo')}*`, d, texto(f.lugar), campoBi('texto'), esSi(f.inscripcion) ? (va ? 'Cal apuntar-se en l’app.' : 'Hay que apuntarse en la app.') : ''].filter(Boolean).join('\n');
    }
    if (tipo === 'sorteo') {
      const d = dia(f.fecha).split('-').reverse().join('/');
      const don = num(f.donativo) ? (va ? ` (donatiu ${euros(f.donativo)})` : ` (donativo ${euros(f.donativo)})`) : '';
      return [`*${campoBi('nombre')}*`, `Número: ${texto(f.numero)} · ${va ? 'Sorteig' : 'Sorteo'}: ${d}`, `${va ? 'Papereta' : 'Papeleta'}: ${euros(f.precio_papeleta)}${don}`, va ? 'Reserva en l’app.' : 'Reserva en la app.'].join('\n');
    }
    if (tipo === 'encuesta') return `*${campoBi('pregunta')}*\n${va ? 'Dona la teua opinió en l’app.' : 'Da tu opinión en la app.'}`;
    return '';
  }
  function difundirDirecto(titulo, vaText, esText, ruta, soloSocios) {
    const url = AFA.enlaceApp(ruta);
    const pie = `${url ? '\n\n' + url : ''}\n\nAFA CEIP Mediterráneo · Famílies que fan escola`;
    const tVa = vaText + pie;
    const tEs = esText + pie;
    const ambos = vaText === esText ? tVa : `${vaText}\n\n—\n\n${esText}${pie}`;
    ui.compartir(titulo, ambos, { textos: { ambos, es: tEs, va: tVa }, soloSocios });
  }
  function insertarRuta(t, urlProfunda, baseUrl) {
    if (!t || !urlProfunda || t.includes(urlProfunda)) return t;
    const base = AFA.enlaceSeguro(baseUrl) || AFA.urlApp;
    if (base && t.includes('\n\n' + base + '\n\n')) return t.replace('\n\n' + base + '\n\n', '\n\n' + urlProfunda + '\n\n');
    return t + '\n\n' + urlProfunda;
  }
  const RUTAS_DIFUSION = [
    ['', ['Portada de l’app', 'Portada de la app']],
    ['#/pagos', ['Quota i pagaments', 'Cuota y pagos']],
    ['#/agenda', ['Agenda', 'Agenda']],
    ['#/clima', ['Campanya de climatització', 'Campaña de climatización']],
    ['#/comedor', ['Menjador', 'Comedor']],
    ['#/extraescolares', ['Extraescolars', 'Extraescolares']],
    ['#/voluntariado', ['Voluntariat', 'Voluntariado']],
    ['#/escritos', ['Escrits i reclamacions', 'Escritos y reclamaciones']],
    ['#/tienda', ['Botiga', 'Tienda']],
    ['#/loteria', ['Loteria', 'Lotería']],
  ];
  function difusion(d, canalUrl) {
    const baseTxt = texto(d.texto);
    let tVa = texto(d.texto_va);
    let tEs = texto(d.texto_es);
    if ((!tVa || !tEs) && baseTxt.includes('\n\n—\n\n')) {
      const m = /^([\s\S]*?)\n\n—\n\n([\s\S]*?)(\n\n[\s\S]*AFA CEIP Mediterráneo[\s\S]*)?$/.exec(baseTxt);
      if (m) { tVa = m[1] + (m[3] || ''); tEs = m[2] + (m[3] || ''); }
    }
    const area = h('textarea', { class: 'adm-area', rows: 8, 'aria-label': T('Text', 'Texto'), value: d.soloSocios ? texto(d.textoBreve) : baseTxt });
    const u = d.soloSocios ? '' : AFA.enlaceSeguro(d.enlaceWhatsapp);
    const waInicial = u && new URL(u).hostname === 'wa.me' ? u : AFA.enlaceWhatsapp(area.value);
    const btnWa = ui.enlace(T('Enviar per WhatsApp', 'Enviar por WhatsApp'), waInicial, 'whatsapp', 'whatsapp');
    const syncWa = () => { if (btnWa) btnWa.setAttribute('href', AFA.enlaceWhatsapp(area.value)); };
    area.addEventListener('input', syncWa);
    const botonesId = [];
    const selIdioma = tVa && tEs && tVa !== tEs ? h('div', { class: 'pestanas', role: 'group', 'aria-label': 'Idioma' }, [['ambos', 'VA + ES'], ['es', 'Castellano'], ['va', 'Valencià']].map((l, i) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(i === 0), onclick: () => {
        botonesId.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        area.value = l[0] === 'ambos' ? baseTxt : l[0] === 'va' ? tVa : tEs;
        syncWa();
      } }, l[1]);
      botonesId.push(b);
      return b;
    })) : null;
    const canal = AFA.enlaceSeguro(canalUrl || AFA.canalWhatsapp);
    const n = num(Array.isArray(d.pendientes) ? d.pendientes.length : d.pendientes), env = num(Array.isArray(d.enviados) ? d.enviados.length : d.enviados);
    const completo = d.soloSocios ? h('div', {}, nota(T('Contingut només per a sòcies: es proposa el títol i l’enllaç. En un grup o canal el text el vorà qualsevol que estiga dins.', 'Contenido solo para socias: se propone el título y el enlace. En un grupo o canal el texto lo verá cualquiera que esté dentro.')),
      btn(T('Posar el text complet', 'Poner el texto completo'), () => { area.value = baseTxt; syncWa(); completo.hidden = true; if (selIdioma) selIdioma.hidden = false; }, 'secundario')) : null;
    if (completo && selIdioma) selIdioma.hidden = true;
    return ui.tarjeta(T('Llest per a compartir', 'Listo para compartir'), completo, selIdioma, area,
      env || n ? h('p', {}, `${T('Correus enviats', 'Correos enviados')}: ${env}${n ? `. ${n} ${T('eixiran sols els pròxims dies, perquè Google limita els correus diaris.', 'saldrán solos los próximos días, porque Google limita los correos diarios.')}${n && d.ultimo ? ` ${T('L’últim, el', 'El último, el')} ${fecha(d.ultimo)}. ${T('Envia-la també per WhatsApp.', 'Envíala también por WhatsApp.')}` : ''}` : ''}`) : null,
      acciones(btnWa,
        AFA.botonCanal(() => area.value, canal),
        navigator.share && btn(T('Altres aplicacions', 'Otras aplicaciones'), () => navigator.share({ title: 'AFA CEIP Mediterráneo', text: area.value }).catch((e) => { if (e.name !== 'AbortError') throw e; }), 'secundario', 'compartir'),
        btn(T('Copiar el text', 'Copiar el texto'), () => ui.copiar(area.value), 'secundario', 'copiar')));
  }

  pantalla('junta-difusion', 'familias', {
    titulo: { va: 'Difondre per WhatsApp i correu', es: 'Difundir por WhatsApp y correo' }, icono: 'whatsapp', menu: false,
    render: (cont, params) => montar(cont, async () => {
      const [avisos, eventos, sorteos, encuestas, info] = await Promise.all([listar('avisos'), listarO('eventos'), listarO('sorteos'), listarO('encuestas'), AFA.api('info.publica', {})]);
      return {
        avisos: avisos.sort(porFecha),
        eventos: eventos.filter((e) => dia(e.fecha) >= AFA.hoy()).sort((a, b) => dia(a.fecha).localeCompare(dia(b.fecha))),
        sorteos: sorteos.filter((s) => esSi(s.abierto)).sort(porFecha),
        encuestas: encuestas.filter((e) => esSi(e.abierta)),
        cfg: info.config || {},
      };
    }, (r, d) => {
      const res = h('div', {});
      const opciones = [['', T('Un text nou', 'Un texto nuevo')],
        ...d.avisos.map((a) => [`aviso:${texto(a.id)}`, `${T('Avís', 'Aviso')} · ${bi(a, 'titulo')} (${fecha(a.fecha)})`]),
        ...d.eventos.map((e) => [`evento:${texto(e.id)}`, `${T('Esdeveniment', 'Evento')} · ${bi(e, 'titulo')} (${fecha(e.fecha)})`]),
        ...d.sorteos.map((s) => [`sorteo:${texto(s.id)}`, `${T('Loteria', 'Lotería')} · ${bi(s, 'nombre')} (${texto(s.numero)})`]),
        ...d.encuestas.map((en) => [`encuesta:${texto(en.id)}`, `${T('Enquesta', 'Encuesta')} · ${bi(en, 'pregunta')}`]),
      ];
      const defDestino = params.avisoId ? `aviso:${params.avisoId}` : params.tipo && params.id ? `${params.tipo}:${params.id}` : '';
      const buscaItem = (val) => {
        const [tipo, id] = texto(val).split(':');
        if (!id) return null;
        const map = { aviso: d.avisos, evento: d.eventos, sorteo: d.sorteos, encuesta: d.encuestas };
        const fila = (map[tipo] || []).find((x) => texto(x.id) === id);
        return fila ? { tipo, id, fila } : null;
      };
      const canal = AFA.enlaceSeguro(d.cfg.whatsapp_canal);
      const f = formulario([
        { n: 'destino', t: 'select', et: ['Què vols difondre?', '¿Qué quieres difundir?'], op: opciones },
        { n: 'ruta', t: 'select', et: ['Enllaç de l’app a incloure', 'Enlace de la app a incluir'], op: RUTAS_DIFUSION.map((x) => [x[0], T(x[1][0], x[1][1])]) },
        { n: 'texto', t: 'textarea', et: ['Text', 'Texto'], max: 4000 },
        { n: 'enviarCorreo', t: 'sino', et: ['Enviar també per correu', 'Enviar también por correo'], ay: ['Només a qui va dir que volia rebre correus.', 'Solo a quien dijo que quería recibir correos.'] },
        { n: 'asunto', et: ['Assumpte del correu', 'Asunto del correo'], max: 140 },
        { n: 'soloSocios', t: 'sino', et: ['Només a famílies sòcies', 'Solo a familias socias'] },
      ], { destino: defDestino, ruta: params.ruta || '' }, T('Continuar', 'Continuar'), async (v) => {
        const sel = buscaItem(v.destino);
        if (!sel && !v.texto) falla('Escriu el text o tria un contingut.', 'Escribe el texto o elige un contenido.');
        const correo = v.enviarCorreo === 'SI';
        if (correo && !v.asunto) falla('Falta l’assumpte del correu.', 'Falta el asunto del correo.');
        let datos;
        let rutaFinal = v.ruta || '';
        if (sel && sel.tipo === 'aviso') {
          rutaFinal = rutaItem(sel.fila, 'aviso');
          datos = { avisoId: sel.id, asunto: v.asunto, enviarCorreo: correo, soloSocios: v.soloSocios === 'SI' };
        } else if (sel) {
          rutaFinal = rutaItem(sel.fila, sel.tipo);
          const idCampo = `${sel.tipo}Id`;
          const textoFallback = `${textoItem(sel.fila, sel.tipo, true)}\n\n—\n\n${textoItem(sel.fila, sel.tipo, false)}`;
          datos = { [idCampo]: sel.id, texto: textoFallback, asunto: v.asunto, enviarCorreo: correo, soloSocios: v.soloSocios === 'SI' };
        } else {
          datos = { texto: v.texto, ruta: rutaFinal, asunto: v.asunto, enviarCorreo: correo, soloSocios: v.soloSocios === 'SI' };
        }
        const haz = async () => {
          const x = await AFA.api('junta.difundir', datos);
          const urlProfunda = rutaFinal ? AFA.enlaceApp(rutaFinal, d.cfg.url_app) : '';
          if (urlProfunda && x && x.texto && !x.texto.includes(urlProfunda) && (!x.ruta || !d.cfg.url_app)) {
            x.texto = insertarRuta(x.texto, urlProfunda, d.cfg.url_app);
            if (x.textoBreve) x.textoBreve = insertarRuta(x.textoBreve, urlProfunda, d.cfg.url_app);
            if (x.texto_va) x.texto_va = insertarRuta(x.texto_va, urlProfunda, d.cfg.url_app);
            if (x.texto_es) x.texto_es = insertarRuta(x.texto_es, urlProfunda, d.cfg.url_app);
            x.enlaceWhatsapp = AFA.enlaceWhatsapp(x.texto);
          }
          f.campos.enviarCorreo.checked = false; ver(); res.replaceChildren(difusion(x, canal)); res.scrollIntoView({ block: 'start' });
        };
        if (correo) await confirmar(T('Enviar correu', 'Enviar correo'), `${v.asunto}\n\n${datos.soloSocios ? T('A les famílies sòcies que volen rebre correus.', 'A las familias socias que quieren recibir correos.') : T('A totes les famílies que volen rebre correus.', 'A todas las familias que quieren recibir correos.')} ${T('No es pot desfer.', 'No se puede deshacer.')}`, T('Enviar', 'Enviar'), haz);
        else await haz();
      });
      const c = f.campos;
      const ver = () => {
        const esLibre = !buscaItem(c.destino.value);
        f.nodos.texto.hidden = f.nodos.ruta.hidden = !esLibre;
        f.nodos.asunto.hidden = f.nodos.soloSocios.hidden = !c.enviarCorreo.checked;
      };
      const elige = () => {
        const sel = buscaItem(c.destino.value);
        if (sel) {
          c.asunto.value = sel.tipo === 'encuesta' ? bi(sel.fila, 'pregunta') : bi(sel.fila, sel.tipo === 'sorteo' ? 'nombre' : 'titulo');
          c.soloSocios.checked = sel.tipo === 'encuesta' || (sel.tipo === 'aviso' && sel.fila.audiencia === 'SOCIOS');
        }
        ver();
      };
      c.destino.addEventListener('change', elige); c.enviarCorreo.addEventListener('change', ver); elige();
      r.append(ui.tarjeta(null, f.nodo), res, ui.tarjeta(AFA.esGrupo(canal) ? T('Grup de WhatsApp', 'Grupo de WhatsApp') : T('Canal de WhatsApp', 'Canal de WhatsApp'), h('p', {}, canal ? AFA.esGrupo(canal) ? T('Ensenya este codi només a famílies: qui l’escaneja entra al grup.', 'Enseña este código solo a familias: quien lo escanea entra en el grupo.') : T('Ensenya este codi perquè les famílies seguisquen el canal.', 'Enseña este código para que las familias sigan el canal.') : T('Encara no hi ha enllaç del canal. Es posa en Configuració.', 'Todavía no hay enlace del canal. Se pone en Configuración.')), canal && ui.qr(canal, 180), canal && acciones(ui.enlace(AFA.esGrupo(canal) ? T('Obrir el grup', 'Abrir el grupo') : T('Obrir el canal', 'Abrir el canal'), canal, 'whatsapp', 'whatsapp'))));
    }),
  });

  // ---------- Asambleas ----------
  const CAMPOS_ASAMBLEA = [
    { n: 'tipo', t: 'select', et: ['Tipus', 'Tipo'], op: () => ops('ORDINARIA', 'EXTRAORDINARIA') }, ...DOS('titulo', 'Títol', 'Título', { req: true, max: 140 }), { n: 'fecha', t: 'date', req: true, et: ['Data', 'Fecha'] },
    { n: 'hora', t: 'time', req: true, et: ['Primera convocatòria', 'Primera convocatoria'] }, { n: 'segunda_hora', t: 'time', et: ['Segona convocatòria', 'Segunda convocatoria'] }, { n: 'lugar', req: true, et: ['Lloc', 'Lugar'], max: 140 },
    ...DOS('orden_del_dia', 'Orde del dia', 'Orden del día', { t: 'textarea', req: true }), { n: 'documentos', t: 'url', et: ['Enllaç a la documentació', 'Enlace a la documentación'] },
  ];
  const CAMPOS_PUNTO = [
    ...DOS('titulo', 'Què es vota', 'Qué se vota', { req: true, max: 240 }), { n: 'mayoria', t: 'select', et: ['Majoria necessària', 'Mayoría necesaria'], op: () => ops('SIMPLE', 'DOS_TERCIOS'), ay: ['2/3 per a canviar Estatuts, dissoldre l’AFA o immobles (art. 20 dels Estatuts).', '2/3 para cambiar Estatutos, disolver el AFA o inmuebles (art. 20 de los Estatutos).'] },
    { n: 'opciones', t: 'textarea', et: ['Opcions o candidatures, una per línia (opcional)', 'Opciones o candidaturas, una por línea (opcional)'], ay: ['Buit: es vota a favor, en contra o abstenció. Amb opcions, cada persona en tria una i guanya la més votada.', 'Vacío: se vota a favor, en contra o abstención. Con opciones, cada persona elige una y gana la más votada.'] },
    { n: 'secreto', t: 'sino', et: ['Vot secret (obligatori en eleccions a la Junta)', 'Voto secreto (obligatorio en elecciones a la Junta)'] }, { n: 'orden', t: 'number', min: 1, req: true, et: ['Número d’orde', 'Número de orden'] },
  ];

  pantalla('junta-asambleas', 'secretaria', {
    titulo: { va: 'Convocar assemblees', es: 'Convocar asambleas' }, corto: { va: 'Assemblees', es: 'Asambleas' }, icono: 'asambleas', menu: true, orden: 7,
    render: (cont) => montar(cont, () => Promise.all([listar('asambleas'), listar('puntos'), AFA.api('info.publica', {}).then((i) => i.config || {})]), (r, [asambleas, puntos, d], recargar) => {
      const seVota = d.votaciones === 'SI';
      const editarA = (a) => {
        const f = formulario(CAMPOS_ASAMBLEA, a, T('Guardar', 'Guardar'), async (v) => {
          if (v.segunda_hora && v.segunda_hora <= v.hora) falla('La segona convocatòria ha de ser posterior a la primera.', 'La segunda convocatoria debe ser posterior a la primera.');
          const cambia = a && a.estado === 'CONVOCADA' && ['fecha', 'hora', 'segunda_hora', 'lugar', 'tipo', 'orden_del_dia_va', 'orden_del_dia_es'].some((k) => v[k] !== undefined) && ['fecha', 'hora', 'segunda_hora', 'lugar', 'tipo', 'orden_del_dia_va', 'orden_del_dia_es'].filter((k) => v[k] !== undefined).some((k) => String(v[k]) !== String(a[k]));
          if (cambia && !await ui.confirmar(T('Assemblea ja convocada', 'Asamblea ya convocada'), T('Si canvies data, hora, lloc o orde del dia, has de tornar a convocar amb el termini.', 'Si cambias fecha, hora, lugar u orden del día, hay que volver a convocar con su plazo.'), T('Guardar', 'Guardar'), 'coral')) return;
          await AFA.api('junta.asamblea.guardar', { fila: Object.assign(v, a ? { id: a.id } : null), confirmar: Boolean(cambia) });
          dlg.close(); avisar(T('Guardat.', 'Guardado.')); recargar();
        });
        const dlg = ui.dialogo(a ? T('Editar assemblea', 'Editar asamblea') : T('Nova assemblea', 'Nueva asamblea'), [a && a.estado === 'CONVOCADA' && nota(T('Ja està convocada. Si canvies alguna cosa, torna a comunicar-ho a les famílies.', 'Ya está convocada. Si cambias algo, vuelve a comunicarlo a las familias.')), f.nodo]);
      };
      const editarP = (a, p, n) => {
        const f = formulario(CAMPOS_PUNTO, p ? Object.assign({}, p, { opciones: texto(p.opciones).split(';').join('\n') }) : { orden: n }, T('Guardar', 'Guardar'), async (v) => {
          const o = [...new Set(v.opciones.split(/[\n;]/).map((x) => x.trim()).filter(Boolean))];
          if (o.length === 1) falla('Calen almenys dos opcions, o cap.', 'Hacen falta al menos dos opciones, o ninguna.');
          if (o.length && v.mayoria === 'DOS_TERCIOS') falla('Amb opcions guanya la més votada: tria majoria simple.', 'Con opciones gana la más votada: elige mayoría simple.');
          v.opciones = o.join(';');
          const convocada = a.estado === 'CONVOCADA';
          if (convocada && !await ui.confirmar(T('Assemblea ja convocada', 'Asamblea ya convocada'), T('Canviar l’orde del dia pot exigir tornar a convocar.', 'Cambiar el orden del día puede exigir volver a convocar.'), T('Guardar', 'Guardar'), 'coral')) return;
          await AFA.api('junta.punto.guardar', { fila: Object.assign(v, { asambleaId: a.id }, p ? { id: p.id } : null), confirmar: convocada });
          dlg.close(); avisar(T('Guardat.', 'Guardado.')); recargar();
        });
        // Unas candidaturas se votan en secreto: se marca solo, y se puede quitar.
        f.campos.opciones.addEventListener('change', () => { if (f.campos.opciones.value.trim()) f.campos.secreto.checked = true; });
        const dlg = ui.dialogo(p ? T('Editar punt', 'Editar punto') : T('Nou punt per a votar', 'Nuevo punto para votar'), f.nodo);
      };
      const convocar = (a) => {
        const primera = a.estado === 'BORRADOR';
        const zona = h('div', {});
        const f = formulario([{ n: 'enviarCorreo', t: 'sino', et: ['Enviar també per correu', 'Enviar también por correo'] }], {}, primera ? T('Convocar', 'Convocar') : T('Tornar a difondre', 'Volver a difundir'), async (v) => {
          const datos = { id: a.id, enviarCorreo: v.enviarCorreo === 'SI' };
          const y = await AFA.api('junta.asamblea.convocar', Object.assign({ previo: true }, datos));
          const tarde = primera && !y.llega;
          await confirmar(primera ? T('Convocar assemblea', 'Convocar asamblea') : T('Tornar a difondre', 'Volver a difundir'), [
            `${y.personas} ${T('persones amb dret a vot.', 'personas con derecho a voto.')}${y.sinCuota ? ` ${y.sinCuota} ${T('famílies no han pagat este curs: no voten ni se les convoca.', 'familias no han pagado este curso: no votan ni se las convoca.')}` : ''}`,
            datos.enviarCorreo ? (y.dias ? `${T('Els correus tardaran', 'Los correos tardarán')} ${y.dias} ${y.dias === 1 ? T('dia', 'día') : T('dies', 'días')}: ${T('l’últim ix el', 'el último sale el')} ${fecha(y.ultimo)}. ${T('Google limita els correus diaris.', 'Google limita los correos diarios.')}` : T('Els correus ixen hui.', 'Los correos salen hoy.')) : T('No s’envia cap correu: hauràs de difondre el text tu.', 'No se envía ningún correo: tendrás que difundir el texto tú.'),
            !primera && !y.llega ? T('Si has canviat data, hora, lloc o orde del dia, és una convocatòria nova i ja no arriba amb el termini.', 'Si has cambiado fecha, hora, lugar u orden del día, es una convocatoria nueva y ya no llega con el plazo.') : '',
            tarde ? `${T('ATENCIÓ: no arriba a temps. Cal convocar amb', 'ATENCIÓN: no llega a tiempo. Hay que convocar con')} ${y.antelacion} ${T('dies d’antelació. Canvia la data de l’assemblea.', 'días de antelación. Cambia la fecha de la asamblea.')}` : '',
          ].filter(Boolean).join('\n\n'), tarde ? T('Convocar igualment', 'Convocar igualmente') : primera ? T('Convocar', 'Convocar') : T('Difondre', 'Difundir'), async () => {
            const x = await AFA.api('junta.asamblea.convocar', Object.assign(tarde ? { fueraDePlazo: true } : {}, datos));
            const urlAs = AFA.enlaceApp(`#/asambleas?id=${encodeURIComponent(texto(a.id))}`, d.url_app);
            if (urlAs && x && x.texto && !x.texto.includes(urlAs) && (!x.ruta || !d.url_app)) {
              x.texto = insertarRuta(x.texto, urlAs, d.url_app);
              if (x.textoBreve) x.textoBreve = insertarRuta(x.textoBreve, urlAs, d.url_app);
              if (x.texto_va) x.texto_va = insertarRuta(x.texto_va, urlAs, d.url_app);
              if (x.texto_es) x.texto_es = insertarRuta(x.texto_es, urlAs, d.url_app);
              x.enlaceWhatsapp = AFA.enlaceWhatsapp(x.texto);
            }
            zona.replaceChildren(difusion(x, d.whatsapp_canal)); recargar();
          }, tarde ? 'coral' : 'verde');
        });
        zona.append(h('p', { class: 'adm-texto' }, `${bi(a, 'titulo')}\n${fecha(a.fecha)} · ${texto(a.hora)} · ${texto(a.lugar)}`), primera && nota(T('En convocar-la, les famílies sòcies la voran en l’app. Abans de confirmar et direm si arriba a temps.', 'Al convocarla, las familias socias la verán en la app. Antes de confirmar te diremos si llega a tiempo.')) || '', f.nodo);
        ui.dialogo(T('Convocar assemblea', 'Convocar asamblea'), zona);
      };
      const votacion = (p, abrir) => confirmar(abrir ? T('Obrir votació', 'Abrir votación') : T('Tancar votació', 'Cerrar votación'), `${bi(p, 'titulo')}\n\n${abrir ? T('Les persones sòcies podran votar des d’ara.', 'Las personas socias podrán votar desde ahora.') : T('Ja no es podrà votar i es vorà el resultat.', 'Ya no se podrá votar y se verá el resultado.')}`, abrir ? T('Obrir', 'Abrir') : T('Tancar', 'Cerrar'), async () => { await AFA.api('junta.punto.estado', { id: p.id, estado: abrir ? 'ABIERTA' : 'CERRADA' }); recargar(); }, abrir ? 'verde' : 'coral');
      const sala = (a) => {
        const f = formulario([
          { n: 'presentes', t: 'number', min: 1, req: true, et: ['Persones presents', 'Personas presentes'], ay: ['Compta també qui participa per videoconferència.', 'Cuenta también a quien participa por videoconferencia.'] },
          { n: 'representados', t: 'number', min: 0, et: ['Persones representades', 'Personas representadas'], ay: ['Les que han autoritzat una altra persona, en paper o en l’app.', 'Las que han autorizado a otra persona, en papel o en la app.'] },
        ], a, T('Guardar', 'Guardar'), async (v) => { await AFA.api('junta.asamblea.sala', { id: a.id, presentes: v.presentes, representados: v.representados }); dlg.close(); avisar(T('Guardat.', 'Guardado.')); recargar(); });
        const dlg = ui.dialogo(T('Assistència en la sala', 'Asistencia en la sala'), [nota(T('Els dos terços es calculen sobre totes les persones presents o representades, voten o no.', 'Los dos tercios se calculan sobre todas las personas presentes o representadas, voten o no.')), f.nodo]);
      };
      const resultado = (p) => {
        const x = p.resultados;
        if (!x) return null;
        const fin = { APROBADO: x.orientativa ? T('Majoria a favor', 'Mayoría a favor') : T('Aprovat', 'Aprobado'), RECHAZADO: x.orientativa ? T('Sense majoria a favor', 'Sin mayoría a favor') : T('Rebutjat', 'Rechazado'), SIN_VOTOS: T('Sense vots', 'Sin votos'), EMPATE: `${T('Empat', 'Empate')}: ${x.ganadora}`, GANA: `${T('Més votada', 'Más votada')}: ${x.ganadora}`, FALTA_ASISTENCIA: T('Sense resultat: apunta l’assistència en la sala', 'Sin resultado: apunta la asistencia en la sala') }[x.resultado];
        const et = { SI: 'Sí', NO: 'No', ABSTENCION: T('Abstencions', 'Abstenciones') };
        return nota(`${fin}. ${Object.keys(x.conteo).map((o) => `${et[o] || o}: ${x.conteo[o]}`).join(' · ')}`);
      };
      const acta = async (a) => {
        const x = await AFA.api('junta.asamblea.acta', { id: a.id });
        const t = h('textarea', { class: 'adm-area', rows: 16, 'aria-label': 'Acta', value: texto(x.texto) });
        ui.dialogo(T('Esborrany de l’acta', 'Borrador del acta'), [nota(T('Revisa’l i completa’l abans de signar-lo. Els canvis d’ací no es guarden: copia el text.', 'Revísalo y complétalo antes de firmarlo. Los cambios de aquí no se guardan: copia el texto.')), t, acciones(btn(T('Copiar el text', 'Copiar el texto'), () => ui.copiar(t.value), 'primario', 'copiar'))]);
      };
      const celebrada = (a, ps) => confirmar(T('Marcar com a celebrada', 'Marcar como celebrada'), bi(a, 'titulo'), T('Ja s’ha celebrat', 'Ya se ha celebrado'), async () => {
        if (ps.some((p) => p.estado === 'ABIERTA')) falla('Tanca abans les votacions obertes.', 'Cierra antes las votaciones abiertas.');
        await AFA.api('junta.asamblea.guardar', { fila: Object.assign(Object.fromEntries(CAMPOS_ASAMBLEA.map((c) => [c.n, a[c.n] === undefined ? '' : a[c.n]])), { id: a.id, estado: 'CELEBRADA' }) }); recargar();
      });
      r.append(h('p', {}, seVota ? T('Crea l’assemblea, afig els punts que es voten i polsa «Convocar».', 'Crea la asamblea, añade los puntos que se votan y pulsa «Convocar».') : T('Crea l’assemblea i polsa «Convocar».', 'Crea la asamblea y pulsa «Convocar».')), acciones(btn(T('Nova assemblea', 'Nueva asamblea'), () => editarA(null), 'primario', 'anadir')));
      if (seVota && d.voto_valido !== 'SI') r.append(nota(T('Les votacions de l’app són una consulta orientativa: els acords es voten en la sala. Es canvia en Configuració, quan els Estatuts amb vot electrònic estiguen inscrits.', 'Las votaciones de la app son una consulta orientativa: los acuerdos se votan en la sala. Se cambia en Configuración, cuando los Estatutos con voto electrónico estén inscritos.')));
      if (!seVota) r.append(nota(T('La votació en l’app està desactivada: ací es convoca i es recull l’assistència.', 'La votación en la app está desactivada: aquí se convoca y se recoge la asistencia.')));
      if (!asambleas.length) r.append(ui.vacio(T('Encara no hi ha assemblees.', 'Todavía no hay asambleas.'), 'asambleas'));
      asambleas.slice().sort(porFecha).forEach((a) => {
        const ps = puntos.filter((p) => texto(p.asambleaId) === texto(a.id)).sort((x, y) => num(x.orden) - num(y.orden));
        const viva = a.estado !== 'CELEBRADA', conv = a.estado === 'CONVOCADA';
        r.append(ui.tarjeta(bi(a, 'titulo'), insignia(a.estado), sub(etq(a.tipo), fecha(a.fecha), texto(a.hora), a.segunda_hora && `${T('2a convocatòria', '2.ª convocatoria')} ${a.segunda_hora}`, a.lugar), parrafo(bi(a, 'orden_del_dia')),
          seVota && h('h3', {}, T('Es vota', 'Se vota')), !seVota ? null : ps.length ? ps.map((p) => itemDe(cab(`${texto(p.orden)}. ${bi(p, 'titulo')}`, insignia(p.estado)), sub(p.opciones ? texto(p.opciones).split(';').join(', ') : etq(p.mayoria), esSi(p.secreto) ? T('Vot secret', 'Voto secreto') : T('Vot obert', 'Voto abierto')), resultado(p), acciones(
            viva && p.estado === 'PENDIENTE' && btn(T('Editar', 'Editar'), () => editarP(a, p)),
            conv && p.estado === 'PENDIENTE' && btn(T('Obrir votació', 'Abrir votación'), () => votacion(p, true), 'verde'),
            p.estado === 'ABIERTA' && btn(T('Tancar votació', 'Cerrar votación'), () => votacion(p, false), 'coral')))) : h('p', {}, T('Cap punt encara.', 'Ningún punto todavía.')),
          acciones(viva && btn(a.estado === 'BORRADOR' ? T('Convocar', 'Convocar') : T('Difondre', 'Difundir'), () => { convocar(a); }, 'primario'), seVota && viva && btn(T('Afegir punt', 'Añadir punto'), () => editarP(a, null, ps.length + 1)), viva && btn(T('Editar', 'Editar'), () => editarA(a)),
            conv && btn(T('Marcar com a celebrada', 'Marcar como celebrada'), () => celebrada(a, ps)), a.estado !== 'BORRADOR' && btn(T('Assistència en la sala', 'Asistencia en la sala'), () => sala(a)), a.estado !== 'BORRADOR' && btn('Acta', () => acta(a)))));
      });
    }),
  });

  // ---------- Consultas ----------
  pantalla('junta-consultas', 'familias', {
    titulo: { va: 'Consultes de les famílies', es: 'Consultas de las familias' }, corto: { va: 'Consultes', es: 'Consultas' }, icono: 'contacto', menu: true, orden: 6,
    render: (cont) => montar(cont, () => listar('consultas'), (r, filas, recargar) => {
      const abierta = (c) => !texto(c.respuesta).trim();
      const responder = (c) => {
        const f = formulario([{ n: 'respuesta', t: 'textarea', req: true, max: 4000, et: ['Resposta', 'Respuesta'] }], {}, T('Enviar resposta', 'Enviar respuesta'), async (v) => {
          await AFA.api('junta.consulta.responder', { id: c.id, respuesta: v.respuesta });
          dlg.close(); avisar(T('Resposta enviada.', 'Respuesta enviada.')); recargar();
        });
        const dlg = ui.dialogo(texto(c.asunto), [parrafo(texto(c.texto)), f.nodo]);
      };
      r.append(ui.tarjeta(null, listado({
        filas: filas.slice().sort((a, b) => abierta(b) - abierta(a) || porFecha(a, b)), filtros: [{ n: 'ver', et: ['Estat', 'Estado'], op: [['A', T('Sense resposta', 'Sin responder')], ['R', T('Respostes', 'Respondidas')]] }],
        busca: (c) => [c.email, c.asunto, c.texto, c.respuesta], pasa: (c, e) => !e.ver || (e.ver === 'A') === abierta(c), vacio: T('No hi ha consultes.', 'No hay consultas.'),
        item: (c) => itemDe(cab(texto(c.asunto), insignia(abierta(c) ? 'PENDIENTE' : 'RESPONDIDA')), sub(c.email, fecha(c.fecha)), parrafo(texto(c.texto)), abierta(c) ? acciones(btn(T('Respondre', 'Responder'), () => { responder(c); }, 'primario')) : h('div', { class: 'adm-nota adm-texto' }, texto(c.respuesta))),
      }).nodo));
    }),
  });

  // ---------- Carnet ----------
  pantalla('junta-carnet', 'todos', {
    titulo: { va: 'Verificar un carnet', es: 'Verificar un carnet' }, corto: { va: 'Verificar carnet', es: 'Verificar carnet' }, icono: 'escanear', menu: true, orden: 9,
    render(cont, params) {
      const res = h('div', { role: 'status' });
      const verificar = async (codigo) => {
        res.replaceChildren();
        const d = await AFA.api('junta.carnet.verificar', { codigo });
        res.append(ui.tarjeta(d.valido ? T('Carnet vàlid', 'Carnet válido') : T('Carnet NO vàlid', 'Carnet NO válido'), ui.insignia(d.valido ? T('Família sòcia', 'Familia socia') : T('No vàlid', 'No válido'), d.valido ? 'verde' : 'coral'), d.valido && parrafo(`${texto(d.titular)}\n${texto(d.ref)} · ${texto(d.curso)}`)));
      };
      const f = formulario([{ n: 'codigo', req: true, et: ['Codi del carnet', 'Código del carnet'] }], { codigo: params.codigo }, T('Verificar', 'Verificar'), (v) => verificar(v.codigo));
      const camara = 'BarcodeDetector' in window && navigator.mediaDevices;
      cont.append(ui.tarjeta(null, camara && acciones(btn(T('Escanejar amb la càmera', 'Escanear con la cámara'), () => escanear((t) => { f.campos.codigo.value = t; verificar(t).catch((e) => avisar(e.message, 'error')); }), 'primario', 'escanear')), f.nodo), res);
      if (PERMISO.familias()) {
        const cajaBuscar = h('div', {});
        cont.append(ui.tarjeta(T('Buscar per família o número', 'Buscar por familia o número'), h('p', { class: 'adm-sub' }, T('Útil en iPhone o si no funciona la càmera.', 'Útil en iPhone o si no funciona la cámara.')), cajaBuscar));
        listarO('familias').then((fams) => {
          if (!cajaBuscar.isConnected) return;
          const q = campo({ n: 'buscarFam', t: 'search', et: ['Nom, correu o n.º (F-0001)', 'Nombre, correo o n.º (F-0001)'] });
          const lista = h('div', {});
          const pinta = () => {
            const v = texto(q.input.value).trim();
            if (!v) { lista.replaceChildren(); return; }
            const halladas = fams.filter((x) => coincide(v, [x.nombre, x.ref, x.email])).slice(0, 8);
            lista.replaceChildren(...(halladas.length ? halladas.map((x) => itemDe(cab(nombreFam(x), insignia(x.estado)), sub(x.curso), btn(T('Comprovar', 'Comprobar'), () => {
              res.replaceChildren(ui.tarjeta(x.socia ? T('Carnet vàlid', 'Carnet válido') : T('Carnet NO vàlid', 'Carnet NO válido'), insignia(x.estado), parrafo(`${texto(x.nombre)}\n${texto(x.ref)} · ${texto(x.curso)}`)));
              res.scrollIntoView({ block: 'center' });
            }))) : [h('p', { class: 'adm-sub' }, T('Cap família coincidix.', 'Ninguna familia coincide.'))]));
          };
          q.input.addEventListener('input', pinta);
          cajaBuscar.replaceChildren(q, lista);
        }).catch(() => {});
      }
    },
  });

  async function escanear(alLeer) {
    let flujo;
    try { flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { falla('No es pot usar la càmera. Escriu el codi a mà.', 'No se puede usar la cámara. Escribe el código a mano.'); }
    const video = h('video', { class: 'adm-video', playsinline: true });
    video.muted = true; video.srcObject = flujo;
    const d = ui.dialogo(T('Apunta al codi QR', 'Apunta al código QR'), video, () => flujo.getTracks().forEach((t) => t.stop()));
    (async () => {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      await video.play();
      while (d.open) {
        const c = await det.detect(video).catch(() => []);
        if (c.length && d.open) { d.close(); alLeer(c[0].rawValue); return; }
        await new Promise((r) => setTimeout(r, 250));
      }
    })().catch(() => { d.close(); });
  }

  // ---------- Configuración ----------
  const CONFIG = [
    { n: 'beta_probadores', t: 'textarea', et: ['Correus que poden provar l’app, a més de la Junta', 'Correos que pueden probar la app, además de la Junta'], ay: ['Separats per comes.', 'Separados por comas.'] },
    { n: 'beta_cerrada', t: 'sino', et: ['App en proves (beta tancada)', 'App en pruebas (beta cerrada)'], ay: ['Marcat, només entren la Junta i els correus de dalt. També talla les sessions ja obertes. No atura els correus que envie l’app a les famílies.', 'Marcado, solo entran la Junta y los correos de arriba. También corta las sesiones ya abiertas. No para los correos que la app envíe a las familias.'] },
    { n: 'curso', req: true, et: ['Curs', 'Curso'], ph: '2026-27' }, { n: 'cuota', t: 'euros', req: true, et: ['Quota per família (€)', 'Cuota por familia (€)'] }, { n: 'correo', t: 'email', et: ['Correu de contacte', 'Correo de contacto'] },
    { n: 'gracia_renovacion', max: 5, ph: '31/10', et: ['Últim dia per a renovar sense perdre el carnet (dia/mes)', 'Último día para renovar sin perder el carnet (día/mes)'], ay: ['Buit: sense marge.', 'Vacío: sin margen.'] },
    { n: 'votaciones', t: 'sino', et: ['Votacions en l’app', 'Votaciones en la app'], ay: ['Desmarcat, l’app només convoca i recull l’assistència.', 'Sin marcar, la app solo convoca y recoge la asistencia.'] },
    { n: 'gracia_voto', t: 'sino', et: ['En eixe marge també es pot votar', 'En ese margen también se puede votar'], ay: ['Sense marcar, només vota qui ha pagat este curs.', 'Sin marcar, solo vota quien ha pagado este curso.'] },
    { n: 'voto_valido', t: 'sino', et: ['El vot en l’app és vot de l’assemblea', 'El voto en la app es voto de la asamblea'], ay: ['No ho marques fins que els Estatuts amb vot electrònic estiguen inscrits. Sense marcar, és una consulta orientativa.', 'No lo marques hasta que los Estatutos con voto electrónico estén inscritos. Sin marcar, es una consulta orientativa.'] },
    { n: 'dias_convocatoria', t: 'number', min: 0, req: true, et: ['Dies d’antelació per a convocar una assemblea', 'Días de antelación para convocar una asamblea'], ay: ['Els que diuen els Estatuts vigents.', 'Los que dicen los Estatutos vigentes.'] },
    { n: 'dias_reserva_loteria', t: 'number', min: 1, req: true, et: ['Dies per a pagar una reserva de loteria', 'Días para pagar una reserva de lotería'], ay: ['Després, les paperetes tornen a la venda.', 'Después, las papeletas vuelven a la venta.'] },
    { n: 'whatsapp_canal', t: 'url', et: ['Enllaç del grup o canal de WhatsApp', 'Enlace del grupo o canal de WhatsApp'], ay: ['El d’un grup només el veuen les famílies sòcies i la Junta.', 'El de un grupo solo lo ven las familias socias y la Junta.'] }, { n: 'whatsapp_contacto', t: 'tel', et: ['Telèfon de WhatsApp de l’AFA (opcional)', 'Teléfono de WhatsApp del AFA (opcional)'], ay: ['El voran totes les famílies.', 'Lo verán todas las familias.'] },
    { n: 'url_blog', t: 'url', et: ['Enllaç del blog', 'Enlace del blog'] }, { n: 'url_extraescolares', t: 'url', et: ['Pàgina d’inscripció a extraescolars', 'Página de inscripción a extraescolares'] },
    { n: 'url_comedor', t: 'url', et: ['Pàgina del menú del menjador', 'Página del menú del comedor'] }, { n: 'comedor_codigo', max: 12, et: ['Codi de centre del menjador', 'Código de centro del comedor'] },
    { n: 'paypal_boton_cuota', t: 'url', et: ['Enllaç de PayPal de la quota de 20 €', 'Enlace de PayPal de la cuota de 20 €'] },
    { n: 'paypal_cuenta', t: 'url', et: ['Enllaç de PayPal per a pagaments', 'Enlace de PayPal para pagos'] }, { n: 'paypal_boton_campana', t: 'url', et: ['Enllaç de PayPal de la campanya', 'Enlace de PayPal de la campaña'] },
    { n: 'objetivo_campana', t: 'euros', et: ['Objectiu de la campanya (€)', 'Objetivo de la campaña (€)'] },
    { n: 'texto_campana_va', t: 'textarea', et: ['Text de la campanya (valencià)', 'Texto de la campaña (valenciano)'] }, { n: 'texto_campana_es', t: 'textarea', et: ['Text de la campanya (castellà)', 'Texto de la campaña (castellano)'] },
  ];
  /* ini:campos */
  // Un servidor sin actualizar no manda los ajustes de la beta: no se enseñan, para que guardar no dé error.
  function camposConfig(campos, cfg) { return campos.filter((c) => !/^beta_/.test(c.n) || cfg.beta_cerrada !== undefined) }
  /* fin:campos */
  pantalla('junta-config', 'dinero', {
    titulo: { va: 'Configuració', es: 'Configuración' }, icono: 'ajustes', menu: true, orden: 98,
    render: (cont) => montar(cont, () => { AFA.limpiarCache(); return Promise.all([AFA.api('info.publica', {}), AFA.api('pago.datos', {}).catch(() => ({}))]); }, (r, [info, cuenta], recargar) => {
      const cfg = Object.assign({}, info.config || {});
      if (cfg.objetivo_campana === undefined && info.campana && info.campana.objetivo) cfg.objetivo_campana = info.campana.objetivo;
      const puesto = Boolean(texto(cuenta && cuenta.iban).trim());
      const comoPonerlo = (plegado, ...partes) => plegado ? h('details', { class: 'plegable' }, h('summary', {}, T('Com canviar-lo', 'Cómo cambiarlo')), ...partes) : h('div', {}, ...partes);
      r.append(ui.tarjeta(T('Compte bancari de l’AFA (IBAN)', 'Cuenta bancaria del AFA (IBAN)'), acciones(puesto ? ui.insignia(T('Posat', 'Puesto'), 'verde') : ui.insignia(T('Falta posar-lo', 'Falta ponerlo'), 'coral')),
        !puesto && h('p', {}, T('Sense l’IBAN les famílies no poden pagar per transferència.', 'Sin el IBAN las familias no pueden pagar por transferencia.')),
        comoPonerlo(puesto,
          h('p', {}, T('Per seguretat no s’escriu ací, sinó en el full de càlcul de l’AFA:', 'Por seguridad no se escribe aquí, sino en la hoja de cálculo del AFA:')),
          h('ol', {}, h('li', {}, T('En el Drive de l’AFA, obri el full «AFA App».', 'En el Drive del AFA, abre la hoja «AFA App».')), h('li', {}, T('Tria la pestanya «config», baix.', 'Elige la pestaña «config», abajo.')), h('li', {}, T('En la fila «iban», escriu el número en la columna «valor».', 'En la fila «iban», escribe el número en la columna «valor».')), h('li', {}, T('Torna ací i recarrega: ha d’eixir «Posat». Si no, el número té algun error.', 'Vuelve aquí y recarga: debe salir «Puesto». Si no, el número tiene algún error.'))))));
      r.append(ui.tarjeta(null, formulario(camposConfig(CONFIG, cfg), cfg, T('Guardar canvis', 'Guardar cambios'), async (v) => {
        const cambios = Object.keys(v).filter((k) => (['cuota', 'dias_reserva_loteria', 'dias_convocatoria'].includes(k) ? num(cfg[k]) !== v[k] : k === 'objetivo_campana' ? (texto(cfg[k]) === '' && texto(v[k]) === '' ? false : texto(cfg[k]) === '' || texto(v[k]) === '' || num(cfg[k]) !== num(v[k])) : texto(cfg[k]) !== texto(v[k])));
        if (!cambios.length) falla('No has canviat res.', 'No has cambiado nada.');
        // Un servidor actualizado guarda todo de una vez; el anterior, campo a campo.
        if (cfg.config_varios) await AFA.api('junta.config.guardar', { cambios: cambios.reduce((o, k) => Object.assign(o, { [k]: texto(v[k]) }), {}) });
        else for (const clave of cambios) await AFA.api('junta.config.guardar', { clave, valor: texto(v[clave]) });
        cambios.forEach((k) => { cfg[k] = v[k]; });
        avisar(T('Configuració guardada.', 'Configuración guardada.')); recargar();
      }).nodo, nota(T('Per seguretat, el compte bancari només es canvia en el full de càlcul (pestanya «config»).', 'Por seguridad, la cuenta bancaria solo se cambia en la hoja de cálculo (pestaña «config»).'))));
    }),
  });

  // ---------- Personas de la Junta ----------
  const CARGOS = [['Presidencia', 'Presidència'], ['Vicepresidencia', 'Vicepresidència'], ['Secretaría', 'Secretaria'], ['Vicesecretaría', 'Vicesecretaria'], ['Tesorería', 'Tresoreria'], ['Vicetesorería', 'Vicetresoreria'], ['Vocal', 'Vocal']];
  pantalla('junta-cargos', 'presidencia', {
    titulo: { va: 'Persones de la Junta', es: 'Personas de la Junta' }, corto: { va: 'Junta', es: 'Junta' }, icono: 'familia', menu: true, orden: 97,
    render: (cont) => montar(cont, () => AFA.api('junta.cargo.listar', {}), (r, filas, recargar) => {
      const nombre = (c) => { const x = CARGOS.find((k) => k[0] === c); return x ? T(x[1], x[0]) : texto(c); };
      const editarJ = (j) => {
        const f = formulario([{ n: 'nombre', req: true, max: 100, et: ['Nom', 'Nombre'] }, { n: 'email', t: 'email', req: true, et: ['Correu amb què entra', 'Correo con el que entra'] }, { n: 'cargo', t: 'select', req: true, et: ['Càrrec', 'Cargo'], op: CARGOS.map((k) => [k[0], T(k[1], k[0])]), def: 'Vocal' }], j, T('Guardar', 'Guardar'), async (v) => {
          await AFA.api('junta.cargo.guardar', Object.assign(v, j ? { id: j.id } : null));
          dlg.close(); avisar(T('Guardat.', 'Guardado.')); await Promise.all([AFA.refrescarSesion(), recargar()]);
        });
        const dlg = ui.dialogo(j ? T('Canviar el càrrec', 'Cambiar el cargo') : T('Afegir a la Junta', 'Añadir a la Junta'), [f.nodo, nota(T('Un vicecàrrec pot fer el mateix que el seu titular. S’avisa per correu a l’AFA de cada canvi.', 'Un vicecargo puede hacer lo mismo que su titular. Se avisa por correo al AFA de cada cambio.'))]);
      };
      const quitar = (j) => confirmar(T('Llevar de la Junta', 'Quitar de la Junta'), `${texto(j.nombre) || j.email} · ${nombre(j.cargo)}\n\n${T('Deixa de vore les dades de la Junta ara mateix. Si té família en l’app, la conserva.', 'Deja de ver los datos de la Junta ahora mismo. Si tiene familia en la app, la conserva.')}`, T('Llevar', 'Quitar'), async () => { await AFA.api('junta.cargo.quitar', { id: j.id }); avisar(T('Fet.', 'Hecho.')); await Promise.all([AFA.refrescarSesion(), recargar()]); }, 'coral');
      r.append(h('p', {}, T('Relleu: afig primer les persones noves, comprova que entren i lleva després les que se’n van.', 'Relevo: añade primero a las personas nuevas, comprueba que entran y quita después a las que se van.')), acciones(btn(T('Afegir una persona', 'Añadir una persona'), () => editarJ(null), 'primario', 'anadir')),
        ...filas.map((j) => itemDe(cab(texto(j.nombre) || texto(j.email), insigniaCargo(nombre(j.cargo))), sub(j.email), acciones(btn(T('Canviar', 'Cambiar'), () => editarJ(j)), btn(T('Llevar', 'Quitar'), () => quitar(j), 'secundario', 'papelera')))),
        nota(T('Qui tinga accés al Drive de l’AFA també veu el full. En un relleu, canvia també la contrasenya del compte de Google.', 'Quien tenga acceso al Drive del AFA también ve la hoja. En un relevo, cambia también la contraseña de la cuenta de Google.')));
    }),
  });
  function insigniaCargo(t) { return ui.insignia(t, 'azul'); }
}());
