// App del AFA CEIP Mediterráneo: une la lógica (Logica.gs) con la hoja, las carpetas de Drive y el correo.
// No hay que tocar nada aquí. Todo se maneja desde el menú «App AFA» de la hoja.

var MAX_PETICION = 300000;
var MAX_ADJUNTO = 4500000; // solo para subir un cartel o un PDF
var COPIAS = 30;
var CATEGORIA_CARPETA = { ESTATUTOS: 'Estatutos', REGLAMENTO: 'Reglamento', FORMULARIO: 'Formularios', ACTA: 'Actas', CUENTAS: 'Cuentas', PRIVACIDAD: 'Privacidad', OTRO: 'Otros' };
// Pestañas que rellena la app y no hace falta ver.
var OCULTAS = ['accesos', 'sesiones', 'envios', 'cola_correos', 'censo', 'participacion', 'votos', 'encuestas_votos', 'delegaciones', 'asistencias', 'banco', 'auditoria'];

// Pestañas de paso: si faltan se vuelven a crear vacías sin perder nada importante.
var DE_PASO = ['accesos', 'envios', 'cola_correos', 'errores'];

// ==================== Servicio web ====================
function doGet() {
  return responder_({ ok: true, app: 'AFA CEIP Mediterráneo', mensaje: 'El servicio está en marcha. Esta dirección va en config.js.' });
}

function doPost(e) {
  var candado = null;
  var cache = null;
  var repetible = '';
  var lang = 'es';
  function guardarComprobar_() {
    try {
      cache.put(repetible, JSON.stringify({ ok: false, error: 'COMPROBAR', mensaje: lang === 'va' ? 'L’enviament anterior es va poder guardar en part. Comprova-ho abans de repetir-lo' : 'El envío anterior pudo guardarse en parte. Compruébalo antes de repetirlo' }), 600);
    } catch (x) { /* sin caché */ }
  }
  try {
    var texto = (e && e.postData && e.postData.contents) || '';
    if (!texto || texto.length > MAX_ADJUNTO) return fallo_('PETICION_INVALIDA', 'Petición no válida');
    var p;
    try { p = JSON.parse(texto); } catch (x) { return fallo_('PETICION_INVALIDA', 'Petición no válida'); }
    if (!p || typeof p !== 'object') return fallo_('PETICION_INVALIDA', 'Petición no válida');
    if (texto.length > MAX_PETICION && p.action !== 'junta.adjunto.subir') return fallo_('PETICION_INVALIDA', 'Petición no válida');
    if (!props_().getProperty('HOJA_ID')) return fallo_('NO_INSTALADA', 'La app todavía no está instalada');
    lang = p.data && p.data.lang === 'va' ? 'va' : 'es';
    var anonima = p.action === 'info.publica' && !p.token;
    cache = CacheService.getScriptCache();
    // La versión se lee antes que la hoja: si algo cambia entretanto, lo que se guarde ya nace caducado.
    // Lleva también el día: avisos, eventos y sorteos cambian solos al pasar la medianoche.
    var version = (cache.get('info_v') || '0') + '.' + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyyMMdd');
    if (anonima) {
      var guardada = leerTrozos_(cache, 'info', version);
      if (guardada) return ContentService.createTextOutput(guardada).setMimeType(ContentService.MimeType.JSON);
    }
    // El panel de la campaña pesa: se guarda diez minutos para no leer el Drive en cada visita.
    var versionPanel = cache.get('panel_v') || 'p'; // se lee antes que el panel, como la de la información
    var enCache = p.action === 'campana.panel' ? 'panel' : p.action === 'campana.cifras' ? 'cifras' : '';
    if (enCache) { var panel = leerTrozos_(cache, enCache, versionPanel); if (panel) return ContentService.createTextOutput(panel).setMimeType(ContentService.MimeType.JSON); }
    var lectura = AFALogica.LECTURAS.indexOf(p.action) >= 0;
    // Lo inventado o sin sesión se rechaza sin ocupar el turno de escritura.
    var tipo = AFALogica.crearApi({}).tipo(p.action);
    if (!tipo) return fallo_('ACCION_DESCONOCIDA', 'Acción desconocida');
    if (tipo !== 'pub' && tipo !== 'opc' && !p.token) return fallo_('SESION_REQUERIDA', 'Entra en la app para continuar');
    if (!lectura) {
      candado = LockService.getScriptLock();
      if (!candado.tryLock(20000)) { candado = null; return fallo_('OCUPADO', lang === 'va' ? 'Hi ha molta gent usant l’app. Prova-ho d’ací a un moment' : 'Hay mucha gente usando la app. Inténtalo en un momento'); }
    }
    var env = crearEnv_(lectura); var api = AFALogica.crearApi(env);
    // Al abrir, la app pide de paso quién es: se añade a la respuesta, nunca a la caché, que comparten varias personas.
    var quien = p.action === 'info.publica' && p.yo === true && p.token ? api.vistaSesion(p.token) : null;
    var nivelInfo = null;
    if (p.action === 'info.publica') {
      var nivel = anonima ? 'info' : (api.nivelInfo ? api.nivelInfo(p.token) : null);
      nivelInfo = nivel;
      if (!anonima && nivelInfo) {
        var guardadaNivel = leerTrozos_(cache, nivelInfo, version);
        if (guardadaNivel) return ContentService.createTextOutput(conQuien_(guardadaNivel, quien)).setMimeType(ContentService.MimeType.JSON);
      }
    }
    // Si la app repite un envío que ya se guardó (cortó la espera), se le devuelve la misma respuesta.
    repetible = !lectura && p.token && p.data && typeof p.data.peticion === 'string' && /^[a-z0-9]{8,40}$/.test(p.data.peticion) ? 'pet_' + p.data.peticion + '_' + String(p.token).slice(-24) : '';
    if (repetible) { var hecha = cache.get(repetible); if (hecha) return ContentService.createTextOutput(hecha).setMimeType(ContentService.MimeType.JSON); }
    var r = api.ejecutar(p);
    if (enCache && r.ok && !r.data.privado) { try { guardarTrozos_(cache, enCache, versionPanel, JSON.stringify(r), 600); } catch (x) { /* sin caché */ } }
    // Con un fallo a medias no consta qué se llegó a escribir: el reintento avisa en vez de repetirlo (un cobro no se anota dos veces).
    if (repetible && r.error === 'ERROR_INTERNO') guardarComprobar_();
    if (!lectura) {
      SpreadsheetApp.flush();
      if (repetible && r.ok) { try { cache.put(repetible, JSON.stringify(r), 600); } catch (x) { /* demasiado grande: no se guarda */ } }
      if (env.db.cambiaLoPublico()) limpiarCacheInfo_(cache);
      // La beta se enciende en Configuración: el panel guardado para todo el mundo deja de valer.
      if (p.action === 'junta.config.guardar' || p.action === 'junta.sincronizar') cache.put('panel_v', String(Date.now()), 21600);
      // Los correos salen con el candado ya suelto: mientras tanto la app sigue atendiendo.
      candado.releaseLock(); candado = null;
      r = api.terminar(r, turno_);
      if (repetible && r.ok) { try { cache.put(repetible, JSON.stringify(r), 600); } catch (x) { /* demasiado grande: no se guarda */ } }
    }
    if (r.error === 'PESTANA_PERDIDA' || (p.action === 'lote' && r.ok && r.data.some(function (x) { return x.error === 'PESTANA_PERDIDA'; }))) avisarPerdida_();
    var salida = JSON.stringify(r);
    // La copia pública dura una hora. La app la borra al escribir y la hoja al cambiarla a mano; lo que no avisa (otro programa, las claves de PayPal) tarda como mucho eso.
    if (nivelInfo && r.ok && !(r.data && r.data.incompleto)) { try { guardarTrozos_(cache, nivelInfo, version, salida, 3600); } catch (x) { /* sin caché */ } }
    return ContentService.createTextOutput(conQuien_(salida, quien)).setMimeType(ContentService.MimeType.JSON);
  } catch (x) {
    if (repetible && cache) { try { if (!cache.get(repetible)) guardarComprobar_(); } catch (e2) { /* sin caché */ } }
    console.error(x && x.stack ? x.stack : x);
    return fallo_('ERROR_INTERNO', 'Ha habido un error. Inténtalo de nuevo');
  } finally {
    if (candado) candado.releaseLock();
  }
}
// Ejecuta algo con el candado tomado. Si no llega el turno, no se hace: lo retoma la tarea diaria.
function turno_(f) {
  var c = LockService.getScriptLock();
  for (var i = 0; i < 4; i++) {
    if (!c.tryLock(30000)) continue;
    try { f(); SpreadsheetApp.flush(); } finally { c.releaseLock(); }
    return;
  }
  console.error('No ha llegado el turno para anotar los correos enviados');
}
// Añade a una respuesta ya formada los datos de quien pregunta.
function conQuien_(texto, quien) { return quien ? texto.slice(0, -1) + ',' + JSON.stringify(quien).slice(1) : texto; }
function responder_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fallo_(codigo, mensaje) { return responder_({ ok: false, error: codigo, mensaje: mensaje }); }
// Solo vale lo guardado con la versión actual: cada cambio la renueva.
function deCache_(valor, version) {
  return valor && valor.indexOf(version + '\n') === 0 ? valor.slice(version.length + 1) : null;
}
function limpiarCacheInfo_(cache) {
  try { cache.put('info_v', String(Date.now()) + Math.floor(Math.random() * 1e6), 21600); } catch (x) { /* caduca sola */ }
  ['info', 'info_soc', 'info_jun'].forEach(function (k) { try { cache.remove(k); } catch (x) { /* caduca sola */ } });
}
// CacheService admite 100 KB por clave: la respuesta se guarda en trozos, sin partir un emoji.
function guardarTrozos_(cache, clave, version, texto, segundos) {
  var sello = aleatorio_().slice(0, 12); var n = 0;
  for (var i = 0; i < texto.length; n++) {
    var fin = Math.min(i + 30000, texto.length); var c = texto.charCodeAt(fin - 1);
    if (fin < texto.length && c >= 0xD800 && c <= 0xDBFF) fin--;
    cache.put(clave + '_' + sello + '_' + n, texto.slice(i, fin), segundos); i = fin;
  }
  cache.put(clave, version + '\n' + sello + ' ' + n, segundos);
}
function leerTrozos_(cache, clave, version) {
  var m = /^([A-Za-z0-9-]+) (\d{1,3})$/.exec(deCache_(cache.get(clave), version) || '');
  if (!m) return null;
  var texto = '';
  for (var i = 0; i < Number(m[2]); i++) { var t = cache.get(clave + '_' + m[1] + '_' + i); if (!t) return null; texto += t; }
  return texto;
}

