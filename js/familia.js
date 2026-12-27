/* AFA CEIP Mediterráneo · pantallas de las familias. */
(function () {
  'use strict'
  var AFA = window.AFA
  var h = AFA.h
  var t = AFA.t
  var tr = AFA.tr
  var ui = AFA.ui
  var CORREO = 'ampa.mediterraneo.pto@gmail.com'
  var PAYPAL = {
    paypal_boton_campana: 'https://www.paypal.com/ncp/payment/MJ8MSXVM9NAUA',
    paypal_boton_cuota: 'https://www.paypal.com/ncp/payment/MFKJ49HY5HN52',
    paypal_cuenta: 'https://www.paypal.com/qrcodes/p2pqrc/PXLZ4LBTUS7HE'
  }

  /* ---------- Datos ---------- */
  function info() {
    return AFA.api('info.publica').then(function (i) {
      i = i || {}
      i.config = i.config || {}
      ;['avisos', 'eventos', 'comedor', 'actividades', 'comercios', 'documentos', 'productos', 'sorteos', 'contactos'].forEach(function (k) { if (!Array.isArray(i[k])) i[k] = [] })
      i.avisos.sort(function (a, b) { return (b.fijado === 'SI') - (a.fijado === 'SI') || String(b.fecha).localeCompare(String(a.fecha)) })
      i.eventos.sort(function (a, b) { return (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')) })
      contarSinLeer(i.avisos)
      return i
    })
  }
  function mia() {
    if (!AFA.sesion) return Promise.resolve(null)
    return AFA.api('familia.mia').then(function (m) {
      m = m || {}
      ;['alumnos', 'pagos', 'inscripciones', 'pedidos', 'papeletas', 'tutores'].forEach(function (k) { if (!Array.isArray(m[k])) m[k] = [] })
      return m
    })
  }
  // La dirección de PayPal sale de la configuración, pero solo si es de PayPal.
  function urlPaypal(config, clave) { return AFA.urlPaypal(config[clave]) || PAYPAL[clave] }
  function si(v) { return v === true || v === 'SI' }
  function busca(lista, id) { return lista.filter(function (x) { return String(x.id) === String(id) })[0] }
  function nombreFamilia() { return (AFA.sesion && AFA.sesion.familia && AFA.sesion.familia.nombre) || '' }
  function debeRenovar(f, config) { return !!(f && f.curso && config.curso && f.curso !== config.curso && f.estado !== 'BAJA') }

  /* ---------- Avisos leídos ---------- */
  function leidos() { try { return JSON.parse(AFA.almacen.leer('leidos')) || [] } catch (e) { return [] } }
  function sinLeer(avisos) {
    var l = leidos()
    var limite = AFA.hoy(new Date(Date.now() - 30 * 864e5))
    return avisos.filter(function (a) { return a.fecha >= limite && l.indexOf(String(a.id)) < 0 })
  }
  function contarSinLeer(avisos) { AFA.ponerSinLeer(sinLeer(avisos).length) }
  function marcarLeidos(avisos) {
    var antes = []
    try { antes = JSON.parse(AFA.almacen.leer('leidos')) || [] } catch (e) { /* lista ilegible */ }
    var ids = avisos.map(function (a) { return String(a.id) })
    AFA.almacen.poner('leidos', JSON.stringify(ids.concat(antes.filter(function (x) { return ids.indexOf(x) < 0 })).slice(0, 300)))
    AFA.ponerSinLeer(0)
  }

  /* ---------- Piezas ---------- */
  function ir(id, params) { return function () { AFA.ir(id, params) } }
  // Un fallo en una sección no deja en blanco el resto de la pantalla.
  function pieza(cont, fn) {
    try { var x = fn(); if (x) (Array.isArray(x) ? x : [x]).forEach(function (n) { if (n) cont.appendChild(n) }) } catch (e) { if (window.console) console.error(e) }
  }
  function enlazar(texto) { // convierte en enlace las direcciones https que haya en un texto
    return String(texto || '').split(/(https:\/\/[^\s<>"]+[^\s<>".,;:)])/).map(function (x, n) {
      var u = n % 2 ? AFA.enlaceSeguro(x) : null
      return u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, x) : x
    })
  }
  function subtitulo(texto, accion) { return h('div', { class: 'subtitulo' }, h('h2', {}, texto), accion) }
  function verTodo(id) { return h('a', { href: '#/' + id, class: 'ver-todo' }, t('Veure-ho tot', 'Ver todo')) }
  function dato(etiqueta, valor) { return h('div', { class: 'dato' }, h('dt', {}, etiqueta), h('dd', {}, valor)) }
  function copiable(etiqueta, valor) {
    return h('div', { class: 'copiable' }, h('div', {}, h('small', {}, etiqueta), h('strong', {}, valor)),
      h('button', { type: 'button', class: 'btn-icono', 'aria-label': t('Copiar: ', 'Copiar: ') + etiqueta, onclick: function () { ui.copiar(String(valor)) } }, ui.icono('copiar')))
  }
  function filaEnlace(icono, titulo, sub, hrefOFn, externo) {
    var dentro = [h('span', { class: 'chip-icono' }, ui.icono(icono)), h('span', { class: 'fila-texto' }, h('strong', {}, titulo), sub ? h('small', {}, sub) : null), ui.icono(externo ? 'externo' : 'siguiente', 18)]
    return typeof hrefOFn === 'function'
      ? h('button', { type: 'button', class: 'fila fila-enlace', onclick: hrefOFn }, dentro)
      : h('a', { class: 'fila fila-enlace', href: hrefOFn, target: externo ? '_blank' : null, rel: externo ? 'noopener noreferrer' : null }, dentro)
  }
  var ESTADOS = {
    PENDIENTE_PAGO: ['Pendent de pagament', 'Pendiente de pago', 'coral'], SOCIA: ['Família sòcia', 'Familia socia', 'verde'], NO_SOCIA: ['No sòcia', 'No socia', 'gris'], BAJA: ['Baixa', 'Baja', 'gris'],
    PENDIENTE: ['Pendent', 'Pendiente', 'arena'], CONFIRMADO: ['Confirmat', 'Confirmado', 'verde'], CONFIRMADA: ['Confirmada', 'Confirmada', 'verde'], RECHAZADO: ['Rebutjat', 'Rechazado', 'coral'], ANULADO: ['Anul·lat', 'Anulado', 'gris'],
    PAGADO: ['Pagat', 'Pagado', 'verde'], ENCARGADO: ['Comanda confirmada', 'Pedido confirmado', 'azul'], LISTO: ['Llest per a recollir a l’AFA', 'Listo para recoger en el AFA', 'verde'], PAGADA: ['Pagada', 'Pagada', 'verde'], ENTREGADO: ['Entregat', 'Entregado', 'verde'], RESERVADA: ['Reservada', 'Reservada', 'arena'], ESPERA: ['Llista d’espera', 'Lista de espera', 'arena'],
    ALTA: ['Inscrit/a', 'Inscrito/a', 'verde'], ACTIVA: ['Activa', 'Activa', 'verde'], INSCRITO: ['Inscrit/a', 'Inscrito/a', 'verde'], ANULADA: ['Anul·lada', 'Anulada', 'gris'], ABIERTA: ['Oberta', 'Abierta', 'arena'], RESPONDIDA: ['Contestada', 'Respondida', 'verde'], CERRADA: ['Tancada', 'Cerrada', 'gris'],
    CONVOCADA: ['Convocada', 'Convocada', 'azul'], CELEBRADA: ['Celebrada', 'Celebrada', 'gris'], ACTIVO: ['Actiu', 'Activo', 'verde'], INVITADO: ['Convidat', 'Invitado', 'arena']
  }
  function estado(e) { var x = ESTADOS[e]; return ui.insignia(x ? t(x[0], x[1]) : String(e || ''), x ? x[2] : 'gris') }
  var TIPOS = { CUOTA: ['Quota', 'Cuota'], LOTERIA: ['Loteria', 'Lotería'], TIENDA: ['Botiga', 'Tienda'], ACTIVIDAD: ['Extraescolar', 'Extraescolar'], EVENTO: ['Activitat', 'Evento'], CAMPANA: ['Campanya', 'Campaña'] }
  function tipoPago(x) { return TIPOS[x] ? t(TIPOS[x][0], TIPOS[x][1]) : x }

  /* ---------- Calendario (.ics) ---------- */
  AFA.ui.calendario = function (ev) {
    return ui.boton(t('Afegir al calendari', 'Añadir al calendario'), function () { ui.descargar('afa-' + ev.fecha + '.ics', AFA.ics(ev), 'text/calendar;charset=utf-8') }, 'secundario', 'agenda')
  }
  AFA.ics = function (ev) {
    function limpio(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1') }
    var dia = String(ev.fecha).slice(0, 10).replace(/-/g, '')
    var m = /^(\d{1,2})[:.](\d{2})/.exec(ev.hora || '')
    var l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AFA CEIP Mediterraneo//App//ES', 'BEGIN:VEVENT',
      'UID:' + limpio((ev.id || dia) + '-' + dia) + '@afa-mediterraneo',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, '')]
    if (m) l.push('DTSTART;TZID=Europe/Madrid:' + dia + 'T' + ('0' + m[1]).slice(-2) + m[2] + '00', 'DURATION:PT' + (ev.minutos || 60) + 'M')
    else l.push('DTSTART;VALUE=DATE:' + dia)
    l.push('SUMMARY:' + limpio(ev.titulo))
    if (ev.lugar) l.push('LOCATION:' + limpio(ev.lugar))
    if (ev.texto) l.push('DESCRIPTION:' + limpio(ev.texto))
    l.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + limpio(ev.titulo), 'TRIGGER:-PT' + (m ? '2H' : '6H'), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR')
    var octetos = new TextEncoder()
    return l.map(function (x) {
      var salida = '', largo = 0
      Array.from(x).forEach(function (c) {
        var n = octetos.encode(c).length
        if (largo + n > 73) { salida += '\r\n '; largo = 1 }
        salida += c
        largo += n
      })
      return salida
    }).join('\r\n') + '\r\n'
  }

  /* ================= INICIO ================= */
  AFA.pantalla('inicio', {
    zona: 'familia', titulo: { va: 'Inici', es: 'Inicio' }, icono: 'inicio', menu: true, orden: 1,
    render: function (c) {
      var pm = mia().catch(function () { return null })
      return info().then(function (i) {
        // Lo público se pinta ya (a menudo, la copia del móvil); lo de la familia, cuando contesta el servidor.
        var arriba = h('div', { style: 'display:contents' })
        c.appendChild(arriba)
        function cabecera(m, cargando) {
          arriba.replaceChildren()
          pieza(arriba, function () { return portada(i, m, cargando) })
          if (!cargando) pieza(arriba, function () { return tareas(i, m) })
        }
        if (AFA.sesion) { cabecera(null, true); pm.then(cabecera) } else cabecera(null)
        pieza(c, function () { return accesos() })
        pieza(c, function () { return hoyYProximo(i) })
        pieza(c, function () { return tarjetaCampana(i, true) })
        pieza(c, function () {
          if (!i.avisos.length) return null
          return [subtitulo(t('Últims avisos', 'Últimos avisos'), verTodo('canal')), h('div', { class: 'rejilla' }, i.avisos.slice(0, 3).map(function (a) { return tarjetaAviso(a, true) }))]
        })
        pieza(c, function () { return bandaWhatsapp(i.config) })
        pieza(c, function () {
          return AFA.instalada() ? null : h('div', { class: 'tarjeta tarjeta-arena' }, filaEnlace('instalar', t('Posa l’app a la pantalla d’inici', 'Pon la app en tu pantalla de inicio'), t('Sense tendes i sense ocupar espai', 'Sin tiendas y sin ocupar espacio'), '#/instalar'))
        })
      })
    }
  })

  function portada(i, m, cargando) {
    var hora = new Date().getHours()
    var saludo = hora < 14 ? t('Bon dia', 'Buenos días') : hora < 21 ? t('Bona vesprada', 'Buenas tardes') : t('Bona nit', 'Buenas noches')
    var nombre = nombreFamilia().split(' ')[0]
    var f = m && m.familia
    return h('section', { class: 'portada' }, h('div', { class: 'portada-dibujo', 'aria-hidden': 'true' }, AFA.logo(300, true)),
      h('p', { class: 'portada-fecha' }, ui.fecha(AFA.hoy(), 'larga')),
      h('p', { class: 'portada-saludo' }, saludo + (nombre ? ', ' + nombre : '')),
      f ? h('div', { class: 'portada-estado' }, estado(f.estado), h('span', {}, t('Curs ', 'Curso ') + (f.curso || i.config.curso || '')))
        : cargando || (!m && AFA.sesion && AFA.sesion.familia) ? null : AFA.esJunta() ? h('p', { class: 'portada-texto' }, t('Has entrat com a Junta', 'Has entrado como Junta') + (AFA.sesion.cargo ? ' · ' + AFA.sesion.cargo : ''))
          : [h('p', { class: 'portada-texto' }, t('Avisos, agenda, carnet, quota i assemblees del CEIP Mediterráneo, en un sol lloc.', 'Avisos, agenda, carnet, cuota y asambleas del CEIP Mediterráneo, en un solo sitio.')),
            h('div', { class: 'acciones' }, h('a', { class: 'btn btn-claro', href: AFA.sesion ? '#/alta' : '#/acceso' }, h('span', {}, AFA.sesion ? t('Fer-me família sòcia', 'Hacerme familia socia') : t('Entrar o fer-me sòcia', 'Entrar o hacerme socia'))))])
  }

  // Lo que la familia tiene por hacer, con un toque para resolverlo.
  // Cada familia puede tener su importe: la cuota general, una reducida o ninguna.
  function cuotaDe(f, cfg) { return f && typeof f.importeCuota === 'number' ? f.importeCuota : cfg.cuota }
  function tareas(i, m) {
    if (!AFA.sesion) return null
    var caja = h('div', { class: 'tareas' })
    function tarea(icono, titulo, sub, href) { caja.appendChild(h('div', { class: 'tarjeta tarea' }, filaEnlace(icono, titulo, sub, href))) }
    var f = m && m.familia
    if (invitaciones().length) tarea('familia', t('T’han convidat a una família', 'Te han invitado a una familia'), t('Accepta o rebutja la invitació', 'Acepta o rechaza la invitación'), '#/invitacion')
    if (f && f.estado === 'SOCIA' && !f.consentimiento) tarea('familia', t('Revisa la teua fitxa', 'Revisa tu ficha'), t('La quota ja consta. Falta que acceptes la privacitat.', 'La cuota ya consta. Falta que aceptes la privacidad.'), '#/alta')
    if (m && (m.tutores || []).some(function (x) { return x.estado === 'SOLICITADO' })) tarea('familia', t('Algú demana unir-se a la teua família', 'Alguien pide unirse a tu familia'), t('Aprova-ho o rebutja-ho', 'Apruébalo o recházalo'), '#/cuenta')
    if (m && (m.pedidos || []).some(function (x) { return x.estado === 'LISTO' })) tarea('tienda', t('Tens una comanda llesta per a recollir', 'Tienes un pedido listo para recoger'), t('Passa pel local de l’AFA a arreplegar-la', 'Pasa por el local del AFA a recogerlo'), '#/tienda')
    var pedPend = m ? (m.pedidos || []).filter(function (x) { return x.estado === 'PENDIENTE' }) : []
    if (pedPend.length) tarea('pagos', pedPend.length === 1 ? t('Tens una comanda pendent de pagament', 'Tienes un pedido pendiente de pago') : t('Tens comandes pendents de pagament', 'Tienes pedidos pendientes de pago'), t('Paga abans de la data límit perquè s’encarregue', 'Paga antes de la fecha límite para que se encargue'), pedPend.length === 1 ? '#/pago?tipo=TIENDA&refId=' + encodeURIComponent(pedPend[0].id) : '#/tienda')
    if (f && debeRenovar(f, i.config)) tarea('actualizar', t('Renova per al curs ', 'Renueva para el curso ') + i.config.curso, t('Les dades ja estan posades: només cal revisar-les', 'Los datos ya están puestos: solo hay que revisarlos'), '#/renovar')
    else if (f && f.estado === 'PENDIENTE_PAGO') {
      var esperando = m.pagos.some(function (p) { return p.tipo === 'CUOTA' && p.estado === 'PENDIENTE' })
      tarea('pagos', esperando ? t('Quota pendent de confirmar', 'Cuota pendiente de confirmar') : t('Paga la quota del curs', 'Paga la cuota del curso'), ui.euros(cuotaDe(f, i.config)) + t(' per família', ' por familia'), '#/pagos')
    }
    if (AFA.esSocia()) {
      // Se pide aparte para no retrasar la portada.
      if (i.hayAsamblea !== false) AFA.api('asamblea.listar').then(function (as) {
        ;(as || []).filter(function (a) { return a.estado === 'CONVOCADA' }).forEach(function (a) {
          var abierta = (a.puntos || []).some(function (p) { return p.estado === 'ABIERTA' && p.puedoVotar })
          tarea('asambleas', abierta ? t('Votació oberta', 'Votación abierta') : tr(a, 'titulo'), abierta ? tr(a, 'titulo') : ui.fecha(a.fecha, 'larga') + (a.hora ? ' · ' + a.hora : ''), '#/asambleas')
        })
      }).catch(function () {})
      if (i.hayEncuesta !== false) AFA.api('encuesta.listar').then(function (es) {
        var n = (es || []).filter(function (e) { return si(e.abierta) && !e.miVoto }).length
        if (n) tarea('encuestas', t('Dona la teua opinió', 'Da tu opinión'), n === 1 ? t('Hi ha una enquesta oberta', 'Hay una encuesta abierta') : n + t(' enquestes obertes', ' encuestas abiertas'), '#/encuestas')
      }).catch(function () {})
    }
    return caja
  }

  function accesos() {
    var colores = { carnet: 'azul', pagos: 'verde', tienda: 'coral', extraescolares: 'coral', comedor: 'arena', cole: 'azul', asambleas: 'azul', clima: 'coral', loteria: 'verde', afa: 'arena' }
    var porId = {}
    AFA.menu('familia').forEach(function (p) { porId[p.id] = p })
    return h('nav', { class: 'accesos', 'aria-label': t('Accessos directes', 'Accesos directos') }, Object.keys(colores).map(function (id) {
      var p = porId[id]
      return p ? h('a', { class: 'acceso acceso-' + colores[id], href: '#/' + id }, h('span', { class: 'acceso-icono' }, ui.icono(p.icono, 28)), h('span', {}, p.corto ? t(p.corto.va, p.corto.es) : AFA.tituloDe(p))) : null
    }))
  }

  function hoyYProximo(i) {
    var hoy = AFA.hoy()
    var prox = i.eventos.filter(function (e) { return e.fecha >= hoy })[0]
    var menu = i.comedor.filter(function (d) { return d.fecha === hoy })[0]
    if (!prox && !menu) return null
    return h('div', { class: 'rejilla' },
      prox ? h('section', { class: 'tarjeta' }, h('div', { class: 'subtitulo dentro' }, h('h2', {}, t('Pròxim esdeveniment', 'Próximo evento')), verTodo('agenda')), filaEvento(prox)) : null,
      menu ? h('section', { class: 'tarjeta' }, h('div', { class: 'subtitulo dentro' }, h('h2', {}, t('Hui al menjador', 'Hoy en el comedor')), verTodo('comedor')), h('p', { class: 'menu-texto' }, tr(menu, 'menu'))) : null)
  }

  function bandaWhatsapp(config) {
    var canal = AFA.enlaceSeguro(config.whatsapp_canal)
    if (!canal) return null
    var grupo = AFA.esGrupo(canal)
    return h('div', { class: 'tarjeta banda-whatsapp' }, h('div', {}, h('h2', {}, grupo ? t('Entra al grup de WhatsApp', 'Entra en el grupo de WhatsApp') : t('Segueix el canal de WhatsApp', 'Sigue el canal de WhatsApp')), h('p', {}, t('Els avisos importants, també al teu WhatsApp.', 'Los avisos importantes, también en tu WhatsApp.'))), ui.enlace(t('Obrir WhatsApp', 'Abrir WhatsApp'), canal, 'whatsapp', 'whatsapp'))
  }

  function botonEnlace(url, va, es) {
    var u = AFA.enlaceSeguro(url)
    return u ? h('a', { class: 'btn btn-primario', href: u, target: '_blank', rel: 'noopener noreferrer' }, t(va, es)) : null
  }

  /* ================= CANAL AFA ================= */
  AFA.pantalla('canal', {
    zona: 'familia', titulo: { va: 'Canal AFA', es: 'Canal AFA' }, corto: { va: 'Avisos', es: 'Avisos' }, icono: 'avisos', menu: true, orden: 2,
    render: function (c, params) {
      return info().then(function (i) {
        var nuevos = sinLeer(i.avisos).map(function (a) { return a.id })
        if (AFA.enlaceSeguro(i.config.url_blog)) c.appendChild(h('div', { class: 'tarjeta' }, h('h2', {}, t('Blog de l’AFA', 'Blog del AFA')), h('p', {}, t('Totes les notícies i els avisos.', 'Todas las noticias y los avisos.')), h('div', { class: 'acciones' }, botonEnlace(i.config.url_blog, 'Obrir el blog', 'Abrir el blog'))))
        pieza(c, function () { return bandaWhatsapp(i.config) })
        var zona = h('div', { class: 'rejilla' })
        var campo = h('input', { type: 'search', class: 'buscador', placeholder: t('Buscar en els avisos', 'Buscar en los avisos'), 'aria-label': t('Buscar en els avisos', 'Buscar en los avisos'), oninput: pinta })
        if (i.avisos.length > 3) c.appendChild(campo)
        c.appendChild(zona)
        function pinta() {
          if (!i.avisos.length && AFA.enlaceSeguro(i.config.url_blog)) return
          var q = campo.value.trim().toLowerCase()
          var vis = i.avisos.filter(function (a) { return !q || (tr(a, 'titulo') + ' ' + tr(a, 'texto')).toLowerCase().indexOf(q) >= 0 })
          zona.replaceChildren.apply(zona, vis.length ? vis.map(function (a) { return tarjetaAviso(a, false, nuevos.indexOf(a.id) >= 0) }) : [ui.vacio(q ? t('Cap avís amb eixes paraules.', 'Ningún aviso con esas palabras.') : t('Encara no hi ha avisos.', 'Todavía no hay avisos.'), 'avisos')])
        }
        pinta()
        marcarLeidos(i.avisos)
        var el = params.id && document.getElementById('aviso-' + params.id)
        if (el) el.scrollIntoView({ block: 'center' })
        else if (params.id && !AFA.sesion && i.avisosPrivados) c.appendChild(AFA.pideAcceso(t('Entra per a vore este avís per a famílies sòcies.', 'Entra para ver este aviso para familias socias.')))
        if (!AFA.sesion) c.appendChild(h('p', { class: 'nota' }, t('Hi ha avisos que només veuen les famílies sòcies.', 'Hay avisos que solo ven las familias socias.')))
      })
    }
  })
  function textoCompartir(partes, ruta, cfg) {
    var url = ruta ? AFA.enlaceApp(ruta, cfg && cfg.url_app) : ''
    return partes.filter(Boolean).join('\n') + (url ? '\n\n' + url : '') + '\n\nAFA CEIP Mediterráneo'
  }
  function tarjetaAviso(a, corto, nuevo) {
    var titulo = tr(a, 'titulo')
    var texto = tr(a, 'texto')
    return h('article', { class: 'tarjeta aviso-tarjeta' + (si(a.fijado) ? ' fijado' : ''), id: corto ? null : 'aviso-' + a.id },
      h('div', { class: 'aviso-meta' }, h('time', { datetime: a.fecha }, ui.fecha(a.fecha)), nuevo ? ui.insignia(t('Nou', 'Nuevo'), 'coral') : null, si(a.fijado) ? ui.insignia(t('Fixat', 'Fijado'), 'azul') : null, a.audiencia === 'SOCIOS' ? ui.insignia(t('Només sòcies', 'Solo socias'), 'arena') : null),
      h('h3', {}, corto ? h('a', { href: '#/canal?id=' + encodeURIComponent(a.id) }, titulo) : titulo),
      AFA.adjunto(a.adjunto),
      h('p', { class: 'texto-largo' + (corto ? ' recortado' : '') }, corto ? texto : enlazar(texto)),
      corto ? null : h('div', { class: 'acciones' }, ui.boton('Compartir', function () {
        var ruta = '#/canal?id=' + encodeURIComponent(a.id)
        var bVa = '*' + (a.titulo_va || titulo) + '*\n' + (a.texto_va || texto)
        var bEs = '*' + (a.titulo_es || titulo) + '*\n' + (a.texto_es || texto)
        ui.compartir(titulo, textoCompartir(['*' + titulo + '*', texto], ruta), {
          textos: { ambos: bVa === bEs ? textoCompartir([bVa], ruta) : textoCompartir([bVa + '\n\n—\n\n' + bEs], ruta), va: textoCompartir([bVa], ruta), es: textoCompartir([bEs], ruta) },
          soloSocios: !!a.audiencia && a.audiencia !== 'PUBLICO', breve: textoCompartir(['*' + titulo + '*'], ruta)
        })
      }, 'fantasma', 'compartir')))
  }

  /* ================= AGENDA ================= */
  AFA.pantalla('agenda', {
    zona: 'familia', titulo: { va: 'Agenda', es: 'Agenda' }, icono: 'agenda', menu: true, orden: 3,
    render: function (c, params) {
      return info().then(function (i) {
        var hoy = AFA.hoy()
        var inicial = AFA.aFecha(params.mes ? params.mes + '-01' : hoy) || new Date()
        var mes = new Date(inicial.getFullYear(), inicial.getMonth(), 1, 12)
        var dia = null
        var cal = h('section', { class: 'tarjeta calendario' })
        var lista = h('div', { 'aria-live': 'polite' })
        c.appendChild(cal); c.appendChild(lista)
        function mover(n) { mes = new Date(mes.getFullYear(), mes.getMonth() + n, 1, 12); dia = null; pinta() }
        function pinta() {
          var clave = AFA.hoy(mes).slice(0, 7)
          var delMes = i.eventos.filter(function (e) { return String(e.fecha).slice(0, 7) === clave })
          var hueco = (mes.getDay() + 6) % 7
          var dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
          var celdas = []
          for (var v = 0; v < hueco; v++) celdas.push(h('span', {}))
          for (var d = 1; d <= dias; d++) celdas.push(celda(d))
          function celda(d) {
            var iso = clave + '-' + ('0' + d).slice(-2)
            var hay = delMes.filter(function (e) { return e.fecha === iso })
            var cl = 'dia' + (iso === hoy ? ' hoy' : '') + (hay.length ? ' con-evento' : '') + (iso === dia ? ' elegido' : '')
            return hay.length
              ? h('button', { type: 'button', class: cl, 'aria-pressed': iso === dia ? 'true' : 'false', 'aria-label': ui.fecha(iso, 'larga') + ': ' + hay.map(function (e) { return tr(e, 'titulo') }).join(', '), onclick: function () { dia = dia === iso ? null : iso; pinta() } }, d)
              : h('span', { class: cl }, d)
          }
          cal.replaceChildren(
            h('div', { class: 'cal-cab' }, h('button', { type: 'button', class: 'btn-icono', 'aria-label': t('Mes anterior', 'Mes anterior'), onclick: function () { mover(-1) } }, ui.icono('atras')), h('h2', {}, ui.fecha(clave + '-01', 'mes')), h('button', { type: 'button', class: 'btn-icono', 'aria-label': t('Mes següent', 'Mes siguiente'), onclick: function () { mover(1) } }, ui.icono('siguiente'))),
            h('div', { class: 'cal-dias', 'aria-hidden': 'true' }, t('dl dt dc dj dv ds dg', 'lu ma mi ju vi sá do').split(' ').map(function (x) { return h('span', {}, x) })),
            h('div', { class: 'cal-rejilla' }, celdas))
          var ver = dia ? delMes.filter(function (e) { return e.fecha === dia }) : delMes.filter(function (e) { return clave !== hoy.slice(0, 7) || e.fecha >= hoy })
          var luego = dia || ver.length ? [] : i.eventos.filter(function (e) { return e.fecha > clave + '-31' && e.fecha >= hoy }).slice(0, 5)
          lista.replaceChildren()
          if (ver.length || !luego.length) lista.appendChild(ui.lista(ver, tarjetaEvento, t('No hi ha res previst este mes.', 'No hay nada previsto este mes.')))
          else { lista.appendChild(subtitulo(t('Pròximament', 'Próximamente'))); lista.appendChild(ui.lista(luego, tarjetaEvento)) }
        }
        pinta()
      })
    }
  })
  function fechaCaja(iso) {
    var d = AFA.aFecha(iso)
    return h('span', { class: 'fecha-caja', 'aria-hidden': 'true' }, h('b', {}, d ? d.getDate() : '?'), h('i', {}, d ? ui.fecha(iso, 'mesCorto').replace('.', '') : ''))
  }
  function lineaLugar(e) { return h('p', { class: 'detalle' }, h('span', {}, ui.icono('reloj', 16), ui.fecha(e.fecha, 'larga') + (e.hora ? ' · ' + e.hora : '')), e.lugar ? h('span', {}, ui.icono('lugar', 16), e.lugar) : null) }
  function filaEvento(e) { return h('div', { class: 'evento' }, fechaCaja(e.fecha), h('div', {}, h('h3', {}, tr(e, 'titulo')), lineaLugar(e))) }
  function tarjetaEvento(e) {
    var titulo = tr(e, 'titulo')
    return h('article', { class: 'tarjeta' }, filaEvento(e), AFA.adjunto(e.adjunto), tr(e, 'texto') ? h('p', { class: 'texto-largo' }, enlazar(tr(e, 'texto'))) : null,
      h('div', { class: 'acciones' },
        si(e.inscripcion) && e.fecha >= AFA.hoy() ? ui.boton(t('Apuntar-me', 'Apuntarme'), ir('inscripciones-eventos', { id: e.id }), 'primario') : null,
        ui.calendario({ id: e.id, titulo: titulo, fecha: e.fecha, hora: e.hora, lugar: e.lugar, texto: tr(e, 'texto') }),
        ui.boton('Compartir', function () {
          var ruta = si(e.inscripcion) && e.fecha >= AFA.hoy() ? '#/inscripciones-eventos?id=' + encodeURIComponent(e.id) : '#/agenda?mes=' + String(e.fecha).slice(0, 7)
          ui.compartir(titulo, textoCompartir(['*' + titulo + '*', ui.fecha(e.fecha, 'larga') + (e.hora ? ', ' + e.hora : ''), e.lugar, tr(e, 'texto')], ruta))
        }, 'fantasma', 'compartir')))
  }

  /* ================= CARNET ================= */
  AFA.pantalla('carnet', {
    zona: 'familia', titulo: { va: 'Carnet de família sòcia', es: 'Carnet de familia socia' }, corto: { va: 'Carnet', es: 'Carnet' }, icono: 'carnet', menu: true, orden: 4,
    render: function (c) {
      if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Entra per a veure el teu carnet digital.', 'Entra para ver tu carnet digital.'))); return }
      var copia = null
      try { var g = JSON.parse(AFA.almacen.leer('familia.mia')); if (g && Date.now() - g.t < 86400000 && g.d && g.d.carnet) copia = Object.assign({ copiaDe: g.t }, g.d) } catch (e) { /* copia ilegible */ }
      function pinta(r) {
        c.replaceChildren()
        var m = r[0]
        var k = m.carnet
        if (!k) {
          c.appendChild(h('div', { class: 'tarjeta centrado' }, AFA.logo(90), h('p', {}, m.familia
            ? t('El carnet s’activa quan Tresoreria confirma la quota.', 'El carnet se activa cuando Tesorería confirma la cuota.')
            : t('El carnet és per a les famílies sòcies. Fer-se’n costa ', 'El carnet es para las familias socias. Hacerse socia cuesta ') + (m.familia ? '' : ui.euros(r[1].config.cuota) + t(' per família i curs.', ' por familia y curso.'))),
          h('a', { class: 'btn btn-primario', href: m.familia ? '#/pagos' : '#/alta' }, h('span', {}, m.familia ? t('Veure la quota', 'Ver la cuota') : t('Fer-me família sòcia', 'Hacerme familia socia')))))
          return
        }
        c.appendChild(h('section', { class: 'carnet', 'aria-label': 'Carnet' },
          h('div', { class: 'carnet-cab' }, AFA.logo(62, true), h('div', {}, h('strong', {}, 'AFA CEIP Mediterráneo'), h('small', {}, 'Famílies que fan escola'))),
          h('div', { class: 'carnet-cuerpo' },
            h('dl', {}, dato(t('Família', 'Familia'), k.titular), dato(t('Núm.', 'N.º'), k.ref), dato(t('Curs', 'Curso'), k.curso)),
            h('button', { type: 'button', class: 'carnet-qr', 'aria-label': t('Ampliar el codi QR', 'Ampliar el código QR'), onclick: ampliar }, ui.qr(k.codigo, 132))),
          h('p', { class: 'carnet-pie' }, m.copiaDe ? t('Còpia guardada el ', 'Copia guardada el ') : t('Comprovat ', 'Comprobado '), new Date(m.copiaDe || Date.now()).toLocaleString(AFA.lang === 'es' ? 'es-ES' : 'ca-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))))
        function ampliar() {
          var bloqueo = null
          if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (b) { bloqueo = b }, function () {})
          ui.dialogo(k.titular, h('div', { class: 'centrado' }, ui.qr(k.codigo, 290), h('p', {}, k.ref + ' · ' + k.curso)), function () { if (bloqueo) bloqueo.release() })
        }
        c.appendChild(h('div', { class: 'acciones' }, ui.boton(t('Ampliar el QR', 'Ampliar el QR'), ampliar, 'primario', 'escanear')))
        c.appendChild(h('p', { class: 'nota' }, t('Ensenya’l en els comerços col·laboradors i en les activitats de l’AFA.', 'Enséñalo en los comercios colaboradores y en las actividades del AFA.')))
        if (r[1].comercios.length) { c.appendChild(subtitulo(t('Els teus avantatges', 'Tus ventajas'), verTodo('comercios'))); c.appendChild(ui.lista(r[1].comercios.slice(0, 3), tarjetaComercio)) }
      }
      var fresco = Promise.all([mia(), info()])
      if (!copia) return fresco.then(pinta)
      var llegado = false
      fresco.then(function (r) { llegado = true; pinta(r) }, function () { if (!AFA.sesion) AFA.repintar() /* sesión cerrada; sin conexión queda la copia, con su fecha */ })
      return info().then(function (i) { if (!llegado) pinta([copia, i]) })
    }
  })

  /* ================= ASAMBLEAS ================= */
  function haVotado(p) { return !!(p.heVotado || p.miVoto) }
  var OPCIONES = { SI: ['A favor', 'A favor'], NO: ['En contra', 'En contra'], ABSTENCION: ['Abstenció', 'Abstención'] }
  function opcionesDe(p) { return p.opciones ? String(p.opciones).split(';').concat('ABSTENCION') : Object.keys(OPCIONES) }
  function opcionVoto(o) { return OPCIONES[o] ? t(OPCIONES[o][0], OPCIONES[o][1]) : o }

  AFA.pantalla('asambleas', {
    zona: 'familia', titulo: { va: 'Assemblees', es: 'Asambleas' }, corto: { va: 'Assemblees', es: 'Asambleas' }, icono: 'asambleas', menu: true, orden: 5,
    render: function (c, params) {
      if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Les assemblees són per a les famílies sòcies.', 'Las asambleas son para las familias socias.'))); return }
      if (!AFA.esSocia()) { c.appendChild(h('div', { class: 'tarjeta centrado' }, ui.icono('asambleas', 34), h('p', {}, t('Per a participar cal ser persona associada.', 'Para participar hay que ser persona asociada.')), h('a', { class: 'btn btn-primario', href: AFA.sesion.familia ? '#/pagos' : '#/alta' }, h('span', {}, t('Completar l’alta', 'Completar el alta'))))); return }
      return AFA.api('asamblea.listar').then(function (as) {
        as = (as || []).slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) })
        var vivas = as.filter(function (a) { return a.estado !== 'CELEBRADA' })
        var pasadas = as.filter(function (a) { return a.estado === 'CELEBRADA' })
        c.appendChild(ui.lista(vivas, asamblea, t('No hi ha cap assemblea convocada.', 'No hay ninguna asamblea convocada.')))
        if (pasadas.length) {
          c.appendChild(subtitulo(t('Assemblees anteriors', 'Asambleas anteriores')))
          c.appendChild(ui.lista(pasadas, function (a) { return h('details', { class: 'tarjeta plegable', open: params.id === a.id }, h('summary', {}, tr(a, 'titulo') + ' · ' + ui.fecha(a.fecha)), detalle(a)) }))
        }
      })
    }
  })
  function asamblea(a) {
    return h('article', { class: 'tarjeta' },
      h('div', { class: 'aviso-meta' }, ui.insignia(a.tipo === 'EXTRAORDINARIA' ? t('Extraordinària', 'Extraordinaria') : t('Ordinària', 'Ordinaria'), 'azul'), estado(a.estado)),
      h('h2', {}, tr(a, 'titulo')), detalle(a))
  }
  function detalle(a) {
    var viva = a.estado === 'CONVOCADA'
    var mio = a.miAsistencia && (a.miAsistencia.respuesta || a.miAsistencia)
    var delegado = mio === 'DELEGO' || !!a.miDelegacion
    var doc = ui.enlace(t('Documentació', 'Documentación'), a.documentos, 'secundario', 'documentos')
    var orden = tr(a, 'orden_del_dia')
    return h('div', {},
      h('dl', { class: 'datos' }, dato(t('Dia', 'Día'), ui.fecha(a.fecha, 'larga')), a.hora ? dato(t('1a convocatòria', '1.ª convocatoria'), a.hora) : null, a.segunda_hora ? dato(t('2a convocatòria', '2.ª convocatoria'), a.segunda_hora) : null, a.lugar ? dato(t('Lloc', 'Lugar'), a.lugar) : null),
      orden ? [h('h3', {}, t('Ordre del dia', 'Orden del día')), h('p', { class: 'texto-largo' }, enlazar(orden))] : null,
      h('div', { class: 'acciones' }, viva ? ui.calendario({ id: a.id, titulo: 'AFA · ' + tr(a, 'titulo'), fecha: a.fecha, hora: a.hora, lugar: a.lugar, texto: orden, minutos: 90 }) : null, doc,
        viva ? ui.boton('Compartir', function () { ui.compartir(tr(a, 'titulo'), textoCompartir(['*' + tr(a, 'titulo') + '*', ui.fecha(a.fecha, 'larga') + (a.hora ? ', ' + a.hora : ''), a.lugar, orden], '#/asambleas?id=' + encodeURIComponent(a.id))) }, 'fantasma', 'compartir') : null),
      viva && a.faltaCuota ? ui.aviso(h('span', {}, t('Per a votar cal haver pagat la quota d’este curs. ', 'Para votar hay que haber pagado la cuota de este curso. '), h('a', { href: '#/pagos' }, t('Veure la quota', 'Ver la cuota'))), 'alerta') : null,
      viva ? asistencia(a, mio, delegado) : null,
      (a.puntos || []).length ? [h('h3', {}, a.orientativa ? t('Consulta orientativa', 'Consulta orientativa') : t('Votacions', 'Votaciones')), a.orientativa ? ui.aviso(t('Servix per a conéixer l’opinió. Els acords es voten en la sala.', 'Sirve para conocer la opinión. Los acuerdos se votan en la sala.'), 'info') : null, (a.puntos || []).slice().sort(function (x, y) { return x.orden - y.orden }).map(function (p) { return punto(a, p, delegado) })] : null)
  }
  function asistencia(a, mio, delegado) {
    function responde(r) { return function () { return AFA.api('asamblea.asistencia', { asambleaId: a.id, respuesta: r }).then(function () { ui.aviso(t('Resposta guardada', 'Respuesta guardada'), 'ok'); AFA.repintar() }) } }
    function opcion(r, texto, fn) { var b = ui.boton(texto, fn, mio === r || (r === 'DELEGO' && delegado) ? 'primario' : 'secundario'); b.setAttribute('aria-pressed', mio === r || (r === 'DELEGO' && delegado) ? 'true' : 'false'); return b }
    return h('div', { class: 'bloque' }, a.miPeso > 1 ? h('p', { class: 'nota' }, t('Representes el vot de ', 'Representas el voto de ') + (a.miPeso - 1) + (a.miPeso === 2 ? t(' persona més.', ' persona más.') : t(' persones més.', ' personas más.'))) : null, h('h3', {}, t('Hi assistiràs?', '¿Asistirás?')), h('div', { class: 'acciones' },
      opcion('SI', t('Sí', 'Sí'), responde('SI')), opcion('NO', 'No', responde('NO')),
      a.faltaCuota || !a.votaciones ? null : opcion('DELEGO', t('Delegue el vot', 'Delego el voto'), function () {
        ui.dialogo(t('Delegar el vot', 'Delegar el voto'), [h('p', {}, t('Una altra persona associada votarà per tu en esta assemblea. Cada persona pot rebre dos delegacions com a màxim (art. 19.2 dels Estatuts).', 'Otra persona asociada votará por ti en esta asamblea. Cada persona puede recibir dos delegaciones como máximo (art. 19.2 de los Estatutos).')),
          h('p', { class: 'nota' }, t('Per privacitat, l’app no diu si eixe correu és d’una persona associada. Demana-li que comprove en l’app que representa el teu vot. Si no pot votar, votaràs tu.', 'Por privacidad, la app no dice si ese correo es de una persona asociada. Pídele que compruebe en la app que representa tu voto. Si no puede votar, votarás tú.')),
          ui.formulario([{ etiqueta: t('Correu de la persona que et representarà', 'Correo de la persona que te representará'), nombre: 'representanteEmail', tipo: 'email', requerido: true }], t('Delegar', 'Delegar'), function (v) {
            return AFA.api('asamblea.delegar', { asambleaId: a.id, representanteEmail: v.representanteEmail }).then(function () { cerrarDialogos(); ui.aviso(t('Vot delegat', 'Voto delegado'), 'ok'); AFA.repintar() })
          })])
      })))
  }
  function cerrarDialogos() { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close() }) }
  function punto(a, p, delegado) {
    var cont = h('div', { class: 'punto' }, h('div', { class: 'aviso-meta' }, p.estado === 'ABIERTA' ? ui.insignia(t('Votació oberta', 'Votación abierta'), 'verde') : estado(p.estado), si(p.secreto) ? ui.insignia(t('Vot secret', 'Voto secreto'), 'arena') : null, p.mayoria === 'DOS_TERCIOS' ? ui.insignia(t('Majoria de 2/3', 'Mayoría de 2/3'), 'arena') : null), h('h4', {}, tr(p, 'titulo')))
    if (p.estado === 'ABIERTA') {
      if (haVotado(p)) cont.appendChild(ui.aviso(t('Ja has votat', 'Ya has votado') + (p.miVoto && p.miVoto !== true && !si(p.secreto) ? ': ' + opcionVoto(p.miVoto) : '.'), 'ok'))
      else if (!p.puedoVotar && a.faltaCuota) cont.appendChild(h('p', { class: 'nota' }, t('No pots votar: falta la quota d’este curs.', 'No puedes votar: falta la cuota de este curso.')))
      else if (!p.puedoVotar && !delegado) cont.appendChild(h('p', { class: 'nota' }, t('Esta votació es va obrir abans que entrares. No hi pots votar.', 'Esta votación se abrió antes de que entraras. No puedes votar en ella.')))
      else if (!p.puedoVotar) cont.appendChild(h('p', { class: 'nota' }, t('Has delegat el vot en esta assemblea.', 'Has delegado el voto en esta asamblea.')))
      else {
        cont.appendChild(ui.formulario([{ etiqueta: t('El teu vot', 'Tu voto'), nombre: 'opcion', tipo: 'radio', requerido: true, opciones: opcionesDe(p).map(function (o) { return [o, opcionVoto(o)] }) }], t('Votar', 'Votar'), function (v) {
          return ui.confirmar(t('Confirmar el vot', 'Confirmar el voto'), tr(p, 'titulo') + ': ' + opcionVoto(v.opcion) + '. ' + t('No es podrà canviar.', 'No se podrá cambiar.'), t('Votar', 'Votar')).then(function (ok) {
            if (!ok) return
            return AFA.api('asamblea.votar', { asambleaId: a.id, puntoId: p.id, opcion: v.opcion }).then(function () { ui.aviso(t('Vot registrat', 'Voto registrado'), 'ok'); AFA.repintar() })
          })
        }))
      }
    } else if (p.estado === 'CERRADA') cont.appendChild(resultados(p.resultados, opcionVoto))
    return cont
  }
  // Barras de resultado. Acepta {SI: 3, NO: 1…} o {conteo: {…}, resultado: 'APROBADO'}.
  function resultados(r, nombre) {
    if (!r) return h('p', { class: 'nota' }, t('Encara sense resultats.', 'Todavía sin resultados.'))
    var conteo = r.conteo || r.votos || r
    var pares = Array.isArray(conteo) ? conteo.map(function (x) { return [x.opcion, Number(x.votos != null ? x.votos : x.total) || 0] }) : Object.keys(conteo).filter(function (k) { return typeof conteo[k] === 'number' && !/^(total|censo|peso|quorum)/i.test(k) }).map(function (k) { return [k, conteo[k]] })
    var total = pares.reduce(function (s, x) { return s + x[1] }, 0)
    var fin = {
      APROBADO: r.orientativa ? ['Majoria a favor', 'Mayoría a favor', 'verde'] : ['Aprovat', 'Aprobado', 'verde'], RECHAZADO: r.orientativa ? ['Sense majoria a favor', 'Sin mayoría a favor', 'coral'] : ['Rebutjat', 'Rechazado', 'coral'],
      EMPATE: ['Empat', 'Empate', 'arena'], SIN_VOTOS: ['Sense vots', 'Sin votos', 'gris'], GANA: ['Més votada: ' + r.ganadora, 'Más votada: ' + r.ganadora, 'verde'],
      FALTA_ASISTENCIA: ['Falta l’assistència en la sala', 'Falta la asistencia en la sala', 'arena']
    }[r.resultado]
    return h('div', { class: 'resultados' }, fin ? ui.insignia(t(fin[0], fin[1]), fin[2]) : null, pares.map(function (x) {
      var pc = total ? Math.round(x[1] * 100 / total) : 0
      return h('div', { class: 'resultado' }, h('div', {}, h('span', {}, nombre ? nombre(x[0]) : x[0]), h('b', {}, x[1] + ' · ' + pc + ' %')), h('div', { class: 'barra-res', 'aria-hidden': 'true' }, h('i', { style: { width: pc + '%' } })))
    }))
  }

  /* ================= PAGOS ================= */
  AFA.pantalla('pagos', {
    zona: 'familia', titulo: { va: 'Quota i pagaments', es: 'Cuota y pagos' }, corto: { va: 'Quota', es: 'Cuota' }, icono: 'pagos', menu: true, orden: 6,
    render: function (c) {
      return Promise.all([info(), mia()]).then(function (r) {
        var cfg = r[0].config
        var m = r[1]
        var f = m && m.familia
        var cuota = h('section', { class: 'tarjeta cuota' }, h('div', { class: 'cuota-cab' }, h('div', {}, h('h2', {}, t('Quota anual ', 'Cuota anual ') + (cfg.curso || '')), h('p', {}, t('Per família, siga quin siga el nombre de fills', 'Por familia, sea cual sea el número de hijos'))), h('strong', { class: 'importe' }, ui.euros(cuotaDe(f, cfg)))))
        c.appendChild(cuota)
        if (f && f.estado === 'NO_SOCIA') cuota.appendChild(h('a', { class: 'btn btn-primario', href: '#/renovar' }, h('span', {}, t('Fer-me família sòcia', 'Hacerme familia socia'))))
        if (!m) { cuota.appendChild(h('a', { class: 'btn btn-primario', href: '#/acceso', onclick: function () { AFA.volverA = '#/pagos' } }, h('span', {}, t('Entrar per a pagar', 'Entrar para pagar')))); return }
        if (!f) { cuota.appendChild(h('a', { class: 'btn btn-primario', href: '#/alta' }, h('span', {}, t('Fer-me família sòcia', 'Hacerme familia socia')))); return }
        if (debeRenovar(f, cfg)) cuota.appendChild(h('a', { class: 'btn btn-primario', href: '#/renovar' }, h('span', {}, t('Renovar el curs', 'Renovar el curso'))))
        else if (f.importeCuota === 0) cuota.appendChild(ui.aviso(t('La teua família està exempta: no has de pagar res.', 'Tu familia está exenta: no tienes que pagar nada.'), 'ok'))
        else if (f.estado === 'SOCIA') cuota.appendChild(ui.aviso(t('La quota d’este curs està pagada. Gràcies!', 'La cuota de este curso está pagada. ¡Gracias!'), 'ok'))
        else if (f.estado === 'PENDIENTE_PAGO') {
          var enMarcha = pendiente(m, 'CUOTA', cfg.curso)
          if (enMarcha) cuota.appendChild(ui.aviso(t('Ja consta un pagament en marxa. Si ja l’has fet, no pagues una altra vegada: Tresoreria el confirmarà.', 'Ya consta un pago en marcha. Si ya lo has hecho, no pagues otra vez: Tesorería lo confirmará.'), 'info'))
          cuota.appendChild(h('div', { class: 'acciones' }, ui.boton(enMarcha ? t('Continuar el pagament', 'Continuar el pago') : t('Pagar la quota', 'Pagar la cuota'), ir('pago', { tipo: 'CUOTA' }), 'primario', 'pagos')))
        }
        if (f.graciaHasta) cuota.appendChild(h('p', { class: 'nota' }, t('Continues sent família sòcia fins al ', 'Sigues siendo familia socia hasta el ') + ui.fecha(f.graciaHasta) + t('. Després cal haver pagat este curs.', '. Después hay que haber pagado este curso.')))
        c.appendChild(subtitulo(t('Els meus pagaments', 'Mis pagos')))
        c.appendChild(ui.lista(m.pagos.slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) }), function (p) {
          return h('div', { class: 'tarjeta pago' }, h('div', { class: 'fila' }, h('div', { class: 'fila-texto' }, h('strong', {}, p.concepto || tipoPago(p.tipo)), h('small', {}, ui.fecha(p.fecha) + (p.referencia ? ' · ' + p.referencia : ''))), h('div', { class: 'derecha' }, h('strong', {}, ui.euros(p.importe)), estado(p.estado))),
            h('div', { class: 'acciones' }, p.estado === 'PENDIENTE' ? ui.boton(t('Com pagar', 'Cómo pagar'), ir('pago', { tipo: p.tipo, refId: p.refId || '', pagoId: p.id }), 'secundario') : null,
              p.recibo && p.estado === 'CONFIRMADO' ? ui.boton(t('Rebut ', 'Recibo ') + p.recibo, function () { recibo(p, f) }, 'fantasma', 'documentos') : null))
        }, t('Encara no hi ha pagaments.', 'Todavía no hay pagos.')))
        c.appendChild(h('p', { class: 'nota' }, t('L’app no guarda mai targetes ni comptes bancaris de les famílies.', 'La app no guarda nunca tarjetas ni cuentas bancarias de las familias.')))
      })
    }
  })
  function pendiente(m, tipo, refId) {
    return m.pagos.filter(function (p) { return p.estado === 'PENDIENTE' && p.tipo === tipo && String(p.refId || '') === String(refId || '') })[0]
  }
  function recibo(p, f) {
    var lineas = ['AMPA del Colegio Público Mediterráneo · NIF G46277703', t('Rebut ', 'Recibo ') + p.recibo, t('Data: ', 'Fecha: ') + ui.fecha(p.fecha), t('Família: ', 'Familia: ') + f.nombre + ' (' + f.ref + ')', t('Concepte: ', 'Concepto: ') + (p.concepto || tipoPago(p.tipo)), t('Import: ', 'Importe: ') + ui.euros(p.importe)]
    ui.dialogo(t('Rebut ', 'Recibo ') + p.recibo, [h('div', { class: 'recibo' }, AFA.logo(80), lineas.map(function (l) { return h('p', {}, l) })),
      h('div', { class: 'acciones no-imprimir' }, ui.boton(t('Imprimir o guardar en PDF', 'Imprimir o guardar en PDF'), function () { window.print() }, 'primario', 'descargar'), ui.boton('Copiar', function () { return ui.copiar(lineas.join('\n')) }, 'secundario', 'copiar'))])
  }

  // Un pago en dos pasos: elegir forma (se crea la referencia) y pagar con ella.
  AFA.pantalla('pago', {
    zona: 'familia', titulo: { va: 'Pagar', es: 'Pagar' }, icono: 'pagos', menu: false,
    render: function (c, params) {
      if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Entra per a pagar.', 'Entra para pagar.'))); return }
      return Promise.all([info(), mia()]).then(function (r) {
        var cfg = r[0].config
        var m = r[1]
        var tipo = TIPOS[params.tipo] ? params.tipo : 'CUOTA'
        var actual = params.pagoId && busca(m.pagos, params.pagoId)
        if (actual && actual.estado !== 'PENDIENTE') { terminado(actual); return }
        // Con la lotería se pregunta antes: hecho el sorteo no se enseñan ni el IBAN ni el enlace de PayPal.
        if (actual && actual.tipo !== 'LOTERIA') { pasoPagar(actual); return }
        // El importe lo calcula el servidor: se enseña exactamente lo que se cobrará.
        return AFA.api('pago.previo', { tipo: tipo, refId: params.refId, importe: Number(params.importe) || 0 }).then(function (v) { actual ? pasoPagar(actual) : v.pendiente ? pasoPagar(v.pendiente) : pasoElegir(v) }, function (e) {
          if (e.codigo === 'SIN_CONEXION') throw e
          c.replaceChildren(ui.aviso(e.message, 'info'), h('a', { class: 'btn btn-secundario', href: '#/pagos' }, h('span', {}, t('Veure els meus pagaments', 'Ver mis pagos'))))
        })

        function pasoElegir(v) {
          function elegir(metodo) {
            return function () {
              var d = { tipo: tipo, importe: v.importe, metodo: metodo }
              if (params.refId) d.refId = params.refId
              return AFA.api('pago.notificar', d).then(function (p) { pasoPagar(p, metodo) })
            }
          }
          c.replaceChildren(h('section', { class: 'tarjeta' }, h('div', { class: 'cuota-cab' }, h('h2', {}, params.concepto || tipoPago(tipo) + (tipo === 'CUOTA' ? ' ' + (cfg.curso || '') : '')), h('strong', { class: 'importe' }, ui.euros(v.importe))),
            v.papeletas ? h('p', { class: 'nota' }, v.papeletas === 1 ? t('1 papereta reservada.', '1 papeleta reservada.') : v.papeletas + t(' paperetes: totes les que tens reservades sense pagar.', ' papeletas: todas las que tienes reservadas sin pagar.')) : null,
            h('p', {}, t('Com vols pagar?', '¿Cómo quieres pagar?')),
            h('div', { class: 'pila' }, ui.boton('PayPal', elegir('PAYPAL'), 'paypal', 'pagos'), ui.boton(t('Transferència bancària', 'Transferencia bancaria'), elegir('TRANSFERENCIA'), 'secundario', 'externo'))))
        }

        function pasoPagar(p, metodo) {
          metodo = metodo || p.metodo || 'TRANSFERENCIA'
          var zona = h('div', {})
          var pestanas = h('div', { class: 'pestanas', role: 'group', 'aria-label': t('Forma de pagament', 'Forma de pago') }, [['PAYPAL', 'PayPal'], ['TRANSFERENCIA', t('Transferència', 'Transferencia')]].map(function (x) {
            return h('button', { type: 'button', dataset: { m: x[0] }, onclick: function () { metodo = x[0]; pinta() } }, x[1])
          }))
          c.replaceChildren(h('section', { class: 'tarjeta' }, h('div', { class: 'cuota-cab' }, h('h2', {}, p.concepto || tipoPago(p.tipo)), h('strong', { class: 'importe' }, ui.euros(p.importe))),
            p.referencia ? [copiable(t('Referència (posa-la en el concepte)', 'Referencia (ponla en el concepto)'), p.referencia), h('p', { class: 'nota' }, t('Amb la referència Tresoreria identifica el pagament sense preguntar-te res.', 'Con la referencia Tesorería identifica el pago sin preguntarte nada.'))] : null,
            pestanas, zona))
          pinta()
          function pinta() {
            pestanas.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.m === metodo ? 'true' : 'false') })
            zona.replaceChildren(metodo === 'PAYPAL' ? (si(cfg.paypal_automatico) ? paypalAuto(p) : paypalManual(p)) : transferencia(p))
          }
        }

        function hecho(texto, p, metodo) {
          return ui.boton(texto || t('Ja he pagat', 'Ya he pagado'), function () {
            var sync = p && metodo && metodo !== p.metodo && p.tipo !== 'CAMPANA'
              ? AFA.api('pago.notificar', Object.assign({ tipo: p.tipo, importe: p.importe, metodo: metodo }, p.refId ? { refId: p.refId } : null)).catch(function () {})
              : Promise.resolve()
            return sync.then(function () {
              ui.aviso(t('Gràcies. Tresoreria ho comprovarà i voràs ací el rebut.', 'Gracias. Tesorería lo comprobará y verás aquí el recibo.'), 'ok')
              AFA.ir('pagos')
            })
          }, 'verde', 'ok')
        }
        function paypalManual(p) {
          // El botón de la cuota cobra 20 € fijos: con otro importe se usa el pago general.
          var fijo = p.tipo === 'CUOTA' && Number(p.importe) === 20
          var url = urlPaypal(cfg, fijo ? 'paypal_boton_cuota' : p.tipo === 'CAMPANA' ? 'paypal_boton_campana' : 'paypal_cuenta')
          return h('div', { class: 'pago-paypal' }, h('ol', { class: 'pasos' }, h('li', {}, t('Obri PayPal amb el botó o escaneja el QR amb un altre dispositiu.', 'Abre PayPal con el botón o escanea el QR con otro dispositivo.')), h('li', {}, fijo ? t('L’import de 20 € ja ve posat. Paga amb PayPal, targeta o Apple Pay.', 'El importe de 20 € ya viene puesto. Paga con PayPal, tarjeta o Apple Pay.') : [t('Escriu l’import: ', 'Escribe el importe: '), h('b', {}, ui.euros(p.importe)), p.referencia ? [t(' i, en la nota, ', ' y, en la nota, '), h('b', {}, p.referencia)] : null, '.']), h('li', {}, t('Torna ací i toca «Ja he pagat».', 'Vuelve aquí y toca «Ya he pagado».'))),
            h('div', { class: 'pago-qr' }, ui.qr(url, 190)), h('div', { class: 'pila' }, ui.enlace(t('Obrir PayPal', 'Abrir PayPal'), url, 'paypal', 'externo'), hecho(null, p, 'PAYPAL')))
        }
        function paypalAuto(p) {
          var cont = h('div', { class: 'pila' }, h('p', {}, t('PayPal confirma el pagament al moment i reps el rebut ací mateix.', 'PayPal confirma el pago al momento y recibes el recibo aquí mismo.')))
          var b = ui.boton(t('Pagar amb PayPal', 'Pagar con PayPal'), function () {
            return AFA.api('pago.paypal.crear', { pagoId: p.id }).then(function (x) {
              // El servidor ya lo tiene como PayPal: si luego paga por transferencia, se le avisa del cambio.
              p.metodo = 'PAYPAL'
              var u = x && AFA.urlPaypal(x.url)
              if (!AFA.demo && !u) throw new Error(t('PayPal no ha donat una adreça vàlida. Prova amb transferència.', 'PayPal no ha dado una dirección válida. Prueba con transferencia.'))
              b.remove()
              if (AFA.demo) cont.appendChild(ui.aviso(t('DEMO: ací s’obriria PayPal. No es paga res.', 'DEMO: aquí se abriría PayPal. No se paga nada.'), 'info'))
              else cont.appendChild(ui.enlace(t('Obrir PayPal', 'Abrir PayPal'), u, 'paypal', 'externo'))
              cont.appendChild(ui.boton(t('Ja he pagat: comprovar', 'Ya he pagado: comprobar'), comprobar, 'verde', 'ok'))
              // Al volver de PayPal se comprueba sin tener que tocar nada.
              if (!AFA.demo) document.addEventListener('visibilitychange', function vuelta() {
                if (!cont.isConnected) { document.removeEventListener('visibilitychange', vuelta); return }
                if (document.visibilityState === 'visible') comprobar(true).catch(function () {})
              })
              if (!AFA.demo && u) location.assign(u)
            })
          }, 'paypal', 'pagos')
          function comprobar(silencio) {
            return AFA.api('pago.paypal.comprobar', { pagoId: p.id }).then(function (q) {
              if (q && q.estado === 'CONFIRMADO') { if (cont.isConnected) terminado(q); return AFA.refrescarSesion() }
              if (silencio !== true) ui.aviso(t('PayPal encara no ha confirmat el pagament. Torna-ho a provar en uns segons.', 'PayPal todavía no ha confirmado el pago. Vuelve a probar en unos segundos.'), 'alerta')
            })
          }
          cont.appendChild(b)
          return cont
        }
        function transferencia(p) {
          var cont = h('div', { class: 'pila' }, h('p', { class: 'nota' }, t('Carregant les dades…', 'Cargando los datos…')))
          AFA.api('pago.datos').then(function (d) {
            cont.replaceChildren(d.iban ? h('div', {}, copiable('IBAN', d.iban), copiable(t('Titular', 'Titular'), d.titular), copiable(t('Import', 'Importe'), String(Number(p.importe).toFixed(2)).replace('.', ',')), copiable(t('Concepte', 'Concepto'), p.referencia || [d.concepto_prefijo, m.familia && m.familia.ref].filter(Boolean).join(' ')))
              : ui.aviso(t('L’AFA encara no ha posat el compte. Escriu-nos o paga amb PayPal.', 'El AFA todavía no ha puesto la cuenta. Escríbenos o paga con PayPal.'), 'alerta'), h('p', { class: 'nota' }, t('Una transferència pot tardar un o dos dies laborables.', 'Una transferencia puede tardar uno o dos días laborables.')), hecho(t('Ja he fet la transferència', 'Ya he hecho la transferencia'), p, 'TRANSFERENCIA'))
          }).catch(function (e) { cont.replaceChildren(ui.aviso(e.message, 'error')) })
          return cont
        }
        function terminado(p) {
          c.replaceChildren(h('section', { class: 'tarjeta centrado' }, h('span', { class: 'exito' }, ui.icono('ok', 40)), h('h2', {}, p.estado === 'CONFIRMADO' ? t('Pagament confirmat', 'Pago confirmado') : estadoTexto(p.estado)), h('p', {}, (p.concepto || tipoPago(p.tipo)) + ' · ' + ui.euros(p.importe)), p.recibo ? h('p', {}, t('Rebut ', 'Recibo ') + p.recibo) : null, h('a', { class: 'btn btn-primario', href: '#/pagos' }, h('span', {}, t('Veure els meus pagaments', 'Ver mis pagos')))))
        }
      })
    }
  })
  function estadoTexto(e) { var x = ESTADOS[e]; return x ? t(x[0], x[1]) : e }

  /* ================= EXTRAESCOLARES ================= */
  function precioSocio(x) {
    var n = x.precio_no_socio
    return n !== '' && n != null && Number(n) !== Number(x.precio)
      ? h('span', {}, h('b', {}, ui.euros(x.precio)), t(' sòcies · ', ' socias · '), ui.euros(n), t(' no sòcies', ' no socias')) : h('b', {}, Number(x.precio) ? ui.euros(x.precio) : t('Gratuït', 'Gratuito'))
  }
  // El mismo criterio que el servidor: sin precio de no socia, vale el general.
  function miPrecio(x) { return Number(AFA.esSocia() || x.precio_no_socio === '' || x.precio_no_socio == null ? x.precio : x.precio_no_socio) || 0 }
  function sinInscribir(a, m) { return m.alumnos.filter(function (x) { return !m.inscripciones.some(function (i) { return String(i.actividadId) === String(a.id) && String(i.alumnoId) === String(x.id) && i.estado !== 'BAJA' && i.estado !== 'ANULADA' }) }) }
  function nombreAlumno(a) { return a ? a.nombre + ' ' + (a.apellidos || '') : '' }
  AFA.pantalla('extraescolares', {
    zona: 'familia', titulo: { va: 'Extraescolars', es: 'Extraescolares' }, icono: 'extraescolares', menu: true, orden: 7,
    render: function (c) {
      return Promise.all([info(), mia()]).then(function (r) {
        var i = r[0]
        var m = r[1]
        var mias = m ? m.inscripciones.filter(function (x) { return x.estado !== 'BAJA' && x.estado !== 'ANULADA' }) : []
        if (mias.length) {
          c.appendChild(subtitulo(t('Les nostres inscripcions', 'Nuestras inscripciones')))
          c.appendChild(ui.lista(mias, function (x) {
            var act = busca(i.actividades, x.actividadId)
            var al = busca(m.alumnos, x.alumnoId)
            var pagado = m.pagos.some(function (p) { return p.tipo === 'ACTIVIDAD' && String(p.refId) === String(x.id) && p.estado === 'CONFIRMADO' })
            return h('div', { class: 'tarjeta' }, h('div', { class: 'fila' }, h('div', { class: 'fila-texto' }, h('strong', {}, act ? tr(act, 'nombre') : t('Activitat', 'Actividad')), h('small', {}, nombreAlumno(al) + (act && act.horario ? ' · ' + act.horario : ''))), estado(x.estado)),
              h('div', { class: 'acciones' }, act && miPrecio(act) && !pagado && x.estado !== 'ESPERA' ? ui.boton('Pagar ' + ui.euros(miPrecio(act)), ir('pago', { tipo: 'ACTIVIDAD', refId: x.id, importe: miPrecio(act), concepto: tr(act, 'nombre') }), 'secundario', 'pagos') : null,
                ui.boton(t('Donar de baixa', 'Dar de baja'), function () {
                  return ui.confirmar(t('Donar de baixa', 'Dar de baja'), nombreAlumno(al) + ': ' + (act ? tr(act, 'nombre') : ''), t('Donar de baixa', 'Dar de baja'), 'coral').then(function (ok) {
                    return ok && AFA.api('actividad.baja', { id: x.id }).then(function () { ui.aviso(t('Baixa feta', 'Baja hecha'), 'ok'); AFA.repintar() })
                  })
                }, 'fantasma')))
          }))
          c.appendChild(subtitulo(t('Totes les activitats', 'Todas las actividades')))
        }
        var fuera = AFA.enlaceSeguro(i.config.url_extraescolares)
        if (fuera) c.appendChild(h('div', { class: 'tarjeta' }, h('p', {}, t('La inscripció i el pagament es fan directament amb Blanc i Negre Animació, no en esta app.', 'La inscripción y el pago se hacen directamente con Blanc i Negre Animació, no en esta app.')), h('div', { class: 'acciones' }, botonEnlace(fuera, 'Apuntar-se', 'Apuntarse'))))
        c.appendChild(ui.lista(i.actividades, function (a) {
          var abierta = !fuera && si(a.abierta)
          var libres = a.libres != null ? a.libres : a.plazas_libres
          return h('article', { class: 'tarjeta' }, fuera ? null : h('div', { class: 'aviso-meta' }, abierta ? ui.insignia(libres === 0 ? t('Llista d’espera', 'Lista de espera') : t('Inscripció oberta', 'Inscripción abierta'), libres === 0 ? 'arena' : 'verde') : ui.insignia(t('Inscripció tancada', 'Inscripción cerrada'), 'gris')),
            h('h3', {}, tr(a, 'nombre')), h('p', { class: 'detalle' }, a.horario ? h('span', {}, ui.icono('reloj', 16), a.horario) : null, h('span', {}, ui.icono('pagos', 16), precioSocio(a)), a.plazas ? h('span', {}, ui.icono('familia', 16), libres != null ? libres + t(' places lliures de ', ' plazas libres de ') + a.plazas : a.plazas + t(' places', ' plazas')) : null),
            abierta && m && m.alumnos.length && !sinInscribir(a, m).length ? h('p', { class: 'nota' }, m.alumnos.length > 1 ? t('Tots els teus fills ja estan inscrits.', 'Todos tus hijos ya están inscritos.') : t('El teu fill o filla ja està inscrit.', 'Tu hijo o hija ya está inscrito.'))
              : abierta ? h('div', { class: 'acciones' }, ui.boton(libres === 0 ? t('Apuntar en llista d’espera', 'Apuntar en lista de espera') : t('Inscriure', 'Inscribir'), function () { inscribir(a, m) }, 'primario')) : null)
        }, t('Encara no hi ha activitats publicades.', 'Todavía no hay actividades publicadas.')))
      })
    }
  })
  function inscribir(a, m) {
    if (!m) { AFA.volverA = '#/extraescolares'; AFA.ir('acceso'); return }
    if (!m.alumnos.length) { ui.aviso(t('Primer dona d’alta la família i els fills.', 'Primero da de alta a la familia y a los hijos.'), 'alerta'); AFA.ir('alta'); return }
    var quedan = sinInscribir(a, m)
    ui.dialogo(tr(a, 'nombre'), ui.formulario([{ etiqueta: t('A qui vols inscriure?', '¿A quién quieres inscribir?'), nombre: 'alumnoId', tipo: 'radio', requerido: true, valor: quedan.length === 1 ? quedan[0].id : null, opciones: quedan.map(function (x) { return [x.id, nombreAlumno(x)] }) }], t('Inscriure', 'Inscribir'), function (v) {
      return AFA.api('actividad.inscribir', { actividadId: a.id, alumnoId: v.alumnoId }).then(function (x) {
        cerrarDialogos()
        ui.aviso(x && x.estado === 'ESPERA' ? t('En llista d’espera. T’avisarem si queda una plaça.', 'En lista de espera. Te avisaremos si queda una plaza.') : t('Inscripció feta', 'Inscripción hecha'), 'ok')
        AFA.repintar()
      })
    }))
  }

  /* ================= EL COLEGIO ================= */
  // Datos de la web oficial del centro (consultada el 23/12/2026). Lo que cambia a menudo va solo como enlace.
  var WEB_COLE = 'https://portal.edu.gva.es/46017559/'
  AFA.pantalla('cole', {
    zona: 'familia', titulo: { va: 'El col·legi', es: 'El colegio' }, icono: 'cole', menu: true, orden: 8.5,
    render: function (c) {
      function tarjeta(va, es, lineas, botones) {
        c.appendChild(h('div', { class: 'tarjeta' }, h('h2', {}, t(va, es)),
          lineas.map(function (l) { return h('p', {}, t(l[0], l[1])) }),
          botones ? h('div', { class: 'acciones' }, botones) : null))
      }
      tarjeta('Horaris', 'Horarios', [
        ['D’octubre a maig: classe de 9 a 14 h, menjador de 14 a 15:30 h (recollida des de les 15:10) i extraescolars gratuïtes de 15:30 a 17 h.', 'De octubre a mayo: clase de 9 a 14 h, comedor de 14 a 15:30 h (recogida desde las 15:10) y extraescolares gratuitas de 15:30 a 17 h.'],
        ['Setembre i juny: classe de 9 a 13 h i menjador de 13 a 14:30 h (recollida des de les 14:10).', 'Septiembre y junio: clase de 9 a 13 h y comedor de 13 a 14:30 h (recogida desde las 14:10).']])
      tarjeta('Entrades i eixides', 'Entradas y salidas', [
        ['Infantil: porta del pati d’Infantil.', 'Infantil: puerta del patio de Infantil.'],
        ['De 1r a 4t: porta principal (Camp de Morvedre).', 'De 1.º a 4.º: puerta principal (Camp de Morvedre).'],
        ['5é i 6é: porta de l’Església (Gómez Ferrer).', '5.º y 6.º: puerta de la Iglesia (Gómez Ferrer).'],
        ['Eixida per la porta principal.', 'Salida por la puerta principal.']])
      tarjeta('Atenció a famílies', 'Atención a familias', [
        ['Professorat: dimecres després de classe fins a les 15 h, amb cita prèvia.', 'Profesorado: miércoles después de clase hasta las 15 h, con cita previa.'],
        ['Equip directiu, de 9 a 10 h: dilluns secretaria, dimecres direcció, divendres prefectura d’estudis i menjador.', 'Equipo directivo, de 9 a 10 h: lunes secretaría, miércoles dirección, viernes jefatura de estudios y comedor.'],
        ['C/ Gómez Ferrer, 72 · Port de Sagunt · 962 617 370 · 46017559@edu.gva.es', 'C/ Gómez Ferrer, 72 · Puerto de Sagunto · 962 617 370 · 46017559@edu.gva.es']],
        [h('a', { class: 'btn btn-primario', href: 'tel:962617370' }, t('Telefonar', 'Llamar')), h('a', { class: 'btn btn-primario', href: 'mailto:46017559@edu.gva.es' }, t('Escriure', 'Escribir'))])
      tarjeta('En la web del col·legi', 'En la web del colegio', [], [
        botonEnlace(WEB_COLE, 'Web del col·legi', 'Web del colegio'),
        botonEnlace(WEB_COLE + 'es/menjador-es-va-es-va-es/', 'Menjador', 'Comedor'),
        botonEnlace(WEB_COLE + 'es/extraescolares-va-es/', 'Extraescolars gratuïtes', 'Extraescolares gratuitas'),
        botonEnlace(WEB_COLE + 'impresos/', 'Impresos', 'Impresos'),
        botonEnlace(WEB_COLE + 'es/xarxa-llibres/', 'Xarxa Llibres', 'Red de libros')])
      return Promise.resolve()
    }
  })

  /* ================= COMEDOR ================= */
  AFA.pantalla('comedor', {
    zona: 'familia', titulo: { va: 'Menjador', es: 'Comedor' }, icono: 'comedor', menu: true, orden: 8,
    render: function (c) {
      return info().then(function (i) {
        var hoy = AFA.hoy()
        var d = new Date()
        d.setHours(12, 0, 0, 0)
        var salto = d.getDay() === 6 ? 2 : d.getDay() === 0 ? 1 : 0 // en fin de semana, la siguiente
        var lunes = new Date(d); lunes.setDate(d.getDate() + salto - ((d.getDay() + 6 + salto) % 7))
        var cfg = i.config
        if (AFA.enlaceSeguro(cfg.url_comedor)) {
          var cod = cfg.comedor_codigo
          c.appendChild(h('div', { class: 'tarjeta' }, h('h2', {}, t('Menú del menjador', 'Menú del comedor')),
            h('p', {}, t('L’empresa del menjador és Colevisa.', 'La empresa del comedor es Colevisa.') + (cod ? ' ' + t('Codi de centre per a la seua app: ', 'Código de centro para su app: ') + cod + '.' : '')),
            h('div', { class: 'acciones' }, botonEnlace(cfg.url_comedor, 'Veure el menú', 'Ver el menú'),
              botonEnlace('https://play.google.com/store/apps/details?id=com.colevisa.colevisa', 'App per a Android', 'App para Android'),
              botonEnlace('https://apps.apple.com/es/app/colevisa/id1436814165', 'App per a iPhone', 'App para iPhone'))))
        }
        var alergias = h('p', { class: 'nota' }, t('Les al·lèrgies i dietes es comuniquen directament al centre i a l’empresa del menjador, mai per esta app.', 'Las alergias y dietas se comunican directamente al centro y a la empresa del comedor, nunca por esta app.'))
        if (AFA.enlaceSeguro(cfg.url_comedor) && !i.comedor.length) { c.appendChild(alergias); return }
        var zona = h('div', {})
        c.appendChild(zona)
        function mover(n) { lunes.setDate(lunes.getDate() + n * 7); pinta() }
        function pinta() {
          var dias = [0, 1, 2, 3, 4].map(function (n) { var x = new Date(lunes); x.setDate(lunes.getDate() + n); return AFA.hoy(x) })
          var menus = {}
          i.comedor.forEach(function (x) { menus[x.fecha] = x })
          var hay = dias.some(function (x) { return menus[x] })
          zona.replaceChildren(h('div', { class: 'cal-cab' }, h('button', { type: 'button', class: 'btn-icono', 'aria-label': t('Setmana anterior', 'Semana anterior'), onclick: function () { mover(-1) } }, ui.icono('atras')), h('h2', {}, t('Setmana del ', 'Semana del ') + ui.fecha(dias[0]).replace(/ (de |del )?\d{4}$/, '')), h('button', { type: 'button', class: 'btn-icono', 'aria-label': t('Setmana següent', 'Semana siguiente'), onclick: function () { mover(1) } }, ui.icono('siguiente'))),
            hay ? h('ul', { class: 'lista' }, dias.map(function (x) {
              return h('li', { class: 'tarjeta dia-menu' + (x === hoy ? ' es-hoy' : '') }, h('div', { class: 'evento' }, fechaCaja(x), h('div', {}, h('h3', {}, ui.fecha(x, 'dia'), x === hoy ? [' ', ui.insignia(t('Hui', 'Hoy'), 'coral')] : null), h('p', { class: 'menu-texto' }, menus[x] ? tr(menus[x], 'menu') : t('Sense menú publicat', 'Sin menú publicado')))))
            })) : ui.vacio(t('Encara no s’ha publicat el menú d’esta setmana.', 'Todavía no se ha publicado el menú de esta semana.'), 'comedor'))
        }
        pinta()
        c.appendChild(alergias)
      })
    }
  })

  /* ================= CAMPAÑA ================= */
  AFA.pantalla('clima', {
    zona: 'familia', titulo: { va: 'Campanya de climatització', es: 'Campaña de climatización' }, corto: { va: 'Climatització', es: 'Climatización' }, icono: 'clima', menu: true, orden: 9,
    render: function (c) {
      return info().then(function (i) {
        var tarjetas = tarjetaCampana(i, false)
        c.appendChild(tarjetas)
        // El panel se pide aparte para que el donativo salga enseguida.
        var hueco = h('div', {}); c.appendChild(hueco)
        AFA.api('campana.panel').then(function (p) {
          if (!p || !p.html) return
          // El panel ya trae la cifra conciliada: la barra de la app, que solo cuenta lo pagado aquí, sobra.
          var barra = tarjetas.querySelector('.progreso'); if (barra) barra.remove()
          hueco.appendChild(marcoPanel(p.html))
        }).catch(function () {})
      })
    }
  })
  // Sin permiso para ejecutar nada; del mismo origen solo para poder medir su altura.
  function marcoPanel(html) {
    var f = h('iframe', { class: 'panel-campana', title: t('Seguiment de la campanya', 'Seguimiento de la campaña'), sandbox: 'allow-same-origin', scrolling: 'no' })
    function ajustar() {
      var d = f.contentDocument
      if (!d || !d.body) return
      d.body.style.display = 'flow-root' // para que los márgenes del principio y del final cuenten en el alto
      f.style.height = d.body.scrollHeight + 'px'
    }
    f.addEventListener('load', function () {
      ajustar()
      if (window.ResizeObserver && f.contentDocument) new ResizeObserver(ajustar).observe(f.contentDocument.body)
    })
    f.srcdoc = html
    return f
  }
  function tarjetaCampana(i, corta) {
    var k = i.campana || {}
    var texto = tr(i.config, 'texto_campana') || tr(k, 'texto') || t('Ajuda’ns a aconseguir aules amb una temperatura digna.', 'Ayúdanos a conseguir aulas con una temperatura digna.')
    var meta = Number(k.objetivo) || 0
    var va = Number(k.recaudado != null ? k.recaudado : k.total) || 0
    var pc = meta ? Math.min(100, Math.round(va * 100 / meta)) : 0
    var url = urlPaypal(i.config, 'paypal_boton_campana')
    var progreso = va || meta ? h('div', { class: 'progreso' }, h('p', {}, h('b', {}, ui.euros(va)), meta ? t(' de ', ' de ') + ui.euros(meta) : t(' recaptats', ' recaudados')), meta ? h('div', { class: 'barra-res', role: 'img', 'aria-label': pc + ' %' }, h('i', { style: { width: pc + '%' } })) : null) : null
    if (corta) return h('section', { class: 'tarjeta campana' }, h('h2', {}, t('Climatització al cole', 'Climatización en el cole')), h('p', { class: 'recortado' }, texto), progreso, h('a', { class: 'btn btn-coral', href: '#/clima' }, ui.icono('clima', 20), h('span', {}, t('Col·laborar', 'Colaborar'))))
    return h('div', { class: 'rejilla' },
      h('section', { class: 'tarjeta centrado' }, h('h2', {}, t('Fes el teu donatiu', 'Haz tu donativo')), h('p', {}, t('Tu tries l’import. No cal ser família sòcia.', 'Tú eliges el importe. No hace falta ser familia socia.')), h('div', { class: 'pago-qr' }, ui.qr(url, 210)), ui.enlace(t('Donar amb PayPal o targeta', 'Donar con PayPal o tarjeta'), url, 'paypal', 'externo'), h('p', { class: 'nota' }, t('Este botó és només per a la campanya. La quota es paga en «Quota».', 'Este botón es solo para la campaña. La cuota se paga en «Cuota».'))),
      h('section', { class: 'tarjeta campana' }, h('p', { class: 'texto-largo' }, enlazar(texto)), progreso, h('div', { class: 'acciones' }, ui.boton('Compartir', function () { ui.compartir(t('Campanya de climatització', 'Campaña de climatización'), textoCompartir(['*' + t('Climatització al CEIP Mediterráneo', 'Climatización en el CEIP Mediterráneo') + '*', texto], '#/clima', i.config)) }, 'secundario', 'compartir'))))
  }

  /* ================= LOTERÍA ================= */
  AFA.pantalla('loteria', {
    zona: 'familia', titulo: { va: 'Loteria', es: 'Lotería' }, icono: 'loteria', menu: true, orden: 10,
    render: function (c) {
      return Promise.all([info(), mia()]).then(function (r) {
        var i = r[0]
        var m = r[1]
        c.appendChild(ui.lista(i.sorteos.filter(function (s) { return si(s.abierto) && s.fecha > AFA.hoy() }), function (s) {
          var cantidad = ui.campo({ etiqueta: t('Paperetes', 'Papeletas'), nombre: 'cantidad', tipo: 'number', valor: 1, min: 1, max: Math.max(1, Math.min(50, Number(s.disponibles) || 1)), paso: 1, requerido: true, teclado: 'numeric' })
          var total = h('p', { class: 'total' })
          var antes = sueltas(m, s).length
          function suma() { total.textContent = 'Total: ' + ui.euros(((Number(cantidad.input.value) || 0) + antes) * Number(s.precio_papeleta)) + (antes ? t(' (inclou ', ' (incluye ') + antes + t(' que ja tens reservades)', ' que ya tienes reservadas)') : '') }
          cantidad.input.addEventListener('input', suma); suma()
          return h('article', { class: 'tarjeta' }, h('h2', {}, tr(s, 'nombre')), h('div', { class: 'boleto' }, h('small', {}, t('Número', 'Número')), h('strong', {}, s.numero)),
            h('p', { class: 'detalle' }, h('span', {}, ui.icono('agenda', 16), ui.fecha(s.fecha)), h('span', {}, ui.icono('loteria', 16), ui.euros(s.precio_papeleta) + (Number(s.donativo) ? t(' (donatiu de ', ' (donativo de ') + ui.euros(s.donativo) + t(' inclòs)', ' incluido)') : '')), h('span', {}, s.disponibles + t(' disponibles', ' disponibles'))),
            Number(s.disponibles) > 0 ? ui.formulario([cantidad, { etiqueta: t('On es queden', 'Dónde se quedan'), nombre: 'entrega', tipo: 'select', opciones: [['CUSTODIA', t('Les guarda l’AFA', 'Las guarda el AFA')], ['RECOGER', t('Passe a recollir-les', 'Pasaré a recogerlas')]] }, total], 'Reservar', function (v) {
              if (!AFA.sesion) { AFA.volverA = '#/loteria'; AFA.ir('acceso'); return }
              return AFA.api('loteria.reservar', { sorteoId: s.id, cantidad: v.cantidad, entrega: v.entrega }).then(function (x) {
                ui.aviso(t('Paperetes reservades. Paga-les com a molt tard el ', 'Papeletas reservadas. Págalas como tarde el ') + ui.fecha(x.pagarAntesDe), 'ok')
                AFA.ir('pago', { tipo: 'LOTERIA', refId: x.refId || s.id, importe: x.importe, concepto: tr(s, 'nombre') })
              })
            }) : ui.aviso(t('Paperetes esgotades', 'Papeletas agotadas'), 'info'),
            h('div', { class: 'acciones' }, ui.boton('Compartir', function () {
              ui.compartir(tr(s, 'nombre'), textoCompartir(['*' + tr(s, 'nombre') + '*', t('Número: ', 'Número: ') + s.numero + ' · ' + ui.fecha(s.fecha), t('Papereta: ', 'Papeleta: ') + ui.euros(s.precio_papeleta) + (Number(s.donativo) ? ' (' + t('donatiu ', 'donativo ') + ui.euros(s.donativo) + ')' : '')], '#/loteria', i.config))
            }, 'fantasma', 'compartir')))
        }, t('Ara no hi ha cap sorteig obert.', 'Ahora no hay ningún sorteo abierto.')))
        var mias = m ? m.papeletas.filter(function (p) { return p.estado !== 'ANULADA' }) : []
        if (mias.length) {
          c.appendChild(subtitulo(t('Les meues paperetes', 'Mis papeletas')))
          i.sorteos.forEach(function (s) { var x = porPagar(m, s); if (x) c.appendChild(x) })
          c.appendChild(ui.lista(mias, function (p) {
            var s = busca(i.sorteos, p.sorteoId)
            return h('div', { class: 'tarjeta' }, h('div', { class: 'fila' }, h('div', { class: 'fila-texto' }, h('strong', {}, (s ? tr(s, 'nombre') + ' · ' + s.numero : p.numero || '')), h('small', {}, [p.participacion !== undefined && p.participacion !== '' ? t('Participació núm. ', 'Participación n.º ') + p.participacion : t('Papereta ', 'Papeleta ') + (p.numero || p.codigo), p.entrega === 'RECOGER' ? t('per a recollir', 'para recoger') : p.entrega === 'CUSTODIA' ? t('en custòdia de l’AFA', 'en custodia del AFA') : p.entrega === 'ENTREGADA' ? t('recollida', 'recogida') : ''].filter(Boolean).join(' · ')), s && Number(s.premio_papeleta) > 0 && p.estado === 'PAGADA' ? h('strong', {}, t('Premiada: ', 'Premiada: ') + ui.euros(s.premio_papeleta)) : null), estado(p.estado)),
              p.codigo ? h('div', { class: 'acciones' }, ui.boton(t('Veure QR', 'Ver QR'), function () { ui.dialogo(t('Papereta ', 'Papeleta ') + (p.numero || ''), h('div', { class: 'centrado' }, ui.qr(p.codigo, 240), h('p', {}, p.codigo), estado(p.estado))) }, 'fantasma', 'escanear'), p.estado === 'RESERVADA' ? ui.boton(t('Anul·lar', 'Anular'), anular(p.id, 1, p.pagoId ? pagoAbierto(m, p.pagoId) : null), 'fantasma', 'papelera') : null) : null)
          }))
          c.appendChild(h('p', { class: 'nota' }, t('Una papereta val quan consta com a pagada. Les que queden en custòdia les guarda l’AFA al teu nom.', 'Una papeleta vale cuando consta como pagada. Las que quedan en custodia las guarda el AFA a tu nombre.')))
        }
      })
    }
  })

  function deSorteo(m, s) { return m ? m.papeletas.filter(function (p) { return String(p.sorteoId) === String(s.id) && p.estado === 'RESERVADA' }) : [] }
  function sueltas(m, s) { return deSorteo(m, s).filter(function (p) { return !p.pagoId }) }
  function pagoAbierto(m, id) { var p = busca(m.pagos, id); return p && p.estado === 'PENDIENTE' ? p : null }
  // Lo reservado y sin pagar de un sorteo: se paga o se suelta desde aquí.
  function porPagar(m, s) {
    var todas = deSorteo(m, s)
    if (!todas.length) return null
    var libres = sueltas(m, s)
    var abiertos = m.pagos.filter(function (p) { return p.estado === 'PENDIENTE' && todas.some(function (x) { return x.pagoId === p.id }) })
    return h('section', { class: 'tarjeta' }, h('h3', {}, tr(s, 'nombre') + ' · ' + t('sense pagar: ', 'sin pagar: ') + todas.length),
      h('p', { class: 'nota' }, s.fecha > AFA.hoy() ? t('Sense pagar no valen. Paga-les abans del sorteig o anul·la-les perquè les puga comprar una altra família.', 'Sin pagar no valen. Págalas antes del sorteo o anúlalas para que las pueda comprar otra familia.') : t('El sorteig ja ha passat: estes paperetes no valen.', 'El sorteo ya ha pasado: estas papeletas no valen.')),
      h('div', { class: 'acciones' }, libres.length && s.fecha > AFA.hoy() ? ui.boton('Pagar ' + ui.euros(libres.length * Number(s.precio_papeleta)), ir('pago', { tipo: 'LOTERIA', refId: s.id, concepto: tr(s, 'nombre') }), 'primario', 'pagos') : null,
        abiertos.map(function (p) { return ui.boton(t('Continuar el pagament de ', 'Continuar el pago de ') + ui.euros(p.importe), ir('pago', { tipo: 'LOTERIA', refId: s.id, pagoId: p.id }), 'secundario', 'pagos') }),
        ui.boton(t('Anul·lar-les totes', 'Anularlas todas'), anular(s.id, todas.length, abiertos[0]), 'fantasma', 'papelera')))
  }
  function anular(id, n, abierto) {
    return function () {
      return ui.confirmar(t('Anul·lar la reserva', 'Anular la reserva'), (n === 1 ? t('La papereta quedarà lliure per a una altra família.', 'La papeleta quedará libre para otra familia.') : n + t(' paperetes quedaran lliures per a altres famílies.', ' papeletas quedarán libres para otras familias.'))
        + (abierto ? t(' També s’anul·la el pagament pendent de ', ' También se anula el pago pendiente de ') + ui.euros(abierto.importe) + t('. Si ja has fet la transferència, no l’anul·les i escriu a l’AFA.', '. Si ya has hecho la transferencia, no la anules y escribe al AFA.') : ''), t('Anul·lar', 'Anular'), 'coral').then(function (ok) {
        return ok && AFA.api('loteria.anular', { id: id }).then(function () { ui.aviso(t('Reserva anul·lada', 'Reserva anulada'), 'ok'); AFA.repintar() })
      })
    }
  }

  /* ================= TIENDA ================= */
  var cesta = [] // solicitudes aún sin enviar; se conserva al cambiar de pantalla
  var cestaDe = '' // si sale o cambia la persona, la cesta no pasa a la siguiente
  /* ini:cesta */
  // La cesta sigue a quien entra para enviarla; solo se vacía si antes era de otra persona.
  function cestaAlCambiar(cesta, de, quien) { return de && quien !== de ? [] : cesta }
  /* fin:cesta */
  // La agenda no se pide: va con la cuota, una por cada hijo o hija de Primaria.
  function tarjetaAgenda(i, m) {
    var f = m && m.familia
    var socia = Boolean(f && f.estado === 'SOCIA' && !debeRenovar(f, i.config))
    var precio = i.config.cuota ? ' (' + ui.euros(i.config.cuota) + ')' : ''
    return h('article', { class: 'tarjeta tarjeta-agenda' }, AFA.adjunto('web:tienda/agenda.jpg'),
      h('div', { class: 'cuota-cab' }, h('h3', {}, t('Agenda escolar 2027-28', 'Agenda escolar 2027-28')), ui.insignia(socia ? t('Inclosa en la teua quota', 'Incluida en tu cuota') : t('Amb la quota de sòcia', 'Con la cuota de socia'), socia ? 'verde' : 'azul')),
      h('p', { class: 'texto-largo' }, socia
        ? t('Va inclosa en la quota: una per cada fill o filla de Primària. No has de demanar ni pagar res.', 'Va incluida en la cuota: una por cada hijo o hija de Primaria. No tienes que pedir ni pagar nada.')
        : t('Fes-te família sòcia' + precio + ' i l’agenda va inclosa: una per cada fill o filla de Primària.', 'Hazte familia socia' + precio + ' y la agenda va incluida: una por cada hijo o hija de Primaria.')),
      socia ? null : h('div', { class: 'acciones' }, ui.boton(t('Fer-me sòcia', 'Hacerme socia'), ir(f ? 'pagos' : AFA.sesion ? 'alta' : 'acceso'), 'primario')))
  }

  AFA.pantalla('tienda', {
    zona: 'familia', titulo: { va: 'Botiga', es: 'Tienda' }, icono: 'tienda', menu: true, orden: 11,
    render: function (c) {
      return Promise.all([info(), mia()]).then(function (r) {
        var i = r[0]
        var m = r[1]
        var quien = (AFA.sesion && AFA.sesion.email) || ''
        cesta = cestaAlCambiar(cesta, cestaDe, quien); cestaDe = quien
        if (AFA.esJunta()) c.appendChild(h('div', { class: 'acciones' }, ui.boton(t('Afegir o canviar productes', 'Añadir o cambiar productos'), ir('junta-tienda', { pestana: 'productos' }), 'primario', 'anadir'), ui.boton(t('Vore el que han demanat', 'Ver lo que han pedido'), ir('junta-tienda', { pestana: 'pedidos' }), 'secundario')))
        var zonaCesta = h('div', {})
        var barraCesta = h('div', {})
        var entra = function () { if (AFA.sesion) return true; AFA.volverA = '#/tienda'; AFA.ir('acceso'); return false }
        var enviandoCesta = false
        var enviarSolicitud = function () {
          if (enviandoCesta || !entra()) return
          if (m && !m.familia) { ui.aviso(t('Primer dona d’alta la família (no cal pagar res)', 'Primero da de alta a tu familia (no hay que pagar nada)'), 'info'); AFA.ir('alta'); return }
          enviandoCesta = true
          return AFA.api('tienda.solicitar', { items: cesta.map(function (x) { return { productoId: x.productoId, talla: x.talla, cantidad: x.cantidad } }) }).then(function () {
            cesta = []; enviandoCesta = false; ui.aviso(t('Gràcies. Resposta guardada', 'Gracias. Respuesta guardada'), 'ok'); AFA.repintar()
          }, function (e) { enviandoCesta = false; throw e })
        }
        var pintaCesta = function () {
          if (!cesta.length) { zonaCesta.replaceChildren(); barraCesta.replaceChildren(); return }
          var totalUnidades = cesta.reduce(function (s, x) { return s + (Number(x.cantidad) || 0) }, 0)
          zonaCesta.replaceChildren(h('section', { class: 'tarjeta' }, h('h3', {}, t('El que m’interessa', 'Lo que me interesa')),
            cesta.map(function (x, n) { return h('div', { class: 'fila' }, h('div', { class: 'fila-texto' }, h('strong', {}, x.cantidad + ' × ' + x.nombre), x.talla ? h('small', {}, x.talla) : null), ui.boton(t('Llevar', 'Quitar'), function () { cesta.splice(n, 1); pintaCesta() }, 'secundario')) }),
            h('p', { class: 'nota' }, t('No és una comanda i no es paga res. Ho pots retirar quan vulgues.', 'No es un pedido y no se paga nada. Puedes retirarlo cuando quieras.')),
            h('div', { class: 'acciones' }, ui.boton(t('Enviar la resposta', 'Enviar respuesta'), enviarSolicitud, 'primario'))))
          barraCesta.replaceChildren(h('div', { class: 'cesta-barra' },
            h('strong', {}, totalUnidades + (totalUnidades === 1 ? t(' marcada, sense enviar', ' marcada, sin enviar') : t(' marcades, sense enviar', ' marcadas, sin enviar'))),
            ui.boton(t('Enviar la resposta', 'Enviar respuesta'), enviarSolicitud, 'primario')))
        }
        var pedir = function (p, tallas) {
          var sondeo = p.venta === 'SOLICITUD'
          if (!sondeo && !entra()) return
          if (sondeo && !tallas.length) {
            var ya = cesta.filter(function (x) { return x.productoId === p.id && !x.talla })[0]
            if (ya) ya.cantidad = Math.min(20, (Number(ya.cantidad) || 1) + 1)
            else cesta.push({ productoId: p.id, nombre: tr(p, 'nombre'), talla: '', cantidad: 1 })
            pintaCesta(); ui.aviso(t('Marcada. Falta enviar la resposta', 'Marcada. Falta enviar la respuesta'), 'ok'); return
          }
          ui.dialogo(tr(p, 'nombre'), ui.formulario([tallas.length ? { etiqueta: t('Talla', 'Talla'), nombre: 'talla', tipo: 'radio', requerido: true, opciones: tallas.map(function (x) { return [x, x] }) } : null, { etiqueta: t('Quantitat', 'Cantidad'), nombre: 'cantidad', tipo: 'number', valor: 1, min: 1, max: 20, paso: 1, requerido: true }], sondeo ? t('Marcar', 'Marcar') : t('Demanar', 'Pedir'), function (v) {
            if (sondeo) {
              if (tallas.length && !v.talla) throw new Error(t('Tria la talla', 'Elige la talla'))
              cesta = cesta.filter(function (x) { return x.productoId !== p.id || x.talla !== (v.talla || '') })
              cesta.push({ productoId: p.id, nombre: tr(p, 'nombre'), talla: v.talla || '', cantidad: Math.max(1, Math.min(20, Number(v.cantidad) || 1)) })
              cerrarDialogos(); pintaCesta(); ui.aviso(t('Marcada. Falta enviar la resposta', 'Marcada. Falta enviar la respuesta'), 'ok'); return
            }
            return AFA.api('tienda.pedir', Object.assign({ productoId: p.id }, v)).then(function (x) { cerrarDialogos(); ui.aviso(t('Comanda feta', 'Pedido hecho'), 'ok'); AFA.ir('pago', { tipo: 'TIENDA', refId: x.id, importe: x.importe, concepto: tr(p, 'nombre') }) })
          }))
        }
        pieza(c, function () { return tarjetaAgenda(i, m) })
        if (i.productos.some(function (p) { return p.venta === 'SOLICITUD' && si(p.disponible) })) {
          c.appendChild(h('article', { class: 'tarjeta' }, AFA.adjunto('web:tienda/lookbook_coherente_chandal.jpg'), h('h3', {}, t('Roba esportiva AFA 2027-28: què t’interessa?', 'Ropa deportiva AFA 2027-28: ¿qué te interesa?')),
            h('p', { class: 'texto-largo' }, t('És un sondeig: marca les peces i la talla i envia la resposta. No és una comanda, no es paga res i no et compromet. Si una peça ix avant, t’arribarà un correu amb el preu definitiu per a pagar-la. Si no la vols, no pagues: s’anul·la sola.', 'Es un sondeo: marca las prendas y la talla y envía la respuesta. No es un pedido, no se paga nada y no te compromete. Si una prenda sale adelante, te llegará un correo con el precio definitivo para pagarla. Si no la quieres, no pagues: se anula sola.'))))
        }
        c.appendChild(zonaCesta)
        if (i.productos.some(function (p) { return /^web:/.test(p.adjunto || '') })) c.appendChild(h('p', { class: 'nota' }, t('Imatges creades amb IA, orientatives: el color i el teixit finals depenen del proveïdor.', 'Imágenes creadas con IA, orientativas: el color y el tejido finales dependen del proveedor.')))
        var hoyDia = AFA.hoy()
        c.appendChild(ui.lista(i.productos, function (p) {
          var hay = si(p.disponible)
          var cerrado = Boolean(p.fecha_limite && p.fecha_limite < hoyDia)
          var tallas = String(p.tallas || '').split(/[,;/]/).map(function (x) { return x.trim() }).filter(Boolean)
          var precio = String(p.precio === undefined ? '' : p.precio) === '' || !Number(p.precio) ? t('Preu per confirmar', 'Precio por confirmar') : ui.euros(p.precio)
          return h('article', { class: 'tarjeta' }, AFA.adjunto(p.adjunto), h('div', { class: 'cuota-cab' }, h('h3', {}, tr(p, 'nombre')), h('strong', { class: 'importe' }, precio)), tr(p, 'descripcion') ? h('p', { class: 'texto-largo' }, tr(p, 'descripcion')) : null, tallas.length ? h('p', { class: 'nota' }, t('Talles: ', 'Tallas: ') + tallas.join(', ')) : null,
            p.fecha_limite ? h('p', { class: 'nota' }, (cerrado ? t('Termini tancat el ', 'Plazo cerrado el ') : t('Data límit: ', 'Fecha límite: ')) + ui.fecha(p.fecha_limite)) : null,
            hay && !cerrado ? h('div', { class: 'acciones' }, ui.boton(p.venta === 'SOLICITUD' ? t('M’interessa', 'Me interesa') : t('Demanar', 'Pedir'), function () { pedir(p, tallas) }, 'primario', 'tienda')) : ui.insignia(cerrado ? t('Termini tancat', 'Plazo cerrado') : t('Esgotat', 'Agotado'), 'gris'))
        }, t('La botiga encara no té productes.', 'La tienda todavía no tiene productos.')))
        c.appendChild(barraCesta)
        pintaCesta()
        if (m && m.pedidos.length) {
          var vivos = m.pedidos.filter(function (x) { return x.estado !== 'ANULADO' })
          if (vivos.length) c.appendChild(subtitulo(t('Les meues comandes i respostes', 'Mis pedidos y respuestas')))
          if (vivos.length) c.appendChild(ui.lista(vivos, function (x) {
            var p = busca(i.productos, x.productoId)
            var estado = x.estado === 'SOLICITADO' ? t('T’interessa', 'Te interesa') : x.estado === 'PENDIENTE' ? t('Pendent de pagament', 'Pendiente de pago') : x.estado === 'PAGADO' ? t('Pagat', 'Pagado') : x.estado === 'ENCARGADO' ? t('Comanda confirmada', 'Pedido confirmado') : x.estado === 'LISTO' ? t('Llest per a recollir al local de l’AFA', 'Listo para recoger en el local del AFA') : t('Entregat', 'Entregado')
            return h('div', { class: 'tarjeta' }, h('div', { class: 'fila' }, h('div', { class: 'fila-texto' }, h('strong', {}, x.cantidad + ' × ' + (p ? tr(p, 'nombre') : '')), h('small', {}, [x.talla, ui.fecha(x.fecha), Number(x.importe) ? ui.euros(x.importe) : '', x.estado === 'PENDIENTE' && x.limite_pago ? t('paga fins al ', 'paga hasta el ') + ui.fecha(x.limite_pago) : ''].filter(Boolean).join(' · '))), ui.insignia(estado, x.estado === 'PENDIENTE' ? 'coral' : x.estado === 'LISTO' || x.estado === 'ENTREGADO' ? 'verde' : 'azul')),
              x.estado === 'SOLICITADO' || x.estado === 'PENDIENTE' ? h('div', { class: 'acciones' },
                x.estado === 'PENDIENTE' ? ui.boton('Pagar', ir('pago', { tipo: 'TIENDA', refId: x.id, importe: x.importe, concepto: p ? tr(p, 'nombre') : '' }), 'primario', 'pagos') : null,
                ui.boton(x.estado === 'PENDIENTE' ? t('Anul·lar la comanda', 'Anular el pedido') : t('Retirar', 'Retirar'), function () { return (x.estado === 'PENDIENTE' ? ui.confirmar(t('Anul·lar la comanda', 'Anular el pedido'), t('S’anul·larà la comanda i el seu pagament pendent.', 'Se anulará el pedido y su pago pendiente.'), t('Anul·lar', 'Anular'), 'coral') : Promise.resolve(true)).then(function (ok) { if (ok) return AFA.api('tienda.retirar', { id: x.id }).then(function () { AFA.repintar() }) }) }, 'secundario')) : null)
          }))
        }
      })
    }
  })

  /* ================= COMERCIOS ================= */
  AFA.pantalla('comercios', {
    zona: 'familia', titulo: { va: 'Comerços amb descompte', es: 'Comercios con descuento' }, corto: { va: 'Comerços', es: 'Comercios' }, icono: 'comercios', menu: true, orden: 12,
    render: function (c) {
      return info().then(function (i) {
        c.appendChild(h('p', { class: 'intro' }, t('Ensenya el carnet digital abans de pagar.', 'Enseña el carnet digital antes de pagar.')))
        c.appendChild(ui.lista(i.comercios, tarjetaComercio, t('Encara no hi ha comerços col·laboradors.', 'Todavía no hay comercios colaboradores.')))
      })
    }
  })
  function tarjetaComercio(x) {
    return h('article', { class: 'tarjeta' }, h('h3', {}, x.nombre), h('p', { class: 'descuento' }, tr(x, 'descuento')), x.direccion ? h('p', { class: 'detalle' }, h('a', { href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.nombre + ', ' + x.direccion), target: '_blank', rel: 'noopener noreferrer' }, ui.icono('lugar', 16), x.direccion)) : null)
  }

  /* ================= ENCUESTAS ================= */
  AFA.pantalla('encuestas', {
    zona: 'familia', titulo: { va: 'Enquestes', es: 'Encuestas' }, icono: 'encuestas', menu: true, orden: 13,
    render: function (c) {
      if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Les enquestes són per a les famílies sòcies.', 'Las encuestas son para las familias socias.'))); return }
      if (!AFA.esSocia()) { c.appendChild(ui.aviso(t('Les enquestes s’activen quan la quota està confirmada.', 'Las encuestas se activan cuando la cuota está confirmada.'), 'info')); return }
      return AFA.api('encuesta.listar').then(function (es) {
        c.appendChild(ui.lista(es, function (e) {
          var ops = Array.isArray(e.opciones) ? e.opciones : String(e.opciones || '').split(';').map(function (x) { return x.trim() }).filter(Boolean)
          var abierta = si(e.abierta)
          return h('article', { class: 'tarjeta' }, h('div', { class: 'aviso-meta' }, estado(abierta ? 'ABIERTA' : 'CERRADA')), h('h3', {}, tr(e, 'pregunta')),
            abierta && !e.miVoto ? ui.formulario([{ etiqueta: t('La teua resposta', 'Tu respuesta'), nombre: 'opcion', tipo: 'radio', requerido: true, opciones: ops }], t('Enviar', 'Enviar'), function (v) {
              return AFA.api('encuesta.votar', { id: e.id, opcion: v.opcion }).then(function () { ui.aviso(t('Gràcies per participar', 'Gracias por participar'), 'ok'); AFA.repintar() })
            }) : [e.miVoto ? h('p', {}, t('Has respost: ', 'Has respondido: '), h('b', {}, e.miVoto)) : null, resultados(e.resultados)])
        }, t('Ara no hi ha cap enquesta.', 'Ahora no hay ninguna encuesta.')))
        c.appendChild(h('p', { class: 'nota' }, t('Són consultes d’opinió. Els acords es voten en l’Assemblea.', 'Son consultas de opinión. Los acuerdos se votan en la Asamblea.')))
      })
    }
  })

  /* ================= AFA: DOCUMENTOS Y CONTACTOS ================= */
  var CATEGORIAS = [['ESTATUTOS', 'Estatuts', 'Estatutos'], ['REGLAMENTO', 'Reglament', 'Reglamento'], ['FORMULARIO', 'Formularis', 'Formularios'], ['ACTA', 'Actes', 'Actas'], ['CUENTAS', 'Comptes', 'Cuentas'], ['PRIVACIDAD', 'Privacitat', 'Privacidad'], ['OTRO', 'Altres documents', 'Otros documentos']]
  var CONTACTOS = [['AFA', 'AFA', 'AFA'], ['CENTRO', 'El col·legi', 'El colegio'], ['AYUNTAMIENTO', 'Ajuntament', 'Ayuntamiento'], ['URGENCIAS', 'Urgències', 'Urgencias'], ['OTRO', 'Altres', 'Otros']]
  function porCategoria(lista, cats, pinta) {
    return cats.map(function (k) {
      var de = lista.filter(function (x) { return (x.categoria || 'OTRO') === k[0] || (k[0] === 'OTRO' && !cats.some(function (y) { return y[0] === x.categoria })) })
      return de.length ? h('section', { class: 'tarjeta' }, h('h3', { class: 'tarjeta-titulo' }, t(k[1], k[2])), h('div', { class: 'filas' }, de.map(pinta))) : null
    })
  }
  AFA.pantalla('afa', {
    zona: 'familia', titulo: { va: 'L’AFA: documents i contactes', es: 'El AFA: documentos y contactos' }, corto: { va: 'Documents', es: 'Documentos' }, icono: 'documentos', menu: true, orden: 14,
    render: function (c) {
      return info().then(function (i) {
        c.appendChild(subtitulo(t('Documents oficials', 'Documentos oficiales')))
        var docs = i.documentos.filter(function (d) { return d.vigente !== 'NO' })
        c.appendChild(docs.length ? h('div', { class: 'rejilla' }, porCategoria(docs, CATEGORIAS, function (d) {
          var u = AFA.enlaceSeguro(d.enlace)
          return u ? filaEnlace('documentos', tr(d, 'titulo'), d.audiencia === 'SOCIOS' ? t('Només famílies sòcies', 'Solo familias socias') : null, u, true)
            : h('div', { class: 'fila' }, h('span', { class: 'chip-icono' }, ui.icono('documentos')), h('span', { class: 'fila-texto' }, h('strong', {}, tr(d, 'titulo')), h('small', {}, t('Pendent de pujar', 'Pendiente de subir'))))
        })) : ui.vacio(t('Encara no hi ha documents.', 'Todavía no hay documentos.'), 'documentos'))
        if (!AFA.esSocia()) c.appendChild(h('p', { class: 'nota' }, t('Les actes i els comptes els veuen les famílies sòcies quan entren.', 'Las actas y las cuentas las ven las familias socias al entrar.')))
        c.appendChild(subtitulo(t('Contactes', 'Contactos')))
        var cs = i.contactos.slice().sort(function (a, b) { return (Number(a.orden) || 99) - (Number(b.orden) || 99) })
        if (!cs.length) cs = [{ categoria: 'AFA', nombre_va: 'AFA CEIP Mediterráneo', correo: i.config.correo || CORREO }]
        c.appendChild(h('div', { class: 'rejilla' }, porCategoria(cs, CONTACTOS, function (x) {
          var tel = String(x.telefono || '').replace(/[^\d+]/g, '')
          var web = AFA.enlaceSeguro(x.web)
          var nombre = tr(x, 'nombre')
          return h('div', { class: 'contacto' }, h('div', { class: 'fila-texto' }, h('strong', {}, nombre), tr(x, 'cargo') ? h('small', {}, tr(x, 'cargo')) : null, tel ? h('small', {}, x.telefono) : null, x.correo ? h('small', {}, x.correo) : null),
            h('div', { class: 'contacto-botones' }, tel ? h('a', { class: 'btn-icono', href: 'tel:' + tel, 'aria-label': t('Telefonar a ', 'Llamar a ') + nombre }, ui.icono('telefono')) : null, x.correo ? h('a', { class: 'btn-icono', href: 'mailto:' + x.correo, 'aria-label': t('Escriure a ', 'Escribir a ') + nombre }, ui.icono('correo')) : null, web ? h('a', { class: 'btn-icono', href: web, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Web: ' + nombre }, ui.icono('externo')) : null))
        })))
        c.appendChild(h('div', { class: 'tarjeta' }, filaEnlace('contacto', t('Escriu a l’AFA', 'Escribe al AFA'), t('Consultes i suggeriments', 'Consultas y sugerencias'), '#/contacto')))
        c.appendChild(h('p', { class: 'nota' }, 'AMPA del Colegio Público Mediterráneo · NIF G46277703'))
      })
    }
  })

  /* ================= CONTACTO ================= */
  AFA.pantalla('contacto', {
    zona: 'familia', titulo: { va: 'Consultes i suggeriments', es: 'Consultas y sugerencias' }, corto: { va: 'Consultes', es: 'Consultas' }, icono: 'contacto', menu: true, orden: 15,
    render: function (c) {
      return info().then(function (i) {
        var correo = i.config.correo || CORREO
        c.appendChild(h('div', { class: 'acciones' }, h('a', { class: 'btn btn-secundario', href: 'mailto:' + correo }, ui.icono('correo', 20), h('span', {}, t('Escriure un correu', 'Escribir un correo'))),
          i.config.whatsapp_contacto ? ui.enlace('WhatsApp', AFA.enlaceWhatsapp(t('Hola, soc d’una família del CEIP Mediterráneo.', 'Hola, soy de una familia del CEIP Mediterráneo.'), i.config.whatsapp_contacto), 'whatsapp', 'whatsapp') : null))
        if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Entra per a enviar una consulta i vore la resposta ací.', 'Entra para enviar una consulta y ver la respuesta aquí.'))); return }
        c.appendChild(ui.tarjeta(t('Nova consulta', 'Nueva consulta'), ui.formulario([
          { etiqueta: t('Assumpte', 'Asunto'), nombre: 'asunto', requerido: true, maximo: 120 },
          { etiqueta: t('Missatge', 'Mensaje'), nombre: 'texto', tipo: 'textarea', requerido: true, maximo: 2000, filas: 5, ayuda: t('No poses dades de salut, de comptes bancaris ni d’altres menors.', 'No pongas datos de salud, de cuentas bancarias ni de otros menores.') }
        ], t('Enviar', 'Enviar'), function (v) { return AFA.api('consulta.enviar', v).then(function () { ui.aviso(t('Consulta enviada. Voràs la resposta ací.', 'Consulta enviada. Verás la respuesta aquí.'), 'ok'); AFA.repintar() }) })))
        return AFA.api('consulta.mias').then(function (cs) {
          if (!cs || !cs.length) return
          c.appendChild(subtitulo(t('Les meues consultes', 'Mis consultas')))
          c.appendChild(ui.lista(cs.slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) }), function (x) {
            return h('article', { class: 'tarjeta' }, h('div', { class: 'aviso-meta' }, h('time', {}, ui.fecha(x.fecha)), estado(x.respuesta ? 'RESPONDIDA' : x.estado)), h('h3', {}, x.asunto), h('p', { class: 'texto-largo' }, x.texto), x.respuesta ? h('blockquote', { class: 'respuesta' }, h('strong', {}, 'AFA'), h('p', { class: 'texto-largo' }, enlazar(x.respuesta))) : null)
          }))
        })
      })
    }
  })

  /* ================= ACCESO ================= */
  AFA.pantalla('acceso', {
    zona: 'familia', titulo: { va: 'Entrar', es: 'Entrar' }, icono: 'entrar', menu: false,
    render: function (c) {
      if (AFA.sesion) { AFA.sustituir('#/cuenta'); return }
      var caja = h('section', { class: 'tarjeta acceso-caja' })
      c.appendChild(caja)
      pasoCorreo('')
      function pasoCorreo(valor) {
        caja.replaceChildren(h('div', { class: 'centrado' }, AFA.logo(96)), h('p', {}, t('Escriu el teu correu i t’enviarem un codi. Sense contrasenyes.', 'Escribe tu correo y te enviaremos un código. Sin contraseñas.')),
          ui.formulario([{ etiqueta: t('Correu electrònic', 'Correo electrónico'), nombre: 'email', tipo: 'email', valor: valor, requerido: true, autocompletar: 'email', teclado: 'email' }], t('Rebre el codi', 'Recibir el código'), function (v) {
            return AFA.api('auth.pedirCodigo', { email: v.email }).then(function (r) { pasoCodigo(v.email, r && r.codigoDemo) }, function (e) {
              // Ya hay un código vivo en su buzón: se le deja escribirlo.
              if (e.codigo !== 'DEMASIADOS_ENVIOS') throw e
              pasoCodigo(v.email); ui.aviso(e.message, 'info')
            })
          }), AFA.beta ? ui.aviso(AFA.textoBeta() + t(' Si no eres una d’elles, no t’arribarà cap codi.', ' Si no eres una de ellas, no te llegará ningún código.'), 'info') : '', (AFA.demo && cuentasDemo()) || '', h('p', { class: 'nota' }, enlacePrivacidad(t('Com tractem les teues dades', 'Cómo tratamos tus datos'))))
      }
      function cuentasDemo() {
        var cuentas = window.AFADemo && window.AFADemo.cuentas
        if (!Array.isArray(cuentas) || !cuentas.length) return null
        return h('div', { class: 'bloque' }, h('h3', {}, t('Comptes de prova', 'Cuentas de prueba')), h('div', { class: 'pila' }, cuentas.map(function (x) {
          var email = typeof x === 'string' ? x : x.email
          return ui.boton((x.texto || x.nombre || x.rol ? (x.texto || x.nombre || x.rol) + ' · ' : '') + email, function () { return AFA.api('auth.pedirCodigo', { email: email }).then(function (r) { return entrar(email, r.codigoDemo) }) }, 'secundario')
        })))
      }
      function pasoCodigo(email, codigoDemo) {
        var campo = ui.campo({ etiqueta: t('Codi de 8 lletres i números', 'Código de 8 letras y números'), nombre: 'codigo', valor: codigoDemo, requerido: true, autocompletar: 'one-time-code', patron: '\\s*([A-Za-z0-9][\\s\\-]*){8}', maximo: 14 })
        campo.input.setAttribute('autocapitalize', 'characters'); campo.input.setAttribute('spellcheck', 'false')
        campo.input.classList.add('codigo')
        caja.replaceChildren(h('p', {}, t('T’enviem un codi a ', 'Te enviamos un código a '), h('b', {}, email), t('. Val una hora. Mira també el correu brossa.', '. Vale una hora. Mira también el correo no deseado.')), h('p', { class: 'nota' }, t('Si no arriba en uns minuts, hui pot haver-se esgotat el límit de correus: prova-ho demà o escriu a ', 'Si no llega en unos minutos, hoy puede haberse agotado el límite de correos: prueba mañana o escribe a ') + CORREO + '.'), codigoDemo ? ui.aviso(t('DEMO: el codi ja està posat.', 'DEMO: el código ya está puesto.'), 'info') : '',
          ui.formulario([campo], 'Entrar', function (v) { return entrar(email, v.codigo) }), ui.boton(t('Canviar el correu', 'Cambiar el correo'), function () { pasoCorreo(email) }, 'fantasma'))
        campo.input.focus()
      }
      function entrar(email, codigo) {
        return AFA.api('auth.entrar', { email: email, codigo: codigo }).then(function (r) {
          AFA.entrar(r)
          var a = AFA.volverA
          var faltaAlta = r.sesion.familia && !r.sesion.familia.consentimiento
          AFA.volverA = faltaAlta && a && a !== '#/alta' ? a : null
          AFA.sustituir(invitaciones().length ? '#/invitacion'
            : faltaAlta ? '#/alta'
              : a || (r.sesion.rol !== 'junta' && !r.sesion.familia ? '#/alta' : '#/inicio'))
        })
      }
    }
  })

  /* ================= INVITACIÓN ================= */
  function invitaciones() { return (AFA.sesion && AFA.sesion.invitaciones) || [] }
  AFA.pantalla('invitacion', {
    zona: 'familia', titulo: { va: 'Invitació a una família', es: 'Invitación a una familia' }, icono: 'familia', menu: false,
    render: function (c) {
      if (!AFA.sesion) { AFA.volverA = '#/invitacion'; c.appendChild(AFA.pideAcceso(t('Entra amb el correu en què t’han convidat.', 'Entra con el correo en el que te han invitado.'))); return }
      if (!invitaciones().length) { c.appendChild(ui.vacio(t('No tens cap invitació pendent.', 'No tienes ninguna invitación pendiente.'))); return }
      function responde(d, texto) { return AFA.api('familia.tutor.responder', d).then(function () { return AFA.refrescarSesion() }).then(function () { ui.aviso(texto, 'ok'); if (invitaciones().length) AFA.repintar(); else AFA.ir(AFA.sesion.familia ? 'inicio' : 'alta') }) }
      invitaciones().forEach(function (x) {
        c.appendChild(h('section', { class: 'tarjeta' }, h('h2', {}, x.familia), h('p', {}, t('T’ha convidat a compartir la seua fitxa en l’AFA.', 'Te ha invitado a compartir su ficha en el AFA.')),
          h('ul', { class: 'puntos' }, [t('Veuràs i podràs canviar el mateix: alumnat, pagaments, carnet i inscripcions.', 'Verás y podrás cambiar lo mismo: alumnado, pagos, carnet e inscripciones.'), t('Si la quota està pagada, seràs persona associada amb vot propi.', 'Si la cuota está pagada, serás persona asociada con voto propio.'), t('El teu nom i el teu correu ens els ha donat qui et convida. Si rebutges, s’esborren.', 'Tu nombre y tu correo nos los ha dado quien te invita. Si rechazas, se borran.')].map(function (y) { return h('li', {}, y) })),
          ui.formulario([
            { etiqueta: t('He llegit com es tracten les dades i accepte la invitació.', 'He leído cómo se tratan los datos y acepto la invitación.'), nombre: 'privacidad', tipo: 'checkbox', requerido: true },
            enlacePrivacidad(t('Llegir la informació de privacitat', 'Leer la información de privacidad'), 'enlace-suelto'),
            { etiqueta: t('Vull rebre per correu els avisos de l’AFA (opcional).', 'Quiero recibir por correo los avisos del AFA (opcional).'), nombre: 'comunicaciones', tipo: 'checkbox' }
          ], t('Acceptar', 'Aceptar'), function (v) { return responde({ id: x.id, acepta: true, privacidad: v.privacidad === true, comunicaciones: v.comunicaciones === true }, t('Invitació acceptada', 'Invitación aceptada')) }),
          ui.boton(t('Rebutjar', 'Rechazar'), function () { return responde({ id: x.id, acepta: false }, t('Invitació rebutjada', 'Invitación rechazada')) }, 'fantasma')))
      })
    }
  })

  /* ================= ALTA Y RENOVACIÓN ================= */
  function cursos() {
    return [3, 4, 5].map(function (n) { return ['INFANTIL-' + n, 'Infantil ' + n + t(' anys', ' años')] }).concat([1, 2, 3, 4, 5, 6].map(function (n) { return ['PRIMARIA-' + n, (AFA.lang === 'es' ? n + '.º' : n + ['r', 'n', 'r', 't', 'é', 'é'][n - 1]) + t(' de Primària', ' de Primaria')] }))
  }
  // Solo lo imprescindible: sin observaciones ni ningún campo donde quepan datos de salud.
  function editorAlumnos(iniciales, uno) {
    var lista = h('div', { class: 'alumnos' })
    function fila(a) {
      a = a || {}
      var campos = [
        ui.campo({ etiqueta: t('Nom', 'Nombre'), nombre: '', valor: a.nombre, requerido: true, maximo: 60 }),
        ui.campo({ etiqueta: t('Cognoms', 'Apellidos'), nombre: '', valor: a.apellidos, requerido: true, maximo: 100 }),
        ui.campo({ etiqueta: t('Curs', 'Curso'), nombre: '', tipo: 'select', valor: a.etapa ? a.etapa + '-' + a.nivel : '', requerido: true, opciones: [['', t('Tria', 'Elige')]].concat(cursos()) }),
        ui.campo({ etiqueta: t('Grup', 'Grupo'), nombre: '', tipo: 'select', valor: a.grupo || '', requerido: true, opciones: [['', t('Tria', 'Elige')], 'A', 'B', 'C'] })
      ]
      var el = h('fieldset', { class: 'alumno' }, h('legend', {}, t('Alumne/a', 'Alumno/a')), h('div', { class: 'dos' }, campos), h('button', { type: 'button', class: 'btn btn-fantasma quitar', onclick: function () { el.remove(); numerar() } }, ui.icono('papelera', 18), h('span', {}, t('Llevar', 'Quitar'))))
      el.valor = function () {
        var k = campos[2].input.value.split('-')
        return { id: a.id || '', nombre: campos[0].input.value.trim(), apellidos: campos[1].input.value.trim(), etapa: k[0], nivel: Number(k[1]), grupo: campos[3].input.value }
      }
      lista.appendChild(el); numerar()
    }
    function numerar() { lista.classList.toggle('uno', lista.children.length < 2) }
    ;(iniciales && iniciales.length ? iniciales : [null]).forEach(fila)
    var cont = h('div', {}, lista, uno ? null : ui.boton(t('Afegir un altre fill o filla', 'Añadir otro hijo o hija'), function () { fila() }, 'secundario', 'anadir'))
    cont.valores = function () { return Array.prototype.map.call(lista.children, function (x) { return x.valor() }) }
    return cont
  }
  AFA.pantalla('alta', {
    zona: 'familia', titulo: { va: 'Fitxa de família', es: 'Ficha de familia' }, icono: 'familia', menu: false,
    render: function (c) {
      if (!AFA.sesion) { AFA.volverA = '#/alta'; c.appendChild(AFA.pideAcceso(t('Primer entra amb el teu correu. Tardes un minut.', 'Primero entra con tu correo. Tardas un minuto.'))); return }
      return Promise.all([info(), mia()]).then(function (r) {
        var cfg = r[0].config
        var f = r[1].familia
        if (f && f.estado !== 'BAJA' && f.consentimiento) { c.appendChild(ui.aviso(t('La teua família ja està donada d’alta.', 'Tu familia ya está dada de alta.'), 'ok')); c.appendChild(h('a', { class: 'btn btn-primario', href: '#/cuenta' }, h('span', {}, t('Veure el meu compte', 'Ver mi cuenta')))); return }
        var alumnos = editorAlumnos(r[1].alumnos)
        var pagada = !!(f && f.estado === 'SOCIA')
        var noSocia = !!(f && f.estado === 'NO_SOCIA')
        if (!pagada) c.appendChild(h('div', { class: 'tarjeta tarea' }, filaEnlace('familia', t('La quota ja la va pagar l’altre pare o mare?', '¿La cuota ya la pagó el otro padre o madre?'), t('Demana unir-te a la seua família. No pagues dues vegades.', 'Pide unirte a su familia. No pagues dos veces.'), '#/unirse')))
        c.appendChild(h('p', { class: 'intro' }, pagada ? t('La vostra quota d’este curs ja està pagada. Revisa les dades i accepta.', 'Vuestra cuota de este curso ya está pagada. Revisa los datos y acepta.') : noSocia ? t('Revisa les dades i accepta la privacitat per a usar l’app. Si vols associar-te a l’AFA, podràs fer-ho després en Quota i pagaments.', 'Revisa los datos y acepta la privacidad para usar la app. Si quieres asociarte al AFA, podrás hacerlo después en Cuota y pagos.') : ui.euros(cuotaDe(f, cfg)) + t(' per família i curs. Emplena la fitxa i després pagues.', ' por familia y curso. Rellena la ficha y después pagas.')))
        c.appendChild(h('section', { class: 'tarjeta' }, ui.formulario([
          { etiqueta: t('El teu nom i cognoms', 'Tu nombre y apellidos'), nombre: 'nombre', valor: f && f.nombre, requerido: true, autocompletar: 'name', maximo: 100 },
          { etiqueta: t('Telèfon (opcional)', 'Teléfono (opcional)'), nombre: 'telefono', tipo: 'tel', valor: f && f.telefono, autocompletar: 'tel', maximo: 22 },
          h('h2', {}, t('Fills i filles al centre', 'Hijos e hijas en el centro')), alumnos,
          h('p', { class: 'nota' }, t('No demanem dades de salut, de necessitats educatives ni bancàries.', 'No pedimos datos de salud, de necesidades educativas ni bancarios.')),
          { etiqueta: noSocia ? t('He llegit com es tracten les dades i accepte.', 'He leído cómo se tratan los datos y acepto.') : t('He llegit com es tracten les dades i vull associar-me a l’AFA.', 'He leído cómo se tratan los datos y quiero asociarme al AFA.'), nombre: 'acepta', tipo: 'checkbox', requerido: true },
          enlacePrivacidad(t('Llegir la informació de privacitat', 'Leer la información de privacidad'), 'enlace-suelto'),
          { etiqueta: t('Vull rebre per correu els avisos de l’AFA (opcional).', 'Quiero recibir por correo los avisos del AFA (opcional).'), nombre: 'comunicaciones', tipo: 'checkbox' }
        ], pagada || noSocia ? t('Guardar', 'Guardar') : t('Guardar i anar al pagament', 'Guardar e ir al pago'), function (v) {
          var as = alumnos.valores()
          if (!as.length) throw new Error(t('Afig almenys un fill o filla.', 'Añade al menos un hijo o hija.'))
          var d = { nombre: v.nombre, alumnos: as, acepta: true, comunicaciones: v.comunicaciones }
          if (v.telefono) d.telefono = v.telefono
          return AFA.api('familia.alta', d).then(function () { return AFA.refrescarSesion() }).then(function () {
            ui.aviso(t('Fitxa guardada', 'Ficha guardada'), 'ok')
            var volver = AFA.volverA
            AFA.volverA = null
            if (AFA.esSocia()) AFA.ir('carnet')
            else if (noSocia) { if (volver && volver.indexOf('#/') === 0) location.hash = volver; else AFA.ir('inicio') }
            else AFA.ir('pago', { tipo: 'CUOTA' })
          })
        })))
      })
    }
  })
  AFA.pantalla('renovar', {
    zona: 'familia', titulo: { va: 'Renovar el curs', es: 'Renovar el curso' }, icono: 'actualizar', menu: false,
    render: function (c) {
      if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Entra per a renovar.', 'Entra para renovar.'))); return }
      return Promise.all([info(), mia()]).then(function (r) {
        var cfg = r[0].config
        var f = r[1].familia
        if (!f || f.estado === 'BAJA' || !f.consentimiento) { AFA.ir('alta'); return }
        // Quien no es socia y quiere serlo entra aquí con el curso ya al día: sus hijos no suben de curso.
        var alta = f.estado === 'NO_SOCIA' && !debeRenovar(f, cfg)
        if (!alta && !debeRenovar(f, cfg)) { c.appendChild(ui.aviso(t('Ja estàs al dia d’este curs.', 'Ya estás al día de este curso.'), 'ok')); return }
        // Propone el curso siguiente; quien acaba 6.º ya no aparece.
        var suben = r[1].alumnos.map(function (a) {
          var n = Number(a.nivel)
          if (alta) return a
          if (a.etapa === 'INFANTIL') return Object.assign({}, a, n >= 5 ? { etapa: 'PRIMARIA', nivel: 1 } : { nivel: n + 1 })
          return n >= 6 ? null : Object.assign({}, a, { nivel: n + 1 })
        }).filter(Boolean)
        var alumnos = editorAlumnos(suben)
        c.appendChild(h('p', { class: 'intro' }, alta ? t('Revisa els teus fills i continua al pagament.', 'Revisa tus hijos y sigue al pago.') : t('Hem pujat cada fill un curs. Revisa-ho i continua al pagament.', 'Hemos subido a cada hijo un curso. Revísalo y sigue al pago.')))
        c.appendChild(h('section', { class: 'tarjeta' }, h('h2', {}, t('Curs ', 'Curso ') + cfg.curso), ui.formulario([alumnos], alta ? t('Fer-me sòcia i anar al pagament', 'Hacerme socia e ir al pago') : t('Renovar i anar al pagament', 'Renovar e ir al pago'), function () {
          var as = alumnos.valores()
          if (!as.length) throw new Error(t('Afig almenys un fill o filla.', 'Añade al menos un hijo o hija.'))
          var paga = true
          return AFA.api('familia.renovar', { alumnos: as }).then(function (r) { paga = r.importeCuota !== 0; return AFA.refrescarSesion() }).then(function () { paga ? AFA.ir('pago', { tipo: 'CUOTA' }) : AFA.ir('carnet') })
        })))
      })
    }
  })

  /* ================= UNIRSE A UNA FAMILIA QUE YA PAGÓ ================= */
  AFA.pantalla('unirse', {
    zona: 'familia', titulo: { va: 'Unir-me a la meua família', es: 'Unirme a mi familia' }, icono: 'familia', menu: false,
    render: function (c) {
      if (!AFA.sesion) { AFA.volverA = '#/unirse'; c.appendChild(AFA.pideAcceso(t('Primer entra amb el teu correu.', 'Primero entra con tu correo.'))); return }
      var alumnos = editorAlumnos([], true)
      var zona = h('div', {})
      zona.appendChild(h('section', { class: 'tarjeta' }, ui.formulario([
        { etiqueta: t('El teu nom i cognoms', 'Tu nombre y apellidos'), nombre: 'nombre', requerido: true, autocompletar: 'name', maximo: 100 },
        h('h2', {}, t('El teu fill o filla', 'Tu hijo o hija')), h('p', { class: 'nota' }, t('Amb un n’hi ha prou.', 'Con uno basta.')), alumnos,
        { etiqueta: t('He llegit com es tracten les dades i accepte.', 'He leído cómo se tratan los datos y acepto.'), nombre: 'privacidad', tipo: 'checkbox', requerido: true },
        enlacePrivacidad(t('Llegir la informació de privacitat', 'Leer la información de privacidad'), 'enlace-suelto')
      ], t('Demanar unir-me', 'Pedir unirme'), function (v) {
        var a = alumnos.valores()[0]
        if (!a) throw new Error(t('Escriu el nom del teu fill o filla.', 'Escribe el nombre de tu hijo o hija.'))
        delete a.id
        return AFA.api('familia.union.pedir', { nombre: v.nombre, alumno: a, privacidad: true }).then(function () {
          zona.replaceChildren(ui.aviso(t('Petició enviada. Quan l’aproven rebràs un correu. Si en uns dies no tens resposta, escriu a l’AFA.', 'Petición enviada. Cuando la aprueben recibirás un correo. Si en unos días no tienes respuesta, escribe al AFA.'), 'ok'))
        })
      })))
      c.appendChild(zona)
    }
  })

  /* ================= MI CUENTA ================= */
  AFA.pantalla('cuenta', {
    zona: 'familia', titulo: { va: 'El meu compte', es: 'Mi cuenta' }, icono: 'cuenta', menu: false,
    render: function (c) {
      if (!AFA.sesion) { c.appendChild(AFA.pideAcceso(t('Entra per a vore el teu compte.', 'Entra para ver tu cuenta.'))); return }
      return Promise.all([mia(), info()]).then(function (r) {
        var m = r[0]
        var f = m.familia
        c.appendChild(h('section', { class: 'tarjeta' }, h('div', { class: 'cuota-cab' }, h('div', {}, h('h2', {}, f ? f.nombre : AFA.sesion.cargoNombre || AFA.sesion.cargo || AFA.sesion.email), h('p', { class: 'nota' }, AFA.sesion.email)), f ? estado(f.estado) : null),
          f ? h('dl', { class: 'datos' }, dato(t('Núm. de família', 'N.º de familia'), f.ref), dato(t('Curs', 'Curso'), f.curso), f.telefono ? dato(t('Telèfon', 'Teléfono'), f.telefono) : null)
            : h('a', { class: 'btn btn-primario', href: invitaciones().length ? '#/invitacion' : '#/alta' }, h('span', {}, invitaciones().length ? t('Respondre a la invitació', 'Responder a la invitación') : t('Fer-me família sòcia', 'Hacerme familia socia'))),
          f && debeRenovar(f, r[1].config) ? h('a', { class: 'btn btn-primario', href: '#/renovar' }, h('span', {}, t('Renovar el curs', 'Renovar el curso'))) : null))
        if (m.alumnos.length) c.appendChild(ui.tarjeta(t('Fills i filles', 'Hijos e hijas'), h('div', { class: 'filas' }, m.alumnos.map(function (a) {
          var k = cursos().filter(function (x) { return x[0] === a.etapa + '-' + a.nivel })[0]
          return h('div', { class: 'fila' }, h('span', { class: 'chip-icono' }, ui.icono('cuenta')), h('span', { class: 'fila-texto' }, h('strong', {}, nombreAlumno(a)), h('small', {}, (k ? k[1] : a.etapa + ' ' + a.nivel) + ' ' + (a.grupo || ''))))
        }))))
        if (f && f.estado !== 'BAJA') c.appendChild(tutores(m, f))
        if (f) {
          var chk = ui.campo({ etiqueta: t('Rebre per correu els avisos de l’AFA', 'Recibir por correo los avisos del AFA'), nombre: 'comunicaciones', tipo: 'checkbox', valor: m.yo ? m.yo.comunicaciones : f.comunicaciones })
          chk.input.addEventListener('change', function () {
            chk.input.disabled = true
            AFA.api('familia.preferencias', { comunicaciones: chk.input.checked }).then(function () { chk.input.defaultChecked = chk.input.checked; ui.aviso(t('Preferència guardada', 'Preferencia guardada'), 'ok') }, function (e) { chk.input.checked = !chk.input.checked; ui.aviso(e.message, 'error') }).then(function () { chk.input.disabled = false })
          })
          c.appendChild(ui.tarjeta(t('Preferències', 'Preferencias'), chk))
        }
        c.appendChild(ui.tarjeta(t('Les meues dades', 'Mis datos'), h('div', { class: 'pila' },
          m.yo && f.consentimiento ? ui.boton(t('Corregir les dades', 'Corregir los datos'), function () { rectificar(m) }, 'secundario', 'editar') : null,
          ui.boton(t('Descarregar una còpia', 'Descargar una copia'), function () { return AFA.api('datos.exportar').then(function (d) { ui.descargar('afa-mis-datos-' + AFA.hoy() + '.json', JSON.stringify(d, null, 2), 'application/json') }) }, 'secundario', 'descargar'),
          h('a', { class: 'btn btn-secundario', href: '#/privacidad' }, ui.icono('privacidad', 20), h('span', {}, t('Privacitat', 'Privacidad'))),
          ui.boton(t('Eliminar el meu compte', 'Eliminar mi cuenta'), suprimir, 'fantasma', 'papelera'))))
        c.appendChild(ui.boton(t('Tancar la sessió', 'Cerrar la sesión'), function () { return AFA.salir() }, 'secundario', 'salir'))
      })
    }
  })
  // Rectificar (art. 16 RGPD). Quitar a un hijo o hija también lo da de baja de sus actividades: se pregunta antes.
  function rectificar(m) {
    var alumnos = editorAlumnos(m.alumnos)
    ui.dialogo(t('Corregir les dades', 'Corregir los datos'), [ui.formulario([
      { etiqueta: t('El teu nom i cognoms', 'Tu nombre y apellidos'), nombre: 'nombre', valor: m.yo.nombre, requerido: true, autocompletar: 'name', maximo: 100 },
      { etiqueta: t('Telèfon (opcional)', 'Teléfono (opcional)'), nombre: 'telefono', tipo: 'tel', valor: m.yo.telefono, autocompletar: 'tel', maximo: 22 },
      h('h3', {}, t('Fills i filles al centre', 'Hijos e hijas en el centro')), alumnos
    ], t('Guardar', 'Guardar'), function (v) {
      var as = alumnos.valores()
      if (!as.length) throw new Error(t('Afig almenys un fill o filla.', 'Añade al menos un hijo o hija.'))
      var fuera = m.alumnos.filter(function (a) { return !as.some(function (x) { return x.id === a.id }) })
      return (fuera.length ? ui.confirmar(t('Llevar de la fitxa', 'Quitar de la ficha'), fuera.map(nombreAlumno).join(', ') + t(': s’esborraran les seues dades i les seues inscripcions.', ': se borrarán sus datos y sus inscripciones.'), t('Llevar', 'Quitar'), 'coral') : Promise.resolve(true)).then(function (ok) {
        if (!ok) return
        return AFA.api('familia.rectificar', { nombre: v.nombre, telefono: v.telefono || '', alumnos: as }).then(function () { return AFA.refrescarSesion() }).then(function () { cerrarDialogos(); ui.aviso(t('Dades corregides', 'Datos corregidos'), 'ok'); AFA.repintar() })
      })
    }), h('p', { class: 'nota' }, t('Per a canviar el correu amb què entres, escriu a ', 'Para cambiar el correo con el que entras, escribe a ') + CORREO + '.')])
  }
  function tutores(m, f) {
    var otros = m.tutores.filter(function (x) { return x.estado !== 'SOLICITADO' && String(x.email).toLowerCase() !== String(f.email).toLowerCase() })
    var piden = m.tutores.filter(function (x) { return x.estado === 'SOLICITADO' })
    function resolver(x, acepta) { return AFA.api('familia.union.responder', { id: x.id, acepta: acepta }).then(function () { ui.aviso(acepta ? t('Aprovat', 'Aprobado') : t('Rebutjat', 'Rechazado'), 'ok'); AFA.repintar() }) }
    return ui.tarjeta(t('Persones de la família', 'Personas de la familia'), h('p', { class: 'nota' }, t('Una altra mare, pare o tutor pot entrar amb el seu correu i vore el mateix, si accepta la invitació.', 'Otra madre, padre o tutor puede entrar con su correo y ver lo mismo, si acepta la invitación.')),
      piden.map(function (x) {
        return h('div', { class: 'pila' }, h('p', {}, h('strong', {}, x.nombre), ' (' + x.email + ')' + t(' demana unir-se a la teua família. Aprova-ho només si la coneixes.', ' pide unirse a tu familia. Apruébalo solo si conoces a esa persona.')),
          ui.boton(t('Aprovar', 'Aprobar'), function () {
            return ui.confirmar(t('Aprovar l’accés', 'Aprobar el acceso'), x.nombre + ' (' + x.email + ')' + t(' podrà vore i canviar les dades de: ', ' podrá ver y cambiar los datos de: ') + (m.alumnos.map(nombreAlumno).join(', ') || f.nombre) + t('. I els pagaments i el carnet.', '. Y los pagos y el carnet.'), t('Aprovar', 'Aprobar')).then(function (ok) { return ok && resolver(x, true) })
          }, 'primario', 'ok'),
          ui.boton(t('Rebutjar', 'Rechazar'), function () { return resolver(x, false) }, 'secundario', 'papelera'))
      }),
      h('div', { class: 'filas' }, otros.map(function (x) {
        return h('div', { class: 'fila' }, h('span', { class: 'fila-texto' }, h('strong', {}, x.nombre || x.email), h('small', {}, x.email)), estado(x.estado), h('button', { type: 'button', class: 'btn-icono', 'aria-label': t('Llevar ', 'Quitar a ') + (x.nombre || x.email), onclick: function () {
          ui.confirmar(t('Llevar l’accés', 'Quitar el acceso'), (x.nombre || x.email) + t(' ja no podrà entrar en esta família.', ' ya no podrá entrar en esta familia.'), t('Llevar', 'Quitar'), 'coral').then(function (ok) { return ok && AFA.api('familia.tutor.quitar', { id: x.id }).then(function () { AFA.repintar() }) }).catch(function (e) { ui.aviso(e.message, 'error') })
        } }, ui.icono('papelera')))
      })),
      otros.length < 1 ? ui.boton(t('Convidar una altra persona', 'Invitar a otra persona'), function () {
        ui.dialogo(t('Convidar', 'Invitar'), ui.formulario([{ etiqueta: t('Nom', 'Nombre'), nombre: 'nombre', requerido: true, maximo: 100 }, { etiqueta: t('Correu electrònic', 'Correo electrónico'), nombre: 'email', tipo: 'email', requerido: true }], t('Convidar', 'Invitar'), function (v) {
          return AFA.api('familia.tutor.invitar', v).then(function () {
            cerrarDialogos(); AFA.repintar()
            var msj = t('T’he convidat a la nostra família en l’app de l’AFA. Entra amb el correu ', 'Te he invitado a nuestra familia en la app del AFA. Entra con el correo ') + v.email + t(' i accepta la invitació: ', ' y acepta la invitación: ') + AFA.enlaceApp('')
            ui.dialogo(t('Avisa-la', 'Avísale'), [h('p', {}, t('L’app no li envia res: digues-li-ho tu.', 'La app no le envía nada: díselo tú.')), ui.enlace(t('Enviar per WhatsApp', 'Enviar por WhatsApp'), AFA.enlaceWhatsapp(msj), 'whatsapp', 'whatsapp')])
          })
        }))
      }, 'secundario', 'anadir') : null)
  }
  function suprimir() {
    ui.dialogo(t('Eliminar el meu compte', 'Eliminar mi cuenta'), [h('p', {}, t('Si tens loteria pagada pendent de sorteig o de premi, parla abans amb l’AFA: sense el compte no sabrem a qui avisar.', 'Si tienes lotería pagada pendiente de sorteo o de premio, habla antes con el AFA: sin la cuenta no sabremos a quién avisar.')), h('p', {}, t('S’esborren les teues dades. Les dels teus fills i filles també, llevat que una altra persona de la teua família continue en l’app. Els rebuts es conserven sense identificar-te, per obligació comptable. No es pot desfer.', 'Se borran tus datos. Los de tus hijos e hijas también, salvo que otra persona de tu familia siga en la app. Los recibos se conservan sin identificarte, por obligación contable. No se puede deshacer.')),
      ui.formulario([{ etiqueta: t('Escriu SUPRIMIR per a confirmar', 'Escribe SUPRIMIR para confirmar'), nombre: 'confirmar', requerido: true, patron: 'SUPRIMIR' }], t('Eliminar definitivament', 'Eliminar definitivamente'), function (v) {
        return AFA.api('datos.suprimir', { confirmar: v.confirmar }).then(function () { cerrarDialogos(); return AFA.salir() }).then(function () { ui.aviso(t('Compte eliminat', 'Cuenta eliminada'), 'ok') })
      }, 'coral')])
  }

  /* ================= INSTALAR ================= */
  AFA.pantalla('instalar', {
    zona: 'familia', titulo: { va: 'Instal·lar l’app', es: 'Instalar la app' }, icono: 'instalar', menu: true, orden: 90,
    render: function (c) {
      if (AFA.instalada()) { c.appendChild(ui.aviso(t('Ja la tens instal·lada.', 'Ya la tienes instalada.'), 'ok')); return }
      var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
      function pasos(titulo, lista) { return ui.tarjeta(titulo, h('ol', { class: 'pasos' }, lista.map(function (x) { return h('li', {}, x) }))) }
      var iphone = pasos('iPhone · Safari', [t('Obri esta pàgina en Safari.', 'Abre esta página en Safari.'), [t('Toca ', 'Toca '), h('b', {}, 'Compartir'), ' ', ui.icono('compartir', 18), '.'], [t('Tria ', 'Elige '), h('b', {}, t('«Afegir a pantalla d’inici»', '«Añadir a pantalla de inicio»')), '.'], [t('Toca ', 'Toca '), h('b', {}, t('«Afegir»', '«Añadir»')), '.']])
      var android = pasos('Android · Chrome', [t('Obri esta pàgina en Chrome.', 'Abre esta página en Chrome.'), t('Toca el menú de tres punts, dalt a la dreta.', 'Toca el menú de tres puntos, arriba a la derecha.'), [t('Tria ', 'Elige '), h('b', {}, t('«Instal·lar aplicació»', '«Instalar aplicación»')), t(' o «Afegir a pantalla d’inici».', ' o «Añadir a pantalla de inicio».')]])
      c.appendChild(h('p', { class: 'intro' }, t('Quedarà com una app més del mòbil, amb la seua icona.', 'Quedará como una app más del móvil, con su icono.')))
      if (AFA.instalador) c.appendChild(ui.boton(t('Instal·lar ara', 'Instalar ahora'), function () { var x = AFA.instalador; AFA.instalador = null; x.prompt(); return x.userChoice.then(function () { AFA.repintar() }) }, 'primario', 'instalar'))
      ;(ios ? [iphone, android] : [android, iphone]).forEach(function (x) { c.appendChild(x) })
      c.appendChild(ui.boton(t('Enviar l’app a una altra família', 'Enviar la app a otra familia'), function () { ui.compartir('App AFA', t('L’app de l’AFA del CEIP Mediterráneo: ', 'La app del AFA del CEIP Mediterráneo: ') + location.href.split('#')[0]) }, 'secundario', 'compartir'))
    }
  })

  /* ================= PRIVACIDAD ================= */
  // Desde un formulario se abre en una ventana: así no se pierde lo que ya está escrito.
  function enlacePrivacidad(texto, clase) {
    return h('a', { href: '#/privacidad', class: clase || null, onclick: function (e) {
      e.preventDefault()
      var caja = h('div', {})
      pintarPrivacidad(caja)
      ui.dialogo(t('Privacitat', 'Privacidad'), caja)
    } }, texto)
  }
  // Adaptada del borrador de ../core/rgpd.js. Pendiente de validación por la Junta.
  AFA.pantalla('privacidad', {
    zona: 'familia', titulo: { va: 'Privacitat', es: 'Privacidad' }, icono: 'privacidad', menu: true, orden: 91,
    render: pintarPrivacidad
  })
  function pintarPrivacidad(c) {
      c.appendChild(ui.aviso(t('Esborrany pendent de validació per la Junta.', 'Borrador pendiente de validación por la Junta.'), 'alerta'))
      var bloques = [
        [t('Qui és responsable', 'Quién es responsable'), ['AMPA del Colegio Público Mediterráneo (NIF G46277703). ' + CORREO]],
        [t('Per a què usem les dades', 'Para qué usamos los datos'), [t('Gestionar l’alta, la baixa i la condició de persona associada.', 'Gestionar el alta, la baja y la condición de persona asociada.'), t('Cobrar la quota i les activitats, i emetre els rebuts.', 'Cobrar la cuota y las actividades, y emitir los recibos.'), t('Convocar assemblees i gestionar el vot.', 'Convocar asambleas y gestionar el voto.'), t('Enviar avisos per correu, només si ho has acceptat.', 'Enviar avisos por correo, solo si lo has aceptado.')]],
        [t('Amb quina base', 'Con qué base'), [t('La relació associativa que demanes (art. 6.1.b RGPD).', 'La relación asociativa que solicitas (art. 6.1.b RGPD).'), t('L’obligació legal de portar la relació de persones associades i la comptabilitat (art. 14.1 de la Llei Orgànica 1/2002; art. 6.1.c RGPD).', 'La obligación legal de llevar la relación de personas asociadas y la contabilidad (art. 14.1 de la Ley Orgánica 1/2002; art. 6.1.c RGPD).'), t('El teu consentiment per als avisos per correu. El pots retirar en «El meu compte».', 'Tu consentimiento para los avisos por correo. Lo puedes retirar en «Mi cuenta».')]],
        [t('Quines dades guardem', 'Qué datos guardamos'), [t('De la persona adulta: nom, correu i telèfon (opcional).', 'De la persona adulta: nombre, correo y teléfono (opcional).'), t('Si compres loteria en mà a algú de la Junta: el nom i el telèfon o correu que dones, i la foto del tiquet. S’esborren quatre mesos després del sorteig.', 'Si compras lotería en mano a alguien de la Junta: el nombre y el teléfono o correo que des, y la foto del ticket. Se borran cuatro meses después del sorteo.'), t('L’última vegada que has entrat, per a comptar quanta gent usa l’app. El recompte no diu qui.', 'La última vez que has entrado, para contar cuánta gente usa la app. El recuento no dice quién.'), t('De l’alumnat: nom, cognoms, etapa, nivell i grup.', 'Del alumnado: nombre, apellidos, etapa, nivel y grupo.'), t('Dels pagaments: import, data, referència i número de rebut.', 'De los pagos: importe, fecha, referencia y número de recibo.'), t('De la Botiga: les peces, la talla i la quantitat que marques o demanes.', 'De la Tienda: las prendas, la talla y la cantidad que marcas o pides.'), t('Si et convida una altra persona de la família, ella ens dona el teu nom i el teu correu. Si rebutges, s’esborren.', 'Si te invita otra persona de la familia, ella nos da tu nombre y tu correo. Si rechazas, se borran.')]],
        [t('Què no guardem', 'Qué no guardamos'), [t('Dades de salut ni de necessitats educatives especials.', 'Datos de salud ni de necesidades educativas especiales.'), t('Comptes bancaris ni targetes de les famílies.', 'Cuentas bancarias ni tarjetas de las familias.')]],
        [t('El vot', 'El voto'), [t('En les votacions obertes consta què ha votat cada persona.', 'En las votaciones abiertas consta qué ha votado cada persona.'), t('En les secretes consta que has votat, però el vot es guarda a banda, sense nom i barrejat.', 'En las secretas consta que has votado, pero el voto se guarda aparte, sin nombre y barajado.'), t('No és un secret absolut: qui administra el full de càlcul podria intentar deduir-ho amb l’historial de versions. Si cal garantia plena, s’ha de votar amb urna.', 'No es un secreto absoluto: quien administra la hoja de cálculo podría intentar deducirlo con el historial de versiones. Si hace falta garantía plena, hay que votar con urna.')]],
        [t('Qui les veu', 'Quién los ve'), [t('Les persones de la Junta Directiva de l’AFA, que poden vore les dades de les famílies per a gestionar l’associació.', 'Las personas de la Junta Directiva del AFA, que pueden ver los datos de las familias para gestionar la asociación.'), t('Google, que allotja el full de càlcul i envia els correus. PayPal, si pagues amb PayPal.', 'Google, que aloja la hoja de cálculo y envía los correos. PayPal, si pagas con PayPal.'), t('GitHub, que allotja la web de l’app i registra l’adreça IP de qui entra.', 'GitHub, que aloja la web de la app y registra la dirección IP de quien entra.'), t('WhatsApp només s’obri si toques un botó de WhatsApp. L’app no li envia dades teues.', 'WhatsApp solo se abre si tocas un botón de WhatsApp. La app no le envía datos tuyos.')]],
        [t('Quant de temps', 'Cuánto tiempo'), [t('Mentre sigues persona associada. Si et dones de baixa, es conserven fins que demanes esborrar-los o elimines el compte. Els rebuts, el temps que obliga la llei.', 'Mientras seas persona asociada. Si te das de baja, se conservan hasta que pidas borrarlos o elimines la cuenta. Los recibos, el tiempo que obliga la ley.'),
          t('Les peticions per a unir-se a una família que no es resolen s’esborren als 90 dies.', 'Las peticiones para unirse a una familia que no se resuelven se borran a los 90 días.'), t('Proposta pendent d’aprovar per la Junta: si no renoves, la teua fitxa s’esborra en acabar el curs següent.', 'Propuesta pendiente de aprobar por la Junta: si no renuevas, tu ficha se borra al acabar el curso siguiente.'),
          t('Si elimines el compte, les dades s’esborren al moment i els rebuts queden sense el teu nom.', 'Si eliminas la cuenta, los datos se borran en el momento y los recibos quedan sin tu nombre.'), t('Les còpies de seguretat poden conservar-les uns 60 dies més. L’historial de versions de Google pot guardar-les més temps.', 'Las copias de seguridad pueden conservarlos unos 60 días más. El historial de versiones de Google puede guardarlos más tiempo.')]],
        [t('Els teus drets', 'Tus derechos'), [t('Accés, rectificació, supressió, limitació, oposició i portabilitat. En «El meu compte» pots descarregar, corregir i eliminar les teues dades. Per a la resta, escriu a l’AFA.', 'Acceso, rectificación, supresión, limitación, oposición y portabilidad. En «Mi cuenta» puedes descargar, corregir y eliminar tus datos. Para lo demás, escribe al AFA.'), t('Pots reclamar davant de l’Agència Espanyola de Protecció de Dades.', 'Puedes reclamar ante la Agencia Española de Protección de Datos.')]],
        [t('En este dispositiu', 'En este dispositivo'), [t('Es guarda l’idioma, la sessió, els avisos llegits i una còpia de la informació i del teu carnet, per a obrir més ràpid. La còpia de les teues dades s’esborra en eixir. Sense galetes ni anuncis.', 'Se guarda el idioma, la sesión, los avisos leídos y una copia de la información y de tu carnet, para abrir más rápido. La copia de tus datos se borra al salir. Sin cookies ni anuncios.')]]
      ]
      bloques.forEach(function (b) { c.appendChild(ui.tarjeta(b[0], b[1].length > 1 ? h('ul', { class: 'puntos' }, b[1].map(function (x) { return h('li', {}, x) })) : h('p', {}, b[1]))) })
  }

  /* ================= MÁS ================= */
  AFA.pantalla('mas', {
    zona: 'familia', titulo: { va: 'Més', es: 'Más' }, icono: 'mas', menu: true, orden: 98,
    render: function (c) {
      function grupo(titulo, zona) {
        var ps = AFA.menu(zona).filter(function (p) { return p.id !== 'mas' && p.id !== 'inicio' })
        if (!ps.length) return
        c.appendChild(h('section', { class: 'tarjeta' }, titulo ? h('h2', { class: 'tarjeta-titulo' }, titulo) : null, h('div', { class: 'filas' }, ps.map(function (p) { return filaEnlace(p.icono, AFA.tituloDe(p), null, '#/' + p.id) }))))
      }
      c.appendChild(h('div', { class: 'tarjeta' }, filaEnlace(AFA.sesion ? 'cuenta' : 'entrar', AFA.sesion ? nombreFamilia() || AFA.sesion.email : t('Entrar amb el meu correu', 'Entrar con mi correo'), AFA.sesion ? t('El meu compte', 'Mi cuenta') : t('Carnet, quota, assemblees i inscripcions', 'Carnet, cuota, asambleas e inscripciones'), AFA.sesion ? '#/cuenta' : '#/acceso')))
      if (AFA.esJunta()) grupo('Junta', 'junta')
      grupo(AFA.esJunta() ? t('Famílies', 'Familias') : null, 'familia')
    }
  })
})()
