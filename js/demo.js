// Modo DEMO: la misma lógica que la app real, con datos ficticios guardados solo en este navegador.
(function () {
  'use strict';
  const CLAVE = 'afa_demo_v3';
  const L = globalThis.AFALogica;
  let memoria = null; // si el navegador no deja guardar, la demo funciona igual hasta cerrar

  function almacen() { try { const s = globalThis.localStorage; s.setItem(CLAVE + '_p', '1'); s.removeItem(CLAVE + '_p'); return s; } catch (e) { return null; } }
  function cargar() {
    const s = almacen();
    try { const t = s && s.getItem(CLAVE); if (t) return JSON.parse(t); } catch (e) { /* guardado dañado: se empieza de nuevo */ }
    return memoria || sembrar();
  }
  function guardar(estado) {
    memoria = estado;
    const s = almacen();
    if (s) try { s.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* sin sitio: queda en memoria */ }
  }
  function aleatorio() {
    let o = '';
    while (o.length < 32) o += ('0000000' + Math.floor(Math.random() * 4294967296).toString(16)).slice(-8);
    return o.slice(0, 32);
  }
  // Huella de juguete. Solo vale para la demo: el servicio real firma con HMAC-SHA256.
  function firmar(t) {
    let o = '';
    for (let k = 0; k < 8; k++) {
      let h = 2166136261 ^ (k * 16777619);
      const s = k + '|demo|' + t;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      o += ('0000000' + ((h ^ (h >>> 15)) >>> 0).toString(16)).slice(-8);
    }
    return o;
  }

  function sembrar() {
    const t = {}; Object.keys(L.TABLAS).forEach((k) => { t[k] = []; });
    let n = 0;
    const pon = (tabla, o) => {
      const f = {}; L.TABLAS[tabla].forEach((k) => { f[k] = o[k] === undefined ? '' : o[k]; });
      if (!f.id) f.id = 'demo' + (++n);
      t[tabla].push(f);
      return f;
    };
    const dia = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    const curso = L.CONFIG_INICIAL.curso[0];
    Object.keys(L.CONFIG_INICIAL).forEach((k) => pon('config', { id: k, clave: k, valor: L.CONFIG_INICIAL[k][0], nota: L.CONFIG_INICIAL[k][1] }));
    const cfg = (k, v) => { t.config.filter((x) => x.clave === k)[0].valor = v; };
    cfg('iban', 'ES00 0000 0000 0000 0000 0000');
    cfg('objetivo_campana', '3000');
    cfg('texto_campana_va', 'Volem aules amb una temperatura digna. La teua aportació paga la campanya. (Text de mostra)');
    cfg('texto_campana_es', 'Queremos aulas con una temperatura digna. Tu aportación paga la campaña. (Texto de muestra)');

    [['presidencia', 'Presidencia'], ['tesoreria', 'Tesorería'], ['secretaria', 'Secretaría'], ['vocal', 'Vocal']].forEach((x) => pon('junta', { email: x[0] + '@ejemplo.test', nombre: 'Persona de ' + x[1], cargo: x[1] }));

    const fam = (id, email, nombre, estado, com) => pon('familias', { id: id, ref: 'F-000' + (t.familias.length + 1), email: email + '@ejemplo.test', nombre: nombre, telefono: '600000000', estado: estado, curso: curso, alta: estado === 'SOCIA' ? dia(-60) : '', consentimiento: 'v1 demo', comunicaciones: com });
    fam('f1', 'socia', 'Familia Mar Ficticia', 'SOCIA', 'SI');
    fam('f2', 'pendiente', 'Familia Pi Ficticia', 'PENDIENTE_PAGO', 'SI');
    fam('f3', 'presidencia', 'Familia Sol Ficticia', 'SOCIA', 'SI');
    fam('f4', 'tesoreria', 'Familia Riu Ficticia', 'SOCIA', 'NO');
    fam('f5', 'secretaria', 'Familia Neu Ficticia', 'SOCIA', 'SI');
    pon('tutores', { familiaId: 'f1', email: 'socia2@ejemplo.test', nombre: 'Segunda persona Mar', estado: 'ACTIVO', consentimiento: 'v1 demo', comunicaciones: 'SI' });
    pon('tutores', { familiaId: 'f3', email: 'invitada@ejemplo.test', nombre: 'Segunda persona Sol', estado: 'INVITADO' });
    const al = (id, f, nombre, ape, etapa, nivel, grupo) => pon('alumnos', { id: id, familiaId: f, nombre: nombre, apellidos: ape, etapa: etapa, nivel: nivel, grupo: grupo });
    al('a1', 'f1', 'Aina', 'Mar Ficticia', 'PRIMARIA', 2, 'A'); al('a2', 'f1', 'Pau', 'Mar Ficticia', 'INFANTIL', 4, 'B');
    al('a3', 'f2', 'Leo', 'Pi Ficticia', 'PRIMARIA', 5, 'A'); al('a4', 'f3', 'Noa', 'Sol Ficticia', 'PRIMARIA', 1, 'B'); al('a5', 'f4', 'Biel', 'Riu Ficticia', 'INFANTIL', 5, 'A'); al('a6', 'f5', 'Emma', 'Neu Ficticia', 'PRIMARIA', 3, 'A');
    const anyo = dia(-60).slice(0, 4);
    ['f1', 'f3', 'f4', 'f5'].forEach((f, i) => pon('pagos', { fecha: dia(-60 + i), familiaId: f, tipo: 'CUOTA', refId: curso, concepto: 'Cuota ' + curso + ' F-000' + (Number(f[1])), importe: 20, metodo: i % 2 ? 'PAYPAL' : 'TRANSFERENCIA', estado: 'CONFIRMADO', recibo: anyo + '-000' + (i + 1), gestor: 'tesoreria@ejemplo.test', referencia: 'AFA-DEM' + (i + 2) + 'A' }));
    pon('pagos', { id: 'pg-pend', fecha: dia(-2), familiaId: 'f2', tipo: 'CUOTA', refId: curso, concepto: 'Cuota ' + curso + ' F-0002', importe: 20, metodo: 'TRANSFERENCIA', estado: 'PENDIENTE', referencia: 'AFA-DEM8P' });
    pon('pagos', { fecha: dia(-10), familiaId: 'f1', tipo: 'CAMPANA', concepto: 'Donativo campaña F-0001', importe: 25, metodo: 'PAYPAL', estado: 'CONFIRMADO', recibo: anyo + '-0005', gestor: 'PayPal', referencia: 'AFA-DEM9C' });

    pon('avisos', { fecha: dia(-1), titulo_va: 'Benvinguda a l’app de l’AFA', titulo_es: 'Bienvenida a la app del AFA', texto_va: 'Ací trobaràs la quota, el carnet, les extraescolars i les assemblees. Dades de mostra.', texto_es: 'Aquí encontrarás la cuota, el carnet, las extraescolares y las asambleas. Datos de muestra.', audiencia: 'PUBLICO', fijado: 'SI' });
    pon('avisos', { fecha: dia(-4), titulo_va: 'Reunió de famílies sòcies', titulo_es: 'Reunión de familias socias', texto_va: 'Avís visible només per a famílies sòcies.', texto_es: 'Aviso visible solo para familias socias.', audiencia: 'SOCIOS', fijado: 'NO' });
    pon('eventos', { id: 'ev1', fecha: dia(20), hora: '17:30', lugar: 'Pati del centre', titulo_va: 'Festa de l’AFA', titulo_es: 'Fiesta del AFA', texto_va: 'Berenar i jocs.', texto_es: 'Merienda y juegos.', inscripcion: 'SI', plazas: 40, precio: 3, precio_no_socio: 5 });
    pon('eventos', { fecha: dia(9), hora: '18:00', lugar: 'Biblioteca', titulo_va: 'Contacontes', titulo_es: 'Cuentacuentos', texto_va: 'Entrada lliure.', texto_es: 'Entrada libre.', inscripcion: 'NO', precio: 0 });
    pon('asistentes', { eventoId: 'ev1', familiaId: 'f3', personas: 3, estado: 'APUNTADO' });
    [['Arròs al forn', 'Arroz al horno'], ['Llentilles i truita', 'Lentejas y tortilla'], ['Macarrons i peix', 'Macarrones y pescado'], ['Crema de carabassa', 'Crema de calabaza'], ['Paella de verdures', 'Paella de verduras']].forEach((m, i) => pon('comedor', { fecha: dia(i), menu_va: m[0], menu_es: m[1] }));
    pon('actividades', { id: 'ac1', nombre_va: 'Escacs', nombre_es: 'Ajedrez', horario: 'Dilluns / Lunes 17:00', precio: 15, precio_no_socio: 20, plazas: 12, abierta: 'SI' });
    pon('actividades', { id: 'ac2', nombre_va: 'Teatre', nombre_es: 'Teatro', horario: 'Dimecres / Miércoles 17:00', precio: 18, precio_no_socio: 24, plazas: 1, abierta: 'SI' });
    pon('inscripciones', { fecha: dia(-8), familiaId: 'f3', actividadId: 'ac2', alumnoId: 'a4', estado: 'ACTIVA' });
    pon('inscripciones', { fecha: dia(-7), familiaId: 'f1', actividadId: 'ac1', alumnoId: 'a1', estado: 'ACTIVA' });
    pon('comercios', { nombre: 'Llibreria de Mostra', descuento_va: '10 % en material escolar', descuento_es: '10 % en material escolar', direccion: 'Carrer Fictici, 1' });
    pon('comercios', { nombre: 'Forn de Mostra', descuento_va: '5 % en berenars', descuento_es: '5 % en meriendas', direccion: 'Carrer Fictici, 8' });
    [['Estatuts', 'Estatutos', 'ESTATUTOS', 'PUBLICO'], ['Reglament de règim interior', 'Reglamento de régimen interior', 'REGLAMENTO', 'PUBLICO'], ['Fitxa d’alta', 'Ficha de alta', 'FORMULARIO', 'PUBLICO'],
      ['Autorització de dades', 'Autorización de datos', 'FORMULARIO', 'PUBLICO'], ['Política de privacitat', 'Política de privacidad', 'PRIVACIDAD', 'PUBLICO'], ['Acta de l’última assemblea', 'Acta de la última asamblea', 'ACTA', 'SOCIOS']]
      .forEach((x) => pon('documentos', { titulo_va: x[0], titulo_es: x[1], categoria: x[2], audiencia: x[3], vigente: 'SI', publicado: 'SI' }));
    const ct = (o, cat, va, es, cva, ces, correo, tel) => pon('contactos', { orden: o, categoria: cat, nombre_va: va, nombre_es: es, cargo_va: cva, cargo_es: ces, correo: correo, telefono: tel });
    ct(1, 'AFA', 'AFA CEIP Mediterráneo', 'AFA CEIP Mediterráneo', 'Junta directiva', 'Junta directiva', L.CONFIG_INICIAL.correo[0], '');
    ct(2, 'CENTRO', 'Secretaria del centre (mostra)', 'Secretaría del centro (muestra)', '', '', 'secretaria.centro@ejemplo.test', '900000001');
    ct(3, 'AYUNTAMIENTO', 'Regidoria d’Educació (mostra)', 'Concejalía de Educación (muestra)', '', '', 'educacion@ejemplo.test', '900000002');
    ct(4, 'URGENCIAS', 'Emergències', 'Emergencias', '', '', '', '112');
    pon('productos', {
      id: 'ropa_chandal_medio', nombre_va: 'Xandall complet AFA (Blau Mediterrani i Grafit)', nombre_es: 'Chándal completo AFA (Azul Mediterráneo y Grafito)',
      precio: 30, tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: dia(30),
      descripcion_va: 'Jaqueta blau mediterrani amb detall arena + pantaló grafit sense cordons (norma EN 14682). Pre-reserva sense pagament fins a tancar el termini.',
      descripcion_es: 'Chaqueta azul mediterráneo con detalle arena + pantalón grafito sin cordones (norma EN 14682). Pre-reserva sin pago hasta cerrar el plazo.',
      adjunto: 'web:tienda/lookbook_medio.jpg',
    });
    pon('productos', {
      id: 'ropa_chandal_oscuro', nombre_va: 'Xandall complet AFA (Grafit — màxima resistència)', nombre_es: 'Chándal completo AFA (Grafito — máxima resistencia)',
      precio: 30, tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: dia(30),
      descripcion_va: 'Conjunt complet en grafit fosc amb vius en blau i coral, molt sofert per al pati. Sense cordons.',
      descripcion_es: 'Conjunto completo en grafito oscuro con vivos en azul y coral, muy sufrido para el patio. Sin cordones.',
      adjunto: 'web:tienda/lookbook_oscuro.jpg',
    });
    pon('productos', {
      id: 'ropa_sudadera', nombre_va: 'Dessuadora escolar AFA (Arena o Blau, sense cordons)', nombre_es: 'Sudadera escolar AFA (Arena o Azul, sin cordones)',
      precio: 18, tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: dia(30),
      descripcion_va: 'Dessuadora de coll redó amb el logo de l’AFA en el pit, còmoda i segura per a Infantil i Primària.',
      descripcion_es: 'Sudadera de cuello redondo con el logo del AFA en el pecho, cómoda y segura para Infantil y Primaria.',
      adjunto: 'web:tienda/lookbook_claro.jpg',
    });
    pon('productos', {
      id: 'ropa_camiseta', nombre_va: 'Samarreta tècnica Ed. Física AFA (Blau, Arena o Coral)', nombre_es: 'Camiseta técnica Ed. Física AFA (Azul, Arena o Coral)',
      precio: 10, tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: dia(30),
      descripcion_va: 'Teixit transpirable per a Educació Física i excursions amb el logo oficial de l’AFA.',
      descripcion_es: 'Tejido transpirable para Educación Física y excursiones con el logo oficial del AFA.',
      adjunto: 'web:tienda/camiseta_verano.jpg',
    });
    pon('productos', {
      id: 'ropa_mallas', nombre_va: 'Malles escolars / Pantaló curt esportiu AFA', nombre_es: 'Mallas escolares / Pantalón corto deportivo AFA',
      precio: 12, tallas: '3-4, 5-6, 7-8, 9-10, 11-12', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: dia(30),
      descripcion_va: 'Cintura elàstica sense cordons en Blau Mediterrani o Grafit. Molt còmodes per a Educació Física i pati.',
      descripcion_es: 'Cintura elástica sin cordones en Azul Mediterráneo o Grafito. Muy cómodas para Educación Física y patio.',
      adjunto: 'web:tienda/chandal_completo.jpg',
    });
    pon('productos', {
      id: 'ropa_mochila', nombre_va: 'Motxilla de cordes / Bossa d’esport AFA', nombre_es: 'Mochila de cuerdas / Bolsa de deporte AFA',
      precio: 5, tallas: '', disponible: 'SI', venta: 'SOLICITUD', fecha_limite: dia(30),
      descripcion_va: 'Bossa en Blau Mediterrani amb cordons en Coral Calma i logo de l’AFA. Ideal per a muda o excursions.',
      descripcion_es: 'Bolsa en Azul Mediterráneo con cordones en Coral Calma y logo del AFA. Ideal para muda o excursiones.',
      adjunto: 'web:tienda/sudadera_mochila.jpg',
    });
    pon('productos', { id: 'pr1', nombre_va: 'Samarreta de l’AFA', nombre_es: 'Camiseta del AFA', precio: 8, tallas: '4, 6, 8, 10, 12, S, M, L', disponible: 'SI' });
    pon('productos', { id: 'pr2', nombre_va: 'Cantimplora', nombre_es: 'Cantimplora', precio: 6.5, tallas: '', disponible: 'SI' });
    pon('pedidos', { fecha: dia(-3), familiaId: 'f4', productoId: 'pr1', talla: '8', cantidad: 1, importe: 8, estado: 'PAGADO' });
    pon('sorteos', { nombre_va: 'Loteria de mostra', nombre_es: 'Lotería de muestra', numero: '00000', fecha: dia(30), precio_papeleta: 3, donativo: 0.6, disponibles: '', virtual_desde: 1, virtual_hasta: 500, abierto: 'SI' });
    pon('encuestas', { pregunta_va: 'Quin dia preferixes per a la festa?', pregunta_es: '¿Qué día prefieres para la fiesta?', opciones: 'Divendres/Viernes;Dissabte/Sábado', abierta: 'SI' });
    pon('turnos', { id: 'tu1', titulo_va: 'Muntar la festa', titulo_es: 'Montar la fiesta', fecha: dia(20), hora: '16:00', lugar: 'Pati / Patio', plazas: 4, abierta: 'SI' });
    pon('turnos', { titulo_va: 'Recollir la festa', titulo_es: 'Recoger la fiesta', fecha: dia(20), hora: '20:00', lugar: 'Pati / Patio', plazas: 4, abierta: 'SI' });
    pon('apuntados', { turnoId: 'tu1', familiaId: 'f5', estado: 'APUNTADO' });
    [['INGRESO', 'Cuotas', 80, 'Cuotas', 'SI'], ['GASTO', 'Material para la fiesta (muestra)', 32.5, 'Fiestas', 'SI'], ['GASTO', 'Apunte interno (muestra)', 10, 'Varios', 'NO']].forEach((m, i) => pon('movimientos', { fecha: dia(-30 + i), tipo: m[0], concepto: m[1], importe: m[2], partida: m[3], publicado: m[4] }));

    const es = (num, d, frente, dest, asunto, estado, audiencia) => pon('escritos', { n: String(num), fecha: dia(d), frente: frente, destinatario: dest, asunto: asunto, registro: 'DEMO/' + num, expediente: 'DEMO', estado: estado, resumen_va: audiencia === 'OCULTO' ? '' : 'Resum de mostra.', resumen_es: audiencia === 'OCULTO' ? '' : 'Resumen de muestra.', audiencia: audiencia });
    es(1, -90, 'Climatización', 'Administración de muestra', 'Solicitud de climatización (muestra)', 'Presentado', 'PUBLICO');
    es(2, -40, 'Climatización', 'Administración de muestra', 'Petición de respuesta (muestra)', 'Pendiente de respuesta', 'SOCIOS');
    es(3, -5, 'Gimnasio', 'Administración de muestra', 'Escrito todavía sin publicar (muestra)', 'Presentado', 'OCULTO');
    pon('reclamaciones', { frente: 'Climatización', titulo_va: 'Climatització de les aules', titulo_es: 'Climatización de las aulas', situacion_va: 'Hem presentat la sol·licitud. Dades de mostra.', situacion_es: 'Hemos presentado la solicitud. Datos de muestra.', siguiente_paso_va: 'Esperar la resposta.', siguiente_paso_es: 'Esperar la respuesta.', actualizado: dia(-5), audiencia: 'PUBLICO' });

    pon('asambleas', { id: 'as1', tipo: 'ORDINARIA', titulo_va: 'Assemblea ordinària (mostra)', titulo_es: 'Asamblea ordinaria (muestra)', fecha: dia(12), hora: '17:00', segunda_hora: '17:30', lugar: 'Menjador del centre', orden_del_dia_va: '1. Comptes\n2. Precs i preguntes', orden_del_dia_es: '1. Cuentas\n2. Ruegos y preguntas', estado: 'CONVOCADA', convocada: dia(-5) });
    pon('puntos', { id: 'pu1', asambleaId: 'as1', orden: 1, titulo_va: 'Aprovar els comptes', titulo_es: 'Aprobar las cuentas', mayoria: 'SIMPLE', secreto: 'NO', estado: 'ABIERTA' });
    pon('puntos', { id: 'pu2', asambleaId: 'as1', orden: 2, titulo_va: 'Elecció de vocals', titulo_es: 'Elección de vocales', mayoria: 'SIMPLE', secreto: 'SI', estado: 'ABIERTA', opciones: 'Candidatura A;Candidatura B' });
    pon('consultas', { fecha: dia(-1), email: 'socia@ejemplo.test', asunto: 'Horari d’escacs / Horario de ajedrez', texto: 'A quina hora acaba? / ¿A qué hora acaba?', estado: 'ABIERTA' });
    return { tablas: t, bancoLeido: false };
  }

  const muchos = {};
  ['enviosPorCorreo', 'enviosPorCorreoDia', 'entradasDia', 'enviosDiaDesconocidos', 'accesosDiaDesconocidos', 'consultasDia'].forEach((k) => { muchos[k] = 100000; });

  function crear() {
    const estado = cargar();
    Object.keys(L.TABLAS).forEach((t) => { if (!Array.isArray(estado.tablas[t])) estado.tablas[t] = []; });
    const T = estado.tablas;
    const vistos = {};
    const api = L.crearApi({
      demo: true, limites: muchos, ahora: () => new Date(), aleatorio: aleatorio, firmar: firmar,
      enviarCorreo: () => {}, // en la demo no sale ningún correo
      db: {
        leer: (t) => T[t].map((f) => Object.assign({}, f)),
        insertar: (t, o) => { T[t].push(Object.assign({}, o)); },
        insertarVarios: (t, l) => { l.forEach((o) => T[t].push(Object.assign({}, o))); },
        actualizar: (t, id, c) => { const f = T[t].filter((x) => x.id === id)[0]; if (f) Object.assign(f, c); },
        borrar: (t, id) => { T[t] = T[t].filter((x) => x.id !== id); },
        borrarVarios: (t, ids) => { T[t] = T[t].filter((x) => ids.indexOf(x.id) < 0); },
      },
      // PayPal simulado: no se conecta con nadie ni mueve dinero.
      paypal: {
        crear: (p) => ({ ordenId: 'DEMO|' + p.pagoId + '|' + p.importe, url: '' }),
        comprobar: (o) => { const x = o.split('|'); return { estado: 'COMPLETED', moneda: 'EUR', importe: Number(x[2]), pagoId: x[1] }; },
      },
      panelCampana: () => ({ actualizado: new Date().toISOString().slice(0, 10), html: '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>body{font-family:sans-serif;margin:0}</style></head><body><h2>Panel de muestra</h2><p>Panel público agregado · Sin datos personales</p><svg viewBox="0 0 42 42" width="140"><circle cx="21" cy="21" r="16" fill="none" stroke="#17647F" stroke-width="7"/></svg><p>Hito de control (muestra)</p></body></html>' }),
      guardarAdjunto: () => 'demo-' + Date.now(), borrarAdjunto: () => {},
      visto: (k) => { vistos[k] = Date.now(); }, vistos: () => Object.values(vistos),
      carpetas: {
        documentos: () => [{ id: 'demo-fichero', nombre: '2027-01-15 Acta de la Junta (muestra).pdf', categoria: 'ACTA', enlace: 'https://drive.google.com/' }],
        escritos: () => null,
        banco: () => (estado.bancoLeido ? [] : [{ id: 'demo-banco', nombre: 'movimientos-demo.csv', texto: 'Fecha;Concepto;Importe\n' + new Date().toISOString().slice(0, 10) + ';AFA-DEM8P;20,00' }]),
        archivarBanco: () => { estado.bancoLeido = true; },
      },
    });
    return {
      ejecutar: (p) => {
        const r = api.ejecutar(JSON.parse(JSON.stringify(p || {})));
        guardar(estado);
        return JSON.parse(JSON.stringify(r));
      },
    };
  }
  function reiniciar() { memoria = null; const s = almacen(); if (s) s.removeItem(CLAVE); }

  globalThis.AFADemo = {
    crear: crear, reiniciar: reiniciar,
    cuentas: [
      { email: 'socia@ejemplo.test', texto: 'Família sòcia / Familia socia' }, { email: 'pendiente@ejemplo.test', texto: 'Quota pendent / Cuota pendiente' },
      { email: 'presidencia@ejemplo.test', texto: 'Presidència / Presidencia' }, { email: 'tesoreria@ejemplo.test', texto: 'Tresoreria / Tesorería' },
      { email: 'secretaria@ejemplo.test', texto: 'Secretaria / Secretaría' }, { email: 'vocal@ejemplo.test', texto: 'Vocal' }, { email: 'nueva@ejemplo.test', texto: 'Família nova / Familia nueva' },
      { email: 'invitada@ejemplo.test', texto: 'Persona convidada / Persona invitada' },
    ],
  };
})();