// ==================== Entorno de la lógica ====================
function props_() { return PropertiesService.getScriptProperties(); }
function aleatorio_() { return Utilities.getUuid().replace(/-/g, ''); }
function secreto_(nombre) {
  var s = props_().getProperty(nombre);
  if (!s) { s = aleatorio_() + aleatorio_(); props_().setProperty(nombre, s); }
  return s;
}
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }

function crearEnv_(soloLectura) {
  var claves = {};
  var env = {
    db: crearDb_(abrirHoja_(), soloLectura),
    ahora: function () { return new Date(); },
    aleatorio: aleatorio_,
    firmar: function (t) {
      // Las sesiones usan su propia clave: así «Cerrar todas las sesiones» no invalida carnets ni recibos.
      var n = t.indexOf('TOKEN|') === 0 ? 'SECRETO_SESION' : 'SECRETO';
      if (!claves[n]) claves[n] = secreto_(n);
      return hex_(Utilities.computeHmacSha256Signature(t, claves[n], Utilities.Charset.UTF_8));
    },
    enviarCorreo: function (a, asunto, texto) { MailApp.sendEmail({ to: a, subject: asunto, body: texto, name: 'AFA CEIP Mediterráneo' }); },
    propietario: function () { return String(Session.getEffectiveUser().getEmail() || ''); },
    diferir: true, // los correos se envían en terminar(), sin candado
    cuotaCorreo: function () { return MailApp.getRemainingDailyQuota(); },
    panelCampana: panelCampana_,
    guardarAdjunto: guardarAdjunto_,
    borrarAdjunto: borrarAdjunto_,
    // Última vez que se ha visto a cada persona (huella), para el recuento de la Junta. Se anota como mucho cada 5 minutos.
    visto: function (huella) {
      try {
        var c = CacheService.getScriptCache(); var k = 'visto_' + huella;
        if (c.get(k)) return;
        c.put(k, '1', 300);
        var p = props_();
        if (Date.now() - (Number(p.getProperty(k)) || 0) > 300000) p.setProperty(k, String(Date.now()));
      } catch (e) { /* el recuento no puede romper la app */ }
    },
    vistos: function () {
      try { var t = props_().getProperties(); return Object.keys(t).filter(function (k) { return k.indexOf('visto_') === 0; }).map(function (k) { return Number(t[k]); }); } catch (e) { return []; }
    },
    olvidarVisto: function (huella) {
      var k = 'visto_' + huella;
      try { props_().deleteProperty(k); } catch (e) { /* solo es el recuento */ }
      try { CacheService.getScriptCache().remove(k); } catch (e) { /* solo es el recuento */ }
    },
    compartir: compartir_,
    carpetas: crearCarpetas_(),
  };
  var pp = crearPaypal_(env.db);
  if (pp) env.paypal = pp;
  return env;
}

// ==================== Hoja: todo se busca por nombre, nunca por posición ====================
function abrirHoja_() {
  // En una aplicación web no hay «hoja activa»: se abre por su identificador, aunque la muevan o le cambien el nombre.
  return SpreadsheetApp.openById(props_().getProperty('HOJA_ID'));
}
function clave_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}
// Para comparar títulos: «Familia ID», «familiaId» y «familia_id» son el mismo.
function titulo_(s) { return clave_(s).replace(/_/g, ''); }
function buscarPestana_(ss, t) {
  return enIndice_(indice_(ss), t);
}
// Los nombres se leen una vez por petición, no una por pestaña.
function indice_(ss) {
  var x = { titulos: Object.create(null), numeros: Object.create(null), ids: leerJson_('PESTANAS'), conDatos: conDatos_() };
  ss.getSheets().forEach(function (h) { var t = titulo_(h.getName()); if (!x.titulos[t]) x.titulos[t] = h; x.numeros[String(h.getSheetId())] = h; });
  return x;
}
function enIndice_(x, t) {
  // Si le han cambiado el nombre, se reconoce por su número interno.
  return x.titulos[titulo_(t)] || (x.ids[t] !== undefined && x.numeros[String(x.ids[t])]) || null;
}
// Falta una pestaña que tenía datos. No se crea vacía: se repetirían números de familia y de recibo.
function perdida_(x, t) { return !enIndice_(x, t) && x.ids[t] !== undefined && DE_PASO.indexOf(t) < 0 && (!x.conDatos || Boolean(x.conDatos[t])); }
function perdidas_(ss) { var x = indice_(ss); return Object.keys(AFALogica.TABLAS).filter(function (t) { return perdida_(x, t); }); }
function errorPerdida_(t) {
  var e = new Error('Falta la pestaña «' + t + '», que tenía datos. Pulsa App AFA > Revisar y reparar para recuperarla');
  e.codigo = 'PESTANA_PERDIDA'; e.detalle = t;
  return e;
}
// Sin su fila de títulos una pestaña con datos no se lee ni se escribe: los títulos acabarían al lado de los datos y parecería vacía.
function errorTitulos_(t) {
  var e = new Error('La pestaña «' + t + '» tiene datos y le falta la fila de títulos. Pulsa App AFA > Revisar y reparar para reponerla');
  e.codigo = 'PESTANA_PERDIDA'; e.detalle = t;
  return e;
}
function exigirTitulos_(hoja, t, m) { if (!m.n && DE_PASO.indexOf(t) < 0 && hoja.getLastRow() > 0) throw errorTitulos_(t); }
function sinTitulos_(ss) {
  var x = indice_(ss);
  return Object.keys(AFALogica.TABLAS).filter(function (t) {
    var h = enIndice_(x, t);
    return Boolean(h) && DE_PASO.indexOf(t) < 0 && h.getLastRow() > 0 && !mapa_(h, t, h.getRange(1, 1, Math.min(10, h.getMaxRows()), Math.max(1, h.getLastColumn())).getValues()).n;
  });
}
// Apunta qué pestañas tienen datos, para saber si una que falta se puede crear vacía.
function apuntarConDatos_(ss) {
  var db = crearDb_(ss, true, true); var c = leerJson_('CON_DATOS');
  Object.keys(AFALogica.TABLAS).forEach(function (t) { if (DE_PASO.indexOf(t) < 0 && !c[t]) { try { if (db.leer(t).length) c[t] = 1; } catch (e) { c[t] = 1; } } });
  props_().setProperty('CON_DATOS', JSON.stringify(c));
}
// Un correo al día como mucho a la cuenta de la app.
function avisarPerdida_() {
  try {
    var hoy = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
    if (props_().getProperty('AVISO_PERDIDA') === hoy) return;
    var ss = abrirHoja_();
    var l = perdidas_(ss).concat(sinTitulos_(ss).map(function (t) { return t + ' (su fila de títulos)'; }));
    if (!l.length) return;
    props_().setProperty('AVISO_PERDIDA', hoy);
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'App AFA: hay que reparar la hoja', name: 'AFA CEIP Mediterráneo',
      body: 'Falta en la hoja: ' + l.join(', ') + '.\nMientras falte, la app no guarda nada que dependa de ella.\n\nSi se acaba de borrar: abre la hoja, Archivo > Historial de versiones, y restaura la versión anterior.\nSi no: App AFA > Revisar y reparar. La recupera de la última copia.' });
  } catch (e) { console.error(e && e.stack ? e.stack : e); }
}
function leerJson_(nombre) { try { return JSON.parse(props_().getProperty(nombre) || '{}') || {}; } catch (e) { return {}; } }
// Con una sola lectura: null si todavía no se ha apuntado nada.
function conDatos_() { var v = props_().getProperty('CON_DATOS'); if (!v) return null; try { return JSON.parse(v) || {}; } catch (e) { return {}; } }

