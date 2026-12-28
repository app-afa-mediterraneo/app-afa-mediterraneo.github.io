(function () {
  'use strict';

  var URL_CAMPANA = 'https://app-afa-mediterraneo.github.io/climatizacion/';
  var STORAGE_KEY = 'afa_clima_lang';
  var TEXTOS = {
    es: {
      titulo: 'Climatización en las aulas — AFA CEIP Mediterráneo',
      imgSrc: 'invassat-es.png',
      imgAlt: 'Extracto literal del informe del INVASSAT (EVR/2026/2226/46, pág. 33) de 25 de septiembre de 2026: de 28,2 a 30,8 °C, los 26 espacios medidos no cumplen el RD 486/1997; concluye que se deben adoptar medidas activas de climatización con prioridad 3 (corto plazo).',
      copiado: 'Enlace copiado: ' + URL_CAMPANA,
      copiaError: 'No se pudo copiar automáticamente. Enlace: ' + URL_CAMPANA
    },
    va: {
      titulo: 'Climatització a les aules — AFA CEIP Mediterráneo',
      imgSrc: 'invassat-va.png',
      imgAlt: 'Extracte literal de l’informe de l’INVASSAT (EVR/2026/2226/46, pàg. 33) de 25 de setembre de 2026: de 28,2 a 30,8 °C, els 26 espais mesurats no compleixen el RD 486/1997; conclou que s’han d’adoptar mesures actives de climatització amb prioritat 3 (curt termini).',
      copiado: 'Enllaç copiat: ' + URL_CAMPANA,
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
      navigator.clipboard.writeText(URL_CAMPANA).then(ok, function () {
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
      ta.value = URL_CAMPANA;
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

  function iniciar() {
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
