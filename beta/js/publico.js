// Solo en la beta: lee en directo lo que la app real enseña sin iniciar sesión. Nunca escribe nada allí.
(function () {
  'use strict';
  const URL_REAL = 'https://script.google.com/macros/s/AKfycbwjhq-OW7UUYHT6znKQZLWhqyrmMyceaSTuaHJeUah_Huy2Ezzgs45CKmCz3PV1bqI1/exec';
  function leer(action) {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), 12000);
    return fetch(URL_REAL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: {} }), redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: corte.signal })
      .then((r) => r.json()).then((r) => (r.ok && !r.data.beta && r.data.html !== '' ? r.data : null)).catch(() => null).finally(() => clearTimeout(reloj));
  }
  globalThis.AFAPublico = () => {
    // El servidor tarda unos segundos: se avisa para que no parezca una página en blanco.
    const espera = document.createElement('p');
    espera.textContent = 'Cargando las cifras reales… / Carregant les xifres reals…';
    espera.setAttribute('style', 'position:fixed;top:45%;left:0;right:0;margin:0;padding:0 24px;text-align:center;color:#17647F;font-family:sans-serif;z-index:99');
    document.body.appendChild(espera);
    return Promise.all([leer('info.publica'), leer('campana.panel')]).then((r) => { globalThis.AFA_PUBLICO = { info: r[0], panel: r[1] }; espera.remove(); });
  };
})();