// Dónde está la cabecera y en qué columna cae cada campo.
function mapa_(hoja, t, valores) {
  var campos = AFALogica.TABLAS[t];
  var porTitulo = Object.create(null); campos.forEach(function (k) { porTitulo[titulo_(k)] = k; });
  var mejor = { fila: 1, cols: {}, n: 0 };
  // Alguien puede haber insertado filas encima: se mira en las 10 primeras.
  for (var i = 0; i < Math.min(10, valores.length); i++) {
    var cols = {}; var n = 0;
    valores[i].forEach(function (v, c) { var k = porTitulo[titulo_(v)]; if (k && cols[k] === undefined) { cols[k] = c + 1; n++; } });
    if (n > mejor.n) mejor = { fila: i + 1, cols: cols, n: n };
  }
  return mejor;
}
function crearPestana_(ss, t) {
  var hoja = ss.insertSheet(t);
  var campos = AFALogica.TABLAS[t];
  if (hoja.getMaxColumns() < campos.length) hoja.insertColumnsAfter(hoja.getMaxColumns(), campos.length - hoja.getMaxColumns());
  hoja.getRange(1, 1, 1, campos.length).setValues([campos]);
  return hoja;
}
// Añade al final las columnas que falten. No mueve ni borra ninguna.
function completarColumnas_(hoja, t, m) {
  var faltan = AFALogica.TABLAS[t].filter(function (k) { return m.cols[k] === undefined; });
  faltan.forEach(function (k) {
    var c = hoja.getLastColumn() + 1;
    if (c > hoja.getMaxColumns()) hoja.insertColumnsAfter(hoja.getMaxColumns(), 1);
    hoja.getRange(m.fila, c).setValue(k);
    m.cols[k] = c;
  });
  return faltan;
}
function numerica_(k) { return AFALogica.NUMERICAS.indexOf(k) >= 0; }
// Un texto que empieza por = + - @ se escribe como texto, para que la hoja no lo ejecute como fórmula.
// También con espacios o saltos delante y con los signos de ancho completo, que otros programas entienden igual.
var FORMULA = /^(\s*[=+\-@\uff1d\uff0b\uff0d\uff20]|[\t\r\n])/;
function aCelda_(v) {
  if (v == null) return '';
  if (typeof v === 'number') return v;
  var s = String(v);
  return FORMULA.test(s) ? "'" + s : s;
}
function deCelda_(v, zona) {
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return '';
    var anyo = Number(Utilities.formatDate(v, zona, 'yyyy'));
    return Utilities.formatDate(v, zona, anyo < 1901 ? 'HH:mm' : 'yyyy-MM-dd');
  }
  if (typeof v === 'string') return v.charAt(0) === "'" && FORMULA.test(v.slice(1)) ? v.slice(1) : v;
  return v == null ? '' : v;
}

