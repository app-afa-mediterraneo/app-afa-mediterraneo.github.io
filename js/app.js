/* AFA CEIP Mediterráneo · núcleo del cliente: API, navegación, idioma y componentes. */
(function () {
  'use strict'

  var CONFIG = window.AFA_CONFIG || { apiUrl: '' }
  var DEMO = !CONFIG.apiUrl
  var AFA = (window.AFA = window.AFA || {})
  var pantallas = {}
  var memoria = {} // params no serializables de la última navegación
  var turno = 0 // evita que una pantalla lenta pinte sobre otra más nueva
  var demo = null

  /* ---------- Almacén local (tolera modo privado) ---------- */
  // La demo puede publicarse junto a la app (carpeta beta): cada una guarda lo suyo.
  var almacen = {
    leer: function (k) { try { return localStorage.getItem((DEMO ? 'afa_demo_' : 'afa_app_') + k) } catch (e) { return null } },
    poner: function (k, v) { try { var clave = (DEMO ? 'afa_demo_' : 'afa_app_') + k; v == null ? localStorage.removeItem(clave) : localStorage.setItem(clave, v) } catch (e) { /* sin almacenamiento */ } }
  }
  AFA.almacen = almacen
  AFA.demo = DEMO
  AFA.sesion = null
  AFA.lang = almacen.leer('lang') === 'va' ? 'va' : 'es'
  var token = almacen.leer('token')

  AFA.t = function (va, es) { return AFA.lang === 'es' ? (es == null ? va : es) : va }
  // Campo bilingüe de una fila: tr(aviso, 'titulo') → titulo_va o titulo_es, con el otro idioma de reserva.
  AFA.tr = function (fila, clave) {
    if (!fila) return ''
    var otro = AFA.lang === 'es' ? 'va' : 'es'
    return String(fila[clave + '_' + AFA.lang] || fila[clave + '_' + otro] || fila[clave] || '')
  }

  /* ---------- Enlaces ---------- */
  // Los enlaces que vienen de la hoja solo se abren si son https.
  AFA.enlaceSeguro = function (url) {
    try {
      var u = new URL(String(url || '').trim())
      return u.protocol === 'https:' && !u.username && !u.password ? u.href : null
    } catch (e) { return null }
  }
  // PayPal: solo https y solo paypal.com o www.paypal.com. Todo enlace, QR o redirección de pago pasa por aquí.
  // La web de pruebas (sandbox) solo vale si el servicio dice que está en ese entorno.
  AFA.paypalSandbox = false
  AFA.urlPaypal = function (url) {
    var s = AFA.enlaceSeguro(url)
    if (!s) return null
    var u = new URL(s)
    return (u.hostname === 'paypal.com' || u.hostname === 'www.paypal.com' || (AFA.paypalSandbox && u.hostname === 'www.sandbox.paypal.com')) && !u.port ? u.href : null
  }
  AFA.esPaypal = function (url) { return AFA.urlPaypal(url) !== null }
  function hrefPermitido(v) {
    v = String(v)
    return /^(https:|mailto:|tel:|blob:|#)/i.test(v) ? v : null
  }

  /* ---------- DOM ---------- */
  function anadir(el, hijos) {
    hijos.forEach(function (c) {
      if (c == null || c === false || c === true) return
      if (Array.isArray(c)) return anadir(el, c)
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)))
    })
    return el
  }
  AFA.h = function (tag, props) {
    var el = document.createElement(tag)
    var p = props || {}
    Object.keys(p).forEach(function (k) {
      var v = p[k]
      if (v == null || v === false) return
      if (/^on/i.test(k) && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v)
      else if (/^on/i.test(k) || /^(innerHTML|outerHTML|srcdoc)$/i.test(k)) return
      else if (k === 'class' || k === 'className') el.className = v
      else if (k === 'style') { if (typeof v === 'object') Object.keys(v).forEach(function (s) { s.indexOf('-') >= 0 ? el.style.setProperty(s, v[s]) : (el.style[s] = v[s]) }); else el.style.cssText = v }
      else if (k === 'dataset') Object.keys(v).forEach(function (d) { el.dataset[d] = v[d] })
      else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled' || k === 'textContent') { el[k] = v; if (k === 'checked') el.defaultChecked = !!v }
      else if (k === 'htmlFor') el.htmlFor = v
      else if (k === 'href') { var u = hrefPermitido(v); if (u) el.setAttribute('href', u) }
      else el.setAttribute(k, v === true ? '' : v)
    })
    return anadir(el, Array.prototype.slice.call(arguments, 2))
  }
  var h = AFA.h
  var SVG = 'http://www.w3.org/2000/svg'
  function svg(tag, attrs, hijos) {
    var el = document.createElementNS(SVG, tag)
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]) })
    ;(hijos || []).forEach(function (c) { el.appendChild(c) })
    return el
  }

  /* ---------- Iconos (trazo, 24×24) ---------- */
  var ICONOS = {
    inicio: 'M3 11 12 3.5 21 11M5.5 9.5V20h4.5v-6h4v6h4.5V9.5',
    avisos: 'M4 10v4h3l7 4.5v-13L7 10H4ZM17.5 9a4 4 0 0 1 0 6M8 14.5l1.5 5h2.5l-1.2-3.4',
    agenda: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4M8 14h2M14 14h2M8 17h2',
    cole: 'M3 20.5h18M5 20.5V10l7-5 7 5v10.5M10 20.5v-5h4v5M12 9.5h.01',
    comedor: 'M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 13.5V21M17 13.5c-2 0-3-1.5-3-5S15.5 3 17 3z',
    extraescolares: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 9.5c5 1 11 5.5 12.5 10.7M9 3.6c1 5 6 9 11.7 10.2',
    carnet: 'M3 5.5h18v13H3zM8.5 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5.5 16c.5-1.7 5.5-1.7 6 0M14.5 10h4M14.5 13.5h4',
    pagos: 'M3 6h18v12.5H3zM3 10h18M6.5 15h4',
    clima: 'M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25 3.8 16.75M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5',
    loteria: 'M3 8.5V6h18v2.5a3.5 3.5 0 0 0 0 7V18H3v-2.5a3.5 3.5 0 0 0 0-7ZM14.5 6v2M14.5 11v2M14.5 16v2',
    tienda: 'M5 8h14l1 12.5H4zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5',
    comercios: 'M4 11v9.5h16V11M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM9.5 20.5V15h5v5.5',
    documentos: 'M6 3h8l4.5 4.5V21H6zM14 3v5h4.5M9 12.5h6.5M9 16h6.5',
    contacto: 'M3.5 5h17v12H11l-4.5 4v-4h-3zM8 9.5h8M8 13h5',
    encuestas: 'M4.5 20.5V11M10 20.5V4M15.5 20.5v-7M20.5 20.5V8M3 20.5h19',
    asambleas: 'M4 12.5h16v8H4zM7.5 12.5V4h9v8.5M10 8.5l1.5 1.5L14.5 7M8.5 16.5h7',
    cuenta: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20.5c.7-7 14.3-7 15 0',
    privacidad: 'M12 3l7.5 3v5.5c0 5-3.5 8-7.5 9.5-4-1.5-7.5-4.5-7.5-9.5V6zM9 12l2.2 2.2L15.2 10',
    instalar: 'M7 2.5h10v19H7zM12 7v7M9.5 11.5 12 14l2.5-2.5M10.5 18.5h3',
    entrar: 'M14 4h5.5v16H14M4 12h10.5M11 8.5l3.5 3.5-3.5 3.5',
    salir: 'M10 4H4.5v16H10M9.5 12H20M16.5 8.5 20 12l-3.5 3.5',
    familia: 'M8.5 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM2.5 19.5c.3-6.5 11.7-6.5 12 0M16.5 9a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM17 16c2.5-.2 4.5 1.2 4.5 3.5',
    mas: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    menu: 'M4 6.5h16M4 12h16M4 17.5h16',
    atras: 'M14.5 5l-7 7 7 7', siguiente: 'M9.5 5l7 7-7 7',
    copiar: 'M9 9h11v11.5H9zM15 9V3.5H4V15h5',
    compartir: 'M12 15V3.5M8 7l4-4 4 4M6 11H4.5v9.5h15V11H18',
    externo: 'M13 4h7v7M20 4l-9.5 9.5M18 14v6H4V6h6',
    ok: 'M4.5 12.5l5 5 10-11', cerrar: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
    alerta: 'M12 3.5l10 17H2zM12 10v5M12 17.8v.2',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5.5M12 7.6v.2',
    buscar: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5l5 5',
    fijado: 'M9 3.5h6l-1 6 3.5 4h-11l3.5-4zM12 13.5V21',
    candado: 'M5.5 10.5h13v10h-13zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5',
    lugar: 'M12 21.5c-4-5-6.5-8-6.5-11.5a6.5 6.5 0 0 1 13 0c0 3.5-2.5 6.5-6.5 11.5ZM12 7.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z',
    reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5.5l3.5 2',
    correo: 'M3 5.5h18V19H3zM3 6.5l9 7 9-7',
    telefono: 'M5 3.5h4l1.5 5L8 10.5c1 2.500 3 4.500 5.500 5.500l2-2.500 5 1.500v4c0 1-1 1.500-2 1.500C10.500 20.500 3.500 13 3.500 5.500c0-1 .5-2 1.500-2Z',
    descargar: 'M12 3.5V15M7.5 11l4.5 4.5 4.5-4.5M4 20.5h16',
    papelera: 'M4 6.5h16M9 6.5v-3h6v3M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6',
    editar: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5',
    anadir: 'M12 4.5v15M4.5 12h15',
    ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM9 14.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z',
    escanear: 'M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5M4 12h16',
    actualizar: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.5M20 4v5.5h-5.5',
    whatsapp: 'M3.5 20.5l1.3-4.4A8.5 8.5 0 1 1 8 19.3zM8.7 8c-.8 3 4 8 7.2 7.3.8-.3 1.1-1 .9-1.7l-2-1-1 1c-1.3-.5-2.7-1.9-3.1-3.1l1-1-.9-2c-.8-.3-1.700-.1-2.100.5Z'
  }
  var ALIAS = {
    resumen: 'encuestas', panel: 'encuestas', dashboard: 'encuestas', grafico: 'encuestas', familias: 'familia', usuarios: 'familia', socios: 'familia',
    tesoreria: 'pagos', dinero: 'pagos', euro: 'pagos', banco: 'pagos', contenidos: 'editar', contenido: 'editar', lapiz: 'editar', consultas: 'contacto', mensajes: 'contacto',
    verificar: 'escanear', qr: 'escanear', config: 'ajustes', configuracion: 'ajustes', engranaje: 'ajustes', pedidos: 'tienda', inscripciones: 'extraescolares',
    difusion: 'avisos', difundir: 'avisos', megafono: 'avisos', asamblea: 'asambleas', votaciones: 'asambleas', voto: 'asambleas', calendario: 'agenda', eventos: 'agenda',
    casa: 'inicio', persona: 'cuenta', escudo: 'privacidad', papeletas: 'loteria', campana: 'clima', mail: 'correo', borrar: 'papelera', nuevo: 'anadir', documento: 'documentos', lista: 'menu'
  }
  function icono(nombre, tam) {
    var d = ICONOS[nombre] || ICONOS[ALIAS[nombre]]
    if (!d) return h('span', { class: 'icono-texto', 'aria-hidden': 'true' }, nombre || '•')
    return svg('svg', { viewBox: '0 0 24 24', width: tam || 22, height: tam || 22, class: 'icono', 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [svg('path', { d: d })])
  }

  // Logotipo oficial (mismos trazos que LogoAfa).
  AFA.logo = function (ancho, claro) {
    return svg('svg', { viewBox: '195 -15 640 450', width: ancho, height: Math.round(ancho * 0.703), class: 'logo', 'aria-hidden': 'true' }, [
      // Trazos del logo oficial (VECT_AFA_Mediterraneo_logo_TZ.ai). No redibujarlo a mano.
      svg('g', { transform: 'translate(-187.28 -21.67) scale(0.7761)' }, [
        svg('path', { d: 'M895.89 401.88C894.01 401.88 892.13 401.83 890.23 401.72C855.45 399.79 825.82 380.20 808.95 347.99C808.86 347.81 808.77 347.63 808.68 347.45C766.09 262.29 731.43 227.13 685.03 222.07C657.27 219.09 632.95 229.08 612.81 251.79C589.62 277.95 573.24 319.24 565.45 371.20C562.81 388.76 546.43 400.87 528.86 398.24C511.29 395.60 499.19 379.22 501.82 361.65C511.47 297.35 533.20 244.60 564.67 209.11C598.93 170.47 642.94 152.83 691.96 158.11C779.21 167.63 827.21 240.72 866.07 318.37C874.00 333.33 885.52 337.02 893.81 337.48C908.43 338.30 923.62 329.71 933.50 315.07L939.59 306.06C988.99 232.96 1031.64 169.84 1113.86 169.84C1154.33 169.84 1190.95 186.59 1222.69 219.63C1251.19 249.30 1276.05 292.98 1296.59 349.47C1302.67 366.17 1294.05 384.63 1277.36 390.70C1260.66 396.77 1242.20 388.16 1236.13 371.46C1203.00 280.36 1161.87 234.18 1113.86 234.18C1067.96 234.18 1040.82 271.18 992.90 342.08L986.80 351.11C965.15 383.18 931.48 401.88 895.89 401.88Z', fill: claro ? '#FFFDF7' : '#17647F' }),
        svg('path', { d: 'M976.84 191.28C972.71 191.28 968.57 189.86 965.19 186.96C957.71 180.53 956.86 169.24 963.30 161.76C991.24 129.27 1032.91 110.04 1080.63 107.61C1127.28 105.23 1174.49 119.20 1213.56 146.92C1221.61 152.64 1223.50 163.79 1217.79 171.84C1212.08 179.89 1200.92 181.78 1192.87 176.07C1126.19 128.75 1035.36 132.78 990.40 185.06C986.86 189.17 981.86 191.28 976.84 191.28Z', fill: '#B94F3E' }),
        svg('path', { d: 'M867.07 492.03C796.38 492.03 733.61 473.27 690.13 439.11C682.89 433.42 681.63 422.93 687.32 415.69C693.01 408.45 703.49 407.19 710.74 412.88C748.36 442.43 803.82 458.67 867.05 458.67C867.62 458.67 868.18 458.67 868.74 458.67C931.73 458.38 995.30 441.30 1043.15 411.80C1050.99 406.96 1061.27 409.40 1066.10 417.24C1070.94 425.08 1068.50 435.36 1060.66 440.19C1006.95 473.30 938.85 491.71 868.90 492.03C868.29 492.03 867.67 492.03 867.07 492.03Z', fill: '#F1E3CB' })
      ])
    ])
  }

  /* ---------- Componentes ---------- */
  var ui = (AFA.ui = {})
  var serie = 0
  ui.icono = icono

  ui.tarjeta = function (titulo) {
    return anadir(h('section', { class: 'tarjeta' }, titulo ? h('h2', { class: 'tarjeta-titulo' }, titulo) : null), Array.prototype.slice.call(arguments, 1))
  }

  // El botón se desactiva mientras la acción está en curso y enseña el error si falla.
  ui.boton = function (texto, onClick, variante, nombreIcono) {
    var b = h('button', { type: 'button', class: 'btn btn-' + (variante || 'primario') }, nombreIcono ? icono(nombreIcono, 20) : null, h('span', {}, texto))
    if (onClick) {
      b.addEventListener('click', function (ev) {
        var r
        try { r = onClick(ev) } catch (e) { avisoFlotante(e.message, 'error'); return }
        if (r && typeof r.then === 'function') {
          ocupar(b, true)
          r.then(null, function (e) { avisoFlotante(e.message, 'error') }).then(function () { ocupar(b, false) })
        }
      })
    }
    return b
  }
  function ocupar(b, si) {
    b.disabled = si
    b.classList.toggle('ocupado', si)
    if (si) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy')
  }

  // Enlace externo con aspecto de botón. Devuelve null si la dirección no es https.
  ui.enlace = function (texto, url, variante, nombreIcono) {
    var u = variante === 'paypal' ? AFA.urlPaypal(url) : AFA.enlaceSeguro(url)
    if (!u) return null
    return h('a', { class: 'btn btn-' + (variante || 'secundario'), href: u, target: '_blank', rel: 'noopener noreferrer' }, icono(nombreIcono || 'externo', 20), h('span', {}, texto), h('span', { class: 'sr' }, AFA.t(' (s’obri en una finestra nova)', ' (se abre en una ventana nueva)')))
  }

  function normalizarOpcion(o) {
    if (Array.isArray(o)) return { valor: o[0], texto: o[1] == null ? o[0] : o[1] }
    if (o && typeof o === 'object') {
      var valor = o.valor != null ? o.valor : o.value
      return { valor: valor, texto: o.texto || o.etiqueta || o.label || valor }
    }
    return { valor: o, texto: o }
  }

  ui.campo = function (c) {
    var id = 'campo-' + ++serie
    var tipo = c.tipo || (c.opciones ? 'select' : 'text')
    var ayuda = c.ayuda ? h('small', { id: id + '-a', class: 'ayuda' }, c.ayuda) : null
    var comun = { id: id, name: c.nombre, required: !!c.requerido, 'aria-describedby': ayuda ? id + '-a' : null, placeholder: c.ejemplo, maxlength: c.maximo, autocomplete: c.autocompletar, inputmode: c.teclado, pattern: c.patron, min: c.min, max: c.max, step: c.paso }
    var el
    var i
    if (tipo === 'checkbox') {
      i = h('input', Object.assign(comun, { type: 'checkbox', checked: c.valor === true || c.valor === 'SI' }))
      el = h('div', { class: 'campo campo-check' }, h('label', { htmlFor: id }, i, h('span', {}, c.etiqueta)), ayuda)
      el.input = i
      return el
    }
    if (tipo === 'radio') {
      el = h('fieldset', { class: 'campo campo-radio' }, h('legend', {}, c.etiqueta), (c.opciones || []).map(function (o, n) {
        o = normalizarOpcion(o)
        return h('label', { class: 'opcion' }, h('input', { type: 'radio', name: c.nombre, value: o.valor, required: !!c.requerido, checked: String(c.valor) === String(o.valor), id: id + '-' + n }), h('span', {}, o.texto))
      }), ayuda)
      el.input = el.querySelector('input')
      return el
    }
    if (tipo === 'textarea') i = h('textarea', Object.assign(comun, { rows: c.filas || 4 }))
    else if (tipo === 'select') {
      i = h('select', comun, (c.opciones || []).map(function (o) {
        o = normalizarOpcion(o)
        return h('option', { value: o.valor == null ? '' : o.valor }, o.texto)
      }))
    } else i = h('input', Object.assign(comun, { type: tipo, step: c.paso || (tipo === 'number' ? 'any' : null) }))
    if (c.valor != null) {
      i.value = c.valor
      if (tipo === 'select') Array.prototype.forEach.call(i.options, function (o) { o.defaultSelected = o.value === String(c.valor) })
      else i.defaultValue = String(c.valor)
    }
    el = h('div', { class: 'campo' }, h('label', { htmlFor: id }, c.etiqueta, c.requerido ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null), i, ayuda)
    el.input = i
    return el
  }

  // Cartel, foto o PDF subido por la Junta (img:ID o pdf:ID de Drive, o web:ruta dentro de img/).
  AFA.adjunto = function (valor) {
    var w = /^web:([a-z0-9/_-]+\.(?:jpg|jpeg|png|webp))$/i.exec(String(valor || ''))
    if (w && w[1].indexOf('..') < 0) return h('div', { class: 'adjunto' }, h('img', { src: 'img/' + w[1], alt: AFA.t('Imatge del producte', 'Imagen del producto'), loading: 'lazy' }))
    var m = /^(img|pdf):([A-Za-z0-9_-]+)$/.exec(String(valor || ''))
    if (!m) return null
    if (m[1] === 'pdf') return h('p', {}, h('a', { class: 'btn btn-secundario', href: 'https://drive.google.com/file/d/' + m[2] + '/view', target: '_blank', rel: 'noopener noreferrer' }, AFA.t('Obrir el PDF', 'Abrir el PDF')))
    var url = 'https://drive.google.com/thumbnail?id=' + m[2] + '&sz=w1600'
    return h('a', { class: 'adjunto', href: 'https://drive.google.com/file/d/' + m[2] + '/view', target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: url, alt: AFA.t('Cartell', 'Cartel'), loading: 'lazy', referrerpolicy: 'no-referrer' }))
  }

  ui.formulario = function (campos, textoEnviar, onSubmit, variante) {
    var zona = h('div', { class: 'form-error', role: 'alert' })
    var b = h('button', { type: 'submit', class: 'btn btn-' + (variante || 'primario') }, h('span', {}, textoEnviar))
    var f = h('form', { class: 'formulario' }, (campos || []).map(function (c) { return c instanceof Node || c == null ? c : ui.campo(c) }), zona, b)
    f.valores = function () {
      var v = {}
      Array.prototype.forEach.call(f.elements, function (e) {
        if (!e.name) return
        if (e.type === 'checkbox') v[e.name] = e.checked
        else if (e.type === 'radio') { if (e.checked) v[e.name] = e.value; else if (!(e.name in v)) v[e.name] = '' }
        else if (e.type === 'number') v[e.name] = e.value === '' ? '' : Number(e.value)
        else v[e.name] = e.value.trim()
      })
      return v
    }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault()
      if (b.disabled) return
      zona.textContent = ''
      ocupar(b, true)
      Promise.resolve().then(function () { return onSubmit(f.valores(), f) }).then(null, function (e) {
        zona.textContent = e.message
      }).then(function () { ocupar(b, false) })
    })
    return f
  }

  ui.vacio = function (texto, nombreIcono) {
    return h('div', { class: 'vacio' }, nombreIcono ? icono(nombreIcono, 34) : AFA.logo(64), h('p', {}, texto))
  }
  ui.lista = function (items, renderItem, textoVacio) {
    if (!items || !items.length) return ui.vacio(textoVacio || AFA.t('Encara no hi ha res per ací.', 'Todavía no hay nada por aquí.'))
    return h('ul', { class: 'lista' }, items.map(function (x, n) {
      var r = renderItem(x, n)
      return r instanceof HTMLLIElement ? r : h('li', {}, r)
    }))
  }
  ui.insignia = function (texto, color) { return h('span', { class: 'insignia insignia-' + (color || 'azul') }, texto) }

  ui.qr = function (texto, tam) {
    var m = window.AFAQR.crear(texto)
    var n = m.size
    var q = 4 // zona blanca reglamentaria
    var d = ''
    for (var f = 0; f < n; f++) {
      for (var c = 0; c < n; c++) {
        if (!m.get(f, c)) continue
        var c0 = c
        while (c + 1 < n && m.get(f, c + 1)) c++
        d += 'M' + (c0 + q) + ' ' + (f + q) + 'h' + (c - c0 + 1) + 'v1h-' + (c - c0 + 1) + 'z'
      }
    }
    var t = n + q * 2
    return svg('svg', { viewBox: '0 0 ' + t + ' ' + t, width: tam || 180, height: tam || 180, class: 'qr', role: 'img', 'aria-label': AFA.t('Codi QR', 'Código QR'), 'shape-rendering': 'crispEdges' }, [svg('rect', { width: t, height: t, fill: '#fff' }), svg('path', { d: d, fill: '#111' })])
  }

  function cajaAviso(texto, tipo) {
    var t = { exito: 'ok', success: 'ok', atencion: 'alerta', aviso: 'alerta', warning: 'alerta', peligro: 'error' }[tipo] || tipo || 'info'
    return h('div', { class: 'aviso aviso-' + t, role: t === 'error' ? 'alert' : 'status' }, icono(t === 'ok' ? 'ok' : t === 'info' ? 'info' : 'alerta', 20), h('div', {}, texto))
  }
  function avisoFlotante(texto, tipo) {
    var zona = document.getElementById('avisos-flotantes')
    // Un diálogo abierto tapa la página entera: el aviso va dentro para que se vea y se lea.
    var abiertos = document.querySelectorAll ? document.querySelectorAll('dialog[open]') : []
    if (abiertos.length) {
      var dentro = abiertos[abiertos.length - 1]
      zona = dentro.querySelector('.avisos-flotantes') || dentro.appendChild(h('div', { class: 'avisos-flotantes', 'aria-live': 'polite' }))
    }
    var a = cajaAviso(texto, tipo)
    zona.appendChild(a)
    setTimeout(function () { a.classList.add('fuera'); setTimeout(function () { a.remove() }, 300) }, tipo === 'error' ? 7000 : 4000)
    return a
  }
  // Se puede insertar en la página; si nadie lo inserta, aparece como mensaje flotante.
  ui.aviso = function (texto, tipo) {
    var a = cajaAviso(texto, tipo)
    setTimeout(function () { if (!a.parentNode) avisoFlotante(texto, tipo) }, 0)
    return a
  }

  // Hoja inferior en móvil, ventana centrada en escritorio.
  ui.dialogo = function (titulo, contenido, alCerrar) {
    var idT = 'dlg-' + ++serie
    var d = h('dialog', { class: 'dialogo', 'aria-labelledby': idT },
      h('div', { class: 'dialogo-cab' }, h('h2', { id: idT }, titulo), h('button', { type: 'button', class: 'btn-icono', 'aria-label': AFA.t('Tancar', 'Cerrar'), onclick: function () { d.close() } }, icono('cerrar'))),
      h('div', { class: 'dialogo-cuerpo' }, contenido))
    // Tocar fuera cierra, salvo que haya algo que rellenar: se perdería lo escrito.
    d.addEventListener('click', function (e) { if (e.target === d && !d.querySelector('input,textarea,select')) d.close() })
    d.addEventListener('close', function () { d.remove(); if (alCerrar) alCerrar() })
    document.body.appendChild(d)
    d.showModal()
    return d
  }
  ui.confirmar = function (titulo, texto, textoSi, variante) {
    return new Promise(function (res) {
      var si = false
      var d = ui.dialogo(titulo, [h('p', {}, texto), h('div', { class: 'acciones' },
        ui.boton(textoSi || 'Confirmar', function () { si = true; d.close() }, variante || 'primario'),
        ui.boton(AFA.t('Cancel·lar', 'Cancelar'), function () { d.close() }, 'secundario'))], function () { res(si) })
    })
  }

  ui.euros = function (n) {
    return new Intl.NumberFormat(AFA.lang === 'es' ? 'es-ES' : 'ca-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0)
  }
  AFA.aFecha = function (iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
    return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null
  }
  AFA.hoy = function (d) {
    d = d || new Date()
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)
  }
  ui.fecha = function (iso, formato) {
    var d = AFA.aFecha(iso)
    if (!d) return String(iso || '')
    var o = { larga: { weekday: 'long', day: 'numeric', month: 'long' }, mes: { month: 'long', year: 'numeric' }, mesCorto: { month: 'short' }, dia: { weekday: 'long' } }[formato] || { day: 'numeric', month: 'short', year: 'numeric' }
    return new Intl.DateTimeFormat(AFA.lang === 'es' ? 'es-ES' : 'ca-ES-valencia', o).format(d)
  }

  ui.copiar = function (texto) {
    function ok() { avisoFlotante(AFA.t('Copiat', 'Copiado'), 'ok'); return true }
    function manual() {
      var t = h('textarea', { class: 'sr', readonly: true, value: texto })
      document.body.appendChild(t); t.select()
      var bien = false
      try { bien = document.execCommand('copy') } catch (e) { /* no disponible */ }
      t.remove()
      if (bien) return ok()
      avisoFlotante(AFA.t('No s’ha pogut copiar. Selecciona el text i copia’l a mà.', 'No se ha podido copiar. Selecciona el texto y cópialo a mano.'), 'error')
      return false
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto).then(ok, manual)
    return Promise.resolve(manual())
  }
  AFA.urlApp = ''
  // El mismo campo admite el enlace de un canal o de un grupo: los textos lo nombran como es.
  AFA.esGrupo = function (url) { return /^https:\/\/chat\.whatsapp\.com(?![\w.-])/i.test(String(url || '')) }
  AFA.canalWhatsapp = null
  AFA.enlaceApp = function (ruta, base) {
    var u = (AFA.enlaceSeguro(base) || AFA.urlApp || (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : '')).replace(/index\.html$/i, '')
    if (!u) return ''
    if (!ruta) return u
    var r = String(ruta).trim()
    if (!r) return u
    return u.replace(/\/?$/, '/') + (r.indexOf('#') === 0 ? r : '#/' + r)
  }
  AFA.enlaceWhatsapp = function (texto, telefono) {
    var n = String(telefono || '').replace(/\D/g, '')
    if (n.length === 9) n = '34' + n
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto)
  }
  // Enlace de verdad (no window.open tras copiar, que el iPhone bloquea): copia y abre en el mismo toque.
  // En un canal solo publican sus administradores: a las familias solo se les ofrece si es un grupo.
  AFA.botonCanal = function (texto, canal) {
    if (!canal || !(AFA.esGrupo(canal) || AFA.esJunta())) return null
    var grupo = AFA.esGrupo(canal)
    var a = ui.enlace(grupo ? AFA.t('Copiar i obrir el grup', 'Copiar y abrir el grupo') : AFA.t('Copiar i obrir el canal', 'Copiar y abrir el canal'), canal, 'secundario', 'whatsapp')
    if (a) a.addEventListener('click', function () {
      ui.copiar(texto()).then(function (bien) {
        if (bien) avisoFlotante(grupo ? AFA.t('Text copiat. Apega’l en el grup de WhatsApp.', 'Texto copiado. Pégalo en el grupo de WhatsApp.') : AFA.t('Text copiat. Apega’l en el canal de WhatsApp.', 'Texto copiado. Pégalo en el canal de WhatsApp.'), 'info')
      })
    })
    return a
  }
  ui.compartir = function (titulo, texto, opciones) {
    var ops = opciones || {}
    var textos = ops.textos
    // Lo de socias sale resumido (título y enlace) salvo que quien comparte pida el texto entero.
    var breve = ops.soloSocios ? (ops.breve || titulo + '\n' + AFA.t('Més informació per a les famílies sòcies en l’app.', 'Más información para las familias socias en la app.') + '\n' + AFA.enlaceApp('')) : ''
    var actual = breve || texto
    var vista = h('p', { class: 'cita' }, actual)
    var enlaceWa = ui.enlace('WhatsApp', AFA.enlaceWhatsapp(actual), 'whatsapp', 'whatsapp')
    var canal = AFA.enlaceSeguro(ops.canal || AFA.canalWhatsapp)
    var distinto = textos && textos.va && textos.es && textos.va !== textos.es
    var botones = []
    function poner(t) {
      actual = t
      vista.textContent = t
      if (enlaceWa) enlaceWa.setAttribute('href', AFA.enlaceWhatsapp(t))
    }
    var selector = distinto ? h('div', { class: 'pestanas', role: 'group', 'aria-label': 'Idioma' }, [['ambos', 'VA + ES'], ['es', 'Castellano'], ['va', 'Valencià']].map(function (l, i) {
      var b = h('button', { type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false', onclick: function () {
        botones.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)) })
        poner(l[0] === 'ambos' ? (textos.ambos || texto) : textos[l[0]])
      } }, l[1])
      botones.push(b)
      return b
    })) : null
    var completo = breve ? h('div', {}, ui.aviso(AFA.t('Contingut només per a sòcies. En un grup o canal el vorà qualsevol que estiga dins.', 'Contenido solo para socias. En un grupo o canal lo verá cualquiera que esté dentro.'), 'alerta'),
      ui.boton(AFA.t('Posar el text complet', 'Poner el texto completo'), function () { poner(texto); completo.hidden = true; if (selector) selector.hidden = false }, 'fantasma')) : null
    if (breve && selector) selector.hidden = true
    return ui.dialogo('Compartir', [completo, selector, vista, h('div', { class: 'pila' },
      enlaceWa,
      AFA.botonCanal(function () { return actual }, canal),
      navigator.share ? ui.boton(AFA.t('Altres aplicacions', 'Otras aplicaciones'), function () {
        return navigator.share({ title: titulo, text: actual }).catch(function (e) { if (e.name !== 'AbortError') throw e })
      }, 'secundario', 'compartir') : null,
      ui.boton(AFA.t('Copiar el text', 'Copiar el texto'), function () { return ui.copiar(actual) }, 'secundario', 'copiar'))])
  }
  ui.descargar = function (nombre, contenido, mime) {
    var u = URL.createObjectURL(new Blob([contenido], { type: mime }))
    var a = h('a', { href: u, download: nombre })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(function () { URL.revokeObjectURL(u) }, 30000)
  }

  /* ---------- API ---------- */
  // Un minuto vale tal cual. Hasta diez se enseña lo guardado y se refresca por detrás: el servidor gratuito tarda segundos.
  var cache = {}
  var arranque = {} // lo público se guarda en el móvil para pintar al abrir la app sin esperar
  var VIGENCIA_PUBLICO = 24 * 3600000
  // Lo guardado puede llevar contenido de la sesión (avisos a socias, documentos de la Junta): se borra al salir o al cambiar de usuario.
  function olvidarGuardado() { almacen.poner('sesion', null); almacen.poner('info.publicaes', null); almacen.poner('info.publicava', null); almacen.poner('familia.mia', null); arranque = {} }
  var CACHEABLES = { 'info.publica': 1, 'familia.mia': 1 }
  /* ini:carnet */
  // En el móvil solo se guarda lo que enseña el carnet: ni alumnado, ni teléfono, ni pagos.
  function copiaCarnet(d) {
    return d && d.carnet ? { familia: d.familia ? { ref: d.familia.ref, estado: d.familia.estado } : null, carnet: d.carnet } : null
  }
  /* fin:carnet */
  var SIN_SESION = /^(SESION|TOKEN|NO_SESION|SIN_SESION|NO_AUTENTICADO|BETA_CERRADA)/
  /* ini:beta */
  // Beta cerrada: sin sesión solo quedan la entrada y la privacidad. Quién puede entrar lo decide el servidor.
  function hayMuro(beta, sesion, ruta) { return !!beta && !sesion && ruta !== 'acceso' && ruta !== 'privacidad' }
  // No repinta encima de quien escribe, salvo que se le acabe de cerrar la sesión.
  function ponerBeta(d, yaMismo) {
    var hay = !!(d && d.beta)
    if (hay === !!AFA.beta) return
    AFA.beta = hay
    if (yaMismo || !ocupado()) pintar()
  }
  // La copia del móvil llega mientras se pinta la pantalla: el muro se pone justo después.
  function betaDeCopia(d) { Promise.resolve(d).then(ponerBeta) }
  /* fin:beta */
  var SOLO_LECTURA = /^(lote$|info\.publica|campana\.(panel|cifras)|auth\.|pago\.(datos|previo)|familia\.mia|consulta\.mias|encuesta\.listar|asamblea\.listar|datos\.exportar|junta\.(resumen|agendas|loteria\.titulares|pago\.porcobrar|listar|cargo\.listar|carnet\.verificar|asamblea\.acta|banco\.cruzar|pendientes|turno\.apuntados|evento\.asistentes|union\.listar)|turno\.listar|escritos\.listar|cuentas\.resumen)/

  function fallo(codigo, mensaje) { var e = new Error(mensaje); e.codigo = codigo; return e }

  function llamar(peticion) {
    if (DEMO) {
      return new Promise(function (res) {
        if (!demo) demo = window.AFADemo.crear()
        res(demo.ejecutar(peticion))
      })
    }
    if (!/^https:\/\/script\.google\.com\//.test(CONFIG.apiUrl)) return Promise.reject(fallo('CONFIG', AFA.t('L’adreça del servei no és vàlida (config.js).', 'La dirección del servicio no es válida (config.js).')))
    var corte = new AbortController()
    var reloj = setTimeout(function () { corte.abort() }, 40000)
    // text/plain evita la petición previa CORS, que Apps Script no admite.
    return fetch(CONFIG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(peticion), redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: corte.signal })
      .then(function (r) {
        if (!r.ok) throw new Error('http')
        return r.json()
      })
      .catch(function () {
        var e = fallo('SIN_CONEXION', navigator.onLine === false
          ? AFA.t('No hi ha connexió a internet.', 'No hay conexión a internet.')
          : AFA.t('El servei de l’AFA no respon. Torna-ho a provar d’ací a un moment.', 'El servicio del AFA no responde. Inténtalo de nuevo en un momento.'))
        // Google puede rechazar la petición sin contestar cuando hay demasiadas a la vez.
        e.reintentable = !corte.signal.aborted && navigator.onLine !== false
        throw e
      })
      .finally(function () { clearTimeout(reloj) })
  }

  // Con mucha gente a la vez el servidor contesta OCUPADO sin haber hecho nada, o Google rechaza la petición sin contestar.
  // Lo primero se repite siempre; lo segundo, solo si repetirlo no puede duplicar nada.
  // Se espera un rato al azar, cada vez más largo, para que no vuelvan todos juntos.
  function conPaciencia(pedir, avisar, espera, repetible) {
    var avisado = false
    function otra(n, base) {
      if (!avisado) { avisado = true; avisar() }
      return espera((base + Math.random() * 2 * base) * (n + 1)).then(function () { return intento(n + 1) })
    }
    function intento(n) {
      return pedir().then(function (r) {
        return !r || r.ok || r.error !== 'OCUPADO' || n >= 3 ? r : otra(n, 1500)
      }, function (e) {
        if (!repetible || !e.reintentable || n >= 2) throw e
        return otra(n, 1000)
      })
    }
    return intento(0)
  }
  /* ini:repetir */
  // Lecturas y envíos con identificador se pueden repetir. Pedir o canjear el código de acceso, no.
  function seRepite(action, conId) { return conId || (SOLO_LECTURA.test(action) && !/^auth\.(pedir|entrar)/.test(action)) }
  /* fin:repetir */
  function copia(o) { return o == null ? o : JSON.parse(JSON.stringify(o)) }
  /* ini:lote */
  // Las lecturas que una pantalla pide a la vez salen en una sola petición: el servidor tarda lo mismo en contestar una que cinco.
  function agrupador(enviar, luego) {
    var cola = []; var sinLote = false
    function suelta(x) { enviar(x.p).then(x.ok, x.mal) }
    function mandar(g) {
      if (g.length === 1) return suelta(g[0])
      var primera = g[0].p
      enviar({ action: 'lote', token: primera.token, data: { lang: primera.data.lang, peticiones: g.map(function (x) { return { action: x.p.action, data: x.p.data } }) } }).then(function (r) {
        if (r && r.ok) return g.forEach(function (x, i) { x.ok(r.data[i]) })
        // Un servidor anterior no conoce el lote.
        if (r && r.error === 'ACCION_DESCONOCIDA') { sinLote = true; return g.forEach(suelta) }
        g.forEach(function (x) { x.ok(r) })
      }, function (e) { g.forEach(function (x) { x.mal(e) }) })
    }
    function vaciar() {
      var grupos = {}
      cola.forEach(function (x) { var k = (x.p.token || '') + '|' + x.p.data.lang; (grupos[k] = grupos[k] || []).push(x) })
      cola = []
      Object.keys(grupos).forEach(function (k) { for (var i = 0; i < grupos[k].length; i += 12) mandar(grupos[k].slice(i, i + 12)) })
    }
    return function (p) {
      if (sinLote) return enviar(p)
      return new Promise(function (ok, mal) { if (!cola.length) luego(vaciar); cola.push({ p: p, ok: ok, mal: mal }) })
    }
  }
  /* fin:lote */
  var agrupar = agrupador(llamar, function (f) { setTimeout(f, 0) })
  // Van sueltas las que tienen su propia copia en el servidor, las pesadas y las de entrar.
  var SUELTAS = /^(auth\.|info\.publica|campana\.panel|datos\.exportar|junta\.banco\.)/
  /* ini:vistas */
  // Lo ya visto se enseña al momento y se vuelve a pedir por detrás. Solo en memoria: se borra al escribir, al salir y al cambiar de usuario.
  function vistas(donde, ahora, cambiado) {
    return function (clave, pedir) {
      // Solo se guarda en la memoria que había al pedir: si entretanto se escribe o cambia el usuario, hay otra.
      var cache = donde(); var v = cache[clave]
      if (!v || ahora() - v.t > 600000) return pedir().then(function (d) { if (donde() === cache) cache[clave] = { t: ahora(), d: d }; return d })
      if (ahora() - v.t > 5000 && !v.pidiendo) {
        v.pidiendo = true
        pedir().then(function (d) {
          if (donde() !== cache || cache[clave] !== v) return
          var igual = JSON.stringify(d) === JSON.stringify(v.d)
          cache[clave] = { t: ahora(), d: d }
          if (!igual) cambiado()
        }, function (e) {
          v.pidiendo = false
          // Sin conexión se conserva lo visto. Con un «no» del servidor (ya no hay permiso, se borró) deja de enseñarse.
          if (/^(SIN_CONEXION|OCUPADO|ERROR_INTERNO)$/.test((e && e.codigo) || '') || donde() !== cache || cache[clave] !== v) return
          delete cache[clave]; cambiado(true)
        })
      }
      return Promise.resolve(v.d)
    }
  }
  /* fin:vistas */
  // Si la pantalla ya se está usando (una pestaña, un filtro), no se rehace: lo nuevo saldrá la próxima vez.
  var tocado = false
  if (typeof document !== 'undefined') ['click', 'input'].forEach(function (que) { document.addEventListener(que, function (e) { if (e.target && e.target.closest && e.target.closest('#principal')) tocado = true }, true) })
  var ver = vistas(function () { return cache }, Date.now, function (retirado) {
    if (retirado) return pintar(true) // lo que se veía ya no se puede ver
    if (!tocado && !ocupado()) pintar(true)
  })
  // El carnet que se comprueba en la puerta y lo previo a un pago se piden siempre en el momento.
  var SIN_VISTA = /^(lote$|auth\.|info\.publica|familia\.mia|campana\.|datos\.exportar|pago\.(datos|previo)|junta\.carnet\.|junta\.banco\.)/
  // Todo lo que escribe lleva un identificador: si se repite tras un corte, el servidor no lo duplica.
  // Envíos sin respuesta clara. Se guardan en el móvil (solo una huella, sin datos) para que sobrevivan a cerrar la app.
  /* idem:inicio */
  var CADUCA_PETICION = 600000 // lo que el servidor recuerda una respuesta
  function envios(guardar, ahora) {
    var lista = {}
    try { lista = JSON.parse(guardar.leer('envios')) || {} } catch (e) { lista = {} }
    function grabar() { guardar.poner('envios', Object.keys(lista).length ? JSON.stringify(lista) : null) }
    function huella(t) { var n = 5381; for (var i = 0; i < t.length; i++) n = ((n * 33) ^ t.charCodeAt(i)) >>> 0; return n.toString(36) + '.' + t.length }
    return {
      // Devuelve el identificador, o null si no consta si el anterior se guardó y ya no es seguro repetirlo.
      pedir: function (texto, nuevo, sesion) {
        var s = huella(String(sesion || ''))
        var k = huella(texto); var x = lista[k]
        Object.keys(lista).forEach(function (o) { if (ahora() - lista[o].t > 86400000) delete lista[o] })
        // Con otra escritura en medio, o pasado el plazo, repetir podría tragarse algo o duplicarlo.
        // El servidor recuerda la respuesta por sesión: con otra sesión repetiría el envío.
        if (x && (x.dudoso || x.s !== s || ahora() - x.t > CADUCA_PETICION)) { delete lista[k]; grabar(); return null }
        Object.keys(lista).forEach(function (o) { if (o !== k) lista[o].dudoso = true })
        if (!x) x = lista[k] = { id: nuevo(), t: ahora(), s: s }
        grabar()
        return x.id
      },
      hecho: function (texto) { delete lista[huella(texto)]; grabar() }
    }
  }
  /* idem:fin */
  /* ini:memoria */
  // Lo visto se sigue enseñando, pero se vuelve a pedir por detrás. Lo de la familia (cuota, pagos) no se enseña caducado.
  function envejecer(cache, ahora) {
    var nueva = {}
    Object.keys(cache).forEach(function (k) {
      var v = cache[k]
      // Se conserva la edad real: los plazos de caducidad siguen contando desde que llegó.
      if (k.indexOf('info.publica') === 0) { if (v.ok) nueva[k] = { t: Math.min(v.t, ahora - 61000), p: v.p, ok: true } }
      else if (k.indexOf('v:') === 0) nueva[k] = { t: Math.min(v.t, ahora - 6000), d: v.d }
    })
    return nueva
  }
  // Qué queda después de un envío. Si el servidor dice que no, no se ha guardado nada. Si una familia guarda algo,
  // lo público apenas cambia. Con la Junta, al entrar o salir, o sin saber qué pasó, se pide todo de nuevo.
  function trasEscribir(cache, action, r, ahora) {
    if (/^(junta\.|auth\.)/.test(action) || !r || (!r.ok && /^(OCUPADO|ERROR_INTERNO|COMPROBAR)$/.test(r.error))) return {}
    var vieja = envejecer(cache, ahora)
    if (r.ok) Object.keys(vieja).forEach(function (k) { if (k.indexOf('info.publica') !== 0) delete vieja[k] })
    return vieja
  }
  /* fin:memoria */
  var pendientes = null
  // Con «yo», la petición pregunta además quién es la persona y devuelve eso en vez de los datos.
  AFA.api = function (action, data, yo) {
    if (!yo && SOLO_LECTURA.test(action) && !SIN_VISTA.test(action)) {
      return ver('v:' + action + AFA.lang + JSON.stringify(data || {}), function () { return pedirApi(action, data) }).then(copia)
    }
    return pedirApi(action, data, yo)
  }
  function pedirApi(action, data, yo) {
    var clave = CACHEABLES[action] && !Object.keys(data || {}).length ? action + AFA.lang : null
    if (clave && action === 'info.publica' && !arranque[clave]) {
      arranque[clave] = true
      var guardado = null
      try { var copiaLocal = JSON.parse(almacen.leer(clave)); if (copiaLocal && Date.now() - copiaLocal.t < VIGENCIA_PUBLICO) guardado = copiaLocal.d } catch (e) { /* copia ilegible */ }
      if (guardado) { ponerLoteria(guardado.sorteos); ponerBlog(guardado); ponerCanal(guardado); betaDeCopia(guardado); cache[clave] = { t: Date.now() - 60000, p: Promise.resolve(guardado), ok: true } }
    }
    var previa = clave && cache[clave]
    if (!yo && previa && Date.now() - previa.t < 60000) return previa.p.then(copia)
    // Los datos de la familia (cuota, pagos) no se enseñan caducados.
    var viejo = action === 'info.publica' && previa && previa.ok && Date.now() - previa.t < (location.hash.indexOf('#/junta') === 0 ? 600000 : VIGENCIA_PUBLICO)
    var usado = token
    var peticion = { action: action, token: token || undefined, data: Object.assign({}, data, { lang: AFA.lang }) }
    var escribe = !SOLO_LECTURA.test(action)
    var huella = escribe && token && action !== 'junta.adjunto.subir' ? action + JSON.stringify(data) : ''
    if (huella) {
      pendientes = pendientes || envios(almacen, Date.now)
      var idem = pendientes.pedir(huella, function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36) }, token)
      if (!idem) return Promise.reject(fallo('COMPROBAR', AFA.t('L’enviament anterior es va poder guardar. Comprova-ho abans de repetir-lo; si no està, torna a polsar.', 'El envío anterior pudo guardarse. Compruébalo antes de repetirlo; si no está, vuelve a pulsar.')))
      peticion.data.peticion = idem
    }
    if (yo) peticion.yo = true
    var quien = null
    if (escribe) enviando++
    var p = conPaciencia(function () { return !yo && !escribe && !SUELTAS.test(action) ? agrupar(peticion) : llamar(peticion) }, function () {
      // Al leer se reintenta en silencio; quien ha pulsado un botón sí debe saberlo.
      if (escribe) avisoFlotante(AFA.t('El servei tarda a respondre. Espera: ho tornem a provar sols.', 'El servicio tarda en responder. Espera: lo volvemos a intentar solos.'), 'info')
    }, function (ms) { return new Promise(function (res) { setTimeout(res, ms) }) }, seRepite(action, Boolean(peticion.data.peticion))).then(function (r) {
      if (yo) quien = r
      if (!SOLO_LECTURA.test(action)) cache = trasEscribir(cache, action, r, Date.now())
      // Con una respuesta clara el siguiente envío es otro; si no consta qué pasó, se repite el mismo identificador.
      if (huella && r && (r.ok || !/^(OCUPADO|ERROR_INTERNO)$/.test(r.error))) pendientes.hecho(huella)
      if (r && r.ok) {
        if (action === 'info.publica') {
          AFA.paypalSandbox = !!(r.data && r.data.config && r.data.config.paypal_sandbox === true)
          ponerLoteria(r.data && r.data.sorteos)
          ponerBlog(r.data)
          ponerCanal(r.data)
          ponerBeta(r.data)
          if (clave && token === usado) almacen.poner(clave, JSON.stringify({ t: Date.now(), d: r.data }))
        }
        if (action === 'familia.mia' && clave && token === usado) {
          var copiaMia = copiaCarnet(r.data)
          almacen.poner('familia.mia', copiaMia ? JSON.stringify({ t: Date.now(), d: copiaMia }) : null)
        }
        return r.data
      }
      var e = fallo((r && r.error) || 'ERROR', (r && r.mensaje) || AFA.t('No s’ha pogut completar l’operació.', 'No se ha podido completar la operación.'))
      e.contestado = true
      if (usado && token === usado && SIN_SESION.test(e.codigo)) {
        cerrarSesion()
        if (e.codigo === 'BETA_CERRADA') ponerBeta({ beta: true }, true)
      }
      throw e
    })
    // Un envío sin respuesta pudo guardarse: lo guardado tampoco vale.
    if (escribe) p.then(function () { enviando-- }, function (e) { enviando--; if (!e.contestado) cache = {} })
    if (clave && viejo) {
      // Mientras llega lo nuevo no se vuelve a pedir; si falla, se sigue con lo que había.
      var t0 = previa.t; previa.t = Date.now()
      p.then(function (d) {
        if (cache[clave] !== previa) return
        cache[clave] = { t: Date.now(), p: Promise.resolve(d), ok: true }
        var turnoAntes = turno
        // Con «yo», espera a que confirmarSesion actualice la sesión (evita repintar antes con la sesión vieja o dos veces).
        var trasSesion = yo ? Promise.resolve().then(function () {}).then(function () {}).then(function () {}) : Promise.resolve()
        trasSesion.then(function () { return previa.p }).then(function (antes) {
          if (turno === turnoAntes && JSON.stringify(antes) !== JSON.stringify(d) && !ocupado()) pintar(true)
        })
      }, function () { previa.t = t0 })
      return yo ? p.then(function () { return quien }) : previa.p.then(copia)
    }
    if (clave) {
      var entrada = (cache[clave] = { t: Date.now(), p: p })
      p.then(function () { entrada.ok = true }, function () { if (cache[clave] === entrada) delete cache[clave] })
      if (action === 'familia.mia') {
        return p.then(copia, function (e) {
          if (e.codigo === 'SIN_CONEXION' && token === usado && location.hash.indexOf('#/carnet') === 0) {
            var miaGuardada = null
            try { var g = JSON.parse(almacen.leer('familia.mia')); if (g && Date.now() - g.t < VIGENCIA_PUBLICO) { miaGuardada = g.d; miaGuardada.copiaDe = g.t } } catch (x) { /* copia ilegible */ }
            if (miaGuardada) {
              avisoFlotante(AFA.t('Sense connexió: mostrant l’última còpia guardada.', 'Sin conexión: mostrando la última copia guardada.'), 'alerta')
              return copia(miaGuardada)
            }
          }
          throw e
        })
      }
      return yo ? p.then(function () { return quien }) : p.then(copia)
    }
    return p
  }
  AFA.limpiarCache = function () { cache = {} }

  /* ---------- Sesión ---------- */
  function cerrarSesion() {
    token = null; AFA.sesion = null; cache = {}
    almacen.poner('token', null)
    olvidarGuardado()
    pintarMarco()
  }
  // Primero se anula la sesión en el servidor; el móvil se limpia igual si falla o tarda más de 5 segundos.
  AFA.salir = function () {
    var aviso = token ? AFA.api('auth.salir').catch(function () {}) : Promise.resolve()
    var tope = new Promise(function (res) { setTimeout(res, 5000) })
    return Promise.race([aviso, tope]).then(function () { cerrarSesion(); AFA.ir('inicio') })
  }
  AFA.entrar = function (respuesta) {
    token = respuesta.token
    almacen.poner('token', token)
    AFA.sesion = respuesta.sesion
    AFA.beta = false
    cache = {}
    olvidarGuardado()
    almacen.poner('sesion', JSON.stringify(respuesta.sesion))
    pintarMarco()
  }
  function ponerSesion(s) { AFA.sesion = s; almacen.poner('sesion', JSON.stringify(s)); pintarMarco(); return s }
  AFA.refrescarSesion = function () {
    if (!token) return Promise.resolve(null)
    var usado = token
    return AFA.api('auth.yo').then(function (s) {
      return token !== usado ? s : ponerSesion(s) // se ha podido salir mientras llegaba
    })
  }
  // Al abrir, la sesión se confirma en la misma petición que trae lo público: una llamada menos al servidor.
  function confirmarSesion() {
    if (!token || DEMO) return AFA.refrescarSesion()
    var usado = token
    return AFA.api('info.publica', null, true).then(function (r) {
      var caducada = SIN_SESION.test((r && r.sesionError) || '')
      // Otra petición puede haber cerrado ya la sesión caducada: se avisa igual.
      if (token !== usado && !(caducada && !token)) return
      if (r && r.sesion) return ponerSesion(r.sesion)
      if (!r || !r.sesionError) return AFA.refrescarSesion() // un servidor anterior no lo manda
      if (!caducada) return
      if (token) cerrarSesion()
      avisoFlotante(r.sesionError === 'BETA_CERRADA' ? textoBeta() : AFA.t('La sessió ha caducat. Torna a entrar.', 'La sesión ha caducado. Vuelve a entrar.'), 'alerta')
    })
  }
  function textoBeta() { return AFA.t('L’app està en proves: de moment només poden entrar la Junta i les persones convidades a provar-la.', 'La app está en pruebas: de momento solo pueden entrar la Junta y las personas invitadas a probarla.') }
  AFA.textoBeta = textoBeta
  AFA.esSocia = function () {
    var f = AFA.sesion && AFA.sesion.familia
    return !!(f && f.socia) // lo decide el servidor: cuota del curso o plazo de renovación
  }

  /* ---------- Pagos de PayPal al volver ---------- */
  // Pregunta por los pagos de PayPal que siguen pendientes. Devuelve los que se acaban de confirmar.
  AFA.comprobarPaypal = function (tipo) {
    if (DEMO || !AFA.sesion || !AFA.sesion.familia) return Promise.resolve([])
    var hechos = []
    return Promise.all([AFA.api('info.publica'), AFA.api('familia.mia')]).then(function (r) {
      if (!r[0] || !r[0].config || r[0].config.paypal_automatico !== true) return []
      return ((r[1] && r[1].pagos) || []).filter(function (p) { return p.estado === 'PENDIENTE' && p.metodo === 'PAYPAL' && (!tipo || p.tipo === tipo) }).reduce(function (antes, p) {
        return antes.then(function () { return AFA.api('pago.paypal.comprobar', { pagoId: p.id }) }).then(function (q) { if (q && q.estado === 'CONFIRMADO') hechos.push(q) }, function () { /* se vuelve a mirar en la tarea diaria */ })
      }, Promise.resolve())
    }).then(function () { return hechos })
  }
  // PayPal devuelve a la portada con «?token=…&PayerID=…», también a quien pagaba un evento.
  function vueltaDePaypal() {
    var q = new URLSearchParams(location.search)
    if (!q.has('token')) return
    history.replaceState(history.state, '', location.pathname + location.hash)
    if (!q.has('PayerID') || !AFA.sesion) return
    avisoFlotante(AFA.t('Comprovant el pagament…', 'Comprobando el pago…'), 'info')
    AFA.comprobarPaypal().then(function (hechos) {
      if (!hechos.length) { avisoFlotante(AFA.t('PayPal encara no ha confirmat el pagament. L’app ho tornarà a mirar sola.', 'PayPal todavía no ha confirmado el pago. La app lo volverá a mirar sola.'), 'alerta'); return }
      return AFA.refrescarSesion().then(function () { avisoFlotante(AFA.t('Pagament confirmat', 'Pago confirmado'), 'ok'); AFA.ir('pagos') })
    }).catch(function (e) { avisoFlotante(e.message, 'error') })
  }

  /* ---------- Navegación ---------- */
  AFA.pantalla = function (id, def) { def.id = id; pantallas[id] = def }
  function titulo(p) { return typeof p.titulo === 'string' ? p.titulo : AFA.t(p.titulo.va, p.titulo.es) }
  AFA.tituloDe = titulo
  AFA.existe = function (id) { return Object.prototype.hasOwnProperty.call(pantallas, id) }

  AFA.ir = function (id, params) {
    var q = new URLSearchParams()
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k]
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') q.set(k, v)
    })
    var hash = '#/' + id + (q.toString() ? '?' + q : '')
    memoria = { hash: hash, params: params }
    if (location.hash === hash) pintar(); else location.hash = hash
  }
  var OTROS_NOMBRES = { avisos: 'canal', documentos: 'afa', contactos: 'afa', campana: 'clima', eventos: 'agenda' }
  function ruta() {
    var m = /^#\/([\w.-]+)(?:\?(.*))?$/.exec(location.hash)
    var params = {}
    if (m && m[2]) new URLSearchParams(m[2]).forEach(function (v, k) { params[k] = v })
    if (memoria.hash === location.hash && memoria.params) params = memoria.params
    var id = m ? OTROS_NOMBRES[m[1]] || m[1] : 'inicio'
    return { id: Object.prototype.hasOwnProperty.call(pantallas, id) ? id : 'inicio', params: params }
  }

  /* La app instalada se queda en memoria y no se recarga sola: al volver a ella se mira si hay versión nueva. */
  var VERSION = 'v61'
  /* ini:actualizar */
  function debeRecargar(o) {
    var m = /afa-app-(v\d+)/.exec(o.sw)
    if (!m || m[1] === o.version || m[1] === o.intentada) return null
    return o.ruta === 'acceso' || o.escribiendo ? null : m[1]
  }
  /* fin:actualizar */
  // No se repinta ni se recarga mientras se pide el código, se rellena algo o hay un envío en marcha.
  var enviando = 0
  var oculta = 0
  function ocupado() {
    if (enviando || ruta().id === 'acceso' || document.querySelector('dialog[open]')) return true
    return escrito()
  }
  // Hay algo escrito o elegido que se perdería al repintar (los filtros de un listado no son un formulario).
  function escrito() {
    return Array.prototype.some.call(document.querySelectorAll('input, textarea, select'), function (e) {
      if (e.type === 'search' || (e.closest && e.closest('.adm-barra, .exp-filtros'))) return false
      if (e.type === 'checkbox' || e.type === 'radio') return e.checked !== e.defaultChecked
      if (e.tagName === 'SELECT') return Array.prototype.some.call(e.options, function (o, i) { return o.selected !== (o.defaultSelected || (i === 0 && !e.querySelector('option[selected]'))) })
      return e.value !== e.defaultValue
    })
  }
  function buscarVersion() {
    if (document.visibilityState !== 'visible') { oculta = Date.now(); return }
    // La app instalada puede llevar días en memoria: tras unos minutos fuera se piden los datos otra vez.
    if (oculta && Date.now() - oculta > 300000 && !ocupado() && !tocado && ruta().id !== 'pago') {
      // Lo ya visto se sigue enseñando mientras llega lo nuevo.
      cache = envejecer(cache, Date.now())
      pintar(true)
    }
    oculta = 0
    fetch('sw.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : '' }).then(function (sw) {
      var intentada = null
      try { intentada = sessionStorage.getItem('afa-version') } catch (e) { /* sin almacenamiento */ }
      var nueva = debeRecargar({ sw: sw, version: VERSION, intentada: intentada, ruta: ruta().id, escribiendo: ocupado() })
      if (!nueva) return
      try { sessionStorage.setItem('afa-version', nueva) } catch (e) { return }
      location.reload()
    }).catch(function () {})
  }

  AFA.menu = function (zona) {
    return Object.keys(pantallas).map(function (k) { return pantallas[k] })
      .filter(function (p) { return p.zona === zona && p.menu && (p.id !== 'loteria' || AFA.hayLoteria) })
      .sort(function (a, b) { return (a.orden || 99) - (b.orden || 99) })
  }
  // La lotería solo sale en los menús mientras haya un sorteo abierto: vuelve sola al crear el siguiente.
  AFA.hayLoteria = false
  function ponerLoteria(sorteos) {
    var hay = (sorteos || []).some(function (s) { return String(s.abierto).toUpperCase() === 'SI' && s.fecha > AFA.hoy() })
    if (hay === AFA.hayLoteria) return
    AFA.hayLoteria = hay
    pintarMarco()
  }
  // Sin avisos propios publicados, «Avisos» abre directamente el blog del AFA.
  AFA.blog = null
  function ponerBlog(d) {
    var url = d && d.config && !(d.avisos || []).length && !d.avisosPrivados ? AFA.enlaceSeguro(d.config.url_blog) : null
    if (url === AFA.blog) return
    AFA.blog = url
    pintarMarco()
  }
  function ponerCanal(d) {
    var c = (d && d.config) || {}
    AFA.urlApp = AFA.enlaceSeguro(c.url_app) || ''
    AFA.canalWhatsapp = AFA.enlaceSeguro(c.whatsapp_canal)
  }
  AFA.esJunta = function () { return !!(AFA.sesion && AFA.sesion.rol === 'junta') }

  var BARRA = ['inicio', 'canal', 'agenda', 'carnet', 'mas']
  AFA.sinLeer = 0
  AFA.ponerSinLeer = function (n) {
    if (AFA.sinLeer === n) return
    AFA.sinLeer = n
    if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(function () {})
    pintarMarco()
  }

  function itemNav(p, actual) {
    var n = p.id === 'canal' ? AFA.sinLeer : 0
    var texto = p.corto ? AFA.t(p.corto.va, p.corto.es) : titulo(p)
    var blog = p.id === 'canal' ? AFA.blog : null
    return h('a', { class: 'nav-item', href: blog || '#/' + p.id, target: blog ? '_blank' : null, rel: blog ? 'noopener noreferrer' : null, 'aria-current': p.id === actual ? 'page' : null },
      h('span', { class: 'nav-icono' }, icono(p.icono), n ? h('span', { class: 'globo' }, n > 9 ? '9+' : n, h('span', { class: 'sr' }, AFA.t(' sense llegir', ' sin leer'))) : null),
      h('span', { class: 'nav-texto' }, texto))
  }

  AFA.selectorIdioma = function () {
    return h('div', { class: 'idioma', role: 'group', 'aria-label': 'Idioma' }, [['es', 'ES', 'Castellano'], ['va', 'VA', 'Valencià']].map(function (l) {
      return h('button', { type: 'button', lang: l[0] === 'va' ? 'ca' : 'es', 'aria-pressed': AFA.lang === l[0] ? 'true' : 'false', 'aria-label': l[2], onclick: function () { AFA.ponerIdioma(l[0]) } }, l[1])
    }))
  }
  AFA.ponerIdioma = function (l) {
    if (l === AFA.lang) return
    function cambiar() { AFA.lang = l; almacen.poner('lang', l); pintar() }
    if (!escrito() && !document.querySelector('#principal input.codigo')) return cambiar()
    ui.confirmar(AFA.t('Canviar d’idioma', 'Cambiar de idioma'), AFA.t('Es perdrà el que has escrit en esta pantalla.', 'Se perderá lo que has escrito en esta pantalla.'), AFA.t('Canviar', 'Cambiar')).then(function (ok) { if (ok) cambiar() })
  }

  function pintarMarco() {
    var r = ruta()
    var p = pantallas[r.id]
    if (!p) return
    document.documentElement.lang = AFA.lang === 'es' ? 'es' : 'ca-valencia'
    var junta = p.zona === 'junta' && AFA.esJunta()
    var cab = document.getElementById('cabecera')
    var barra = document.getElementById('barra')
    var lateral = document.getElementById('lateral')
    cab.replaceChildren(
      BARRA.indexOf(p.id) >= 0
        ? h('a', { class: 'marca', href: '#/inicio', 'aria-label': 'AFA CEIP Mediterráneo' }, AFA.logo(46, true), h('span', {}, h('strong', {}, 'AFA Mediterráneo'), h('small', {}, 'Famílies que fan escola')))
        : h('button', { type: 'button', class: 'volver', onclick: function () { if (history.state && history.state.n > 0) history.back(); else AFA.ir('inicio') } }, icono('atras'), h('span', {}, AFA.t('Tornar', 'Volver'))),
      h('div', { class: 'cab-der' }, AFA.selectorIdioma(), h('a', { class: 'btn-icono claro', href: AFA.sesion ? '#/cuenta' : '#/acceso', 'aria-label': AFA.sesion ? AFA.t('El meu compte', 'Mi cuenta') : 'Entrar' }, icono(AFA.sesion ? 'cuenta' : 'entrar'))))
    var abajo = junta ? AFA.menu('junta').slice(0, 4).concat(pantallas.mas || []) : BARRA.map(function (id) { return pantallas[id] }).filter(Boolean)
    barra.replaceChildren.apply(barra, abajo.map(function (x) { return itemNav(x, r.id) }))
    barra.setAttribute('aria-label', AFA.t('Navegació principal', 'Navegación principal'))
    lateral.setAttribute('aria-label', AFA.t('Totes les seccions', 'Todas las secciones'))
    var lista = lateral.querySelector('.lateral-lista')
    var posicion = lista ? lista.scrollTop : 0
    lateral.replaceChildren(
      h('a', { class: 'marca marca-lateral', href: '#/inicio', 'aria-label': 'AFA CEIP Mediterráneo' }, AFA.logo(58), h('span', {}, h('strong', {}, 'AFA Mediterráneo'), h('small', {}, 'Famílies que fan escola'))),
      h('div', { class: 'lateral-lista' },
        AFA.esJunta() ? [h('p', { class: 'nav-grupo' }, 'Junta'), AFA.menu('junta').map(function (x) { return itemNav(x, r.id) }), h('p', { class: 'nav-grupo' }, AFA.t('Famílies', 'Familias'))] : null,
        AFA.menu('familia').filter(function (x) { return x.id !== 'mas' }).map(function (x) { return itemNav(x, r.id) })),
      h('div', { class: 'lateral-pie' }, AFA.selectorIdioma(), AFA.sesion
        ? h('a', { class: 'nav-item', href: '#/cuenta', 'aria-current': r.id === 'cuenta' ? 'page' : null }, icono('cuenta'), h('span', { class: 'nav-texto recorta' }, (AFA.sesion.familia && AFA.sesion.familia.nombre) || AFA.sesion.email))
        : h('a', { class: 'btn btn-primario', href: '#/acceso' }, icono('entrar', 20), h('span', {}, 'Entrar'))))
    lateral.querySelector('.lateral-lista').scrollTop = posicion
    var cinta = document.getElementById('cinta')
    cinta.hidden = !DEMO
    if (DEMO) {
      cinta.replaceChildren(h('strong', {}, 'DEMO'), h('span', {}, AFA.t('Dades fictícies', 'Datos ficticios')), h('button', { type: 'button', onclick: function () {
        AFA.salir().then(function () { window.AFADemo.reiniciar(); demo = null; cache = {}; almacen.poner('leidos', null); AFA.sinLeer = 0; AFA.ir('inicio') })
      } }, 'Reiniciar'))
    }
    document.getElementById('saltar').textContent = AFA.t('Anar al contingut', 'Ir al contenido')
  }

  function esqueleto() {
    return h('div', { class: 'esqueleto', role: 'status' }, h('span', { class: 'sr' }, AFA.t('Carregant…', 'Cargando…')), h('i', {}), h('i', {}), h('i', {}))
  }

  var primera = true
  /* ini:historial */
  // Cada entrada del historial recuerda cuántas hay detrás dentro de la app.
  var profundidad = -1
  var visto = ''
  function anotarProfundidad() {
    var n = history.state && history.state.n
    // «de» recuerda la pantalla de la que se viene.
    if (typeof n !== 'number') { n = profundidad + 1; history.replaceState({ n: n, de: visto }, '') }
    profundidad = n
    visto = location.hash
  }
  AFA.sustituir = function (destino) {
    var e = history.state
    // Si el destino es la pantalla anterior, sustituir la repetiría y el primer «Volver» no haría nada.
    if (e && e.n > 0 && (e.de || '#/inicio') === (destino || '#/inicio')) return history.back()
    history.replaceState(history.state, '', destino)
    visto = destino
    pintar()
  }
  /* fin:historial */
  function pintar(suave) {
    var r = ruta()
    var p = pantallas[r.id]
    if (!p) return
    var mio = ++turno
    tocado = false
    var principal = document.getElementById('principal')
    pintarMarco()
    document.title = (r.id === 'inicio' ? '' : titulo(p) + ' · ') + 'AFA CEIP Mediterráneo'
    var cuerpo = h('div', { class: 'pantalla' + (suave ? '' : ' entra') })
    var h1 = h('h1', { tabindex: '-1', class: r.id === 'inicio' ? 'sr' : 'titulo' }, titulo(p))
    principal.replaceChildren(h1, cuerpo)
    if (!suave) {
      window.scrollTo(0, 0)
      if (!primera) h1.focus({ preventScroll: true })
    }
    primera = false
    if (hayMuro(AFA.beta, AFA.sesion, r.id)) {
      cuerpo.appendChild(AFA.pideAcceso(textoBeta()))
      // Se vuelve a preguntar, por si ya se ha abierto a todos.
      AFA.api('info.publica').catch(function () {})
      return
    }
    if (p.zona === 'junta' && !AFA.esJunta()) {
      cuerpo.appendChild(AFA.sesion
        ? ui.aviso(AFA.t('Aquesta part és només per a la Junta.', 'Esta parte es solo para la Junta.'), 'alerta')
        : AFA.pideAcceso(AFA.t('Entra amb el correu de la Junta per a continuar.', 'Entra con el correo de la Junta para continuar.')))
      return
    }
    var espera = esqueleto()
    var reloj = setTimeout(function () { if (mio === turno && !cuerpo.childNodes.length) cuerpo.appendChild(espera) }, 120)
    // En cuanto la pantalla empieza a pintar, el esqueleto sobra.
    var obs = new MutationObserver(function () { if (cuerpo.childNodes.length > 1 && espera.parentNode) espera.remove() })
    obs.observe(cuerpo, { childList: true })
    function fin() { clearTimeout(reloj); espera.remove(); obs.disconnect() }
    Promise.resolve().then(function () { return p.render(cuerpo, r.params) }).then(fin, function (e) {
      fin()
      if (mio !== turno) return
      cuerpo.replaceChildren(h('div', { class: 'tarjeta centrado' }, icono('alerta', 34), h('p', { role: 'alert' }, e.message), ui.boton(AFA.t('Tornar a provar', 'Reintentar'), function () { pintar() }, 'secundario', 'actualizar')))
    })
  }
  AFA.repintar = function () { pintar(true) }

  AFA.pideAcceso = function (texto) {
    return h('div', { class: 'tarjeta centrado' }, icono('candado', 34), h('p', {}, texto), h('a', { class: 'btn btn-primario', href: '#/acceso', onclick: function () { AFA.volverA = location.hash } }, icono('entrar', 20), h('span', {}, AFA.t('Entrar amb el meu correu', 'Entrar con mi correo'))))
  }

  /* ---------- Tirar hacia abajo para actualizar (móvil) ---------- */
  function tirarParaActualizar() {
    var x0 = null
    var y0 = null
    var marca = document.getElementById('tirar')
    var tirado = 0
    function ocultar() { marca.style.transform = ''; marca.style.opacity = 0 }
    function fin(recargar) {
      // Con un formulario en pantalla no se recarga: se perdería lo escrito.
      if (recargar && y0 != null && tirado > 60 && scrollY <= 0 && !document.querySelector('#principal form') && !ocupado()) { cache = envejecer(cache, Date.now()); pintar() }
      x0 = y0 = null; tirado = 0; ocultar()
    }
    marca.appendChild(icono('actualizar'))
    addEventListener('touchstart', function (e) {
      var ok = scrollY <= 0 && e.touches.length === 1 && !document.querySelector('dialog[open]')
      x0 = ok ? e.touches[0].clientX : null
      y0 = ok ? e.touches[0].clientY : null
      tirado = 0
    }, { passive: true })
    addEventListener('touchmove', function (e) {
      if (y0 == null || !e.touches.length) return
      var dx = e.touches[0].clientX - x0
      var dy = e.touches[0].clientY - y0
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) { x0 = y0 = null; tirado = 0; ocultar(); return }
      tirado = Math.min(90, dy / 2.2)
      if (tirado > 8 && scrollY <= 0) { marca.style.transform = 'translate(-50%,' + tirado + 'px) rotate(' + tirado * 3 + 'deg)'; marca.style.opacity = tirado / 60 }
      else ocultar()
    }, { passive: true })
    addEventListener('touchend', function () { fin(true) })
    addEventListener('touchcancel', function () { fin(false) })
  }

  /* ---------- Instalación ---------- */
  AFA.instalada = function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); AFA.instalador = e })
  addEventListener('appinstalled', function () { AFA.instalador = null })

  /* ---------- Arranque ---------- */
  var iniciada = false
  AFA.iniciar = function () {
    if (iniciada) return
    iniciada = true
    anotarProfundidad()
    addEventListener('hashchange', function () {
      anotarProfundidad()
      document.querySelectorAll('dialog[open]').forEach(function (d) { d.close() })
      pintar()
    })
    addEventListener('online', function () { if (!ocupado() && !tocado && ruta().id !== 'pago') { cache = envejecer(cache, Date.now()); pintar(true) } })
    addEventListener('offline', function () { avisoFlotante(AFA.t('Sense connexió', 'Sin conexión'), 'alerta') })
    document.getElementById('saltar').addEventListener('click', function (e) { e.preventDefault(); document.querySelector('#principal h1').focus() })
    tirarParaActualizar()
    if (/^https?:$/.test(location.protocol)) document.addEventListener('visibilitychange', buscarVersion)
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {})
    // El código de la demo solo se descarga cuando no hay servicio configurado.
    if (DEMO && !window.AFADemo) return cargar('js/logica.js').then(function () { return cargar('js/demo.js') }).then(arrancar)
    arrancar()
  }
  function cargar(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.body.appendChild(s) })
  }
  function arrancar() {
    // Con una sesión ya comprobada en este móvil se pinta al momento y se confirma por detrás (el servidor tarda segundos).
    var guardada = null
    if (token && !DEMO) try { guardada = JSON.parse(almacen.leer('sesion')) } catch (e) { /* copia ilegible */ }
    if (guardada) AFA.sesion = guardada
    pintarMarco()
    if (guardada) pintar(); else document.getElementById('principal').appendChild(esqueleto())
    var antes = JSON.stringify(guardada)
    confirmarSesion().catch(function (e) {
      // Una sesión caducada o revocada ya la cierra AFA.api; un fallo pasajero del servidor no obliga a pedir otro código.
      avisoFlotante(e.message, 'error')
    }).then(function () {
      // Solo se repinta si algo ha cambiado y no se está rellenando un formulario.
      if (!guardada || (JSON.stringify(AFA.sesion) !== antes && !document.querySelector('#principal form') && !ocupado())) pintar()
      vueltaDePaypal()
    })
  }
  document.addEventListener('DOMContentLoaded', function () { AFA.iniciar() })
})()
