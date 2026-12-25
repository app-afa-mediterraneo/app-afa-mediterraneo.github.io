/* Participación (CONTRATO.md, Ampliaciones 5 y 6).
   Familia: turnos de voluntariado, inscripción a eventos y cuentas claras.
   Junta: tareas pendientes, turnos, asistentes, movimientos, recordatorio de cuota e importación de socios.
   Los datos se pintan siempre como texto. El servidor decide plazas, importes y permisos. */
(function () {
  'use strict'
  const AFA = window.AFA
  if (!AFA || !AFA.pantalla) return
  const { h, ui } = AFA
  const t = (va, es) => AFA.t(va, es)

  /* ---------- Utilidades ---------- */
  const si = (v) => v === true || /^s[ií]$/i.test(String(v == null ? '' : v).trim())
  const vacio = (v) => v == null || String(v).trim() === ''
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0
    let s = String(v == null ? '' : v).replace(/[^\d,.-]/g, '')
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
    else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
    return Number(s) || 0
  }
  // Las listas pueden venir solas o dentro de un objeto.
  function filas(r, ...claves) {
    if (Array.isArray(r)) return r
    for (const k of claves) if (r && Array.isArray(r[k])) return r[k]
    return []
  }
  const porFecha = (a, b) => String(a.fecha || '9999').localeCompare(String(b.fecha || '9999')) || String(a.hora || '').localeCompare(String(b.hora || ''))
  const futuro = (x) => !x.fecha || String(x.fecha).slice(0, 10) >= AFA.hoy()
  const acciones = (...hijos) => h('div', { class: 'acciones' }, hijos)
  const nota = (texto) => h('p', { class: 'ayuda' }, texto)
  const cuando = (x) => [x.fecha ? ui.fecha(x.fecha, 'larga') : t('Sense data fixa', 'Sin fecha fija'), x.hora, x.lugar].filter(Boolean).join(' · ')

  const cargo = () => String((AFA.sesion && AFA.sesion.cargo) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase()
  const puede = (...cargos) => Boolean(AFA.sesion && AFA.sesion.todo) || cargos.includes(cargo())
  // Solo oculta la pantalla: el permiso real lo comprueba el servidor.
  function sinPermiso(caja, cargos, texto) {
    if (puede(...cargos)) return false
    caja.append(ui.aviso(texto, 'alerta'))
    return true
  }
  function pantallaJunta(id, cargos, def) {
    Object.defineProperty(def, 'menu', { get: () => AFA.esJunta() && (!cargos || puede(...cargos)) })
    def.zona = 'junta'
    AFA.pantalla(id, def)
  }

  async function hacer(accion, datos, mensaje) {
    const r = await AFA.api(accion, datos)
    if (mensaje) ui.aviso(mensaje, 'ok')
    AFA.repintar()
    return r
  }
  async function borrarFila(tabla, id, nombre) {
    const ok = await ui.confirmar(t('Esborrar', 'Borrar'), t('S’esborrarà «', 'Se borrará «') + nombre + t('». No es pot desfer.', '». No se puede deshacer.'), t('Esborrar', 'Borrar'), 'coral')
    if (ok) await hacer('junta.borrar', { tabla, id }, t('Esborrat', 'Borrado'))
  }
  function editar(titulo, campos, tabla, fila, preparar) {
    const d = ui.dialogo(titulo, ui.formulario(campos, t('Guardar', 'Guardar'), async (v) => {
      const nueva = Object.assign({}, fila, preparar ? preparar(v) : v)
      await AFA.api('junta.guardar', { tabla, fila: nueva })
      d.close()
      ui.aviso(t('Guardat', 'Guardado'), 'ok')
      AFA.repintar()
    }))
  }
  const SI_NO = () => [['SI', t('Sí', 'Sí')], ['NO', 'No']]

  /* ini:csv */
  function celdaCsv(v) {
    let s = String(v == null ? '' : v)
    if (typeof v !== 'number' && /^(\s*[=+\-@\uff1d\uff0b\uff0d\uff20]|[\t\r\n])/.test(s)) s = "'" + s // evita fórmulas al abrirlo
    return '"' + s.replace(/"/g, '""') + '"'
  }
  /* fin:csv */
  function descargarCsv(nombre, cabecera, datos) {
    ui.descargar(nombre, '\ufeff' + [cabecera].concat(datos).map((f) => f.map(celdaCsv).join(';')).join('\r\n'), 'text/csv;charset=utf-8')
  }

  /* ---------- Calendario (.ics) ---------- */
  function ics(x, titulo, texto, prefijo) {
    const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
    const dos = (n) => ('0' + n).slice(-2)
    const dia = (d) => '' + d.getFullYear() + dos(d.getMonth() + 1) + dos(d.getDate())
    const inicio = AFA.aFecha(x.fecha)
    const hm = /(\d{1,2})\s*[:.h]\s*(\d{2})?/.exec(String(x.hora || ''))
    const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AFA CEIP Mediterraneo//App//ES', 'BEGIN:VEVENT',
      'UID:' + prefijo + '-' + String(x.id).replace(/[^\w-]/g, '') + '@afa-mediterraneo',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')]
    if (hm && +hm[1] < 24) {
      const hora = (d) => dia(d) + 'T' + dos(d.getHours()) + dos(d.getMinutes()) + '00'
      inicio.setHours(+hm[1], +(hm[2] || 0), 0)
      lineas.push('DTSTART:' + hora(inicio))
      inicio.setHours(inicio.getHours() + 1)
      lineas.push('DTEND:' + hora(inicio))
    } else {
      lineas.push('DTSTART;VALUE=DATE:' + dia(inicio))
      inicio.setDate(inicio.getDate() + 1)
      lineas.push('DTEND;VALUE=DATE:' + dia(inicio))
    }
    lineas.push('SUMMARY:' + esc(titulo))
    if (x.lugar) lineas.push('LOCATION:' + esc(x.lugar))
    if (texto) lineas.push('DESCRIPTION:' + esc(texto))
    lineas.push('END:VEVENT', 'END:VCALENDAR')
    // El formato limita cada línea a 75 bytes.
    const octetos = new TextEncoder()
    return lineas.map((l) => {
      let salida = ''
      let largo = 0
      for (const c of l) {
        const n = octetos.encode(c).length
        if (largo + n > 73) { salida += '\r\n '; largo = 1 }
        salida += c
        largo += n
      }
      return salida
    }).join('\r\n') + '\r\n'
  }
  function botonCalendario(x, titulo, texto, prefijo) {
    if (!AFA.aFecha(x.fecha)) return null
    return ui.boton(t('Afegir al calendari', 'Añadir al calendario'), () => ui.descargar('afa-' + prefijo + '-' + String(x.fecha).slice(0, 10) + '.ics', ics(x, titulo, texto, prefijo), 'text/calendar;charset=utf-8'), 'secundario', 'agenda')
  }

  /* ---------- Plazas y participación propia ---------- */
  const enEspera = (p) => /^(EN_)?ESPERA$/i.test((p && p.estado) || '')
  const activa = (p) => !!p && !/^(BAJA|ANULAD|CANCELAD|RECHAZAD)/i.test(p.estado || '')
  // Plazas libres; null si no hay límite o el servidor no da la ocupación.
  function libres(x) {
    for (const k of ['libres', 'plazasLibres', 'plazas_libres']) if (!vacio(x[k])) return Math.max(0, num(x[k]))
    if (vacio(x.plazas) || num(x.plazas) <= 0) return null
    for (const k of ['ocupadas', 'apuntados', 'asistentes', 'inscritos']) {
      if (Array.isArray(x[k])) return Math.max(0, num(x.plazas) - x[k].filter((p) => activa(p) && !enEspera(p)).reduce((s, p) => s + (num(p.personas) || 1), 0))
      if (!vacio(x[k])) return Math.max(0, num(x.plazas) - num(x[k]))
    }
    return null
  }
  function mia(x, lista, clave) {
    const propia = [x.miApuntado, x.miAsistencia, x.miInscripcion, x.mio, x.mia].find((p) => p && typeof p === 'object')
    if (activa(propia)) return propia
    return (lista || []).find((p) => p[clave] === x.id && activa(p)) || null
  }
  function insigniaPlazas(n) {
    if (n == null) return null
    if (n === 0) return ui.insignia(t('Complet', 'Completo'), 'coral')
    return ui.insignia(n === 1 ? t('Queda 1 plaça', 'Queda 1 plaza') : t('Queden ', 'Quedan ') + n + t(' places', ' plazas'), 'verde')
  }
  function insigniaMia(p) {
    if (!p) return null
    return enEspera(p) ? ui.insignia(t('En llista d’espera', 'En lista de espera'), 'arena') : ui.insignia(t('Apuntats', 'Apuntados'), 'verde')
  }
  const textoAlta = (r) => enEspera(r)
    ? t('No queda lloc: esteu en llista d’espera.', 'No queda sitio: estáis en lista de espera.')
    : t('Apuntats. Gràcies!', 'Apuntados. ¡Gracias!')
  async function darBaja(accion, id, extra) {
    const ok = await ui.confirmar(t('Donar-se de baixa', 'Darse de baja'), t('El vostre lloc quedarà lliure per a una altra família.', 'Vuestro sitio quedará libre para otra familia.') + (extra ? ' ' + extra : ''), t('Donar-se de baixa', 'Darse de baja'), 'coral')
    if (ok) await hacer(accion, { id }, t('Baixa feta', 'Baja hecha'))
  }
  const enlaceApp = (id) => (AFA.enlaceApp ? AFA.enlaceApp('#/' + id) : '') || (location.origin + location.pathname + '#/' + id)

  /* ---------- Familia: voluntariado ---------- */
  AFA.pantalla('voluntariado', {
    zona: 'familia', titulo: { va: 'Voluntariat', es: 'Voluntariado' }, icono: 'familia', menu: true, orden: 45,
    async render(caja) {
      if (!AFA.sesion) return void caja.append(AFA.pideAcceso(t('Entra per a veure els torns i apuntar-te.', 'Entra para ver los turnos y apuntarte.')))
      const r = await AFA.api('turno.listar')
      const propios = filas(r && r.mios, 'mios')
      const turnos = filas(r, 'turnos').filter(futuro).sort(porFecha)
      caja.append(nota(t('Un ratet de cada família fa possible la resta. Tria el torn que et vaja bé.', 'Un rato de cada familia hace posible lo demás. Elige el turno que te venga bien.')))
      caja.append(ui.lista(turnos, (x) => {
        const yo = mia(x, propios, 'turnoId')
        const n = libres(x)
        const titulo = AFA.tr(x, 'titulo')
        const abierto = vacio(x.abierta) || si(x.abierta)
        return ui.tarjeta(titulo, h('p', {}, cuando(x)),
          h('p', {}, insigniaMia(yo), ' ', abierto ? insigniaPlazas(n) : ui.insignia(t('Tancat', 'Cerrado'), 'gris')),
          acciones(
            yo ? ui.boton(t('Donar-me de baixa', 'Darme de baja'), () => darBaja('turno.baja', yo.id), 'secundario')
              : abierto ? ui.boton(n === 0 ? t('Entrar en llista d’espera', 'Entrar en lista de espera') : t('M’apunte', 'Me apunto'), async () => {
                const a = await AFA.api('turno.apuntar', { turnoId: x.id })
                ui.aviso(textoAlta(a), enEspera(a) ? 'info' : 'ok')
                AFA.repintar()
              }, n === 0 ? 'secundario' : 'verde') : null,
            botonCalendario(x, titulo, 'AFA CEIP Mediterráneo', 'turno'),
            abierto && n !== 0 ? ui.boton('Compartir', () => {
              ui.compartir(titulo, t('Busquem voluntariat: ', 'Buscamos voluntariado: ') + titulo + '\n' + cuando(x) + (n == null ? '' : '\n' + (n === 1 ? t('Falta 1 persona.', 'Falta 1 persona.') : t('Falten ', 'Faltan ') + n + t(' persones.', ' personas.'))) + '\n\n' + enlaceApp('voluntariado'))
            }, 'secundario', 'compartir') : null))
      }, t('Ara no hi ha torns oberts.', 'Ahora no hay turnos abiertos.')))
    }
  })

  /* ---------- Familia: eventos con inscripción ---------- */
  const tieneNoSocio = (e) => !vacio(e.precio_no_socio) && num(e.precio_no_socio) !== num(e.precio)
  const miPrecio = (e) => AFA.esSocia() || vacio(e.precio_no_socio) ? num(e.precio) : num(e.precio_no_socio)
  function textoPrecio(e) {
    if (!num(e.precio) && !num(e.precio_no_socio)) return t('Gratuït', 'Gratuito')
    const uno = (n) => (n ? ui.euros(n) : t('gratis', 'gratis'))
    return tieneNoSocio(e)
      ? t('Sòcies: ', 'Socias: ') + uno(num(e.precio)) + ' · ' + t('No sòcies: ', 'No socias: ') + uno(num(e.precio_no_socio)) + t(' per persona', ' por persona')
      : ui.euros(num(e.precio)) + t(' per persona', ' por persona')
  }

  // Solo direcciones de PayPal validadas por app.js. Sin esos helpers, o si fallan, no hay enlace.
  function urlPaypalSegura(url) {
    try {
      let u = null
      if (typeof AFA.urlPaypal === 'function') u = AFA.urlPaypal(url)
      else if (typeof AFA.esPaypal === 'function' && AFA.esPaypal(url) === true) u = url
      return typeof u === 'string' && u ? AFA.enlaceSeguro(u) : null
    } catch (e) { return null }
  }

  async function dialogoPago(pago, config) {
    const cuerpo = h('div', { class: 'pila' })
    const dlg = ui.dialogo(t('Pagar la inscripció', 'Pagar la inscripción'), cuerpo, () => AFA.repintar())
    const dato = (etiqueta, valor) => valor ? h('p', {}, h('strong', {}, etiqueta + ': '), valor, ' ', ui.boton('Copiar', () => ui.copiar(String(valor)), 'secundario', 'copiar')) : null
    cuerpo.append(h('p', {}, h('strong', {}, ui.euros(num(pago.importe)))), h('div', {}, dato(t('Concepte', 'Concepto'), pago.referencia || pago.concepto)))
    if (pago.metodo === 'PAYPAL') {
      if (config.paypal_automatico === true || si(config.paypal_automatico)) {
        cuerpo.append(acciones(
          ui.boton(t('Pagar amb PayPal', 'Pagar con PayPal'), async () => {
            const r = await AFA.api('pago.paypal.crear', { pagoId: pago.id })
            if (AFA.demo) return void ui.aviso(t('DEMO: ací s’obriria PayPal. No es paga res. Toca «Comprovar el pagament».', 'DEMO: aquí se abriría PayPal. No se paga nada. Toca «Comprobar el pago».'), 'info')
            const url = urlPaypalSegura(r && r.url)
            if (!url) throw new Error(t('No s’ha rebut un enllaç vàlid de PayPal. Torna-ho a provar.', 'No se ha recibido un enlace válido de PayPal. Inténtalo otra vez.'))
            location.assign(url)
          }, 'paypal'),
          ui.boton(t('Comprovar el pagament', 'Comprobar el pago'), async () => {
            const p = await AFA.api('pago.paypal.comprobar', { pagoId: pago.id })
            ui.aviso(p.estado === 'CONFIRMADO' ? t('Pagament confirmat', 'Pago confirmado') : t('PayPal encara no l’ha confirmat', 'PayPal aún no lo ha confirmado'), p.estado === 'CONFIRMADO' ? 'ok' : 'info')
            if (p.estado === 'CONFIRMADO') dlg.close()
          }, 'secundario')))
      } else {
        const url = urlPaypalSegura(pago.tipo === 'CUOTA' && Number(pago.importe) === 20 ? config.paypal_boton_cuota : config.paypal_cuenta)
        if (url) cuerpo.append(ui.enlace(t('Obrir PayPal', 'Abrir PayPal'), url, 'paypal'), ui.qr(url, 170))
        else cuerpo.append(ui.aviso(t('PayPal no està configurat. Escriu a l’AFA.', 'PayPal no está configurado. Escribe al AFA.'), 'alerta'))
      }
    } else {
      const banco = await AFA.api('pago.datos')
      if (!banco.iban) cuerpo.append(ui.aviso(t('L’AFA encara no ha posat el compte. Escriu-nos o paga amb PayPal.', 'El AFA todavía no ha puesto la cuenta. Escríbenos o paga con PayPal.'), 'alerta'))
      else cuerpo.append(h('div', {}, dato(t('Titular', 'Titular'), banco.titular), dato('IBAN', banco.iban)))
    }
    cuerpo.append(nota(t('Posa el concepte tal com apareix. El pagament queda pendent fins que Tresoreria el confirme.', 'Pon el concepto tal como aparece. El pago queda pendiente hasta que Tesorería lo confirme.')))
  }

  AFA.pantalla('inscripciones-eventos', {
    zona: 'familia', titulo: { va: 'Apuntar-se a esdeveniments', es: 'Apuntarse a eventos' }, icono: 'agenda', menu: true, orden: 35,
    async render(caja, params) {
      const [info, mio] = await Promise.all([AFA.api('info.publica'), AFA.sesion ? AFA.api('familia.mia') : null])
      const config = info.config || {}
      const propios = filas(mio, 'asistentes', 'asistencias', 'eventos')
      const pagos = filas(mio && mio.pagos)
      // Quien vuelve de PayPal ve el pago confirmado sin tocar nada.
      if (pagos.some((p) => p.tipo === 'EVENTO' && p.metodo === 'PAYPAL' && p.estado === 'PENDIENTE')) {
        AFA.comprobarPaypal('EVENTO').then((x) => { if (x.length && caja.isConnected && !document.querySelector('dialog[open]')) { ui.aviso(t('Pagament confirmat', 'Pago confirmado'), 'ok'); AFA.repintar() } }).catch(() => {})
      }
      let eventos = filas(info.eventos).filter((e) => si(e.inscripcion) && futuro(e)).sort(porFecha)
      if (params && params.id) eventos = eventos.filter((e) => e.id === params.id).concat(eventos.filter((e) => e.id !== params.id))

      caja.append(ui.lista(eventos, (e) => {
        const yo = mia(e, propios, 'eventoId')
        const n = libres(e)
        const titulo = AFA.tr(e, 'titulo')
        const personas = yo ? num(yo.personas) || 1 : 1
        const importe = yo ? (vacio(yo.importe) ? miPrecio(e) * personas : num(yo.importe)) : 0
        const pago = yo && pagos.find((p) => p.tipo === 'EVENTO' && (p.refId === yo.id || p.refId === e.id) && ['RECHAZADO', 'ANULADO'].indexOf(p.estado) < 0)
        const pagar = async (metodo) => {
          const p = await AFA.api('pago.notificar', { tipo: 'EVENTO', refId: yo.id, importe, metodo })
          await dialogoPago(p, config)
        }
        function apuntar() {
          const total = h('p', { 'aria-live': 'polite' })
          const tope = vacio(e.plazas) || !num(e.plazas) ? 10 : Math.min(10, num(e.plazas)) // el servidor admite 10 por familia
          const campo = ui.campo({ etiqueta: t('Quantes persones vindreu?', '¿Cuántas personas vendréis?'), nombre: 'personas', tipo: 'number', valor: 1, min: 1, max: tope, ayuda: t('Com a màxim, ', 'Como máximo, ') + tope + t(' per família.', ' por familia.'), paso: 1, requerido: true })
          const calcular = () => {
            const k = num(campo.input.value) || 0
            total.textContent = (n != null && k > n ? t('No hi ha prou places: entrareu en llista d’espera. ', 'No hay plazas suficientes: entraréis en lista de espera. ') : '') +
              (miPrecio(e) ? 'Total: ' + ui.euros(miPrecio(e) * k) : t('Gratuït', 'Gratuito'))
          }
          campo.input.addEventListener('input', calcular)
          calcular()
          const d = ui.dialogo(titulo, ui.formulario([campo, total], t('Confirmar', 'Confirmar'), async (v) => {
            const a = await AFA.api('evento.inscribir', { eventoId: e.id, personas: v.personas })
            d.close()
            ui.aviso(textoAlta(a), enEspera(a) ? 'info' : 'ok')
            AFA.repintar()
          }))
        }
        return ui.tarjeta(titulo, h('p', {}, cuando(e)), AFA.tr(e, 'texto') ? h('p', { style: { whiteSpace: 'pre-line' } }, AFA.tr(e, 'texto')) : null,
          h('p', {}, textoPrecio(e)),
          h('p', {}, insigniaMia(yo), ' ', yo ? personas + ' ' + (personas === 1 ? 'persona' : t('persones', 'personas')) + ' ' : null, insigniaPlazas(n)),
          yo && enEspera(yo) ? nota(t('Si queda lloc, entrareu automàticament. No pagueu encara.', 'Si queda sitio, entraréis automáticamente. No paguéis todavía.')) : null,
          pago ? h('p', {}, ui.insignia(pago.estado === 'CONFIRMADO' ? t('Pagat', 'Pagado') : t('Pagament pendent de confirmar', 'Pago pendiente de confirmar'), pago.estado === 'CONFIRMADO' ? 'verde' : 'arena')) : null,
          acciones(
            !AFA.sesion ? h('a', { class: 'btn btn-primario', href: '#/acceso', onclick: () => { AFA.volverA = location.hash } }, t('Entrar per a apuntar-se', 'Entrar para apuntarse')) : null,
            AFA.sesion && !yo ? ui.boton(n === 0 ? t('Entrar en llista d’espera', 'Entrar en lista de espera') : t('Apuntar-nos', 'Apuntarnos'), apuntar, n === 0 ? 'secundario' : 'verde') : null,
            yo && !enEspera(yo) && importe > 0 && !pago ? [
              ui.boton(t('Pagar per transferència', 'Pagar por transferencia'), () => pagar('TRANSFERENCIA'), 'primario'),
              ui.boton(t('Pagar amb PayPal', 'Pagar con PayPal'), () => pagar('PAYPAL'), 'paypal')] : null,
            pago && pago.estado === 'PENDIENTE' ? ui.boton(t('Veure com pagar', 'Ver cómo pagar'), () => dialogoPago(pago, config), 'secundario') : null,
            yo ? ui.boton(t('Donar-nos de baixa', 'Darnos de baja'), () => darBaja('evento.baja', yo.id, pago && pago.estado === 'CONFIRMADO'
              ? t('Si vos torneu a apuntar amb les mateixes persones o menys, no es cobra una altra vegada. Per a ser més, escriviu abans a l’AFA; els diners no es tornen sols.', 'Si volvéis a apuntaros con las mismas personas o menos, no se cobra otra vez. Para ser más, escribid antes al AFA; el dinero no se devuelve solo.') : ''), 'secundario') : null,
            botonCalendario(e, titulo, AFA.tr(e, 'texto'), 'evento')))
      }, t('Ara no hi ha esdeveniments amb inscripció.', 'Ahora no hay eventos con inscripción.')))
    }
  })

  /* ---------- Cuentas claras ---------- */
  function sumar(movs) {
    const r = { ingresos: 0, gastos: 0, partidas: new Map() }
    movs.forEach((m) => {
      const c = Math.round(num(m.importe) * 100)
      const gasto = /^GASTO$/i.test(m.tipo || '')
      const nombre = String(m.partida || '').trim() || t('Altres', 'Otros')
      const p = r.partidas.get(nombre) || { nombre, ingresos: 0, gastos: 0 }
      p[gasto ? 'gastos' : 'ingresos'] += c
      r[gasto ? 'gastos' : 'ingresos'] += c
      r.partidas.set(nombre, p)
    })
    const euros = (p) => ({ nombre: p.nombre, ingresos: p.ingresos / 100, gastos: p.gastos / 100 })
    return { ingresos: r.ingresos / 100, gastos: r.gastos / 100, saldo: (r.ingresos - r.gastos) / 100, partidas: [...r.partidas.values()].map(euros) }
  }
  function tabla(cabeceras, datos) {
    return h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tabla' },
      h('thead', {}, h('tr', {}, cabeceras.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', {}, datos.map((f) => h('tr', {}, f.map((c) => h('td', {}, c)))))))
  }
  function tarjetaTotales(s) {
    const cifra = (etiqueta, n) => h('div', {}, h('small', {}, etiqueta), h('p', {}, h('strong', {}, ui.euros(n))))
    return ui.tarjeta(t('Resum', 'Resumen'), h('div', { class: 'rejilla' }, cifra(t('Ingressos', 'Ingresos'), s.ingresos), cifra(t('Despeses', 'Gastos'), s.gastos), cifra(t('Diferència', 'Diferencia'), s.saldo)))
  }

  AFA.pantalla('cuentas-claras', {
    zona: 'familia', titulo: { va: 'Comptes clars', es: 'Cuentas claras' }, icono: 'encuestas', menu: true, orden: 70,
    async render(caja) {
      if (!AFA.sesion) return void caja.append(AFA.pideAcceso(t('Entra per a veure els comptes de l’AFA.', 'Entra para ver las cuentas del AFA.')))
      if (!AFA.esSocia() && !AFA.esJunta()) return void caja.append(ui.aviso(t('Els comptes són per a les famílies sòcies.', 'Las cuentas son para las familias socias.'), 'info'))
      const r = (await AFA.api('cuentas.resumen')) || {}
      const movs = filas(r, 'movimientos').slice().sort((a, b) => porFecha(b, a))
      let s = sumar(movs)
      if (!movs.length && !Array.isArray(r)) {
        const crudas = r.partidas || r.porPartida || []
        const partidas = (Array.isArray(crudas) ? crudas : Object.keys(crudas).map((k) => Object.assign({ partida: k }, crudas[k])))
          .map((p) => ({ nombre: p.partida || p.nombre, ingresos: num(p.ingresos), gastos: num(p.gastos) }))
        s = { ingresos: num(r.ingresos), gastos: num(r.gastos), saldo: vacio(r.saldo) ? num(r.ingresos) - num(r.gastos) : num(r.saldo), partidas }
      }
      if (!movs.length && !s.ingresos && !s.gastos) return void caja.append(ui.vacio(t('Tresoreria encara no ha publicat moviments.', 'Tesorería aún no ha publicado movimientos.')))
      caja.append(nota(t('Comptes del curs des de l’1 d’agost, sense la campanya de climatització. De la loteria només compta el benefici. El detall es presenta en l’assemblea.', 'Cuentas del curso desde el 1 de agosto, sin la campaña de climatización. De la lotería solo cuenta el beneficio. El detalle se presenta en la asamblea.')), tarjetaTotales(s))
      if (s.partidas.length) caja.append(ui.tarjeta(t('Per partides', 'Por partidas'), tabla([t('Partida', 'Partida'), t('Ingressos', 'Ingresos'), t('Despeses', 'Gastos')], s.partidas.sort((a, b) => b.ingresos + b.gastos - a.ingresos - a.gastos).map((p) => [p.nombre, ui.euros(p.ingresos), ui.euros(p.gastos)]))))
      if (movs.length) caja.append(ui.tarjeta(t('Moviments', 'Movimientos'), tabla([t('Data', 'Fecha'), t('Concepte', 'Concepto'), t('Import', 'Importe')], movs.map((m) => [ui.fecha(m.fecha), m.concepto, (/^GASTO$/i.test(m.tipo || '') ? '−' : '+') + ui.euros(num(m.importe))]))))
    }
  })

  /* ---------- Junta: listas de personas ---------- */
  async function verPersonas(accion, datos, x, conPersonas) {
    const lista = filas(await AFA.api(accion, datos), 'apuntados', 'asistentes', 'filas').filter(activa)
    const sinNombre = lista.some((p) => !(p.nombre || p.familiaNombre || p.familia))
    const familias = sinNombre ? filas(await AFA.api('junta.listar', { tabla: 'familias' }).catch(() => [])) : []
    const datosDe = (p) => {
      const f = p.familia && typeof p.familia === 'object' ? p.familia : familias.find((y) => y.id === p.familiaId) || {}
      return { nombre: p.nombre || p.familiaNombre || (typeof p.familia === 'string' ? p.familia : '') || f.nombre || p.ref || p.familiaId, contacto: p.telefono || f.telefono || p.email || f.email || '' }
    }
    // Un Vocal recibe solo los nombres: sin columna de contacto.
    const contacto = lista.some((p) => datosDe(p).contacto)
    const titulo = AFA.tr(x, 'titulo')
    const total = (espera) => lista.filter((p) => enEspera(p) === espera).reduce((s, p) => s + (conPersonas ? num(p.personas) || 1 : 1), 0)
    const filasTabla = lista.slice().sort((a, b) => enEspera(a) - enEspera(b)).map((p) => {
      const d = datosDe(p)
      return [d.nombre].concat(contacto ? [d.contacto] : [], conPersonas ? [num(p.personas) || 1] : [], enEspera(p) ? t('Espera', 'Espera') : t('Amb plaça', 'Con plaza'))
    })
    const cab = [t('Família', 'Familia')].concat(contacto ? [t('Contacte', 'Contacto')] : [], conPersonas ? [t('Persones', 'Personas')] : [], t('Estat', 'Estado'))
    ui.dialogo(titulo, lista.length ? [
      h('p', {}, h('strong', {}, total(false)), t(' amb plaça · ', ' con plaza · '), total(true), t(' en espera', ' en espera')),
      tabla(cab, filasTabla),
      nota(t('Conté dades personals: usa-ho només per a esta activitat i esborra-ho després.', 'Contiene datos personales: úsalo solo para esta actividad y bórralo después.')),
      acciones(ui.boton(t('Descarregar CSV', 'Descargar CSV'), () => descargarCsv('afa-lista-' + (String(x.fecha || '').slice(0, 10) || 'sin-fecha') + '.csv', cab, filasTabla), 'secundario', 'descargar'))
    ] : ui.vacio(t('Encara no s’ha apuntat ningú.', 'Todavía no se ha apuntado nadie.')))
  }

  /* ---------- Junta: turnos ---------- */
  function formTurno(x, titulo) {
    editar(titulo, [
      { etiqueta: 'Título (castellano)', nombre: 'titulo_es', valor: x.titulo_es, requerido: true },
      { etiqueta: t('Títol (valencià, opcional)', 'Título (valenciano, opcional)'), nombre: 'titulo_va', valor: x.titulo_va },
      { etiqueta: t('Data', 'Fecha'), nombre: 'fecha', tipo: 'date', valor: String(x.fecha || '').slice(0, 10), ayuda: t('Buida si es pot fer des de casa.', 'Vacía si se puede hacer desde casa.') },
      { etiqueta: 'Hora', nombre: 'hora', tipo: 'time', valor: x.hora },
      { etiqueta: t('Lloc', 'Lugar'), nombre: 'lugar', valor: x.lugar },
      { etiqueta: t('Persones necessàries', 'Personas necesarias'), nombre: 'plazas', tipo: 'number', min: 1, paso: 1, valor: x.plazas, requerido: true },
      { etiqueta: t('Obert', 'Abierto'), nombre: 'abierta', opciones: SI_NO(), valor: vacio(x.abierta) || si(x.abierta) ? 'SI' : 'NO' }
    ], 'turnos', x)
  }
  AFA.pantalla('junta-turnos', {
    zona: 'junta', titulo: { va: 'Torns de voluntariat', es: 'Turnos de voluntariado' }, icono: 'familia', menu: true, orden: 60,
    async render(caja) {
      const turnos = filas(await AFA.api('junta.listar', { tabla: 'turnos' })).sort(porFecha)
      const orden = turnos.filter(futuro).concat(turnos.filter((x) => !futuro(x)).reverse())
      caja.append(acciones(ui.boton(t('Nou torn', 'Nuevo turno'), () => formTurno({}, t('Nou torn', 'Nuevo turno')), 'primario', 'anadir')),
        ui.lista(orden, (x) => ui.tarjeta(AFA.tr(x, 'titulo'), h('p', {}, cuando(x)),
          h('p', {}, !futuro(x) ? ui.insignia(t('Passat', 'Pasado'), 'gris') : si(x.abierta) ? ui.insignia(t('Obert', 'Abierto'), 'verde') : ui.insignia(t('Tancat', 'Cerrado'), 'gris'), ' ', x.plazas ? x.plazas + t(' places', ' plazas') : null),
          acciones(
            ui.boton(t('Veure apuntats', 'Ver apuntados'), () => verPersonas('junta.turno.apuntados', { turnoId: x.id }, x, false), 'primario'),
            si(x.abierta) && futuro(x) ? ui.boton('Compartir', () => {
              const titulo = AFA.tr(x, 'titulo')
              ui.compartir(titulo, t('Busquem voluntariat: ', 'Buscamos voluntariado: ') + titulo + '\n' + cuando(x) + '\n\n' + enlaceApp('voluntariado'))
            }, 'secundario', 'whatsapp') : null,
            ui.boton('Editar', () => formTurno(x, 'Editar'), 'secundario', 'editar'),
            ui.boton('Duplicar', () => {
              const { titulo_va, titulo_es, hora, lugar, plazas } = x
              formTurno({ titulo_va, titulo_es, hora, lugar, plazas }, 'Duplicar')
            }, 'secundario', 'copiar'),
            ui.boton(t('Esborrar', 'Borrar'), () => borrarFila('turnos', x.id, AFA.tr(x, 'titulo')), 'secundario', 'papelera'))),
        t('No hi ha torns. Crea el primer.', 'No hay turnos. Crea el primero.')))
    }
  })

  /* ---------- Junta: asistentes a eventos ---------- */
  function formInscripcion(e) {
    editar(AFA.tr(e, 'titulo'), [
      { etiqueta: t('Cal inscriure’s', 'Hay que inscribirse'), nombre: 'inscripcion', opciones: SI_NO(), valor: si(e.inscripcion) ? 'SI' : 'NO' },
      { etiqueta: t('Places', 'Plazas'), nombre: 'plazas', tipo: 'number', min: 0, paso: 1, valor: e.plazas, ayuda: t('Buit: sense límit.', 'Vacío: sin límite.') },
      { etiqueta: t('Preu per persona, sòcies (€)', 'Precio por persona, socias (€)'), nombre: 'precio', tipo: 'number', min: 0, paso: 0.01, valor: vacio(e.precio) ? '' : num(e.precio) },
      { etiqueta: t('Preu per persona, no sòcies (€)', 'Precio por persona, no socias (€)'), nombre: 'precio_no_socio', tipo: 'number', min: 0, paso: 0.01, valor: vacio(e.precio_no_socio) ? '' : num(e.precio_no_socio), ayuda: t('Buit: el mateix preu.', 'Vacío: el mismo precio.') }
    ], 'eventos', e)
  }
  AFA.pantalla('junta-asistentes', {
    zona: 'junta', titulo: { va: 'Inscripcions a esdeveniments', es: 'Inscripciones a eventos' }, icono: 'agenda', menu: true, orden: 61,
    async render(caja) {
      const todos = filas(await AFA.api('junta.listar', { tabla: 'eventos' })).sort(porFecha)
      const orden = todos.filter(futuro).concat(todos.filter((x) => !futuro(x) && si(x.inscripcion)).reverse())
      caja.append(ui.lista(orden, (e) => ui.tarjeta(AFA.tr(e, 'titulo'), h('p', {}, cuando(e)),
        si(e.inscripcion) ? h('p', {}, textoPrecio(e), num(e.plazas) ? ' · ' + e.plazas + t(' places', ' plazas') : null) : h('p', {}, ui.insignia(t('Sense inscripció', 'Sin inscripción'), 'gris')),
        acciones(
          si(e.inscripcion) ? ui.boton(t('Veure assistents', 'Ver asistentes'), () => verPersonas('junta.evento.asistentes', { eventoId: e.id }, e, true), 'primario') : null,
          ui.boton(t('Places i preu', 'Plazas y precio'), () => formInscripcion(e), 'secundario', 'editar'))),
      t('No hi ha esdeveniments. Crea’ls en Continguts.', 'No hay eventos. Créalos en Contenidos.')))
    }
  })

  /* ---------- Junta: movimientos ---------- */
  function formMovimiento(m) {
    editar(m.id ? 'Editar' : t('Nou moviment', 'Nuevo movimiento'), [
      { etiqueta: t('Tipus', 'Tipo'), nombre: 'tipo', opciones: [['INGRESO', t('Ingrés', 'Ingreso')], ['GASTO', t('Despesa', 'Gasto')]], valor: m.tipo || 'GASTO' },
      { etiqueta: t('Data', 'Fecha'), nombre: 'fecha', tipo: 'date', valor: String(m.fecha || AFA.hoy()).slice(0, 10), requerido: true },
      { etiqueta: t('Concepte', 'Concepto'), nombre: 'concepto', valor: m.concepto, requerido: true, ayuda: t('Sense noms de persones ni comptes bancaris.', 'Sin nombres de personas ni cuentas bancarias.') },
      { etiqueta: t('Import (€)', 'Importe (€)'), nombre: 'importe', tipo: 'number', min: 0.01, paso: 0.01, valor: vacio(m.importe) ? '' : num(m.importe), requerido: true },
      { etiqueta: 'Partida', nombre: 'partida', valor: m.partida, requerido: true, ejemplo: t('Festes, material, quotes…', 'Fiestas, material, cuotas…') },
      { etiqueta: t('Visible per a les sòcies', 'Visible para las socias'), nombre: 'publicado', opciones: SI_NO(), valor: si(m.publicado) ? 'SI' : 'NO' }
    ], 'movimientos', m)
  }
  pantallaJunta('junta-movimientos', ['PRESIDENCIA', 'TESORERIA'], {
    titulo: { va: 'Moviments i comptes', es: 'Movimientos y cuentas' }, icono: 'pagos', orden: 62,
    async render(caja) {
      if (sinPermiso(caja, ['PRESIDENCIA', 'TESORERIA'], t('Els moviments els porten Presidència i Tresoreria.', 'Los movimientos los llevan Presidencia y Tesorería.'))) return
      const movs = filas(await AFA.api('junta.listar', { tabla: 'movimientos' })).sort((a, b) => porFecha(b, a))
      caja.append(tarjetaTotales(sumar(movs)),
        nota(movs.filter((m) => si(m.publicado)).length + t(' de ', ' de ') + movs.length + t(' moviments són visibles per a les sòcies.', ' movimientos son visibles para las socias.')),
        acciones(ui.boton(t('Nou moviment', 'Nuevo movimiento'), () => formMovimiento({}), 'primario', 'anadir'),
          movs.length ? ui.boton(t('Descarregar CSV', 'Descargar CSV'), () => descargarCsv('afa-movimientos-' + AFA.hoy() + '.csv', ['Fecha', 'Tipo', 'Concepto', 'Partida', 'Importe', 'Publicado'], movs.map((m) => [m.fecha, m.tipo, m.concepto, m.partida, num(m.importe).toFixed(2).replace('.', ','), m.publicado])), 'secundario', 'descargar') : null),
        ui.lista(movs, (m) => ui.tarjeta(m.concepto, h('p', {}, ui.fecha(m.fecha), ' · ', m.partida, ' · ', h('strong', {}, (/^GASTO$/i.test(m.tipo || '') ? '−' : '+') + ui.euros(num(m.importe)))),
          h('p', {}, si(m.publicado) ? ui.insignia(t('Publicat', 'Publicado'), 'verde') : ui.insignia(t('Intern', 'Interno'), 'gris')),
          acciones(
            ui.boton(si(m.publicado) ? t('Ocultar', 'Ocultar') : t('Publicar', 'Publicar'), () => hacer('junta.guardar', { tabla: 'movimientos', fila: Object.assign({}, m, { publicado: si(m.publicado) ? 'NO' : 'SI' }) }, t('Guardat', 'Guardado')), 'secundario'),
            ui.boton('Editar', () => formMovimiento(m), 'secundario', 'editar'),
            ui.boton(t('Esborrar', 'Borrar'), () => borrarFila('movimientos', m.id, m.concepto), 'secundario', 'papelera'))),
        t('No hi ha moviments.', 'No hay movimientos.')))
    }
  })

  /* ---------- Junta: recordatorio de cuota ---------- */
  pantallaJunta('junta-recordatorio', ['PRESIDENCIA', 'TESORERIA'], {
    titulo: { va: 'Recordar la quota', es: 'Recordar la cuota' }, icono: 'correo', orden: 63,
    async render(caja) {
      if (sinPermiso(caja, ['PRESIDENCIA', 'TESORERIA'], t('El recordatori l’envien Presidència i Tresoreria.', 'El recordatorio lo envían Presidencia y Tesorería.'))) return
      const r = await AFA.api('junta.recordatorio.cuota', { enviarCorreo: false })
      const enlacePagos = enlaceApp('pagos')
      const baseApp = AFA.enlaceSeguro(AFA.urlApp)
      const asegurarEnlace = (txt) => {
        if (!txt || !enlacePagos || txt.includes('#/pagos')) return txt || ''
        if (baseApp && txt.includes('\n\n' + baseApp + '\n\n')) return txt.replace('\n\n' + baseApp + '\n\n', '\n\n' + enlacePagos + '\n\n')
        return txt + '\n\n' + enlacePagos
      }
      let textoActual = asegurarEnlace(r.texto)
      const tVa = r.texto_va ? asegurarEnlace(r.texto_va) : ''
      const tEs = r.texto_es ? asegurarEnlace(r.texto_es) : ''
      const vista = h('p', { style: { whiteSpace: 'pre-line' } }, textoActual)
      const url = AFA.enlaceSeguro(r.enlaceWhatsapp)
      const waInicial = url && /^(wa\.me|api\.whatsapp\.com)$/.test(new URL(url).hostname) && textoActual === r.texto ? url : AFA.enlaceWhatsapp(textoActual)
      const btnWa = ui.enlace('WhatsApp', waInicial, 'whatsapp', 'whatsapp')
      const botonesIdioma = []
      const selIdioma = tVa && tEs && tVa !== tEs ? h('div', { class: 'pestanas', role: 'group', 'aria-label': 'Idioma' }, [['ambos', 'VA + ES'], ['es', 'Castellano'], ['va', 'Valencià']].map((l, i) => {
        const b = h('button', { type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false', onclick: () => {
          botonesIdioma.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
          textoActual = l[0] === 'ambos' ? asegurarEnlace(r.texto) : l[0] === 'va' ? tVa : tEs
          vista.textContent = textoActual
          if (btnWa) btnWa.setAttribute('href', AFA.enlaceWhatsapp(textoActual))
        } }, l[1])
        botonesIdioma.push(b)
        return b
      })) : null
      const canal = AFA.enlaceSeguro(AFA.canalWhatsapp)
      const resultado = h('div', { 'aria-live': 'polite' })
      caja.append(
        ui.tarjeta(t('Missatge', 'Mensaje'), selIdioma, vista,
          nota(t('No nomena cap família: es pot posar en el grup.', 'No nombra a ninguna familia: se puede poner en el grupo.')),
          acciones(btnWa,
            AFA.botonCanal(() => textoActual, canal),
            ui.boton('Copiar', () => ui.copiar(textoActual), 'secundario', 'copiar'))),
        ui.tarjeta(t('Per correu', 'Por correo'), h('p', {}, t('S’envia a totes les famílies amb la quota pendent, també a les que no volen altres avisos: és gestió de la quota. Cada família rep el seu import.', 'Se envía a todas las familias con la cuota pendiente, también a las que no quieren otros avisos: es gestión de la cuota. Cada familia recibe su importe.')),
          acciones(ui.boton(t('Enviar per correu', 'Enviar por correo'), async (ev) => {
            const b = ev.currentTarget
            const ok = await ui.confirmar(t('Enviar el recordatori', 'Enviar el recordatorio'), t('S’enviarà un correu a cada família pendent. No es pot desfer.', 'Se enviará un correo a cada familia pendiente. No se puede deshacer.'), 'Enviar')
            if (!ok) return
            const e = await AFA.api('junta.recordatorio.cuota', { enviarCorreo: true })
            const cola = Array.isArray(e.pendientes) ? e.pendientes.length : num(e.pendientes)
            const enviados = Array.isArray(e.enviados) ? e.enviados.length : num(e.enviados)
            resultado.replaceChildren(ui.aviso(t('Enviats: ', 'Enviados: ') + enviados + (cola ? t('. En cua per als pròxims dies: ', '. En cola para los próximos días: ') + cola : '') + '.', 'ok'))
            b.hidden = true // evita un segundo envío por descuido
          }, 'primario', 'correo')), resultado))
    }
  })

  /* ---------- Junta: importar socios ---------- */
  const CORREO = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/
  function leerTabla(texto) {
    const primera = texto.split(/\r?\n/).find((l) => l.trim()) || ''
    const sep = ['\t', ';', ','].map((s) => [s, primera.split(s).length]).sort((a, b) => b[1] - a[1])[0][0]
    const salida = []
    let fila = []
    let celda = ''
    let comillas = false
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i]
      if (comillas) {
        if (c !== '"') celda += c
        else if (texto[i + 1] === '"') { celda += '"'; i++ } else comillas = false
      } else if (c === '"' && !celda.trim()) { comillas = true; celda = '' }
      else if (c === sep) { fila.push(celda); celda = '' }
      else if (c === '\n') { fila.push(celda); salida.push(fila); fila = []; celda = '' }
      else if (c !== '\r') celda += c
    }
    fila.push(celda)
    salida.push(fila)
    return salida.map((f) => f.map((c) => c.replace(/\s+/g, ' ').trim())).filter((f) => f.some(Boolean))
  }
  // Se queda solo con correo, nombre y teléfono: lo demás no sale del navegador.
  function leerSocios(texto) {
    const datos = leerTabla(texto.replace(/^\ufeff/, ''))
    const r = { validos: [], malos: 0, repetidos: 0 }
    if (!datos.length) return r
    const cab = datos[0].map((c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
    const conCabecera = !datos[0].some((c) => CORREO.test(c))
    const col = (re) => (conCabecera ? cab.findIndex((c) => re.test(c)) : -1)
    const cEmail = col(/mail|correo|correu/)
    const cNombre = col(/^(nom|nombre)/)
    const cApellidos = col(/^(apellido|cognom)/)
    const cTelefono = col(/tel|movil|mobil/)
    const vistos = new Set()
    datos.slice(conCabecera ? 1 : 0).forEach((f) => {
      const email = ((cEmail >= 0 ? f[cEmail] : f.find((c) => CORREO.test(c))) || '').toLowerCase()
      if (!CORREO.test(email)) { r.malos++; return }
      if (vistos.has(email)) { r.repetidos++; return }
      vistos.add(email)
      const nombre = conCabecera ? [f[cNombre], f[cApellidos]].filter(Boolean).join(' ') : f.find((c) => /\p{L}{2}/u.test(c) && !/[\d@]/.test(c)) || ''
      const tel = (conCabecera ? f[cTelefono] || '' : f.find((c) => /^(\+?34)?[6-9]\d{8}$/.test(c.replace(/[\s.-]/g, ''))) || '').replace(/[^\d+]/g, '')
      r.validos.push({ email, nombre, telefono: tel.length <= 15 ? tel : '' })
    })
    return r
  }
  // Si el fichero lleva «pagada» o «alumnos» (censo), conserva solo las 5 columnas admitidas y descarta el resto en el navegador.
  function leerCenso(texto) {
    const datos = leerTabla(texto.replace(/^\ufeff/, ''))
    if (!datos.length || datos[0].some((c) => CORREO.test(c))) return null
    const cab = datos[0].map((c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
    const col = (re) => cab.findIndex((c) => re.test(c))
    const cPagada = col(/^pagad/)
    const cAlumnos = col(/^alumn/)
    if (cPagada < 0 && cAlumnos < 0) return null
    const cEmail = col(/mail|correo|correu/)
    const cNombre = col(/^(nom|nombre)/)
    const cApellidos = col(/^(apellido|cognom)/)
    const cTelefono = col(/tel|movil|mobil/)
    const defs = [
      cEmail >= 0 && ['email', (f) => (f[cEmail] || '').toLowerCase()],
      (cNombre >= 0 || cApellidos >= 0) && ['nombre', (f) => [cNombre >= 0 ? f[cNombre] : '', cApellidos >= 0 ? f[cApellidos] : ''].filter(Boolean).join(' ')],
      cTelefono >= 0 && ['telefono', (f) => f[cTelefono] || ''],
      cPagada >= 0 && ['pagada', (f) => f[cPagada] || ''],
      cAlumnos >= 0 && ['alumnos', (f) => f[cAlumnos] || '']
    ].filter(Boolean)
    const filas = datos.slice(1).map((f) => defs.map((d) => d[1](f)))
    return { cabeceras: defs.map((d) => d[0]), filas, tsv: [defs.map((d) => d[0]).join('\t')].concat(filas.map((f) => f.join('\t'))).join('\n') }
  }
  async function leerFichero(f) {
    const b = await f.arrayBuffer()
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b) } catch (e) { return new TextDecoder('windows-1252').decode(b) }
  }
  pantallaJunta('junta-importar-socios', ['PRESIDENCIA', 'SECRETARIA'], {
    titulo: { va: 'Importar famílies', es: 'Importar familias' }, icono: 'descargar', orden: 64,
    render(caja) {
      if (sinPermiso(caja, ['PRESIDENCIA', 'SECRETARIA'], t('Les altes les porten Presidència i Secretaria.', 'Las altas las llevan Presidencia y Secretaría.'))) return
      const vista = h('div', { 'aria-live': 'polite' })
      const texto = ui.campo({ etiqueta: t('Pega ací la llista', 'Pega aquí la lista'), nombre: 'texto', tipo: 'textarea', filas: 8, ejemplo: 'email;nombre;telefono', ayuda: t('Correu, nom i telèfon. La resta de columnes es descarta.', 'Correo, nombre y teléfono. Las demás columnas se descartan.') })
      const fichero = ui.campo({ etiqueta: t('O tria un fitxer CSV', 'O elige un fichero CSV'), nombre: 'fichero', tipo: 'file' })
      fichero.input.accept = '.csv,.tsv,.txt,text/csv,text/plain'
      fichero.input.addEventListener('change', async () => {
        const f = fichero.input.files[0]
        if (!f) return
        try { texto.input.value = await leerFichero(f); revisar() } catch (e) { ui.aviso(t('No s’ha pogut llegir el fitxer.', 'No se ha podido leer el fichero.'), 'error') }
      })
      texto.input.addEventListener('input', () => vista.replaceChildren())
      // Un fichero con «pagada» o «alumnos» conserva solo las columnas del censo: el resto nunca sale del dispositivo.
      function revisarCenso(censo) {
        vista.replaceChildren(ui.tarjeta(t('Cens amb famílies pagades', 'Censo con familias pagadas'),
          h('p', {}, h('strong', {}, censo.filas.length), t(' famílies', ' familias')),
          censo.filas.length ? tabla(censo.cabeceras, censo.filas.slice(0, 10)) : null,
          censo.filas.length > 10 ? nota(t('Es mostren les 10 primeres.', 'Se muestran las 10 primeras.')) : null,
          acciones(ui.boton('Importar', async () => {
            const s = await AFA.api('junta.socios.importar', { texto: censo.tsv })
            texto.input.value = ''
            fichero.input.value = ''
            vista.replaceChildren(ui.aviso(t('Importació feta. Noves: ', 'Importación hecha. Nuevas: ') + s.altas + t('. Ja existien: ', '. Ya existían: ') + s.existentes + t('. Marcades com a pagades: ', '. Marcadas como pagadas: ') + s.marcadas + t('. Amb errors: ', '. Con errores: ') + s.errores.length + (s.errores.length ? ' (' + s.errores.map((e) => e.linea + ': ' + e.motivo).join(', ') + ')' : '') + '.', 'ok'))
          }, 'primario'))))
      }
      function revisar() {
        const censo = leerCenso(texto.input.value)
        if (censo) return void revisarCenso(censo)
        const r = leerSocios(texto.input.value)
        if (!r.validos.length) return void vista.replaceChildren(ui.aviso(t('No hi ha cap correu vàlid.', 'No hay ningún correo válido.'), 'alerta'))
        vista.replaceChildren(ui.tarjeta(t('Revisa abans d’importar', 'Revisa antes de importar'),
          h('p', {}, h('strong', {}, r.validos.length), t(' famílies', ' familias'), r.malos ? ' · ' + r.malos + t(' files sense correu vàlid', ' filas sin correo válido') : null, r.repetidos ? ' · ' + r.repetidos + t(' repetides', ' repetidas') : null),
          tabla([t('Correu', 'Correo'), t('Nom', 'Nombre'), t('Telèfon', 'Teléfono')], r.validos.slice(0, 10).map((x) => [x.email, x.nombre, x.telefono])),
          r.validos.length > 10 ? nota(t('Es mostren les 10 primeres.', 'Se muestran las 10 primeras.')) : null,
          acciones(ui.boton('Importar', async () => {
            const tsv = ['email\tnombre\ttelefono'].concat(r.validos.map((x) => [x.email, x.nombre, x.telefono].join('\t'))).join('\n')
            const s = await AFA.api('junta.socios.importar', { texto: tsv })
            const cuenta = (...claves) => { for (const k of claves) if (s && !vacio(s[k])) return Array.isArray(s[k]) ? s[k].length : num(s[k]); return null }
            const partes = [
              [t('Noves', 'Nuevas'), Array.isArray(s) ? s.length : cuenta('creadas', 'nuevas', 'importadas', 'altas', 'familias')],
              [t('Ja existien', 'Ya existían'), cuenta('existentes', 'duplicadas', 'repetidas', 'omitidas')],
              [t('Amb errors', 'Con errores'), cuenta('errores', 'invalidas', 'descartadas')]
            ].filter((p) => p[1] != null).map((p) => p[0] + ': ' + p[1])
            texto.input.value = ''
            fichero.input.value = ''
            vista.replaceChildren(ui.aviso([t('Importació feta', 'Importación hecha')].concat(partes).join('. ') + '.', 'ok'))
          }, 'primario'))))
      }
      caja.append(ui.aviso(t('Cada família haurà d’acceptar la protecció de dades quan entre per primera vegada. Fins llavors només rep el recordatori de la quota.', 'Cada familia tendrá que aceptar la protección de datos cuando entre por primera vez. Hasta entonces solo recibe el recordatorio de la cuota.'), 'info'),
        ui.tarjeta(null, texto, fichero, acciones(ui.boton('Revisar', revisar, 'primario'))), vista)
    }
  })

  /* ---------- Junta: peticiones para unirse ---------- */
  pantallaJunta('junta-uniones', ['PRESIDENCIA', 'SECRETARIA'], {
    titulo: { va: 'Peticions per a unir-se', es: 'Peticiones para unirse' }, icono: 'familia', orden: 65,
    async render(caja) {
      if (sinPermiso(caja, ['PRESIDENCIA', 'SECRETARIA'], t('Les porten Presidència i Secretaria.', 'Las llevan Presidencia y Secretaría.'))) return
      const r = await AFA.api('junta.union.listar')
      if (!r.length) return void caja.append(ui.vacio(t('No hi ha peticions.', 'No hay peticiones.')))
      r.forEach((x) => {
        const resolver = async (acepta) => {
          if (acepta && !await ui.confirmar(t('Aprovar l’accés', 'Aprobar el acceso'), x.nombre + ' (' + x.email + ')' + t(' podrà vore les dades, els pagaments i el carnet de ', ' podrá ver los datos, los pagos y el carnet de ') + x.familia + ' (' + x.ref + '): ' + x.alumnos + '.', t('Aprovar', 'Aprobar'))) return
          await AFA.api('junta.union.responder', { id: x.id, acepta }); AFA.repintar()
        }
        caja.append(ui.tarjeta(x.nombre + ' (' + x.email + ')', h('p', {}, x.ref ? t('Demana unir-se a ', 'Pide unirse a ') + x.familia + ' (' + x.ref + '): ' + x.alumnos : t('No s’ha pogut associar a una única família amb la quota confirmada. Si acaba de pagar, confirma abans el pagament i demana que torne a enviar la petició; si no, revisa nom i curs.', 'No se ha podido asociar a una única familia con la cuota confirmada. Si acaba de pagar, confirma antes el pago y pide que vuelva a enviar la petición; si no, revisa nombre y curso.')),
          acciones(...[x.ref ? ui.boton(t('Aprovar', 'Aprobar'), () => resolver(true), 'primario') : null, ui.boton(t('Rebutjar', 'Rechazar'), () => resolver(false), 'secundario')].filter(Boolean))))
      })
    }
  })

  /* ---------- Junta: pendientes ---------- */
  AFA.pantalla('junta-pendientes', {
    zona: 'junta', titulo: { va: 'Tasques pendents', es: 'Tareas pendientes' }, corto: { va: 'Tasques', es: 'Tareas' }, icono: 'ok', menu: true, orden: 2,
    async render(caja) {
      const r = await AFA.api('junta.pendientes')
      const tareas = filas(r, 'tareas', 'pendientes').filter((x) => typeof x === 'string' || x.n == null || num(x.n) > 0)
      caja.append(ui.lista(tareas, (x) => {
        if (typeof x === 'string') return ui.tarjeta(x)
        const n = [x.n, x.total, x.cantidad, x.numero].find((v) => !vacio(v))
        const titulo = AFA.tr(x, 'titulo') || AFA.tr(x, 'texto') || x.tipo || ''
        const detalle = AFA.tr(x, 'titulo') ? AFA.tr(x, 'texto') || AFA.tr(x, 'detalle') : AFA.tr(x, 'detalle')
        const destino = [x.pantalla, x.ir, x.destino].find((d) => d && AFA.existe(d))
        return ui.tarjeta(titulo, h('p', {}, n != null ? [ui.insignia(n, 'coral'), ' '] : null, detalle, x.fecha ? ' ' + ui.fecha(x.fecha) : null),
          destino ? acciones(ui.boton(t('Anar-hi', 'Ir'), () => AFA.ir(destino, x.params), 'secundario', 'siguiente')) : null)
      }, t('Tot al dia.', 'Todo al día.')))
    }
  })
})()