// Pestañas cuyo contenido sale en la información pública que se guarda unos minutos.
var EN_LO_PUBLICO = ['config', 'avisos', 'eventos', 'asistentes', 'comedor', 'actividades', 'inscripciones', 'comercios', 'documentos', 'contactos', 'productos', 'turnos', 'apuntados', 'sorteos', 'papeletas', 'pagos', 'asambleas', 'encuestas'];
function crearDb_(ss, soloLectura, conTurno) {
  var cambiaPublico = false;
  function cambia(t) { if (EN_LO_PUBLICO.indexOf(t) >= 0) cambiaPublico = true; }
  var zona = ss.getSpreadsheetTimeZone() || 'Europe/Madrid';
  var memoria = {}; var indice = null; var marcados = undefined;
  function pestana(t) {
    if (!indice && typeof ss.getSheetByName === 'function') {
      var directa = ss.getSheetByName(t);
      if (directa) return directa;
    }
    if (!indice) indice = indice_(ss);
    if (perdida_(indice, t)) throw errorPerdida_(t);
    return enIndice_(indice, t);
  }
  // Se apunta en cuanto una pestaña tiene algo: si un día falta, no se creará vacía.
  function conDatos(t) {
    if (DE_PASO.indexOf(t) >= 0) return;
    if (marcados === undefined) marcados = conDatos_();
    if (!marcados || marcados[t]) return;
    // Quien solo lee no tiene el turno: sin él, dos a la vez se pisarían la marca.
    var candado = soloLectura && !conTurno ? LockService.getScriptLock() : null;
    if (candado && !candado.tryLock(50)) return;
    try {
      if (candado) marcados = conDatos_() || marcados;
      marcados[t] = 1; props_().setProperty('CON_DATOS', JSON.stringify(marcados));
    } finally { if (candado) candado.releaseLock(); }
  }
  function cargar(t) {
    if (memoria[t]) return memoria[t];
    var hoja = pestana(t);
    if (!hoja) return (memoria[t] = { hoja: null, mapa: null, filas: [] });
    var valores = hoja.getDataRange().getValues();
    var m = mapa_(hoja, t, valores);
    exigirTitulos_(hoja, t, m);
    var filas = []; var vistos = {}; var usados = {}; var sinId = [];
    valores.slice(m.fila).forEach(function (celdas, i) {
      var f = {}; var hay = false;
      AFALogica.TABLAS[t].forEach(function (k) {
        var v = m.cols[k] === undefined ? '' : deCelda_(celdas[m.cols[k] - 1], zona);
        f[k] = v;
        if (k !== 'id' && String(v).trim() !== '') hay = true;
      });
      if (!hay) return;
      f._fila = m.fila + 1 + i;
      f.id = String(f.id).trim();
      filas.push(f);
      if (f.id && !vistos[f.id]) vistos[f.id] = true; else sinId.push(f);
    });
    // Filas escritas a mano o copiadas: se les pone un identificador que sale de su contenido, siempre el mismo.
    sinId.forEach(function (f) {
      var base = t + '|' + AFALogica.TABLAS[t].map(function (k) { return String(f[k]); }).join('|');
      var id;
      do { usados[base] = (usados[base] || 0) + 1; id = 'm' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, base + '|' + usados[base], Utilities.Charset.UTF_8)).slice(0, 19); } while (vistos[id]);
      vistos[id] = true; f.id = id;
    });
    memoria[t] = { hoja: hoja, mapa: m, filas: filas };
    if (filas.length) conDatos(t);
    if (!soloLectura && sinId.length) {
      completarColumnas_(hoja, t, m);
      sinId.forEach(function (f) { celda(hoja, f._fila, m.cols.id, 'id', f.id); });
    }
    return memoria[t];
  }
  function celda(hoja, fila, col, k, v) { hoja.getRange(fila, col).setNumberFormat(numerica_(k) ? 'General' : '@').setValue(aCelda_(v)); }
  function paraEscribir(t) {
    var d = cargar(t);
    if (!d.hoja) { delete memoria[t]; crearPestana_(ss, t); indice = null; d = cargar(t); }
    completarColumnas_(d.hoja, t, d.mapa);
    return d;
  }
  // Para añadir filas basta la cabecera: no se lee la pestaña entera.
  function paraAnadir(t) {
    var hoja = memoria[t] ? null : pestana(t);
    if (!hoja) return paraEscribir(t);
    var m = mapa_(hoja, t, hoja.getRange(1, 1, Math.min(10, hoja.getMaxRows()), Math.max(1, hoja.getLastColumn())).getValues());
    exigirTitulos_(hoja, t, m);
    completarColumnas_(hoja, t, m);
    return { hoja: hoja, mapa: m };
  }
  // La fila puede haberse movido si alguien ordena la hoja mientras tanto: se comprueba antes de escribir.
  function situar(t, id) {
    for (var i = 0; i < 2; i++) {
      var d = paraEscribir(t);
      var f = d.filas.filter(function (x) { return x.id === String(id); })[0];
      if (f && String(deCelda_(d.hoja.getRange(f._fila, d.mapa.cols.id).getValue(), zona)).trim() === f.id) return { d: d, f: f };
      delete memoria[t];
    }
    throw new Error('No se encuentra la fila ' + id + ' en ' + t);
  }
  function escribirFila(t, d, f, cambios) {
    var cols = d.mapa.cols;
    var ks = Object.keys(cambios).filter(function (k) { return AFALogica.TABLAS[t].indexOf(k) >= 0 && k !== 'id'; }).sort(function (a, b) { return cols[a] - cols[b]; });
    // Las columnas seguidas se escriben de una vez.
    for (var i = 0; i < ks.length;) {
      var j = i;
      while (j + 1 < ks.length && cols[ks[j + 1]] === cols[ks[j]] + 1) j++;
      var tramo = ks.slice(i, j + 1);
      d.hoja.getRange(f._fila, cols[tramo[0]], 1, tramo.length)
        .setNumberFormats([tramo.map(function (k) { return numerica_(k) ? 'General' : '@'; })])
        .setValues([tramo.map(function (k) { return aCelda_(cambios[k]); })]);
      i = j + 1;
    }
    ks.forEach(function (k) { f[k] = cambios[k]; });
  }
  function insertarVarios(t, lista) {
    if (!lista.length) return;
    if (soloLectura) {
      if (t !== 'errores') throw new Error('Escritura fuera de turno en ' + t);
      var c = LockService.getScriptLock();
      if (!c.tryLock(500)) return; // si está ocupado, ya se anotará la próxima vez
      try { escribir(t, lista); SpreadsheetApp.flush(); } finally { c.releaseLock(); }
      return;
    }
    escribir(t, lista);
  }
  function escribir(t, lista) {
    cambia(t);
    var d = paraAnadir(t);
    conDatos(t);
    var inicio = Math.max(d.hoja.getLastRow(), d.mapa.fila) + 1;
    var falta = inicio + lista.length - 1 - d.hoja.getMaxRows();
    if (falta > 0) d.hoja.insertRowsAfter(d.hoja.getMaxRows(), falta);
    // Solo se escriben las columnas de la app, por tramos seguidos: las que haya añadido la Junta no se tocan.
    var campos = AFALogica.TABLAS[t].slice().sort(function (a, b) { return d.mapa.cols[a] - d.mapa.cols[b]; });
    for (var i = 0; i < campos.length;) {
      var j = i;
      while (j + 1 < campos.length && d.mapa.cols[campos[j + 1]] === d.mapa.cols[campos[j]] + 1) j++;
      var tramo = campos.slice(i, j + 1);
      d.hoja.getRange(inicio, d.mapa.cols[tramo[0]], lista.length, tramo.length)
        .setNumberFormats(lista.map(function () { return tramo.map(function (k) { return numerica_(k) ? 'General' : '@'; }); }))
        .setValues(lista.map(function (o) { return tramo.map(function (k) { return aCelda_(o[k]); }); }));
      i = j + 1;
    }
    if (memoria[t]) lista.forEach(function (o, n) {
      var f = { _fila: inicio + n };
      AFALogica.TABLAS[t].forEach(function (k) { f[k] = o[k] == null ? '' : o[k]; });
      f.id = String(f.id);
      memoria[t].filas.push(f);
    });
  }
  return {
    // Lo leído antes de soltar el candado ya no vale.
    olvidar: function () { memoria = {}; indice = null; },
    leer: function (t) { return cargar(t).filas.map(function (f) { return Object.assign({}, f); }); },
    insertar: function (t, o) { insertarVarios(t, [o]); },
    insertarVarios: insertarVarios,
    cambiaLoPublico: function () { return cambiaPublico; },
    actualizar: function (t, id, cambios) { cambia(t); var s = situar(t, id); escribirFila(t, s.d, s.f, cambios); },
    // Varias filas a la vez: la columna de identificadores se comprueba una sola vez, sin leer entre escritura y escritura.
    actualizarVarios: function (t, lista) {
      if (!lista.length) return;
      cambia(t);
      for (var intento = 0; intento < 2; intento++) {
        var d = paraEscribir(t); var porId = Object.create(null); d.filas.forEach(function (f) { porId[f.id] = f; });
        var filas = lista.map(function (x) { return porId[String(x.id)]; });
        if (filas.every(Boolean)) {
          var numeros = filas.map(function (f) { return f._fila; }); var primera = Math.min.apply(null, numeros);
          var ids = d.hoja.getRange(primera, d.mapa.cols.id, Math.max.apply(null, numeros) - primera + 1, 1).getValues();
          if (filas.every(function (f) { return String(deCelda_(ids[f._fila - primera][0], zona)).trim() === f.id; })) {
            filas.forEach(function (f, i) { escribirFila(t, d, f, lista[i].cambios); });
            return;
          }
        }
        delete memoria[t];
      }
      throw new Error('No se encuentran las filas en ' + t);
    },
    borrarVarios: function (t, ids) {
      if (!ids.length) return;
      cambia(t);
      delete memoria[t];
      var d = paraEscribir(t); var quita = Object.create(null); ids.forEach(function (x) { quita[String(x)] = true; });
      var fs = d.filas.filter(function (f) { return quita[f.id]; }).map(function (f) { return f._fila; }).sort(function (a, b) { return b - a; });
      // De abajo arriba y por tramos seguidos, para no mover lo que queda por borrar.
      for (var i = 0; i < fs.length;) {
        var j = i;
        while (j + 1 < fs.length && fs[j + 1] === fs[j] - 1) j++;
        var cuantas = j - i + 1;
        if (d.hoja.getMaxRows() - cuantas <= d.mapa.fila) d.hoja.getRange(fs[j], 1, cuantas, d.hoja.getMaxColumns()).clearContent();
        else d.hoja.deleteRows(fs[j], cuantas);
        i = j + 1;
      }
      delete memoria[t];
    },
    borrar: function (t, id) {
      cambia(t);
      var s = situar(t, id);
      // Google no deja borrar la última fila que queda bajo la cabecera: se vacía.
      if (s.d.hoja.getMaxRows() <= s.d.mapa.fila + 1) s.d.hoja.getRange(s.f._fila, 1, 1, s.d.hoja.getMaxColumns()).clearContent();
      else s.d.hoja.deleteRow(s.f._fila);
      delete memoria[t];
    },
  };
}

