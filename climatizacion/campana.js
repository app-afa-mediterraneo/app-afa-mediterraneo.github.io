(function () {
  'use strict';

  var URL_CAMPANA = 'https://app-afa-mediterraneo.github.io/climatizacion/';
  function enlace() { return URL_CAMPANA + (idiomaActual === 'va' ? '?lang=va' : ''); }
  var STORAGE_KEY = 'afa_clima_lang';
  var TEXTOS = {
    es: {
      titulo: 'Climatización en las aulas — AFA CEIP Mediterráneo',
      imgSrc: 'invassat-es.png',
      imgAlt: 'Extracto literal del informe del INVASSAT (EVR/2026/2226/46, pág. 33), con mediciones del 25 de septiembre de 2026: de 28,2 a 30,8 °C, los 26 espacios medidos no cumplen el RD 486/1997; concluye que se deben adoptar medidas activas de climatización con prioridad 3 (corto plazo).',
      copiado: 'Enlace copiado: ' + URL_CAMPANA,
      copiaError: 'No se pudo copiar automáticamente. Enlace: ' + URL_CAMPANA
    },
    va: {
      titulo: 'Climatització a les aules — AFA CEIP Mediterráneo',
      imgSrc: 'invassat-va.png',
      imgAlt: 'Extracte literal de l’informe de l’INVASSAT (EVR/2026/2226/46, pàg. 33), amb mesuraments del 25 de setembre de 2026: de 28,2 a 30,8 °C, els 26 espais mesurats no complixen el RD 486/1997; conclou que s’han d’adoptar mesures actives de climatització amb prioritat 3 (curt termini).',
      copiado: 'Enllaç copiat: ' + URL_CAMPANA + '?lang=va',
      copiaError: 'No s’ha pogut copiar automàticament. Enllaç: ' + URL_CAMPANA
    }
  };

  var idiomaActual = 'es';

  function detectarIdiomaInicial() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = params.get('lang');
      if (q === 'va' || q === 'es') return q;
    } catch (_) {}
    try {
      var guardado = window.localStorage.getItem(STORAGE_KEY);
      if (guardado === 'va' || guardado === 'es') return guardado;
    } catch (_) {}
    var nav = (navigator.language || '').toLowerCase();
    if (nav.indexOf('ca') === 0 || nav.indexOf('va') === 0) return 'va';
    return 'es';
  }

  function aplicarIdioma(lang, guardar) {
    if (lang !== 'es' && lang !== 'va') lang = 'es';
    idiomaActual = lang;
    document.documentElement.lang = lang === 'va' ? 'ca-ES-valencia' : 'es';
    document.title = TEXTOS[lang].titulo;

    var bloques = document.querySelectorAll('[data-lang]');
    for (var i = 0; i < bloques.length; i++) {
      var el = bloques[i];
      el.hidden = el.getAttribute('data-lang') !== lang;
    }

    var botones = document.querySelectorAll('[data-set-lang]');
    for (var j = 0; j < botones.length; j++) {
      var b = botones[j];
      b.setAttribute('aria-pressed', b.getAttribute('data-set-lang') === lang ? 'true' : 'false');
    }

    var img = document.getElementById('img-invassat');
    if (img) {
      img.src = TEXTOS[lang].imgSrc;
      img.alt = TEXTOS[lang].imgAlt;
    }

    if (guardar) {
      try { window.localStorage.setItem(STORAGE_KEY, lang); } catch (_) {}
    }
  }

  function avisar(id, texto) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = texto;
  }

  function copiarEnlace(idEstado) {
    var ok = function () { avisar(idEstado, TEXTOS[idiomaActual].copiado); };
    var mal = function () { avisar(idEstado, TEXTOS[idiomaActual].copiaError); };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(enlace()).then(ok, function () {
        if (copiaRespaldo()) ok();
        else mal();
      });
      return;
    }
    if (copiaRespaldo()) ok();
    else mal();
  }

  function copiaRespaldo() {
    try {
      var ta = document.createElement('textarea');
      ta.value = enlace();
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var hecho = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(hecho);
    } catch (_) {
      return false;
    }
  }

  // Las cifras salen del panel de tesorería a través del servidor de la app. Sin respuesta, el bloque no se enseña.
  function cargarCifras() {
    var url = (window.AFA_CONFIG || {}).apiUrl;
    if (!url) return;
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'campana.cifras', data: {} }), redirect: 'follow', credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (r && r.ok) pintarCifras(r.data); })
      .catch(function () {});
  }

  function euros(n) {
    var partes = (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0).split('.');
    return partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (partes[1] ? ',' + partes[1] : '') + '\u00a0€';
  }

  function poner(nombre, texto) {
    var nodos = document.querySelectorAll('[data-cifra="' + nombre + '"]');
    for (var i = 0; i < nodos.length; i++) nodos[i].textContent = texto;
  }

  // Total acumulado al cerrar cada semana (lunes a domingo). Cada lunes se añade la semana que acaba de cerrar.
  var SEMANAS_CERRADAS = { 1: 995, 2: 1545 };
  var DIA = 86400000;
  var PRIMER_LUNES = Date.UTC(2026, 11, 14);

  function pintarSemanas(d) {
    var lista = document.getElementById('avance-semanas');
    var f = String(d.fecha).split('-');
    if (!lista || !lista.appendChild || f.length !== 3) return;
    var actual = Math.max(1, Math.floor((Date.UTC(+f[0], f[1] - 1, +f[2]) - PRIMER_LUNES) / (7 * DIA)) + 1);
    var dia = function (ms) { var x = new Date(ms); return x.getUTCDate() + '/' + (x.getUTCMonth() + 1); };
    var datos = [];
    for (var n = 1; n <= actual; n++) {
      var total = n === actual ? d.recaudado : SEMANAS_CERRADAS[n];
      if (typeof total !== 'number') continue;
      var lunes = PRIMER_LUNES + (n - 1) * 7 * DIA;
      datos.push({ rango: dia(n === 1 ? PRIMER_LUNES + DIA : lunes) + ' – ' + dia(lunes + 6 * DIA), total: total });
    }
    var tope = Math.max.apply(null, datos.map(function (x) { return x.total; })) || 1;
    lista.textContent = '';
    datos.forEach(function (x) {
      var li = document.createElement('li');
      var cifra = document.createElement('strong');
      var barra = document.createElement('span');
      var rango = document.createElement('small');
      cifra.textContent = euros(x.total);
      barra.style.height = Math.round(x.total / tope * 110) + 'px';
      barra.setAttribute('aria-hidden', 'true');
      rango.textContent = x.rango;
      li.appendChild(cifra); li.appendChild(barra); li.appendChild(rango);
      lista.appendChild(li);
    });
  }

  function pintarCifras(d) {
    if (!d || typeof d.recaudado !== 'number' || !(d.objetivo > 0) || typeof d.aportaciones !== 'number') return;
    var pct = Math.floor(d.recaudado / d.objetivo * 100);
    poner('recaudado', euros(d.recaudado));
    poner('objetivo', euros(d.objetivo));
    poner('porcentaje', pct + ' %');
    poner('aportaciones', String(d.aportaciones));
    poner('fecha', String(d.fecha).split('-').reverse().join('/'));
    var barra = document.getElementById('avance-barra');
    if (barra) barra.value = Math.min(100, pct);
    var bloque = document.getElementById('avance');
    if (bloque) bloque.hidden = false;
    pintarSemanas(d);
  }

  // Días de calendario entre hoy y una fecha AAAA-MM-DD, sin que cuente la hora.
  function diasHasta(fecha) {
    var p = fecha.split('-');
    var hoy = new Date();
    return Math.round((Date.UTC(+p[0], p[1] - 1, +p[2]) - Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
  }

  function pintarDias() {
    var desde = document.querySelectorAll('[data-dias-desde]');
    for (var i = 0; i < desde.length; i++) {
      var pasados = -diasHasta(desde[i].getAttribute('data-dias-desde'));
      if (pasados > 0) desde[i].textContent = String(pasados);
    }
    var hasta = document.querySelectorAll('[data-dias-hasta]');
    for (var j = 0; j < hasta.length; j++) {
      var quedan = diasHasta(hasta[j].getAttribute('data-dias-hasta'));
      if (quedan > 1) {
        hasta[j].textContent = hasta[j].getAttribute('data-texto').replace('{n}', String(quedan));
        hasta[j].hidden = false;
      }
    }
  }

  // En el móvil, los botones se quedan abajo mientras no se vean los de arriba ni los del final.
  function vigilarBarra() {
    var barra = document.getElementById('barra-movil');
    if (!barra || typeof window.IntersectionObserver !== 'function') return;
    var visibles = {};
    var ojo = new window.IntersectionObserver(function (entradas) {
      for (var i = 0; i < entradas.length; i++) visibles[entradas[i].target.id] = entradas[i].isIntersecting;
      barra.hidden = Boolean(visibles.inicio || visibles.aportar);
    });
    ojo.observe(document.getElementById('inicio'));
    ojo.observe(document.getElementById('aportar'));
  }

  function iniciar() {
    cargarCifras();
    pintarDias();
    vigilarBarra();
    aplicarIdioma(detectarIdiomaInicial(), false);

    var botonesIdioma = document.querySelectorAll('[data-set-lang]');
    for (var i = 0; i < botonesIdioma.length; i++) {
      botonesIdioma[i].addEventListener('click', function () {
        aplicarIdioma(this.getAttribute('data-set-lang'), true);
      });
    }

    var botonesCopiar = document.querySelectorAll('[data-copiar-enlace]');
    for (var j = 0; j < botonesCopiar.length; j++) {
      botonesCopiar[j].addEventListener('click', function () {
        copiarEnlace(this.getAttribute('data-estado'));
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
