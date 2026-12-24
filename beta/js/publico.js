// Solo en la beta: lee en directo lo que la app real enseña sin iniciar sesión. Nunca escribe nada allí.
(function () {
  'use strict';
  const URL_REAL = 'https://script.google.com/macros/s/AKfycbwjhq-OW7UUYHT6znKQZLWhqyrmMyceaSTuaHJeUah_Huy2Ezzgs45CKmCz3PV1bqI1/exec';
  function leer(action) {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), 12000);
    return fetch(URL_REAL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: {} }), redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: corte.signal })
      .then((r) => r.json()).then((r) => (r.ok ? r.data : null)).catch(() => null).finally(() => clearTimeout(reloj));
  }
  globalThis.AFAPublico = () => Promise.all([leer('info.publica'), leer('campana.panel')]).then((r) => { globalThis.AFA_PUBLICO = { info: r[0], panel: r[1] }; });
})();