// ==================== Carpetas de Drive: se guardan por identificador ====================
function carpeta_(nombre) {
  var id = leerJson_('CARPETAS')[nombre];
  if (!id) throw new Error('Falta la carpeta «' + nombre + '». Pulsa App AFA > Revisar y reparar');
  var c = DriveApp.getFolderById(id);
  if (c.isTrashed()) throw new Error('La carpeta «' + nombre + '» está en la papelera. Pulsa App AFA > Revisar y reparar');
  return c;
}
function ficheros_(carpeta, hondo, fn, saltar) {
  var fs = carpeta.getFiles();
  while (fs.hasNext()) {
    var f = fs.next();
    // Ni ficheros temporales ni accesos directos, que apuntan fuera de la carpeta.
    if (!/^(\.|~\$)|\.(tmp|crdownload|part)$/i.test(f.getName()) && f.getMimeType() !== 'application/vnd.google-apps.shortcut' && !f.isTrashed()) fn(f);
  }
  if (hondo <= 0) return;
  var cs = carpeta.getFolders();
  while (cs.hasNext()) { var c = cs.next(); if (!c.isTrashed() && (!saltar || !saltar[c.getId()])) ficheros_(c, hondo - 1, fn); }
}
function textoDe_(f) {
  if (f.getMimeType() === 'application/vnd.google-apps.spreadsheet') {
    return SpreadsheetApp.openById(f.getId()).getSheets()[0].getDataRange().getDisplayValues()
      .map(function (r) { return r.map(function (c) { return String(c).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }).join('\n');
  }
  if (!/\.(csv|tsv|txt)$/i.test(f.getName())) return null;
  var b = f.getBlob();
  var t = b.getDataAsString('UTF-8');
  return t.indexOf('\uFFFD') >= 0 ? b.getDataAsString('ISO-8859-1') : t; // muchos bancos no usan UTF-8
}
// El panel que la tesorería deja en su carpeta, tal como llega al Drive al sincronizar. Solo se mira en su sitio exacto dentro
// del Drive del AFA: buscar por nombre en todo el Drive publicaría una copia superada o un fichero que alguien compartiera.
var RUTA_PANEL = ['AFA MEDITERRANEO', '04 TESORERIA'];
var PANEL_CAMPANA = '01 Dashboard Campana Climatizacion (COMPARTIBLE - sin datos personales).html';
var RUTA_ESCRITOS = ['AFA MEDITERRANEO', '00 CONTROL Y SEGUIMIENTO'];
var PATRON_ESCRITOS = /^00 REGISTRO DE ESCRITOS/i;
function carpetasPorRuta_(ruta) {
  var nivel = [DriveApp.getRootFolder()];
  for (var i = 0; i < ruta.length && nivel.length; i++) {
    var sig = [];
    nivel.forEach(function (c) {
      var cs = c.getFoldersByName(ruta[i]);
      while (cs.hasNext()) { var k = cs.next(); if (!k.isTrashed()) sig.push(k); }
    });
    nivel = sig;
  }
  return nivel;
}
function panelCampana_() {
  var bases = carpetasPorRuta_(RUTA_PANEL); var mejor = null;
  bases.forEach(function (c) {
    var carpetas = c.getFolders();
    while (carpetas.hasNext()) {
      var k = carpetas.next(); if (!/^13 CAMPANA CLIMATIZACION/i.test(k.getName()) || k.isTrashed()) continue;
      var fs = k.getFilesByName(PANEL_CAMPANA);
      while (fs.hasNext()) { var f = fs.next(); if (!f.isTrashed() && (!mejor || f.getLastUpdated() > mejor.getLastUpdated())) mejor = f; }
    }
  });
  return mejor ? { html: mejor.getBlob().getDataAsString('UTF-8'), actualizado: Utilities.formatDate(mejor.getLastUpdated(), 'Europe/Madrid', 'yyyy-MM-dd') } : null;
}
// Carteles y fotos de la app: en «APP AFA/Adjuntos», visibles para quien tenga el enlace.
function carpetaAdjuntos_(clave, nombre) {
  clave = clave || 'adjuntos';
  var ids = leerJson_('CARPETAS');
  if (ids[clave]) { try { var c = DriveApp.getFolderById(ids[clave]); if (!c.isTrashed()) return c; } catch (e) { /* borrada: se crea otra */ } }
  var nueva = carpeta_('raiz').createFolder(nombre || 'Adjuntos');
  ids[clave] = nueva.getId(); props_().setProperty('CARPETAS', JSON.stringify(ids));
  return nueva;
}
// Los tickets del datáfono son privados: no se comparten por enlace.
function guardarAdjunto_(nombre, tipo, datos, privado) {
  var carpeta = privado ? carpetaAdjuntos_('tickets', 'Tickets lotería') : carpetaAdjuntos_();
  var f = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(datos), tipo, nombre));
  if (!privado) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return f.getId();
}
// Solo se retira lo que está en Adjuntos: un identificador escrito a mano no puede borrar otra cosa.
function borrarAdjunto_(id) {
  try {
    var f = DriveApp.getFileById(id); var ps = f.getParents();
    var padre = ps.hasNext() ? ps.next().getId() : '';
    if (padre && (padre === carpetaAdjuntos_().getId() || padre === carpetaAdjuntos_('tickets', 'Tickets lotería').getId())) {
      // En la papelera el enlace sigue abriendo: primero se cierra.
      f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW); f.setTrashed(true);
    }
    return true;
  } catch (e) { console.error('No se pudo retirar el adjunto: ' + (e && e.message)); return false; }
}
function crearCarpetas_() {
  return {
    documentos: function () {
      var ids = leerJson_('CARPETAS'); var out = []; var propias = {};
      Object.keys(CATEGORIA_CARPETA).forEach(function (cat) {
        var c = carpeta_('documentos/' + cat);
        propias[ids['documentos/' + cat]] = true;
        ficheros_(c, 3, function (f) { out.push({ id: f.getId(), nombre: f.getName(), categoria: cat, enlace: f.getUrl() }); });
      });
      // Lo que se deje suelto o en una carpeta nueva entra como «Otros», sin publicar.
      ficheros_(carpeta_('documentos'), 3, function (f) { out.push({ id: f.getId(), nombre: f.getName(), categoria: 'OTRO', enlace: f.getUrl() }); }, propias);
      return out;
    },
    escritos: function () {
      var ultimo = null;
      var elegir = function (f) {
        if ((/\.(tsv|csv|txt)$/i.test(f.getName()) || f.getMimeType() === 'application/vnd.google-apps.spreadsheet') && (!ultimo || f.getLastUpdated() > ultimo.getLastUpdated())) ultimo = f;
      };
      ficheros_(carpeta_('escritos'), 0, elegir);
      try {
        carpetasPorRuta_(RUTA_ESCRITOS).forEach(function (c) {
          ficheros_(c, 0, function (f) { if (PATRON_ESCRITOS.test(f.getName())) elegir(f); });
        });
      } catch (e) { console.error('No se pudo leer el dossier de escritos: ' + (e && e.message)); }
      return ultimo ? textoDe_(ultimo) : null;
    },
    banco: function () {
      var out = [];
      ficheros_(carpeta_('banco'), 0, function (f) { out.push({ id: f.getId(), nombre: f.getName(), texto: textoDe_(f) }); });
      return out;
    },
    archivarBanco: function (id) { DriveApp.getFileById(id).moveTo(carpeta_('procesados')); },
    // Los dos ficheros del libro de tesorería. Hasta «Revisar y reparar» la carpeta no existe: no es un error.
    tesoreria: function () {
      var out = { cuentas: null, familias: null };
      if (!leerJson_('CARPETAS').tesoreria) return out;
      // Drive admite nombres repetidos: vale el más reciente.
      var ultimos = {};
      ficheros_(carpeta_('tesoreria'), 0, function (f) {
        var m = /^(cuentas|familias)\.tsv$/i.exec(f.getName()); if (!m) return;
        var k = m[1].toLowerCase();
        if (!ultimos[k] || f.getLastUpdated() > ultimos[k].getLastUpdated()) ultimos[k] = f;
      });
      Object.keys(ultimos).forEach(function (k) { out[k] = textoDe_(ultimos[k]); });
      return out;
    },
  };
}
// Solo se comparte lo que está dentro de «Documentos», aunque alguien escriba otro identificador en la hoja.
// Cerrar el enlace vale esté donde esté el fichero: también si lo han sacado de la carpeta o está en la papelera.
function compartir_(id, publico) {
  var f;
  try { f = DriveApp.getFileById(id); } catch (e) {
    // Borrado del todo: ya no lo abre nadie. Si Drive falla por otra cosa, se vuelve a intentar.
    if (!publico && /no item|not found|no existe|no se ha encontrado|no se encontr|ningún elemento/i.test(String(e && e.message))) return;
    throw e;
  }
  if (!publico) {
    var abierto = f.getSharingAccess();
    if (abierto === DriveApp.Access.ANYONE_WITH_LINK || abierto === DriveApp.Access.ANYONE) f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW);
    return;
  }
  var raiz = carpeta_('documentos').getId();
  var dentro = false; var nivel = []; var ps = f.getParents();
  while (ps.hasNext()) nivel.push(ps.next());
  for (var i = 0; i < 6 && nivel.length && !dentro; i++) {
    var arriba = [];
    nivel.forEach(function (c) { if (c.getId() === raiz) dentro = true; else { var q = c.getParents(); while (q.hasNext()) arriba.push(q.next()); } });
    nivel = arriba;
  }
  if (!dentro) throw new Error('El documento no está en la carpeta Documentos');
  if (f.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
}

// ==================== PayPal (opcional) ====================
function crearPaypal_(db) {
  var p = props_(); var id = p.getProperty('PAYPAL_CLIENT_ID'); var clave = p.getProperty('PAYPAL_CLIENT_SECRET');
  if (!id || !clave) return null;
  var base = p.getProperty('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  var cache = CacheService.getScriptCache();
  // Con el identificador en la clave, al cambiar de cuenta no se reutiliza el permiso de la anterior.
  var claveTk = 'paypal_tk_' + (base.indexOf('sandbox') >= 0 ? 'sb' : 'lv') + '_' + id.slice(-12);
  var token = null;
  function pedir(metodo, ruta, cuerpo, repeticion, reintentado) {
    if (!token) { try { token = cache.get(claveTk); } catch (x) { token = null; } }
    if (!token) {
      var a = UrlFetchApp.fetch(base + '/v1/oauth2/token', { method: 'post', muteHttpExceptions: true, contentType: 'application/x-www-form-urlencoded', payload: 'grant_type=client_credentials', headers: { Authorization: 'Basic ' + Utilities.base64Encode(id + ':' + clave) } });
      if (a.getResponseCode() !== 200) throw new Error('PayPal no acepta las credenciales (' + a.getResponseCode() + ')');
      token = JSON.parse(a.getContentText()).access_token;
      if (token) { try { cache.put(claveTk, token, 1800); } catch (x) { /* sin cache */ } }
    }
    var o = { method: metodo, muteHttpExceptions: true, contentType: 'application/json', headers: { Authorization: 'Bearer ' + token } };
    if (repeticion) o.headers['PayPal-Request-Id'] = repeticion;
    if (cuerpo) o.payload = JSON.stringify(cuerpo);
    var r = UrlFetchApp.fetch(base + ruta, o);
    if (r.getResponseCode() === 401 && !reintentado) {
      token = null; try { cache.remove(claveTk); } catch (x) { /* caduca sola */ }
      return pedir(metodo, ruta, cuerpo, repeticion, true);
    }
    if (r.getResponseCode() >= 300) { var e = new Error('PayPal ha respondido ' + r.getResponseCode()); e.estado = r.getResponseCode(); throw e; }
    return JSON.parse(r.getContentText());
  }
  function leida(o) {
    var u = (o.purchase_units || [])[0] || {};
    var c = ((u.payments || {}).captures || [])[0];
    var m = c ? c.amount : u.amount || {};
    return { estado: c && o.status === 'COMPLETED' ? c.status : c ? 'PENDING' : o.status === 'COMPLETED' ? 'PENDING' : o.status, moneda: m.currency_code, importe: Number(m.value), pagoId: (c && c.custom_id) || u.custom_id };
  }
  return {
    sandbox: base.indexOf('sandbox') >= 0,
    crear: function (d) {
      var contexto = { user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING', brand_name: 'AFA CEIP Mediterráneo' };
      var app = urlApp_(db);
      if (app) { contexto.return_url = app; contexto.cancel_url = app; }
      var o = pedir('post', '/v2/checkout/orders', {
        intent: 'CAPTURE', application_context: contexto,
        purchase_units: [{ custom_id: d.pagoId, description: String(d.concepto).slice(0, 127), amount: { currency_code: 'EUR', value: Number(d.importe).toFixed(2) } }],
      }, 'crear-' + d.pagoId + '-' + aleatorio_().slice(0, 8));
      var l = (o.links || []).filter(function (x) { return x.rel === 'approve' || x.rel === 'payer-action'; })[0];
      if (!l) throw new Error('PayPal no ha dado el enlace de pago');
      return { ordenId: o.id, url: l.href };
    },
    comprobar: function (ordenId, soloMirar) {
      var ruta = '/v2/checkout/orders/' + encodeURIComponent(ordenId);
      var o = pedir('get', ruta);
      if (o.status === 'APPROVED' && !soloMirar) {
        var error = null;
        try { pedir('post', ruta + '/capture', {}, 'cobrar-' + ordenId); } catch (e) { error = e; }
        // Aunque el cobro dé error se vuelve a mirar: PayPal puede haberlo hecho igual.
        o = pedir('get', ruta);
        if (error && o.status !== 'COMPLETED') throw error;
      }
      return leida(o);
    },
  };
}
function urlApp_(db) {
  var f = (db || crearDb_(abrirHoja_(), true)).leer('config').filter(function (x) { return clave_(x.clave || x.id) === 'url_app'; })[0];
  return f && /^https:\/\/[^\s"'<>]+$/.test(String(f.valor).trim()) ? String(f.valor).trim() : '';
}

// ==================== Instalar y reparar ====================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('App AFA')
    .addItem('1. Instalar', 'instalar')
    .addItem('Sincronizar con las carpetas', 'sincronizar')
    .addItem('Revisar y reparar', 'reparar')
    .addItem('Ver enlace de la app', 'verEnlace')
    .addSeparator()
    .addItem('Cerrar todas las sesiones', 'cerrarSesiones')
    .addToUi();
}
function instalar() { return conTurno_('Instalación', preparar_); }
function reparar() { return conTurno_('Revisar y reparar', preparar_); }

function conTurno_(titulo, fn) {
  var c = LockService.getScriptLock();
  if (!c.tryLock(30000)) return avisar_(titulo, ['La app está ocupada. Espera un minuto y repite.']);
  try {
    var l = fn();
    SpreadsheetApp.flush();
    limpiarCacheInfo_(CacheService.getScriptCache());
    return avisar_(titulo, l);
  } catch (e) {
    if (!e || !e.sinTurno) throw e;
    return avisar_(titulo, [e.message]);
  } finally { c.releaseLock(); }
}
function avisar_(titulo, lineas) {
  var t = lineas.join('\n');
  try { SpreadsheetApp.getUi().alert(titulo, t, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { console.log(titulo + '\n' + t); }
  return t;
}

// Pregunta de sí o no. Sin pantalla (por ejemplo, desde el editor) la respuesta es no.
// Google suelta el candado mientras el cuadro está abierto: se vuelve a pedir antes de seguir escribiendo.
function preguntar_(titulo, texto) {
  var si;
  try { var ui = SpreadsheetApp.getUi(); si = ui.alert(titulo, texto, ui.ButtonSet.YES_NO) === ui.Button.YES; } catch (e) { return false; }
  if (!LockService.getScriptLock().tryLock(30000)) { var x = new Error('La app está ocupada. No se ha recuperado nada. Espera un minuto y repite.'); x.sinTurno = true; throw x; }
  return si;
}
// Copias de la hoja, de la más nueva a la más vieja.
function copias_() {
  var l = []; var fs = carpeta_('copias').getFiles();
  while (fs.hasNext()) { var f = fs.next(); if (/^Copia AFA \d{4}-\d{2}-\d{2}$/.test(f.getName()) && !f.isTrashed()) l.push(f); }
  return l.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
}
function filasDe_(hoja, t) {
  var v = hoja.getDataRange().getValues(); var m = mapa_(hoja, t, v);
  return m.n ? v.slice(m.fila).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); }).length : 0;
}
// Pestañas perdidas: se traen de una «Copia de …» pegada en la hoja o de la última copia diaria que las tenga. Siempre pregunta antes.
function recuperar_(ss, hecho) {
  var faltan = perdidas_(ss);
  if (!faltan.length) return;
  var copias = []; try { copias = copias_().slice(0, 10); } catch (e) { /* sin carpeta de copias */ }
  var libros = {}; var planes = []; var sin = [];
  faltan.forEach(function (t) {
    var pegada = ss.getSheets().filter(function (h) { return /^(copiade|copyof)/.test(titulo_(h.getName())) && titulo_(h.getName()).replace(/^(copiade|copyof)/, '').replace(/\d+$/, '') === titulo_(t) && filasDe_(h, t) > 0; })[0];
    if (pegada) return void planes.push({ t: t, hoja: pegada, aqui: true, de: 'la pestaña «' + pegada.getName() + '»', n: filasDe_(pegada, t) });
    for (var i = 0; i < copias.length; i++) {
      var id = copias[i].getId();
      try { libros[id] = libros[id] || SpreadsheetApp.openById(id); } catch (e) { continue; }
      var h = libros[id].getSheets().filter(function (x) { return titulo_(x.getName()) === titulo_(t); })[0];
      var n = h ? filasDe_(h, t) : 0;
      if (n) return void planes.push({ t: t, hoja: h, de: '«' + copias[i].getName() + '»', n: n });
    }
    sin.push(t);
  });
  if (planes.length && preguntar_('Faltan pestañas', 'Se pueden recuperar:\n' + planes.map(function (p) { return guion_(p.t + ': ' + p.n + ' filas, de ' + p.de); }).join('\n')
    + '\n\nLo que se guardó después de esa copia no estará. Si se acaban de borrar, responde No y usa Archivo > Historial de versiones: ahí está todo.\n\n¿Recuperarlas ahora?')) {
    planes.forEach(function (p) {
      var h = p.aqui ? p.hoja : p.hoja.copyTo(ss);
      h.setName(p.t);
      if (OCULTAS.indexOf(p.t) >= 0) h.hideSheet();
      hecho.push('Pestaña recuperada: ' + p.t + ' (' + p.n + ' filas, de ' + p.de + '). Revisa lo posterior a esa copia');
    });
  }
  if (sin.length && preguntar_('Faltan pestañas', 'No hay ninguna copia con datos de: ' + sin.join(', ') + '.\nPrueba antes con Archivo > Historial de versiones.\n\n¿Crearlas vacías? Lo que tenían se da por perdido.')) {
    sin.forEach(function (t) { crearPestana_(ss, t); hecho.push('Pestaña creada vacía: ' + t); });
  }
}
// Se puede repetir siempre: crea lo que falta y no borra nada.
function preparar_() {
  var hecho = []; var mal = []; var p = props_();
  function paso(nombre, fn) { try { fn(); } catch (e) { if (e && e.sinTurno) throw e; console.error(e && e.stack ? e.stack : e); mal.push(nombre + ': ' + (e && e.message)); } }

  var ss = null;
  try { if (p.getProperty('HOJA_ID')) { ss = abrirHoja_(); if (DriveApp.getFileById(ss.getId()).isTrashed()) ss = null; } } catch (e) { ss = null; }
  var nueva = !ss;
  if (nueva) ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.create('AFA App');
  // Con otra cuenta se crearían carpetas y activadores propios, y la app dejaría de hacer copias.
  var dueno = ss.getOwner && ss.getOwner(); var yo = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (dueno && dueno.getEmail() && yo && String(dueno.getEmail()).toLowerCase() !== yo) return ['No se ha cambiado nada. Hazlo con la cuenta dueña de la hoja (' + dueno.getEmail() + ').'];
  if (nueva) {
    p.setProperty('HOJA_ID', ss.getId());
    hecho.push('Hoja conectada: ' + ss.getName());
  }
  if (!p.getProperty('SECRETO')) hecho.push('Clave de seguridad creada');
  secreto_('SECRETO'); secreto_('SECRETO_SESION');

  paso('Carpetas', function () { prepararCarpetas_(ss, hecho); });
  paso('Pestañas perdidas', function () { recuperar_(ss, hecho); });
  var ids = leerJson_('PESTANAS');
  Object.keys(AFALogica.TABLAS).forEach(function (t) { paso('Pestaña ' + t, function () { prepararPestana_(ss, t, ids, hecho); }); });
  p.setProperty('PESTANAS', JSON.stringify(ids));
  paso('Pestaña vacía', function () {
    ss.getSheets().forEach(function (h) { if (/^(hoja|sheet|full) ?1$/i.test(h.getName()) && h.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(h); });
  });

  var env = crearEnv_(false);
  paso('Configuración', function () {
    var hay = {}; env.db.leer('config').forEach(function (f) { hay[clave_(f.clave || f.id)] = true; });
    var C = AFALogica.CONFIG_INICIAL;
    var faltan = Object.keys(C).filter(function (k) { return !hay[k]; });
    env.db.insertarVarios('config', faltan.map(function (k) { return { id: k, clave: k, valor: C[k][0], nota: C[k][1] }; }));
    if (faltan.length) hecho.push('Configuración añadida: ' + faltan.join(', '));
  });
  paso('Junta', function () {
    if (env.db.leer('junta').some(function (j) { return /^presiden/.test(clave_(j.cargo)); })) return;
    var yo = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
    if (!yo) return;
    env.db.insertar('junta', { id: aleatorio_().slice(0, 20), email: yo, nombre: '', cargo: 'Presidencia' });
    hecho.push('Añadido a la Junta con cargo Presidencia: ' + yo);
  });
  paso('Tarea diaria', function () {
    if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'tareaDiaria'; })) return;
    ScriptApp.newTrigger('tareaDiaria').timeBased().everyDays(1).atHour(5).create();
    hecho.push('Tarea diaria activada (hacia las 5 de la mañana)');
  });
  paso('Cambios a mano', function () { if (avisarCambios_(ss)) hecho.push('Los cambios a mano en la hoja se ven al momento'); });
  SpreadsheetApp.flush();
  var revisar = [];
  paso('Datos de cada pestaña', function () { apuntarConDatos_(ss); });
  paso('Repaso de datos', function () { revisar = AFALogica.crearApi(crearEnv_(false)).tareas.revisar(); });

  return [].concat(hecho.length ? ['HECHO'].concat(hecho.map(guion_)) : ['Todo estaba en su sitio.'],
    revisar.length ? ['', 'PARA REVISAR'].concat(revisar.slice(0, 25).map(guion_)) : [],
    mal.length ? ['', 'NO SE HA PODIDO'].concat(mal.map(guion_)) : []);
}
function guion_(x) { return '- ' + x; }

function prepararCarpetas_(ss, hecho) {
  var ids = leerJson_('CARPETAS');
  function asegurar(clave, nombre, padre) {
    var c = null;
    try { c = ids[clave] ? DriveApp.getFolderById(ids[clave]) : null; if (c && c.isTrashed()) c = null; } catch (e) { c = null; }
    if (!c) {
      // Si ya hay una con ese nombre dentro de la carpeta de la app, se aprovecha.
      var it = padre.getFoldersByName(nombre);
      while (!c && it.hasNext()) { var x = it.next(); if (!x.isTrashed()) c = x; }
      if (!c) { c = padre.createFolder(nombre); hecho.push('Carpeta creada: ' + nombre); }
      ids[clave] = c.getId();
    }
    return c;
  }
  var raiz = asegurar('raiz', 'APP AFA', DriveApp.getRootFolder());
  var docs = asegurar('documentos', 'Documentos', raiz);
  Object.keys(CATEGORIA_CARPETA).forEach(function (cat) { asegurar('documentos/' + cat, CATEGORIA_CARPETA[cat], docs); });
  asegurar('escritos', 'Escritos', raiz);
  asegurar('procesados', 'Procesados', asegurar('banco', 'Banco', raiz));
  asegurar('copias', 'Copias', raiz);
  asegurar('tesoreria', 'Tesorería', raiz);
  props_().setProperty('CARPETAS', JSON.stringify(ids));
  // La hoja se mete en la carpeta solo la primera vez: si luego la mueven, se respeta.
  if (!props_().getProperty('HOJA_COLOCADA')) { DriveApp.getFileById(ss.getId()).moveTo(raiz); props_().setProperty('HOJA_COLOCADA', 'SI'); }
}

function prepararPestana_(ss, t, ids, hecho) {
  var hoja = buscarPestana_(ss, t); var nueva = !hoja;
  if (nueva && perdida_(indice_(ss), t)) throw new Error('falta y tenía datos. No se ha creado vacía. Repite «Revisar y reparar» y acepta recuperarla, o usa Archivo > Historial de versiones');
  if (nueva) { hoja = crearPestana_(ss, t); hecho.push('Pestaña creada: ' + t); }
  ids[t] = hoja.getSheetId();
  var m = mapa_(hoja, t, hoja.getDataRange().getValues());
  if (!m.n) { // se han llevado la cabecera entera: se pone encima, sin pisar nada
    if (hoja.getLastRow() > 0) hoja.insertRowsBefore(1, 1);
    m = { fila: 1, cols: {}, n: 0 };
    var campos = AFALogica.TABLAS[t];
    if (hoja.getMaxColumns() < campos.length) hoja.insertColumnsAfter(hoja.getMaxColumns(), campos.length - hoja.getMaxColumns());
    hoja.getRange(1, 1, 1, campos.length).setValues([campos]);
    campos.forEach(function (k, i) { m.cols[k] = i + 1; });
    if (!nueva) hecho.push('Cabecera repuesta en ' + t + '. Comprueba que cada dato está bajo su título');
  } else {
    var faltan = completarColumnas_(hoja, t, m);
    if (faltan.length && !nueva) hecho.push('Columnas repuestas en ' + t + ': ' + faltan.join(', '));
  }
  var alto = Math.max(1, hoja.getMaxRows() - m.fila);
  Object.keys(m.cols).forEach(function (k) {
    var r = hoja.getRange(m.fila + 1, m.cols[k], alto, 1);
    r.setNumberFormat(numerica_(k) ? 'General' : '@');
    var v = valores_(t, k);
    if (v) r.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(v, true).setAllowInvalid(true).setHelpText('Elige: ' + v.join(', ')).build());
  });
  hoja.setFrozenRows(m.fila);
  hoja.getRange(m.fila, 1, 1, hoja.getLastColumn()).setFontWeight('bold').setBackground('#17647F').setFontColor('#FFFFFF');
  var ya = hoja.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(function (x) { return x.getDescription() === 'App AFA'; });
  if (!ya) hoja.getRange(m.fila, 1, 1, hoja.getLastColumn()).protect().setDescription('App AFA').setWarningOnly(true);
  if (nueva && OCULTAS.indexOf(t) >= 0) hoja.hideSheet();
}
// Valores cerrados de una columna, para el desplegable.
function valores_(t, k) {
  if (AFALogica.SINO.indexOf(k) >= 0) return ['SI', 'NO'];
  if (t === 'junta' && k === 'cargo') return AFALogica.CARGOS_JUNTA;
  if (k === 'estado' && AFALogica.ESTADOS[t]) return AFALogica.ESTADOS[t];
  var e = (AFALogica.ESQUEMAS[t] || {})[k];
  return e && e[0].indexOf('|') > 0 ? e[0].split('|') : null;
}

// ==================== Menú y tarea diaria ====================
// Lo que la Junta cambia a mano en la hoja se ve al momento. onEdit avisa solo; borrar o insertar filas, con el activador.
function onEdit() { olvidarPublico_(); }
function alCambiarHoja() { olvidarPublico_(); }
function olvidarPublico_() {
  var c = CacheService.getScriptCache();
  limpiarCacheInfo_(c); c.put('panel_v', String(Date.now()), 21600);
}
function avisarCambios_(ss) {
  if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'alCambiarHoja'; })) return false;
  ScriptApp.newTrigger('alCambiarHoja').forSpreadsheet(ss).onChange().create();
  return true;
}
function sincronizar() {
  return conTurno_('Sincronizar', function () {
    var r = AFALogica.crearApi(crearEnv_(false)).tareas.sincronizar('hoja');
    CacheService.getScriptCache().put('panel_v', String(Date.now()), 21600);
    var l = ['Documentos nuevos: ' + r.documentos.nuevos, 'Documentos retirados: ' + r.documentos.retirados, 'Documentos sin publicar: ' + r.documentos.sinPublicar];
    if (r.escritos) {
      l.push('Escritos nuevos: ' + r.escritos.altas + '. Actualizados: ' + r.escritos.actualizadas);
      if (r.escritos.revisar && r.escritos.revisar.length) l.push('Escritos ya publicados con cambios en el registro (revisar): ' + r.escritos.revisar.join(', '));
    }
    l.push('Ingresos del banco nuevos: ' + r.banco.ingresos);
    var tc = r.tesoreria.cuentas, tf = r.tesoreria.familias;
    if (tc) l.push('Cuentas de tesorería con cambios: ' + tc.cambios + '. Retiradas: ' + tc.retirados + '. Ocultadas las metidas a mano: ' + tc.ocultados);
    if (tf) {
      l.push('Familias del libro: ' + tf.enLibro + '. Socias en la app: ' + tf.enApp + '. Altas: ' + tf.altas + '. Marcadas como pagadas: ' + tf.marcadas);
      if (tf.sobran.length) l.push('Socias en la app que no están en el libro: ' + tf.sobran.join(', '));
      tf.errores.forEach(function (e) { l.push('Revisar. ' + guion_(e)); });
    }
    if (r.banco.noLeidos) l.push('Ficheros del banco que no se pueden leer (guárdalos en CSV): ' + r.banco.noLeidos);
    if (r.banco.sinIngresos) l.push('Ficheros del banco sin ningún ingreso legible (siguen en la carpeta): ' + r.banco.sinIngresos);
    if (r.banco.lineas) l.push('Líneas del banco con un importe que no se entiende (el fichero sigue en la carpeta): ' + r.banco.lineas);
    return l.concat(r.errores.length ? ['', 'CON PROBLEMAS'].concat(r.errores.map(guion_)) : []);
  });
}
function verEnlace() {
  var app = ''; try { app = urlApp_(); } catch (e) { /* todavía sin instalar */ }
  var s = ScriptApp.getService().getUrl();
  return avisar_('Enlace de la app', [
    app ? 'App para las familias: ' + app : 'Falta la dirección de la app. Escríbela en la pestaña config, fila url_app.', '',
    s ? 'Dirección del servicio (para config.js, debe acabar en /exec): ' + s : 'Falta publicar el servicio: Implementar > Nueva implementación.',
  ]);
}
function cerrarSesiones() {
  props_().setProperty('SECRETO_SESION', aleatorio_() + aleatorio_());
  return avisar_('Sesiones cerradas', ['Todas las personas tendrán que volver a entrar con un código.']);
}
function tareaDiaria() {
  var c = LockService.getScriptLock();
  if (!c.tryLock(60000)) return;
  var api = null; var bien = function (f) { try { f(); SpreadsheetApp.flush(); } catch (e) { console.error(e && e.stack ? e.stack : e); } };
  try {
    api = AFALogica.crearApi(crearEnv_(false)); var tareas = api.tareas;
    // Cada tarea va aparte: si una falla, las demás se hacen igual.
    [copiaDiaria_, podarVistos_, function () { apuntarConDatos_(abrirHoja_()); }, tareas.revisar, function () { tareas.sincronizar('tarea diaria'); }, tareas.cobrarPaypal, tareas.caducarReservas, tareas.caducarTienda, tareas.recordarPagosTienda, tareas.recordarTurnos, function () { avisarCambios_(abrirHoja_()); }].forEach(bien);
    limpiarCacheInfo_(CacheService.getScriptCache());
  } finally { c.releaseLock(); }
  // Los correos, con el candado suelto.
  bien(function () { api.terminar({}, turno_); });
  bien(function () { api.tareas.procesarCola(turno_); });
  avisarPerdida_();
}
function podarVistos_() {
  var p = props_(); var todas = p.getProperties(); var limite = Date.now() - 180 * 86400000;
  Object.keys(todas).forEach(function (k) {
    if (k.indexOf('visto_') !== 0) return;
    var ts = Number(todas[k]);
    if (!ts || isNaN(ts) || ts < limite) p.deleteProperty(k);
  });
}
function copiaDiaria_() {
  // Con una pestaña perdida no se copia ni se retira ninguna copia: la buena es la de antes.
  var faltan = perdidas_(abrirHoja_()); if (faltan.length) throw new Error('Sin copia: falta ' + faltan.join(', '));
  var carpeta = carpeta_('copias'); var nombre = 'Copia AFA ' + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
  if (!carpeta.getFilesByName(nombre).hasNext()) DriveApp.getFileById(props_().getProperty('HOJA_ID')).makeCopy(nombre, carpeta);
  copias_().slice(COPIAS).forEach(function (f) { f.setTrashed(true); });
}
