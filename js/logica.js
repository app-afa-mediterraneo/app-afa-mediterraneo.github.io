// Lógica de la app del AFA CEIP Mediterráneo. Un solo código para Apps Script (Logica.gs), demo y Node.
// Si se cambia, copiar tal cual a apps-script/Logica.gs (lo comprueba un test).
(function () {
  'use strict';

  // Tabla → cabeceras. La primera es siempre `id`.
  const TABLAS = {
    config: ['id', 'clave', 'valor', 'nota'],
    junta: ['id', 'email', 'nombre', 'cargo'],
    avisos: ['id', 'fecha', 'titulo_va', 'titulo_es', 'texto_va', 'texto_es', 'audiencia', 'fijado', 'adjunto'],
    eventos: ['id', 'fecha', 'hora', 'lugar', 'titulo_va', 'titulo_es', 'texto_va', 'texto_es', 'inscripcion', 'plazas', 'precio', 'precio_no_socio', 'adjunto'],
    comedor: ['id', 'fecha', 'menu_va', 'menu_es'],
    actividades: ['id', 'nombre_va', 'nombre_es', 'horario', 'precio', 'plazas', 'abierta', 'precio_no_socio'],
    comercios: ['id', 'nombre', 'descuento_va', 'descuento_es', 'direccion'],
    // carpeta = categoría de la carpeta de Drive donde estaba el fichero la última vez.
    documentos: ['id', 'titulo_va', 'titulo_es', 'enlace', 'categoria', 'audiencia', 'vigente', 'publicado', 'fichero', 'carpeta'],
    contactos: ['id', 'orden', 'categoria', 'nombre_va', 'nombre_es', 'cargo_va', 'cargo_es', 'correo', 'telefono', 'web'],
    productos: ['id', 'nombre_va', 'nombre_es', 'precio', 'tallas', 'disponible', 'descripcion_va', 'descripcion_es', 'venta', 'adjunto', 'fecha_limite'],
    sorteos: ['id', 'nombre_va', 'nombre_es', 'numero', 'fecha', 'precio_papeleta', 'donativo', 'disponibles', 'abierto', 'virtual_desde', 'virtual_hasta', 'premio_papeleta'],
    encuestas: ['id', 'pregunta_va', 'pregunta_es', 'opciones', 'abierta'],
    turnos: ['id', 'titulo_va', 'titulo_es', 'fecha', 'hora', 'lugar', 'plazas', 'abierta'],
    movimientos: ['id', 'fecha', 'tipo', 'concepto', 'importe', 'partida', 'publicado'],
    escritos: ['id', 'n', 'fecha', 'frente', 'destinatario', 'asunto', 'registro', 'expediente', 'estado', 'vencimiento', 'resumen_va', 'resumen_es', 'enlace', 'audiencia'],
    reclamaciones: ['id', 'frente', 'titulo_va', 'titulo_es', 'situacion_va', 'situacion_es', 'siguiente_paso_va', 'siguiente_paso_es', 'actualizado', 'audiencia'],
    // cuota: vacía = la general; un importe = reducida; 0 = exenta. No se apunta el motivo.
    familias: ['id', 'ref', 'email', 'nombre', 'telefono', 'estado', 'curso', 'alta', 'consentimiento', 'comunicaciones', 'cuota'],
    // La segunda persona da su propio consentimiento al aceptar la invitación.
    tutores: ['id', 'familiaId', 'email', 'nombre', 'telefono', 'estado', 'consentimiento', 'comunicaciones'],
    alumnos: ['id', 'familiaId', 'nombre', 'apellidos', 'etapa', 'nivel', 'grupo'],
    pagos: ['id', 'fecha', 'familiaId', 'tipo', 'refId', 'concepto', 'importe', 'metodo', 'estado', 'recibo', 'gestor', 'referencia', 'paypal_orden', 'movimiento', 'motivo'],
    pedidos: ['id', 'fecha', 'familiaId', 'productoId', 'talla', 'cantidad', 'importe', 'estado', 'limite_pago'],
    inscripciones: ['id', 'fecha', 'familiaId', 'actividadId', 'alumnoId', 'estado'],
    apuntados: ['id', 'turnoId', 'familiaId', 'estado'],
    asistentes: ['id', 'eventoId', 'familiaId', 'personas', 'estado'],
    papeletas: ['id', 'fecha', 'familiaId', 'sorteoId', 'numero', 'codigo', 'estado', 'pagoId', 'participacion', 'entrega'],
    // Papeletas físicas que vende en mano alguien de la Junta: del número «desde» al «hasta».
    ventas_loteria: ['id', 'fecha', 'sorteoId', 'vendedor', 'cantidad', 'desde', 'hasta', 'importe', 'metodo', 'comprador', 'contacto', 'ticket', 'estado'],
    consultas: ['id', 'fecha', 'email', 'asunto', 'texto', 'estado', 'respuesta'],
    asambleas: ['id', 'tipo', 'titulo_va', 'titulo_es', 'fecha', 'hora', 'segunda_hora', 'lugar', 'orden_del_dia_va', 'orden_del_dia_es', 'documentos', 'estado', 'convocada', 'presentes', 'representados'],
    puntos: ['id', 'asambleaId', 'orden', 'titulo_va', 'titulo_es', 'mayoria', 'secreto', 'estado', 'opciones'],
    delegaciones: ['id', 'asambleaId', 'delegante', 'representante'],
    asistencias: ['id', 'asambleaId', 'familiaId', 'email', 'respuesta'],
    // Censo de cada votación abierta (el id es el del punto): huellas firmadas de quien puede votar y de quien ya ha votado. Se borra al cerrar.
    censo: ['id', 'asambleaId', 'huellas', 'votado'],
    // Quién ha votado y qué se ha votado van en tablas separadas. En un punto secreto `votante` queda vacío.
    participacion: ['id', 'asambleaId', 'puntoId', 'votante', 'peso', 'fecha'],
    votos: ['id', 'asambleaId', 'puntoId', 'opcion', 'votante', 'peso'],
    encuestas_votos: ['id', 'fecha', 'encuestaId', 'familiaId', 'opcion'],
    // Ingresos leídos de la carpeta Banco: sin IBAN, sin nombres y sin el texto del banco.
    banco: ['id', 'fecha', 'importe', 'referencia', 'movimiento', 'estado'],
    envios: ['id', 'fecha', 'clave', 'email'],
    // enviando: cuándo se empezó a enviar. Mientras es reciente nadie más lo envía.
    cola_correos: ['id', 'fecha', 'clave', 'email', 'asunto', 'texto', 'enviando'],
    accesos: ['id', 'creado', 'email', 'tipo', 'huella', 'caduca'],
    // Versión de sesión por persona (el id es una huella del correo). Al salir sube y anula los accesos anteriores.
    sesiones: ['id', 'version'],
    auditoria: ['id', 'fecha', 'actor', 'accion', 'objeto'],
    errores: ['id', 'fecha', 'donde', 'detalle'],
  };

  const CONTENIDO = ['avisos', 'eventos', 'comedor', 'actividades', 'comercios', 'documentos', 'contactos', 'productos', 'sorteos', 'encuestas', 'turnos', 'movimientos', 'escritos', 'reclamaciones'];
  const BORRABLES = CONTENIDO.filter((t) => t !== 'escritos');
  const LISTABLES = CONTENIDO.concat(['familias', 'tutores', 'alumnos', 'pagos', 'pedidos', 'inscripciones', 'apuntados', 'asistentes', 'papeletas', 'ventas_loteria', 'consultas', 'asambleas', 'puntos', 'delegaciones', 'asistencias', 'cola_correos', 'auditoria', 'errores']);
  const NUMERICAS = ['precio', 'precio_no_socio', 'plazas', 'precio_papeleta', 'donativo', 'disponibles', 'importe', 'cantidad', 'nivel', 'orden', 'peso', 'personas', 'version', 'cuota', 'presentes', 'representados', 'virtual_desde', 'virtual_hasta', 'premio_papeleta', 'participacion', 'desde', 'hasta'];
  const SINO = ['fijado', 'abierta', 'abierto', 'disponible', 'secreto', 'comunicaciones', 'inscripcion', 'vigente', 'publicado'];
  // Valores cerrados de las tablas que rellena la app (los de contenido están en ESQUEMAS).
  const ESTADOS = {
    familias: ['PENDIENTE_PAGO', 'SOCIA', 'NO_SOCIA', 'BAJA'], tutores: ['ACTIVO', 'INVITADO', 'SOLICITADO'], pagos: ['PENDIENTE', 'CONFIRMADO', 'RECHAZADO', 'ANULADO'],
    pedidos: ['SOLICITADO', 'PENDIENTE', 'PAGADO', 'ENCARGADO', 'LISTO', 'ENTREGADO', 'ANULADO'], inscripciones: ['ACTIVA', 'ESPERA', 'BAJA'], apuntados: ['APUNTADO', 'ESPERA', 'BAJA'],
    asistentes: ['APUNTADO', 'ESPERA', 'BAJA'], papeletas: ['RESERVADA', 'PAGADA', 'ANULADA'], ventas_loteria: ['VALIDA', 'ANULADA'], consultas: ['ABIERTA', 'RESPONDIDA'],
    asambleas: ['BORRADOR', 'CONVOCADA', 'CELEBRADA'], puntos: ['PENDIENTE', 'ABIERTA', 'CERRADA'], banco: ['PENDIENTE', 'CONFIRMADO', 'DESCARTADO'],
  };

  // Un vicecargo tiene los permisos de su titular.
  const CARGOS_JUNTA = ['Presidencia', 'Vicepresidencia', 'Secretaría', 'Vicesecretaría', 'Tesorería', 'Vicetesorería', 'Vocal'];
  // Permisos por cargo dentro de la Junta. Lo que no aparece aquí lo puede hacer cualquier cargo.
  const PRESIDENCIA = ['PRESIDENCIA'];
  const TESORERIA = ['PRESIDENCIA', 'TESORERIA'];
  const SECRETARIA = ['PRESIDENCIA', 'SECRETARIA'];
  const GESTION = ['PRESIDENCIA', 'SECRETARIA', 'TESORERIA'];
  const CARGO_ACCION = {
    'junta.pago.confirmar': TESORERIA, 'junta.pago.rechazar': TESORERIA, 'junta.pago.registrar': TESORERIA, 'junta.pago.porcobrar': TESORERIA, 'junta.familia.nosocia': TESORERIA, 'junta.pago.anular': TESORERIA, 'junta.familia.cuota': TESORERIA, 'junta.papeleta.anular': TESORERIA, 'junta.familia.alta': TESORERIA,
    'junta.banco.cruzar': TESORERIA, 'junta.banco.confirmar': TESORERIA, 'junta.banco.descartar': TESORERIA, 'junta.config.guardar': TESORERIA,
    'junta.asamblea.guardar': SECRETARIA, 'junta.asamblea.convocar': SECRETARIA, 'junta.asamblea.acta': SECRETARIA, 'junta.asamblea.sala': SECRETARIA, 'junta.familia.baja': SECRETARIA,
    'junta.punto.guardar': SECRETARIA, 'junta.punto.estado': SECRETARIA, 'junta.socios.importar': SECRETARIA, 'junta.union.listar': SECRETARIA, 'junta.union.responder': SECRETARIA, 'junta.escritos.importar': SECRETARIA,
    'junta.recordatorio.cuota': TESORERIA, 'junta.tienda.cobrar': TESORERIA, 'junta.tienda.encargar': GESTION, 'junta.tienda.listo': GESTION, 'junta.loteria.avisar': GESTION, 'junta.sincronizar': GESTION, 'junta.difundir': GESTION, 'junta.consulta.responder': GESTION,
    'junta.cargo.listar': PRESIDENCIA, 'junta.cargo.guardar': PRESIDENCIA, 'junta.cargo.quitar': PRESIDENCIA,
  };
  const CARGO_ESCRIBIR = { sorteos: GESTION, movimientos: TESORERIA, documentos: SECRETARIA, escritos: SECRETARIA, reclamaciones: SECRETARIA };
  const CARGO_LEER = { familias: GESTION, alumnos: GESTION, tutores: GESTION, pagos: TESORERIA, movimientos: TESORERIA, auditoria: SECRETARIA, consultas: GESTION, errores: GESTION, cola_correos: GESTION, delegaciones: SECRETARIA, asistencias: SECRETARIA };

  const MIN = 60 * 1000;
  const DIA = 24 * 60 * MIN;
  const LIMITES = {
    // El código vale tanto como la ventana de envíos: si no se manda otro es porque el anterior, ya en el buzón, aún sirve.
    // Desde enviosPorCorreoDia en un día se manda de uno en uno y cada código dura caducidadLarga.
    ventanaEnvios: 60 * MIN, enviosPorCorreo: 3, enviosPorCorreoDia: 8, caducidadLarga: 180 * MIN,
    // Códigos ya usados por buzón y día (la Junta entra más veces: sus sesiones duran 8 horas).
    entradasDia: 20,
    // Gmail gratuito: 100 destinatarios al día. Se mira lo que queda de verdad y se reserva cupo para quien ya está de alta y para la Junta.
    enviosDiaDesconocidos: 40, reservaConocidos: 25, reservaJunta: 10, accesosDiaDesconocidos: 200,
    sesionFamilia: 365 * DIA, sesionJunta: 8 * 60 * MIN,
    correosPorTanda: 40, correosPorDia: 70, reservaCorreo: 40, correosDeGmail: 100, enviandoCaduca: 60 * MIN,
    personasPorFamilia: 2, alumnos: 6, papeletasPorPedido: 50, papeletasSinPagar: 50, pedidosPendientes: 20, solicitudes: 40, consultasDia: 5, donativosPendientes: 5,
    filasImportadas: 2000,
  };
  const MAX_DELEGACIONES = 2;
  const ETAPAS = { INFANTIL: [3, 4, 5], PRIMARIA: [1, 2, 3, 4, 5, 6] };
  const GRUPOS = ['A', 'B', 'C'];
  const TIPOS_PAGO = ['CUOTA', 'LOTERIA', 'TIENDA', 'ACTIVIDAD', 'EVENTO', 'CAMPANA'];
  const OPCIONES_VOTO = ['SI', 'NO', 'ABSTENCION'];
  const VERSION_POLITICA = 'v1';
  const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin 0, 1, I ni O, que se confunden

  // Categoría → [audiencia, publicado] con que entra un documento de la carpeta de Drive.
  // Un formulario nuevo espera a que alguien lo revise: en esa carpeta puede caer uno ya relleno.
  const CATEGORIAS = {
    ESTATUTOS: ['PUBLICO', 'SI'], REGLAMENTO: ['PUBLICO', 'SI'], FORMULARIO: ['PUBLICO', 'NO'], PRIVACIDAD: ['PUBLICO', 'SI'],
    ACTA: ['SOCIOS', 'NO'], CUENTAS: ['SOCIOS', 'NO'], OTRO: ['SOCIOS', 'NO'],
  };

  const CONFIG_INICIAL = {
    cuota: ['20', 'Cuota por familia y curso, en euros'],
    junta_todos: ['NO', 'SI: cualquier cargo de la Junta puede hacer todo. NO: cada cargo, lo suyo'],
    curso: ['2026-27', 'Curso vigente'],
    titular: ['AMPA del Colegio Público Mediterráneo', 'Titular de la cuenta del AFA'],
    iban: ['', 'IBAN del AFA. Solo se escribe aquí. Solo lo ven las personas con sesión iniciada'],
    concepto_prefijo: ['AFA', 'Prefijo del concepto de las transferencias'],
    paypal_boton_campana: ['https://www.paypal.com/ncp/payment/MJ8MSXVM9NAUA', 'Donativo de la campaña de climatización. No sirve para la cuota'],
    paypal_boton_cuota: ['https://www.paypal.com/ncp/payment/MFKJ49HY5HN52', 'Cuota anual de 20 € por familia (botón de importe fijo)'],
    paypal_cuenta: ['https://www.paypal.com/qrcodes/p2pqrc/PXLZ4LBTUS7HE', 'Pago general: cuota, lotería y tienda'],
    correo: ['ampa.mediterraneo.pto@gmail.com', 'Correo público del AFA'],
    gracia_renovacion: ['31/10', 'Día y mes hasta los que conserva el carnet la familia que pagó el curso anterior. Vacío: sin margen'],
    gracia_voto: ['NO', 'SI: quien pagó el curso anterior también vota hasta esa fecha. NO: vota quien ha pagado este curso'],
    votaciones: ['NO', 'SI: se vota y se delega el voto en la app. NO: la app solo convoca y recoge la asistencia'],
    voto_valido: ['NO', 'SI: las votaciones de la app son votos de la asamblea. NO: son una consulta orientativa. No poner SI hasta que los Estatutos con voto electrónico estén inscritos'],
    dias_convocatoria: ['15', 'Días de antelación con que debe llegar la convocatoria de una asamblea'],
    dias_reserva_loteria: ['7', 'Días para pagar una reserva de lotería. Después vuelve a la venta'],
    texto_campana_va: ['', 'Text de la campanya (valencià)'],
    texto_campana_es: ['', 'Texto de la campaña (castellano)'],
    objetivo_campana: ['', 'Objetivo de la campaña en euros (opcional)'],
    whatsapp_canal: ['', 'Enlace https del canal o grupo de WhatsApp (opcional)'],
    whatsapp_contacto: ['', 'Teléfono público del AFA para WhatsApp (opcional). No poner teléfonos de familias'],
    url_app: ['', 'Dirección pública de la app. Se añade a los mensajes de difusión'],
    url_blog: ['', 'Blog del AFA. Sale un botón en el Canal'],
    url_comedor: ['', 'Página donde se publica el menú del comedor'],
    comedor_codigo: ['', 'Código de centro en la app de la empresa del comedor'],
    url_extraescolares: ['', 'Página donde se apuntan a las extraescolares. Con ella, la app no inscribe'],
    beta_cerrada: ['NO', 'SI: app en pruebas, solo entran la Junta y los correos de beta_probadores'],
    beta_probadores: ['', 'Correos que pueden probar la app además de la Junta, separados por comas'],
  };
  const CONFIG_PUBLICA = ['cuota', 'curso', 'paypal_boton_campana', 'paypal_boton_cuota', 'paypal_cuenta', 'correo', 'texto_campana_va', 'texto_campana_es', 'objetivo_campana', 'whatsapp_canal', 'whatsapp_contacto', 'url_app', 'url_blog', 'url_comedor', 'comedor_codigo', 'url_extraescolares', 'dias_reserva_loteria', 'gracia_renovacion', 'voto_valido', 'gracia_voto', 'dias_convocatoria', 'votaciones'];

  const MENSAJES = {
    ACCION_DESCONOCIDA: ['Acció desconeguda', 'Acción desconocida'],
    ERROR_INTERNO: ['Hi ha hagut un error. Torna-ho a provar', 'Ha habido un error. Inténtalo de nuevo'],
    SESION_REQUERIDA: ['Has d’iniciar sessió', 'Debes iniciar sesión'],
    SESION_CADUCADA: ['La sessió ha caducat. Torna a entrar', 'La sesión ha caducado. Vuelve a entrar'],
    BETA_CERRADA: ['L’app està en proves: de moment només poden entrar la Junta i les persones convidades a provar-la', 'La app está en pruebas: de momento solo pueden entrar la Junta y las personas invitadas a probarla'],
    SIN_PERMISO: ['No tens permís per a fer açò', 'No tienes permiso para hacer esto'],
    CARGO_REQUERIDO: ['El teu càrrec no permet fer açò', 'Tu cargo no permite hacer esto'],
    SOLO_SOCIAS: ['Només per a famílies sòcies', 'Solo para familias socias'],
    SIN_FAMILIA: ['Primer has de donar d’alta la família', 'Primero debes dar de alta a la familia'],
    FAMILIA_EXISTE: ['La família ja està donada d’alta', 'La familia ya está dada de alta'],
    CONSENTIMIENTO_REQUERIDO: ['Has d’acceptar la política de privacitat', 'Debes aceptar la política de privacidad'],
    CAMPO_INVALIDO: ['Dada no vàlida', 'Dato no válido'],
    DATO_BANCARIO: ['No s’admeten dades bancàries', 'No se admiten datos bancarios'],
    CODIGO_INVALIDO: ['Codi incorrecte o caducat', 'Código incorrecto o caducado'],
    DEMASIADOS_ENVIOS: ['Has demanat diversos codis seguits. Usa l’últim que t’haja arribat (mira en correu brossa). Si no n’ha arribat cap, espera unes hores o escriu a l’AFA', 'Has pedido varios códigos seguidos. Usa el último que te haya llegado (mira en spam). Si no te ha llegado ninguno, espera unas horas o escribe al AFA'],
    DEMASIADAS_ENTRADAS: ['Hui ja has entrat moltes vegades amb este correu. Torna-ho a provar demà o escriu a l’AFA', 'Hoy ya has entrado muchas veces con este correo. Vuelve a probar mañana o escribe al AFA'],
    CORREO_NO_ENVIADO: ['No s’ha pogut enviar el correu. Prova-ho més tard', 'No se ha podido enviar el correo. Inténtalo más tarde'],
    NO_ENCONTRADO: ['No s’ha trobat', 'No se ha encontrado'],
    YA_PAGADA: ['Ja consta pagat. Si hi ha un error, contacta amb la Junta', 'Ya consta pagado. Si hay un error, contacta con la Junta'],
    NADA_QUE_PAGAR: ['No hi ha res pendent de pagar', 'No hay nada pendiente de pagar'],
    IMPORTE_NO_COINCIDE: ['L’import no coincideix', 'El importe no coincide'],
    SIN_COBRAR: ['Encara no està pagada', 'Todavía no está pagado'],
    PAGO_CERRADO: ['Este pagament ja està resolt', 'Este pago ya está resuelto'],
    PAYPAL_NO_DISPONIBLE: ['El pagament automàtic amb PayPal no està disponible', 'El pago automático con PayPal no está disponible'],
    PAYPAL_ERROR: ['PayPal no respon. Prova-ho més tard', 'PayPal no responde. Inténtalo más tarde'],
    PAYPAL_NO_COMPLETADO: ['PayPal encara no ha completat el pagament', 'PayPal aún no ha completado el pago'],
    PAYPAL_EN_CURSO: ['PayPal està tramitant el pagament. Espera abans de tornar a pagar', 'PayPal está tramitando el pago. Espera antes de volver a pagar'],
    MOVIMIENTO_USADO: ['Eixe moviment ja ha confirmat un altre pagament', 'Ese movimiento ya ha confirmado otro pago'],
    MOVIMIENTO_INVALIDO: ['Moviment no vàlid. Torna a creuar el fitxer', 'Movimiento no válido. Vuelve a cruzar el fichero'],
    CERRADO: ['Està tancat', 'Está cerrado'],
    SIN_STOCK: ['No queden prou paperetes', 'No quedan suficientes papeletas'],
    NUMEROS_OCUPADOS: ['Algun d’eixos números ja està venut o és del bloc virtual', 'Alguno de esos números ya está vendido o es del bloque virtual'],
    NO_DISPONIBLE: ['Producte no disponible', 'Producto no disponible'],
    YA_INSCRITO: ['Ja està inscrit', 'Ya está inscrito'],
    LIMITE: ['Has arribat al límit permés', 'Has llegado al límite permitido'],
    YA_RENOVADA: ['La família ja està en el curs vigent', 'La familia ya está en el curso vigente'],
    TUTOR_EXISTE: ['Eixe correu ja està en la teua família', 'Ese correo ya está en tu familia'],
    FAMILIA_COMPLETA: ['La família ja té dos persones', 'La familia ya tiene dos personas'],
    CONFIRMACION_REQUERIDA: ['Escriu SUPRIMIR per a confirmar', 'Escribe SUPRIMIR para confirmar'],
    CESE_PREVIO: ['Qui forma part de la Junta ha de cessar abans', 'Quien forma parte de la Junta debe cesar antes'],
    TIENE_DATOS: ['Té dades associades. Tanca-ho en lloc d’esborrar-ho', 'Tiene datos asociados. Ciérralo en lugar de borrarlo'],
    BORRAR_EN_DRIVE: ['Este document ve del Drive. Lleva’l de la carpeta', 'Este documento viene del Drive. Quítalo de la carpeta'],
    ENLACE_INVALIDO: ['Enllaç no vàlid', 'Enlace no válido'],
    IBAN_INVALIDO: ['IBAN no vàlid', 'IBAN no válido'],
    CABECERAS_INVALIDAS: ['Falten columnes en el text', 'Faltan columnas en el texto'],
    SIN_CARPETAS: ['Les carpetes de Drive no estan preparades. Executa «Revisar y reparar»', 'Las carpetas de Drive no están preparadas. Ejecuta «Revisar y reparar»'],
    VOTACIONES_DESACTIVADAS: ['La votació en l’app està desactivada', 'La votación en la app está desactivada'],
    VOTACION_NO_ABIERTA: ['La votació no està oberta', 'La votación no está abierta'],
    YA_VOTO: ['Ja has votat', 'Ya has votado'],
    VOTO_DELEGADO: ['Has delegat el teu vot', 'Has delegado tu voto'],
    DELEGACION_FUERA_DE_PLAZO: ['Només es pot delegar o canviar la delegació abans de començar', 'Solo se puede delegar o cambiar la delegación antes de empezar'],
    DELEGACION_INVALIDA: ['No pots delegar en tu mateix', 'No puedes delegar en ti mismo'],
    FUERA_DE_CENSO: ['Esta votació es va obrir abans que entrares. No hi pots votar', 'Esta votación se abrió antes de que entraras. No puedes votar en ella'],
    YA_DELEGADO: ['Ja has delegat el vot', 'Ya has delegado el voto'],
    CADENA_DELEGACION: ['No es poden encadenar delegacions', 'No se pueden encadenar delegaciones'],
    LIMITE_DELEGACIONES: ['Eixa persona ja té dos delegacions', 'Esa persona ya tiene dos delegaciones'],
    ESTADO_INVALIDO: ['Canvi d’estat no permés', 'Cambio de estado no permitido'],
    PUNTO_INICIADO: ['La votació ja ha començat. No es pot modificar', 'La votación ya ha empezado. No se puede modificar'],
    ASAMBLEA_CERRADA: ['L’assemblea ja s’ha celebrat', 'La asamblea ya se ha celebrado'],
    ASAMBLEA_CONVOCADA: ['L’assemblea ja està convocada: confirma el canvi i torna a comunicar-lo', 'La asamblea ya está convocada: confirma el cambio y vuelve a comunicarlo'],
    PESTANA_PERDIDA: ['Falta una pestanya del full de dades o la seua fila de títols. No s’ha guardat res. La Junta ho ha de recuperar amb «Revisar y reparar»', 'Falta una pestaña de la hoja de datos o su fila de títulos. No se ha guardado nada. La Junta debe recuperarlo con «Revisar y reparar»'],
    PLAZO_CONVOCATORIA: ['La convocatòria no arribaria a temps a tot el món', 'La convocatoria no llegaría a tiempo a todo el mundo'],
    CUOTA_PARA_VOTAR: ['Per a votar cal haver pagat la quota d’este curs', 'Para votar hay que haber pagado la cuota de este curso'],
    CARGO_EXISTE: ['Eixa persona ja està en la Junta', 'Esa persona ya está en la Junta'],
    ULTIMA_PRESIDENCIA: ['Sempre ha d’haver-hi algú en Presidència. Afig abans qui la rellevarà', 'Siempre debe haber alguien en Presidencia. Añade antes a quien la relevará'],
    SIN_PUNTOS: ['Afig almenys un punt abans de convocar', 'Añade al menos un punto antes de convocar'],
  };

  function fallo(codigo, detalle) {
    const e = new Error(codigo);
    e.codigo = codigo;
    e.detalle = detalle || '';
    return e;
  }
  const tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------- Conversión y validación ----------
  const sinTildes = (s) => String(s == null ? '' : s).toLowerCase().replace(/[áà]/g, 'a').replace(/[éè]/g, 'e').replace(/[íï]/g, 'i').replace(/[óò]/g, 'o').replace(/[úü]/g, 'u').replace(/ç/g, 'c').trim();
  const mayus = (x) => sinTildes(x).toUpperCase();
  function num(x) {
    if (typeof x === 'number') return isFinite(x) ? x : NaN;
    let s = String(x == null ? '' : x).replace(/€|EUR(?:OS?)?|\s/gi, '');
    if (s === '') return NaN;
    if (s.indexOf(',') >= 0) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    // Sin coma, un punto seguido de tres cifras separa los miles: «3.000» son tres mil. «12.50» y «0.125» siguen siendo decimales.
    else if (/^[+-]?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }
  const centimos = (n) => Math.round(n * 100) / 100;
  function siNo(x) {
    if (typeof x === 'boolean') return x ? 'SI' : 'NO';
    const s = mayus(x);
    if (['SI', 'S', 'TRUE', 'VERDADERO', 'VERTADER', 'X', '1'].indexOf(s) >= 0) return 'SI';
    if (['NO', 'N', 'FALSE', 'FALSO', 'FALS', '0'].indexOf(s) >= 0) return 'NO';
    return '';
  }
  function fechaIso(x) {
    const s = String(x == null ? '' : x).trim();
    let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(s);
    if (m) m = [s, m[1], ('0' + m[2]).slice(-2), ('0' + m[3]).slice(-2)];
    else {
      const d = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(s);
      if (d) m = [s, d[3].length === 2 ? '20' + d[3] : d[3], ('0' + d[2]).slice(-2), ('0' + d[1]).slice(-2)];
    }
    if (!m) return '';
    const f = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return f.getUTCMonth() === +m[2] - 1 && f.getUTCDate() === +m[3] ? m[1] + '-' + m[2] + '-' + m[3] : '';
  }

  function luhn(d) {
    let suma = 0; let alt = false;
    for (let i = d.length - 1; i >= 0; i--) { let n = Number(d[i]); if (alt) { n *= 2; if (n > 9) n -= 9; } suma += n; alt = !alt; }
    return suma % 10 === 0;
  }
  function ibanValido(x) {
    const c = String(x).replace(/[\s.-]/g, '').toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(c)) return false;
    const r = (c.slice(4) + c.slice(0, 4)).replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
    let resto = 0;
    for (let i = 0; i < r.length; i++) resto = (resto * 10 + Number(r[i])) % 97;
    return resto === 1;
  }
  // Evita que alguien escriba una cuenta o una tarjeta en un texto libre.
  function datoBancario(t) {
    const tarjetas = t.match(/\d[\d .-]{11,24}\d/g) || [];
    // Dos teléfonos seguidos no son una tarjeta.
    if (tarjetas.some((x) => { if (x.split(/\s+/).every((p) => /^(\+?34)?[6-9]\d{8}$/.test(p))) return false; const d = x.replace(/\D/g, ''); return d.length >= 13 && d.length <= 19 && /^[3-6]/.test(d) && luhn(d); })) return true;
    const ibanes = t.toUpperCase().match(/[A-Z]{2}\d{2}(?:[\s.-]*\d){12,26}/g) || [];
    return ibanes.some((x) => {
      const c = x.replace(/[\s.-]/g, '');
      for (let n = 16; n <= c.length; n++) if (ibanValido(c.slice(0, n))) return true;
      return false;
    });
  }

  function texto(x, campo, max, opcional) {
    if (typeof x === 'number') x = String(x);
    if (x == null || x === '') { if (opcional) return ''; throw fallo('CAMPO_INVALIDO', campo); }
    if (typeof x !== 'string') throw fallo('CAMPO_INVALIDO', campo);
    const s = x.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
    if ((!s && !opcional) || s.length > max) throw fallo('CAMPO_INVALIDO', campo);
    if (datoBancario(s)) throw fallo('DATO_BANCARIO', campo);
    return s;
  }
  const linea = (x, campo, max, opcional) => texto(x, campo, max, opcional).replace(/\s+/g, ' ');
  const limpiarCorreo = (x) => String(x == null ? '' : x).trim().toLowerCase();
  // Un solo destinatario: sin comas, espacios ni signos que permitan colar otra dirección.
  function correo(x) {
    const s = typeof x === 'string' ? limpiarCorreo(x) : '';
    if (s.length > 120 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)) throw fallo('CAMPO_INVALIDO', 'email');
    return s;
  }
  function telefono(x) {
    if (x == null || x === '') return '';
    const s = String(x).replace(/[\s.-]/g, '');
    if (!/^((\+34)?[6-9]\d{8}|\+(?!34)\d{8,15})$/.test(s)) throw fallo('CAMPO_INVALIDO', 'telefono');
    return s;
  }
  function entero(x, campo, min, max) {
    const n = num(x);
    if (!(n >= min && n <= max) || Math.floor(n) !== n) throw fallo('CAMPO_INVALIDO', campo);
    return n;
  }
  function euros(x, campo, min, max) {
    const n = num(x);
    if (!(n >= min && n <= max)) throw fallo('CAMPO_INVALIDO', campo);
    return centimos(n);
  }
  function uno(x, campo, valores) {
    const s = mayus(x);
    if (valores.indexOf(s) < 0) throw fallo('CAMPO_INVALIDO', campo);
    return s;
  }
  function identificador(x) {
    if (typeof x !== 'string' && typeof x !== 'number') throw fallo('CAMPO_INVALIDO', 'id');
    const s = String(x);
    if (!s || s.length > 80) throw fallo('CAMPO_INVALIDO', 'id');
    return s;
  }
  function enlace(x, dominios) {
    const s = String(x == null ? '' : x).trim();
    const m = /^https:\/\/([a-z0-9.-]+)(?:[/?#][^\s"'<>\\]*)?$/i.exec(s);
    if (!m || s.length > 500) throw fallo('ENLACE_INVALIDO');
    if (dominios && dominios.indexOf(m[1].toLowerCase()) < 0) throw fallo('ENLACE_INVALIDO');
    return s;
  }
  function alumno(a, conId) {
    if (!a || typeof a !== 'object') throw fallo('CAMPO_INVALIDO', 'alumnos');
    // Formulario cerrado: cualquier otro campo (salud, NEE, observaciones) se rechaza.
    const permitidos = ['nombre', 'apellidos', 'etapa', 'nivel', 'grupo'].concat(conId ? ['id', 'familiaId'] : []);
    Object.keys(a).forEach((k) => { if (permitidos.indexOf(k) < 0) throw fallo('CAMPO_INVALIDO', k.slice(0, 40)); });
    const etapa = uno(a.etapa, 'etapa', Object.keys(ETAPAS));
    const nivel = num(a.nivel);
    if (ETAPAS[etapa].indexOf(nivel) < 0) throw fallo('CAMPO_INVALIDO', 'nivel');
    return {
      nombre: linea(a.nombre, 'nombre', 60), apellidos: linea(a.apellidos, 'apellidos', 100),
      etapa: etapa, nivel: nivel, grupo: uno(a.grupo, 'grupo', GRUPOS),
    };
  }

  // Campos editables por la Junta: [tipo, obligatorio, valor por defecto].
  const VISIBILIDAD = 'OCULTO|SOCIOS|PUBLICO|JUNTA';
  const ESQUEMAS = {
    avisos: { fecha: ['fecha', false, 'HOY'], titulo_va: ['linea'], titulo_es: ['linea'], texto_va: ['largo'], texto_es: ['largo'], audiencia: ['PUBLICO|SOCIOS', false, 'PUBLICO'], fijado: ['sino', false, 'NO'], adjunto: ['adjunto'] },
    eventos: { fecha: ['fecha', true], hora: ['hora'], lugar: ['linea'], titulo_va: ['linea'], titulo_es: ['linea'], texto_va: ['largo'], texto_es: ['largo'], inscripcion: ['sino', false, 'NO'], plazas: ['entero'], precio: ['euros', false, 0], precio_no_socio: ['euros'], adjunto: ['adjunto'] },
    comedor: { fecha: ['fecha', true], menu_va: ['largo'], menu_es: ['largo'] },
    actividades: { nombre_va: ['linea'], nombre_es: ['linea'], horario: ['linea'], precio: ['euros', false, 0], plazas: ['entero'], abierta: ['sino', false, 'SI'], precio_no_socio: ['euros'] },
    comercios: { nombre: ['linea', true], descuento_va: ['linea'], descuento_es: ['linea'], direccion: ['linea'] },
    documentos: { titulo_va: ['linea'], titulo_es: ['linea'], enlace: ['enlace'], categoria: [Object.keys(CATEGORIAS).join('|'), false, 'OTRO'], audiencia: ['PUBLICO|SOCIOS|JUNTA'], vigente: ['sino', false, 'SI'], publicado: ['sino', false, 'SI'] },
    contactos: { orden: ['entero'], categoria: ['AFA|CENTRO|AYUNTAMIENTO|URGENCIAS|OTRO', false, 'OTRO'], nombre_va: ['linea'], nombre_es: ['linea'], cargo_va: ['linea'], cargo_es: ['linea'], correo: ['correo'], telefono: ['telefono'], web: ['enlace'] },
    productos: { nombre_va: ['linea'], nombre_es: ['linea'], precio: ['euros'], tallas: ['linea'], disponible: ['sino', false, 'SI'], descripcion_va: ['largo'], descripcion_es: ['largo'], venta: ['SOLICITUD|PAGO', false, 'PAGO'], adjunto: ['adjunto'], fecha_limite: ['fecha'] },
    sorteos: { nombre_va: ['linea'], nombre_es: ['linea'], numero: ['linea', true], fecha: ['fecha', true], precio_papeleta: ['euros', true], donativo: ['euros', false, 0], disponibles: ['entero'], virtual_desde: ['entero'], virtual_hasta: ['entero'], premio_papeleta: ['euros'], abierto: ['sino', false, 'SI'] },
    encuestas: { pregunta_va: ['linea'], pregunta_es: ['linea'], opciones: ['opciones', true], abierta: ['sino', false, 'SI'] },
    turnos: { titulo_va: ['linea'], titulo_es: ['linea'], fecha: ['fecha'], hora: ['hora'], lugar: ['linea'], plazas: ['entero'], abierta: ['sino', false, 'SI'] },
    movimientos: { fecha: ['fecha', false, 'HOY'], tipo: ['INGRESO|GASTO', true], concepto: ['linea', true], importe: ['euros', true], partida: ['linea'], publicado: ['sino', false, 'NO'] },
    escritos: { n: ['linea'], fecha: ['fecha', true], frente: ['linea', true], destinatario: ['linea'], asunto: ['linea', true], registro: ['linea'], expediente: ['linea'], estado: ['linea'], vencimiento: ['fecha'], resumen_va: ['largo'], resumen_es: ['largo'], enlace: ['enlace'], audiencia: [VISIBILIDAD, false, 'OCULTO'] },
    reclamaciones: { frente: ['linea', true], titulo_va: ['linea'], titulo_es: ['linea'], situacion_va: ['largo'], situacion_es: ['largo'], siguiente_paso_va: ['largo'], siguiente_paso_es: ['largo'], audiencia: [VISIBILIDAD, false, 'OCULTO'] },
    asambleas: { tipo: ['ORDINARIA|EXTRAORDINARIA', false, 'ORDINARIA'], titulo_va: ['linea'], titulo_es: ['linea'], fecha: ['fecha', true], hora: ['hora', true], segunda_hora: ['hora'], lugar: ['linea', true], orden_del_dia_va: ['largo'], orden_del_dia_es: ['largo'], documentos: ['documentos'] },
    puntos: { asambleaId: ['id', true], orden: ['entero'], titulo_va: ['linea'], titulo_es: ['linea'], mayoria: ['SIMPLE|DOS_TERCIOS', false, 'SIMPLE'], secreto: ['sino'], opciones: ['opciones'] },
  };
  // Nombre de cada dato tal como lo ve la persona: [valencià, castellano].
  const NOMBRE_CAMPO = {
    adjunto: ['fitxer', 'archivo'], alumnos: ['fills i filles', 'hijos e hijas'], apellidos: ['cognoms', 'apellidos'], asunto: ['assumpte', 'asunto'],
    cantidad: ['quantitat', 'cantidad'], cargo: ['càrrec', 'cargo'], categoria: ['categoria', 'categoría'], comprador: ['persona que compra', 'persona que compra'],
    concepto: ['concepte', 'concepto'], contacto: ['contacte', 'contacto'], correo: ['correu', 'correo'], email: ['correu', 'correo'], enlace: ['enllaç', 'enlace'],
    fecha: ['data', 'fecha'], fecha_limite: ['data límit', 'fecha límite'], hora: ['hora', 'hora'], importe: ['import', 'importe'], lugar: ['lloc', 'lugar'], menu: ['menú', 'menú'], motivo: ['motiu', 'motivo'],
    nivel: ['curs', 'curso'], nombre: ['nom', 'nombre'], numero: ['número', 'número'], opcion: ['opció', 'opción'], opciones: ['opcions', 'opciones'],
    personas: ['persones', 'personas'], plazas: ['places', 'plazas'], precio: ['preu', 'precio'], precio_no_socio: ['preu per a no socis', 'precio para no socios'],
    precio_papeleta: ['preu de la papereta', 'precio de la papeleta'], pregunta: ['pregunta', 'pregunta'], respuesta: ['resposta', 'respuesta'],
    talla: ['talla', 'talla'], tallas: ['talles', 'tallas'], telefono: ['telèfon', 'teléfono'], texto: ['text', 'texto'], titulo: ['títol', 'título'],
  };
  // Al menos un idioma es obligatorio; el otro se rellena con el mismo texto.
  const BILINGUE = ['titulo', 'nombre', 'pregunta', 'menu', 'descuento'];
  // Textos que pueden quedar vacíos: si solo se escriben en un idioma, el otro los copia.
  const BILINGUE_OPCIONAL = ['texto', 'descripcion', 'cargo', 'orden_del_dia', 'situacion', 'siguiente_paso', 'resumen'];

  function validarCampo(tipo, valor, campo) {
    switch (tipo) {
      case 'fecha': { const f = fechaIso(valor); if (!f) throw fallo('CAMPO_INVALIDO', campo); return f; }
      case 'hora': { const m = /^([01]?\d|2[0-3])[:.]([0-5]\d)(?::\d\d)?\s*h?$/i.exec(String(valor).trim()); if (!m) throw fallo('CAMPO_INVALIDO', campo); return ('0' + m[1]).slice(-2) + ':' + m[2]; }
      case 'linea': return linea(valor, campo, 300);
      case 'largo': return texto(valor, campo, 5000);
      case 'adjunto': { const s = String(valor); if (!/^(img|pdf):[A-Za-z0-9_-]{5,100}$/.test(s) && !(/^web:[a-z0-9/_-]{3,120}\.(?:jpg|jpeg|png|webp)$/i.test(s) && s.indexOf('..') < 0)) throw fallo('CAMPO_INVALIDO', campo); return s; }
      case 'documentos': { const s = texto(valor, campo, 1000); if (/(javascript|data|vbscript|http):/i.test(s)) throw fallo('ENLACE_INVALIDO'); return s; }
      case 'euros': return euros(valor, campo, 0, 1000000);
      case 'entero': return entero(valor, campo, 0, 100000);
      case 'sino': { const s = siNo(valor); if (!s) throw fallo('CAMPO_INVALIDO', campo); return s; }
      case 'enlace': return enlace(valor);
      case 'correo': return correo(valor);
      case 'telefono': { const s = String(valor).replace(/[\s.-]/g, ''); if (!/^\+?\d{3,15}$/.test(s)) throw fallo('CAMPO_INVALIDO', campo); return s; }
      case 'id': return identificador(valor);
      case 'opciones': {
        const o = opcionesDe(Array.isArray(valor) ? valor.join(';') : linea(valor, campo, 1000));
        if (o.length < 2 || o.length > 12) throw fallo('CAMPO_INVALIDO', campo);
        return o.join(';');
      }
      default: return uno(valor, campo, tipo.split('|'));
    }
  }
  function opcionesDe(s) {
    const out = [];
    String(s).split(';').forEach((x) => { const t = x.trim(); if (t && out.indexOf(t) < 0) out.push(t); });
    return out;
  }
  const vacio = (x) => x == null || (typeof x === 'string' && x.trim() === '');
  function validarFila(tabla, fila, previa, hoy) {
    if (!fila || typeof fila !== 'object') throw fallo('CAMPO_INVALIDO', 'fila');
    const esquema = ESQUEMAS[tabla];
    const out = {};
    Object.keys(esquema).forEach((k) => {
      const def = esquema[k];
      if (!tiene(fila, k)) {
        if (previa) return;
        out[k] = '';
      } else out[k] = vacio(fila[k]) ? '' : validarCampo(def[0], fila[k], k);
      if (out[k] === '' && def[2] !== undefined) out[k] = def[2] === 'HOY' ? hoy : def[2];
      if (out[k] === '' && def[1]) throw fallo('CAMPO_INVALIDO', k);
    });
    const final = Object.assign({}, previa || {}, out);
    BILINGUE.concat(BILINGUE_OPCIONAL).forEach((b) => {
      const va = b + '_va'; const es = b + '_es';
      if (!tiene(esquema, va)) return;
      // Si el valenciano era la copia del castellano y solo cambia este, la copia lo sigue.
      if (previa && previa[va] === previa[es] && final[va] === previa[va] && final[es] !== previa[es]) { final[va] = final[es]; out[va] = final[es]; }
      if (!final[va] && !final[es]) { if (b === 'descuento' || BILINGUE_OPCIONAL.indexOf(b) >= 0) return; throw fallo('CAMPO_INVALIDO', es); }
      if (!final[va]) out[va] = final[es];
      if (!final[es]) out[es] = final[va];
    });
    if (tabla === 'puntos') {
      // Con opciones gana la más votada. Si no se dice otra cosa el voto es secreto: suele ser una elección.
      if (final.opciones && final.mayoria === 'DOS_TERCIOS') throw fallo('CAMPO_INVALIDO', 'mayoria');
      if (final.opciones && opcionesDe(final.opciones).some((o) => ['SI', 'NO', 'ABSTENCION'].indexOf(sinTildes(o).toUpperCase()) >= 0)) throw fallo('CAMPO_INVALIDO', 'opciones');
      if (!final.secreto) out.secreto = final.opciones ? 'SI' : 'NO';
    }
    if (tabla === 'documentos' && !final.audiencia) out.audiencia = CATEGORIAS[final.categoria][0];
    return out;
  }

  // ---------- Lectura de textos pegados (banco, registro de escritos, socios) ----------
  function celdas(renglon, sep) {
    const out = []; let c = ''; let dentro = false;
    for (let i = 0; i < renglon.length; i++) {
      const ch = renglon[i];
      if (dentro) { if (ch === '"') { if (renglon[i + 1] === '"') { c += '"'; i++; } else dentro = false; } else c += ch; }
      else if (ch === '"' && c.trim() === '') { dentro = true; c = ''; }
      else if (ch === sep) { out.push(c.trim()); c = ''; }
      else c += ch;
    }
    out.push(c.trim());
    return out;
  }
  function renglones(t, max) {
    if (typeof t !== 'string' || !t.trim()) throw fallo('CAMPO_INVALIDO', 'texto');
    const r = t.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter((x) => x.trim());
    if (r.length > max) throw fallo('LIMITE');
    return r;
  }
  const separador = (l) => (l.indexOf('\t') >= 0 ? '\t' : l.indexOf(';') >= 0 ? ';' : ',');

  // «20,50» sin comillas en un fichero separado por comas se parte en dos celdas. Devuelve la parte entera, o ''.
  function decimalPartido(l) {
    const m = /(?:^|,)\s*([+-]?\d[\d.]*),\d{2}\s*(?:€|EUR(?:OS?)?)?\s*(?=,|$)/i.exec(l.replace(/"(?:[^"]|"")*"/g, 'x').replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{4}\b/g, 'x'));
    return m ? m[1] : '';
  }
  // Ingresos de un extracto. No depende de un formato concreto: usa la cabecera si la hay y, si no, el primer importe de la línea.
  // Una línea con fecha cuyo importe no se puede leer con seguridad no se adivina: se cuenta en noLeidas.
  function leerBanco(t, max) {
    const NUMERO = /(?:^|[^\d.,/-])([+-]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}|[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})(?![.,]?\d)/;
    const DECIMAL = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}\s*(?:€|EUR)?$/i;
    const out = []; let col = -1; let ancho = 0; let noLeidas = 0;
    renglones(t, max).forEach((bruto) => {
      // Cualquier IBAN o CCC se descarta antes de mirar la línea.
      const l = bruto.replace(/\b[A-Z]{2}\d{2}(?:[ .-]?\d{2,4}){3,8}/gi, ' ').replace(/\d{4}[ -]?\d{4}[ -]?\d{2}[ -]?\d{10}/g, ' ');
      const sep = separador(l); const c = celdas(l, sep);
      const claves = c.map(sinTildes);
      if (!/\d/.test(l) && claves.some((k) => /import|abono|haber|ingres|amount/.test(k))) {
        col = claves.map((k) => /abono|haber|ingres/.test(k)).indexOf(true);
        if (col < 0) col = claves.map((k) => /import|amount/.test(k)).indexOf(true);
        ancho = c.length;
        return;
      }
      let importe = NaN;
      const f = /\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4}/.exec(l);
      // Una línea sin fecha que habla de saldo es de la cabecera del banco, no un ingreso.
      // Con año de dos cifras es un ingreso, salvo que la línea empiece hablando del saldo.
      const fechaCorta = c.some((x) => /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2}$/.test(x.trim()));
      if (!f && claves.some((k) => /\bsaldo\b/.test(k)) && (!fechaCorta || /\bsaldo\b/.test(claves[0]))) return;
      const partido = sep === ',' ? decimalPartido(l) : '';
      if (partido) { if (partido[0] !== '-') noLeidas++; return; }
      if (col >= 0 && c.length === ancho) {
        if (vacio(c[col])) return; // columna de abonos vacía: es un gasto
        importe = num(c[col]);
      } else if (col >= 0 && sep === ',') importe = NaN; // sobran o faltan celdas: no se sabe cuál es el importe
      else {
        const m = NUMERO.exec(l);
        if (m) importe = num(m[1]);
        else { const e = c.filter((x) => DECIMAL.test(x))[0] || c.filter((x) => /^[+-]?\d{1,5}\s*(€|EUR)?$/i.test(x))[0]; if (e) importe = num(e); }
      }
      if (isNaN(importe) && f && c.length >= 3) noLeidas++;
      if (!(importe > 0)) return; // gastos, saldos y líneas sin importe
      out.push({ importe: centimos(importe), fecha: f ? fechaIso(f[0]) : '', linea: l });
    });
    return { ingresos: out, noLeidas: noLeidas };
  }
  function referenciasEn(l) {
    const out = []; const re = /AFA[\s\-_.]*([2-9A-HJ-NP-Z]{5})(?![A-Z0-9])/g; const s = l.toUpperCase(); let m;
    while ((m = re.exec(s))) { out.push('AFA-' + m[1]); re.lastIndex = m.index + 3; }
    return out;
  }

  // ---------- Hora peninsular ----------
  function ultimoDomingo(anyo, mes) {
    const d = new Date(Date.UTC(anyo, mes + 1, 0, 1));
    d.setUTCDate(d.getUTCDate() - d.getUTCDay());
    return d.getTime();
  }
  function local(fecha) {
    const t = fecha.getTime(); const y = fecha.getUTCFullYear();
    const verano = t >= ultimoDomingo(y, 2) && t < ultimoDomingo(y, 9);
    return new Date(t + (verano ? 2 : 1) * 60 * MIN).toISOString();
  }
  function sumarDias(iso, n) { return new Date(Date.parse(iso + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10); }

  const hex = (s) => { let o = ''; for (let i = 0; i < s.length; i++) o += ('0' + s.charCodeAt(i).toString(16)).slice(-2); return o; };
  const deHex = (h) => { let o = ''; for (let i = 0; i < h.length; i += 2) o += String.fromCharCode(parseInt(h.substr(i, 2), 16)); return o; };
  function coincide(a, b) {
    a = String(a); b = String(b);
    if (!a || a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
  }
  const importeTexto = (n) => Number(n).toFixed(2).replace('.', ',') + ' €';
  const enlaceWhatsapp = (t) => 'https://wa.me/?text=' + encodeURIComponent(t);
  function cargoClave(c) {
    const s = sinTildes(c);
    if (/^(vice[\s-]*)?presiden[tc]/.test(s)) return 'PRESIDENCIA';
    if (/^(vice[\s-]*)?tr?esor/.test(s)) return 'TESORERIA';
    if (/^(vice[\s-]*)?secretar/.test(s)) return 'SECRETARIA';
    return 'OTRO';
  }
  // «2026-10-13 Estatutos_aprobados.pdf» → «Estatutos aprobados»
  function tituloFichero(n) {
    return String(n).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/^\s*\d{4}[-_.]\d{2}([-_.]\d{2})?[\s_-]*/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 250) || String(n).slice(0, 250);
  }

  function crearApi(env) {
    const L = Object.assign({}, LIMITES, env.limites || {});
    const ms = () => env.ahora().getTime();
    const hoy = () => local(env.ahora()).slice(0, 10);
    const nuevoId = () => env.aleatorio().slice(0, 20);
    const azar = (n) => parseInt(env.aleatorio().slice(0, 12), 16) % n;

    // ---------- Errores: se anotan en la pestaña «errores» y la app sigue ----------
    let notas = [];
    const anotar = (donde, detalle) => { if (notas.length < 40) notas.push({ donde: donde, detalle: String(detalle).slice(0, 300) }); };
    function guardarNotas() {
      const n = notas; notas = [];
      if (!n.length) return;
      try {
        const ya = {};
        env.db.leer('errores').forEach((e) => { ya[e.donde + '|' + e.detalle] = true; });
        n.forEach((e) => {
          const k = e.donde + '|' + e.detalle;
          if (ya[k]) return;
          ya[k] = true;
          env.db.insertar('errores', { id: nuevoId(), fecha: env.ahora().toISOString(), donde: e.donde, detalle: e.detalle });
        });
      } catch (x) { /* si ni siquiera se puede anotar, la app sigue */ }
    }

    // ---------- Acceso a tablas ----------
    let cache = {};
    // La Junta escribe a mano en la hoja: se interpreta lo que se pueda y una fila mal escrita se salta y se anota.
    function normalizar(t, f) {
      const donde = 'Pestaña ' + t + (f._fila ? ', fila ' + f._fila : '');
      const r = {};
      TABLAS[t].forEach((k) => { r[k] = f[k] == null ? '' : f[k]; });
      r.id = String(r.id);
      if (TABLAS[t].every((k) => k === 'id' || vacio(r[k]))) return null;
      if (ESQUEMAS[t]) {
        if (t === 'documentos' && vacio(r.publicado)) r.publicado = 'NO';
        let v;
        try { v = validarFila(t, r, null, ''); } catch (e) { anotar(donde, 'Fila no usada. Revisa la columna «' + (e.detalle || 'enlace') + '»: falta o está mal escrita'); return null; }
        const o = Object.assign(r, v);
        if (t === 'asambleas' || t === 'puntos') o.estado = estadoDe(t, o, donde) || ESTADOS[t][0];
        ['presentes', 'representados'].forEach((k) => { if (tiene(o, k)) { const n = num(o[k]); o[k] = n >= 0 ? n : ''; } });
        ['convocada', 'actualizado'].forEach((k) => { if (tiene(o, k)) o[k] = fechaIso(o[k]); });
        return o;
      }
      const o = {};
      let mal = '';
      TABLAS[t].forEach((k) => {
        const v = r[k];
        if (NUMERICAS.indexOf(k) >= 0) {
          const n = num(v);
          o[k] = isNaN(n) ? '' : n;
          // Una cuota mal escrita no deja fuera a la familia: paga la general.
          if (t === 'familias') { if (n < 0) o[k] = ''; if (o[k] === '' && !vacio(v)) anotar(donde, 'La cuota de la familia no se entiende. Paga la general'); } else if (isNaN(n) && !vacio(v)) mal = k;
        } else if (SINO.indexOf(k) >= 0) o[k] = siNo(v) || 'NO';
        else if (k === 'fecha' && ['envios', 'cola_correos', 'auditoria', 'errores'].indexOf(t) < 0) {
          o[k] = fechaIso(v);
          if (!o[k] && !vacio(v)) anotar(donde, 'La fecha no se entiende');
        } else if (k === 'email' || k === 'votante' || k === 'delegante' || k === 'representante') o[k] = limpiarCorreo(v);
        else if (['tipo', 'metodo', 'etapa', 'grupo'].indexOf(k) >= 0 || (k === 'respuesta' && t === 'asistencias')) o[k] = mayus(v);
        else o[k] = String(v).trim();
      });
      if (mal) { anotar(donde, 'Fila no usada. Revisa la columna «' + mal + '»: no es un número'); return null; }
      if (ESTADOS[t]) o.estado = estadoDe(t, o, donde);
      return o;
    }
    function estadoDe(t, o, donde) {
      const e = mayus(o.estado).replace(/\s+/g, '_');
      if (t === 'familias' && /^SOCI/.test(e)) return 'SOCIA';
      if (e && ESTADOS[t].indexOf(e) < 0) { anotar(donde, 'El estado no es válido. Usa: ' + ESTADOS[t].join(', ')); return ''; }
      return e;
    }
    function leer(t) {
      if (!cache[t]) cache[t] = env.db.leer(t).map((f) => normalizar(t, f)).filter(Boolean);
      return cache[t].map((f) => Object.assign({}, f));
    }
    function preparar(t, datos) {
      const f = {};
      TABLAS[t].forEach((k) => { f[k] = tiene(datos, k) && datos[k] != null ? datos[k] : ''; });
      if (!f.id) f.id = nuevoId();
      return f;
    }
    function insertar(t, datos) {
      const f = preparar(t, datos);
      env.db.insertar(t, f);
      delete cache[t];
      return f;
    }
    function insertarVarios(t, lista) {
      if (!lista.length) return;
      const fs = lista.map((x) => preparar(t, x));
      if (env.db.insertarVarios) env.db.insertarVarios(t, fs); else fs.forEach((f) => env.db.insertar(t, f));
      delete cache[t];
    }
    function actualizar(t, f, cambios) { env.db.actualizar(t, f.id, cambios); delete cache[t]; return Object.assign({}, f, cambios); }
    // Varias filas: una sola comprobación en la hoja. `cambios` puede depender de cada fila.
    function actualizarVarios(t, filas, cambios) {
      if (!filas.length) return;
      const lista = filas.map((f, i) => ({ id: f.id, cambios: typeof cambios === 'function' ? cambios(f, i) : cambios }));
      if (env.db.actualizarVarios) env.db.actualizarVarios(t, lista); else lista.forEach((x) => env.db.actualizar(t, x.id, x.cambios));
      delete cache[t];
    }
    function borrar(t, id) { env.db.borrar(t, id); delete cache[t]; }
    function borrarVarios(t, ids) { if (env.db.borrarVarios) env.db.borrarVarios(t, ids); else ids.forEach((id) => env.db.borrar(t, id)); delete cache[t]; }
    const borrarSi = (t, cond) => { const ids = leer(t).filter(cond).map((x) => x.id); if (ids.length) borrarVarios(t, ids); };
    function porId(t, id) {
      const x = identificador(id);
      const f = leer(t).filter((r) => r.id === x)[0];
      if (!f) throw fallo('NO_ENCONTRADO');
      return f;
    }
    const auditar = (actor, accion, objeto) => insertar('auditoria', { fecha: env.ahora().toISOString(), actor: actor, accion: accion, objeto: objeto });
    // Si una sección falla, el resto se muestra igual.
    let seccionCaida = false;
    function seccion(nombre, fn, defecto) {
      try { return fn(); } catch (e) { seccionCaida = true; anotar('Sección ' + nombre, e && e.message); return defecto; }
    }

    let cfg = null;
    function config() {
      if (cfg) return cfg;
      const c = {};
      Object.keys(CONFIG_INICIAL).forEach((k) => { c[k] = CONFIG_INICIAL[k][0]; });
      leer('config').forEach((f) => {
        const k = sinTildes(f.clave || f.id).replace(/\s+/g, '_');
        if (!tiene(c, k)) return;
        const v = f.valor;
        // Un valor mal escrito no se usa: se queda el de fábrica y se anota.
        try { c[k] = validarConfig(k, v); } catch (e) {
          anotar('Pestaña config', 'El valor de «' + k + '» no es válido'); if (k === 'iban') c[k] = '';
          // Ante la duda, la beta se queda cerrada: un «Activada» escrito a mano no la abre a todos.
          if (k === 'beta_cerrada' && String(v).trim()) c[k] = 'SI';
          if (k === 'beta_probadores') c[k] = String(v).split(/[\s,;]+/).map((x) => { try { return correo(x); } catch (y) { return ''; } }).filter(Boolean).join(', ');
        }
      });
      c.cuota = num(c.cuota);
      cfg = c;
      return c;
    }
    function validarConfig(clave, v) {
      const s = String(v == null ? '' : v).trim();
      if (clave === 'cuota') return String(euros(s, clave, 0.01, 1000));
      if (clave === 'curso') {
        const m = /^(\d{4})\s*[-/]\s*(?:20)?(\d{2})$/.exec(s);
        if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) throw fallo('CAMPO_INVALIDO', clave);
        return m[1] + '-' + m[2];
      }
      if (clave === 'correo') return correo(s);
      if (clave === 'dias_reserva_loteria') return String(entero(s, clave, 1, 60));
      if (clave === 'dias_convocatoria') return String(entero(s, clave, 0, 60));
      if (clave === 'voto_valido' || clave === 'gracia_voto' || clave === 'votaciones' || clave === 'beta_cerrada') { const x = siNo(s); if (!x) throw fallo('CAMPO_INVALIDO', clave); return x; }
      if (s === '') return '';
      if (clave === 'beta_probadores') {
        const lista = s.split(/[\s,;]+/).filter(Boolean).map(correo);
        if (lista.length > 50) throw fallo('CAMPO_INVALIDO', clave);
        return lista.join(', ');
      }
      if (clave === 'gracia_renovacion') {
        // «31/10», o la fecha entera si la hoja la ha convertido.
        const f = fechaIso(s) || fechaIso(s + '/2028');
        if (!f) throw fallo('CAMPO_INVALIDO', clave);
        return f.slice(8, 10) + '/' + f.slice(5, 7);
      }
      if (clave === 'iban') {
        if (env.demo && /^ES00[0 ]+$/.test(s)) return s;
        if (!ibanValido(s)) throw fallo('IBAN_INVALIDO');
        return s.replace(/[\s.-]/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
      }
      if (clave === 'objetivo_campana') return String(euros(s, clave, 0, 1000000));
      if (/^paypal_/.test(clave)) return enlace(s, ['www.paypal.com', 'paypal.com']);
      if (clave === 'whatsapp_canal') return enlace(s, ['whatsapp.com', 'www.whatsapp.com', 'chat.whatsapp.com', 'wa.me', 'api.whatsapp.com']);
      if (clave === 'whatsapp_contacto') {
        const t = s.replace(/[\s.+-]/g, '');
        if (!/^\d{9,15}$/.test(t)) throw fallo('CAMPO_INVALIDO', clave);
        return t.length === 9 ? '34' + t : t;
      }
      if (/^url_/.test(clave)) return enlace(s);
      return texto(s, clave, /^texto_/.test(clave) ? 3000 : 120);
    }

    // ---------- Sesión, familias y personas ----------
    const cargoDe = (email) => leer('junta').filter((j) => j.email === email)[0] || null;
    // Una familia puede tener dos personas: la que hizo el alta y otra invitada. Las dos ven lo mismo.
    function familiaDe(email) {
      const fs = leer('familias');
      const viva = fs.filter((f) => f.email === email && f.estado !== 'BAJA')[0];
      if (viva) return viva;
      const t = leer('tutores').filter((x) => x.email === email && x.estado === 'ACTIVO')[0];
      const deTutor = t && fs.filter((f) => f.id === t.familiaId && f.estado !== 'BAJA')[0];
      return deTutor || fs.filter((f) => f.email === email)[0] || null;
    }
    // Es socia quien ha pagado el curso vigente. Quien pagó el anterior lo sigue siendo hasta la fecha de gracia, renueve o no.
    const cursoAnterior = (c) => (Number(c.slice(0, 4)) - 1) + '-' + c.slice(2, 4);
    function finGracia() {
      const c = config();
      return c.gracia_renovacion ? c.curso.slice(0, 4) + '-' + c.gracia_renovacion.split('/').reverse().join('-') : '';
    }
    let pagadas = { de: null, familias: {} };
    function pagoCurso(f, curso) {
      const filas = cache.pagos || (leer('pagos'), cache.pagos);
      if (pagadas.de !== filas || pagadas.curso !== curso) {
        pagadas = { de: filas, curso: curso, familias: {} };
        filas.forEach((p) => { if (p.tipo === 'CUOTA' && p.refId === curso && p.estado === 'CONFIRMADO') pagadas.familias[p.familiaId] = true; });
      }
      return pagadas.familias[f.id] === true;
    }
    // Lo que paga cada familia: la cuota general, una reducida o nada (art. 11.7).
    const cuotaDe = (f) => (typeof f.cuota === 'number' && f.cuota >= 0 ? f.cuota : config().cuota);
    const exenta = (f) => cuotaDe(f) === 0;
    // Curso por el que hoy es socia, o vacío si no lo es.
    function cursoSocia(f) {
      if (!f || (f.estado !== 'SOCIA' && f.estado !== 'PENDIENTE_PAGO')) return '';
      const curso = config().curso; const antes = cursoAnterior(curso);
      if (f.curso === curso && (f.estado === 'SOCIA' || exenta(f))) return curso;
      if (!(hoy() <= finGracia())) return '';
      return (f.estado === 'SOCIA' && f.curso === antes) || pagoCurso(f, antes) ? antes : '';
    }
    const esSocia = (f) => Boolean(cursoSocia(f));
    // El margen de renovación vale para el carnet y los descuentos. Para votar hay que haber pagado este curso, salvo que la Junta diga otra cosa.
    const puedeVotar = (f) => { const c = cursoSocia(f); return Boolean(c) && (c === config().curso || config().gracia_voto === 'SI'); };
    const debeCuota = (f) => (f.estado === 'PENDIENTE_PAGO' && !(exenta(f) && f.curso === config().curso)) || (f.estado === 'SOCIA' && f.curso !== config().curso);
    // Quien dejó pasar el plazo se enseña como pendiente de pago, aunque la hoja conserve el estado del curso que pagó.
    const familiaVista = (f) => (f ? Object.assign({}, f, { socia: esSocia(f), graciaHasta: esSocia(f) && debeCuota(f) ? finGracia() : '', importeCuota: cuotaDe(f), estado: debeCuota(f) && !esSocia(f) ? 'PENDIENTE_PAGO' : f.estado === 'PENDIENTE_PAGO' && !debeCuota(f) ? 'SOCIA' : f.estado }) : f);
    const tutoresDe = (f) => leer('tutores').filter((t) => t.familiaId === f.id);
    // Correos de una familia. Cada persona asociada tiene su voto (art. 19.1).
    const correosDe = (f) => [f.email].concat(tutoresDe(f).filter((t) => t.estado === 'ACTIVO').map((t) => t.email)).filter(Boolean);
    // Avisos voluntarios: cada persona decide por sí misma.
    const correosAvisos = (f) => (f.consentimiento && f.comunicaciones === 'SI' ? [f.email] : []).concat(tutoresDe(f).filter((t) => t.estado === 'ACTIVO' && t.comunicaciones === 'SI').map((t) => t.email));
    // Quien tiene derecho a voto: a quien se convoca y con quien se hace el censo.
    const personasSocias = () => leer('familias').filter(puedeVotar).reduce((l, f) => l.concat(correosDe(f)), []);

    const idSesion = (email) => env.firmar('SESION|' + email).slice(0, 20);
    function versionSesion(email) { const id = idSesion(email); const v = leer('sesiones').filter((x) => x.id === id)[0]; return v ? v.version || 1 : 1; }
    function cerrarSesiones(email) {
      const id = idSesion(email); const v = leer('sesiones').filter((x) => x.id === id)[0];
      if (v) actualizar('sesiones', v, { version: (v.version || 1) + 1 }); else insertar('sesiones', { id: id, version: 2 });
    }
    function crearToken(email) {
      const t = ms();
      const cuerpo = 'v2.' + hex(email) + '.' + t + '.' + (t + L.sesionFamilia) + '.' + versionSesion(email);
      return cuerpo + '.' + env.firmar('TOKEN|' + cuerpo);
    }
    function sesionDe(token) {
      if (!token) throw fallo('SESION_REQUERIDA');
      const m = /^(v2\.([0-9a-f]{2,240})\.(\d{10,16})\.(\d{10,16})\.(\d{1,9}))\.([0-9a-f]+)$/.exec(String(token).slice(0, 600));
      if (!m || !coincide(env.firmar('TOKEN|' + m[1]), m[6])) throw fallo('SESION_REQUERIDA');
      if (!(Number(m[4]) > ms())) throw fallo('SESION_CADUCADA');
      const email = deHex(m[2]);
      if (Number(m[5]) !== versionSesion(email)) throw fallo('SESION_CADUCADA');
      // El rol se lee de la hoja en cada petición: quitar a alguien de la pestaña Junta tiene efecto inmediato.
      const j = cargoDe(email);
      // Beta cerrada: se comprueba en cada petición, así que también corta las sesiones ya abiertas.
      if (!recibe(email)) throw fallo('BETA_CERRADA');
      if (j && ms() - Number(m[3]) > L.sesionJunta) throw fallo('SESION_CADUCADA');
      const f = familiaDe(email);
      return { email: email, rol: j ? 'junta' : 'familia', cargo: j ? j.cargo : '', familia: f, principal: Boolean(f && f.email === email) };
    }
    const betaCerrada = () => config().beta_cerrada === 'SI';
    // En beta solo entran, y solo reciben correo, la Junta y los probadores.
    const recibe = (email) => !betaCerrada() || Boolean(cargoDe(email)) || config().beta_probadores.split(', ').indexOf(email) >= 0;
    function miFamilia(s) {
      if (!s.familia || s.familia.estado === 'BAJA') throw fallo('SIN_FAMILIA');
      if (!s.familia.consentimiento) throw fallo('CONSENTIMIENTO_REQUERIDO'); // importada por la Junta: antes debe aceptar
      return s.familia;
    }
    function socia(s) { if (!esSocia(s.familia)) throw fallo('SOLO_SOCIAS'); return miFamilia(s); }
    const todos = () => mayus(config().junta_todos) === 'SI';
    const tieneCargo = (s, cargos) => todos() || cargos.indexOf(cargoClave(s.cargo)) >= 0;
    function exigirCargo(s, cargos) { if (cargos && !tieneCargo(s, cargos)) throw fallo('CARGO_REQUERIDO'); }

    // ---------- Correo: envío por tandas y cola ----------
    // Con env.diferir (Apps Script) los correos salen después de soltar el candado: mientras se envían 40, la app sigue atendiendo.
    // Antes se apuntan en la cola con la hora en «enviando». Si el envío se corta a medias, la tarea diaria los retoma.
    let salida = [];
    const enCurso = (e) => Boolean(e.enviando) && ms() - Date.parse(e.enviando) < L.enviandoCaduca;
    const cupoCorreo = (max) => Math.max(0, Math.min(max, env.cuotaCorreo ? env.cuotaCorreo() - L.reservaCorreo - leer('cola_correos').filter(enCurso).length : max));
    // Una convocatoria tiene plazo: va antes que lo demás.
    const urge = (e) => /^asamblea:/.test(e.clave);
    const porDia = () => Math.max(1, Math.min(L.correosPorDia, L.correosDeGmail - L.reservaCorreo));
    // Las direcciones escritas a mano en la hoja se revisan: Gmail rechaza las mal formadas y no hay a quién enviar.
    const bienEscrito = (c) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(c);
    function sinEnviar(correos, clave) {
      const ya = {};
      ['envios', 'cola_correos'].forEach((t) => leer(t).forEach((e) => { if (e.clave === clave) ya[e.email] = true; }));
      return correos.filter((c) => {
        if (!c || ya[c]) return false;
        ya[c] = true;
        if (bienEscrito(c)) return true;
        anotar('Correo', 'Dirección mal escrita, no se le envía: ' + c + ' (' + clave + ')');
        return false;
      });
    }
    function cupoPara(clave) {
      // Con una convocatoria en cola, los demás correos esperan detrás.
      return !urge({ clave: clave }) && leer('cola_correos').some((e) => urge(e) && !enCurso(e) && recibe(e.email)) ? 0 : cupoCorreo(L.correosPorTanda);
    }
    // Los enviados quedan delante (anotarEnvios cuenta con ello). El que falla pasa al final y se sigue con los demás; sin cupo, se para.
    function despachar(lote) {
      let n = 0;
      for (let quedan = lote.length; quedan > 0; quedan--) {
        const e = lote[n];
        try { env.enviarCorreo(e.email, e.asunto, e.texto); n++; } catch (x) {
          anotar('Correo', 'No se ha podido enviar un correo. Sigue en cola_correos (' + e.clave + ', fila ' + e.id + ')');
          lote.push(lote.splice(n, 1)[0]);
          if (env.cuotaCorreo && env.cuotaCorreo() < 1) break;
        }
      }
      return n;
    }
    // Lo que se borra o se corrige no puede seguir saliendo desde la cola.
    function retirarDeCola(base, si) { borrarSi('cola_correos', (e) => !enCurso(e) && (e.clave === base || String(e.clave).indexOf(base + ':') === 0) && (!si || si(e))); }
    // Lo enviado pasa de la cola a «envios»; lo que ha fallado se queda en la cola para la próxima vez.
    function anotarEnvios(lote, n) {
      const hechos = lote.slice(0, n); const ahora = env.ahora().toISOString();
      insertarVarios('envios', hechos.map((e) => ({ fecha: ahora, clave: e.clave, email: e.email })));
      borrarVarios('cola_correos', hechos.map((e) => e.id));
      const cola = {}; leer('cola_correos').forEach((e) => { cola[e.id] = e; });
      lote.slice(n).forEach((e) => { if (cola[e.id] && cola[e.id].enviando) actualizar('cola_correos', cola[e.id], { enviando: '' }); });
    }
    function repartir(correos, clave, asunto, cuerpo) { return repartirCada([{ correos: correos, clave: clave, texto: cuerpo }], asunto); }
    // Varios textos distintos en una sola pasada, para no escribir en la hoja una vez por familia.
    function repartirCada(envios, asunto) {
      if (!envios.length) return { enviados: 0, pendientes: 0 };
      const cupo = cupoPara(envios[0].clave); const ahora = env.ahora().toISOString(); const claves = envios.map((e) => e.clave);
      const filas = [].concat(...envios.map((e) => sinEnviar(e.correos.filter(recibe), e.clave).map((c) => ({ id: nuevoId(), fecha: ahora, clave: e.clave, email: c, asunto: asunto, texto: e.texto }))));
      filas.forEach((f, i) => { f.enviando = i < cupo ? ahora : ''; });
      insertarVarios('cola_correos', filas);
      const lote = filas.slice(0, cupo);
      if (lote.length) {
        let n = 0;
        salida.push({ enviar: () => { n = despachar(lote); return true; }, cerrar: (r) => { anotarEnvios(lote, n); if (r.ok && r.data && tiene(r.data, 'enviados') && n < lote.length) { r.data.enviados -= lote.length - n; r.data.pendientes += lote.length - n; } } });
      }
      return { enviados: lote.length, pendientes: leer('cola_correos').filter((e) => claves.indexOf(e.clave) >= 0 && !enCurso(e)).length };
    }
    // Un correo suelto a la dirección del AFA. Si falla, se anota y la acción sigue.
    // Va al correo del AFA, a la cuenta dueña de la app y a Presidencia: así quien cambie el correo desde la app no se queda sin testigos.
    function avisarAfa(asunto, cuerpo, siFalla, ademas) {
      const fijos = presidencias(leer('junta')).map((j) => j.email);
      const todos = [config().correo, env.propietario ? env.propietario() : '', ademas].concat(fijos).map(limpiarCorreo).filter((x, i, l) => x && l.indexOf(x) === i);
      todos.forEach((a) => salida.push({ enviar: () => { try { env.enviarCorreo(a, asunto, cuerpo); return false; } catch (e) { anotar('Correo', siFalla); return true; } }, cerrar: () => {} }));
    }
    // Envía lo que ha dejado preparado la acción. `turno` ejecuta una función con el candado tomado.
    function terminar(r, turno) {
      const l = salida; salida = [];
      const cerrar = l.filter((x) => x.enviar());
      if (cerrar.length) turno(() => { cache = {}; cfg = null; if (env.db.olvidar) env.db.olvidar(); cerrar.forEach((x) => { r = x.cerrar(r) || r; }); guardarNotas(); });
      return r;
    }
    const seguido = (f) => f();
    // Lo llama el activador diario: la víspera de un turno de voluntariado, un recordatorio a quien tiene plaza.
    // La clave lleva turno y fecha: no se repite, y en la cola caduca con el turno.
    const claveTurno = (t) => 'turno:' + t.id + ':' + t.fecha;
    function apuntadosA(t) {
      const ids = leer('apuntados').filter((x) => x.turnoId === t.id && x.estado === 'APUNTADO').map((x) => x.familiaId);
      return [].concat(...leer('familias').filter((f) => f.estado !== 'BAJA' && ids.indexOf(f.id) >= 0).map(correosDe));
    }
    function recordarTurnos() {
      cache = {}; cfg = null;
      // También los de hoy: si ayer no corrió la tarea, aún se llega.
      const desde = hoy(); const manana = sumarDias(desde, 1);
      const envios = leer('turnos').filter((t) => t.fecha === desde || t.fecha === manana).map((t) => {
        const datos = (titulo) => titulo + ' · ' + t.fecha.split('-').reverse().join('/') + (t.hora ? ' · ' + t.hora : '') + (t.lugar ? ' · ' + t.lugar : '');
        return { correos: apuntadosA(t), clave: claveTurno(t), texto: 'Recordatorio: tienes un turno de voluntariado.\n' + datos(t.titulo_es || t.titulo_va) + '\nSi no puedes ir, date de baja en la app.\n\n—\n\nRecordatori: tens un torn de voluntariat.\n' + datos(t.titulo_va || t.titulo_es) + '\nSi no pots anar, dona’t de baixa en l’app.' + pie('#/voluntariado') };
      });
      const r = repartirCada(envios, 'AFA: recordatorio de turno / recordatori de torn');
      guardarNotas();
      if (!env.diferir) terminar({}, seguido);
      return r;
    }
    // ---------- Plazo de pago de la tienda ----------
    const DIAS_PAGO_TIENDA = 7; const AVISO_PAGO_TIENDA = 2; const MARGEN_TRANSFERENCIA = 3;
    const esDia = (d) => d.split('-').reverse().join('/');
    // Los pedidos sin pagar de cada familia que vencen ese día.
    // La fecha puede haberse cambiado a mano en la hoja: se normaliza, y la que no se entienda no anula nada.
    const porVencer = () => leer('pedidos').filter((x) => x.estado === 'PENDIENTE' && x.limite_pago)
      .map((x) => Object.assign({}, x, { limite_pago: fechaIso(x.limite_pago) })).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.limite_pago));
    // Familias con dinero de la tienda a la vista (transferencia en el banco, aunque junte varios pedidos, o cobro sin enlazar):
    // a esas no se les anula ni se les recuerda; lo resuelve Tesorería.
    function conDineroTienda() {
      const enBanco = {}; bancoPendiente().forEach((b) => String(b.referencia || '').split(/\s+/).forEach((r) => { if (r) enBanco[r] = true; }));
      const con = {};
      leer('pagos').filter((p) => p.tipo === 'TIENDA').forEach((p) => {
        if ((p.estado === 'PENDIENTE' && enBanco[p.referencia]) || (p.estado === 'CONFIRMADO' && !p.refId)) con[p.familiaId] = true;
      });
      return con;
    }
    const claveAvisoPago = (x) => 'tiendapago:' + x.familiaId + ':' + x.limite_pago;
    function avisosTienda(lista, clave, textos, asunto) {
      const fams = {}; leer('familias').filter((f) => f.estado !== 'BAJA').forEach((f) => { fams[f.id] = f; });
      const nombres = {}; leer('productos').forEach((x) => { nombres[x.id] = x; });
      const grupos = {}; lista.filter((x) => fams[x.familiaId]).forEach((x) => { (grupos[clave(x)] = grupos[clave(x)] || []).push(x); });
      const envios = Object.keys(grupos).map((k) => {
        const xs = grupos[k];
        const lineas = (lengua) => xs.map((x) => { const pr = nombres[x.productoId] || {}; return '• ' + x.cantidad + ' × ' + (pr['nombre_' + lengua] || pr.nombre_es || pr.nombre_va || '') + (x.talla ? ' (' + x.talla + ')' : ''); }).join('\n');
        return { correos: correosDe(fams[xs[0].familiaId]), clave: k, texto: textos(xs[0], lineas) + pie('#/tienda') };
      });
      repartirCada(envios, asunto);
    }
    function recordarPagosTienda() {
      cache = {}; cfg = null;
      const hasta = sumarDias(hoy(), AVISO_PAGO_TIENDA);
      const con = conDineroTienda();
      const lista = porVencer().filter((x) => x.limite_pago >= hoy() && x.limite_pago <= hasta && !con[x.familiaId]);
      avisosTienda(lista, claveAvisoPago, (x, lineas) => 'Tens fins al ' + esDia(x.limite_pago) + ' per a pagar la teua comanda. Si no, s’anul·la:\n' + lineas('va') + '\n\n—\n\nTienes hasta el ' + esDia(x.limite_pago) + ' para pagar tu pedido. Si no, se anula:\n' + lineas('es'), 'AFA: queda poco para pagar tu pedido / queda poc per a pagar la comanda');
      guardarNotas();
      if (!env.diferir) terminar({}, seguido);
      return { recordados: lista.length };
    }
    // Vencido el plazo se anula. No si la transferencia ya está en el banco o PayPal tiene el dinero.
    function caducarTienda() {
      cache = {}; cfg = null;
      const con = conDineroTienda();
      const pagos = {}; leer('pagos').filter((p) => p.tipo === 'TIENDA').forEach((p) => { if (p.estado === 'PENDIENTE' || p.estado === 'CONFIRMADO') pagos[p.refId] = p; });
      const anulados = [];
      porVencer().forEach((x) => {
        const p = pagos[x.id];
        if (p && p.estado === 'CONFIRMADO') return void actualizar('pedidos', x, { estado: 'PAGADO' });
        const margen = p && p.metodo === 'TRANSFERENCIA' ? MARGEN_TRANSFERENCIA : 0;
        if (sumarDias(x.limite_pago, margen) >= hoy() || con[x.familiaId]) return;
        try { anularPedido(x, 'caducidad'); anulados.push(x); } catch (e) { if (!e.codigo) throw e; }
      });
      avisosTienda(anulados, (x) => 'tiendaanulado:' + x.familiaId + ':' + hoy(), (x, lineas) => 'S’ha anul·lat la comanda per no estar pagada dins del termini:\n' + lineas('va') + '\n\n—\n\nSe ha anulado el pedido por no estar pagado en plazo:\n' + lineas('es'), 'AFA: pedido anulado / comanda anul·lada');
      guardarNotas();
      if (!env.diferir) terminar({}, seguido);
      return { caducados: anulados.length };
    }
    // Lo llama el activador diario: sigue con lo que quedó en cola.
    function procesarCola(turno) {
      turno = turno || seguido;
      let lote = []; let r = null;
      const limpiar = () => { cache = {}; cfg = null; if (env.db.olvidar) env.db.olvidar(); };
      turno(() => {
        limpiar();
        const limite = ms() - 60 * DIA;
        borrarVarios('envios', leer('envios').filter((e) => Date.parse(e.fecha) < limite).slice(0, 100).map((e) => e.id));
        const quiere = {}; const debe = {};
        leer('familias').filter((f) => f.estado !== 'BAJA').forEach((f) => {
          correosAvisos(f).forEach((c) => { quiere[c] = true; });
          if (debeCuota(f)) correosDe(f).forEach((c) => { debe[c] = true; });
        });
        // Quien haya retirado el permiso o pagado la cuota mientras tanto ya no lo recibe.
        const sobra = (e) => !bienEscrito(e.email) || (/^(aviso|texto|evento|sorteo|encuesta):/.test(e.clave) && !quiere[e.email]) || (/^cuota:/.test(e.clave) && !debe[e.email]);
        const turnos = {}; leer('turnos').filter((t) => !(t.fecha < hoy())).forEach((t) => { turnos[claveTurno(t)] = apuntadosA(t); });
        const pasado = (e) => /^turno:/.test(e.clave) && !(turnos[e.clave] || []).includes(e.email);
        // El recordatorio de pago de la tienda no sale si mientras tanto se pagó o se anuló.
        const porPagar = {}; const famsTienda = {}; leer('familias').forEach((f) => { famsTienda[f.id] = f; });
        porVencer().filter((x) => x.limite_pago >= hoy() && famsTienda[x.familiaId]).forEach((x) => { porPagar[claveAvisoPago(x)] = correosDe(famsTienda[x.familiaId]); });
        const pagado = (e) => /^tiendapago:/.test(e.clave) && !(porPagar[e.clave] || []).includes(e.email);
        // La petición de pago (tienda:familia:…) se quita solo si a esa familia ya no le queda nada pendiente.
        const conPendiente = {}; leer('pedidos').forEach((x) => { if (x.estado === 'PENDIENTE') conPendiente[x.familiaId] = true; });
        const cerrado = (e) => { const k = e.clave.split(':'); return k[0] === 'tienda' && Boolean(famsTienda[k[1]]) && !conPendiente[k[1]]; };
        borrarVarios('cola_correos', leer('cola_correos').filter((e) => sobra(e) || pasado(e) || pagado(e) || cerrado(e)).map((e) => e.id));
        const cola = leer('cola_correos').filter((e) => !enCurso(e) && recibe(e.email));
        // Primero las convocatorias, luego los turnos, que caducan, y después lo demás.
        const orden = (e) => (urge(e) ? 0 : /^turno:/.test(e.clave) ? 1 : 2);
        lote = cola.slice().sort((a, b) => orden(a) - orden(b)).slice(0, cupoCorreo(L.correosPorDia));
      });
      const n = despachar(lote);
      turno(() => { limpiar(); anotarEnvios(lote, n); r = { enviados: n, pendientes: leer('cola_correos').length }; guardarNotas(); });
      return r;
    }
    function urlApp(ruta) {
      const base = String(config().url_app || '').replace(/index\.html$/i, '');
      if (!base) return '';
      if (!ruta) return base;
      const r = /^#\/[a-z0-9._-]+(?:\?[a-z0-9._%&=-]+)?$/i.exec(String(ruta).trim());
      if (!r) return base;
      return base.replace(/\/?$/, '/') + r[0];
    }
    const pie = (ruta) => (config().url_app ? '\n\n' + urlApp(ruta) : '') + '\n\nAFA CEIP Mediterráneo · Famílies que fan escola';
    const BAJA_CORREO = '\n\n—\nPots deixar de rebre estos correus en l’app, en les teues preferències.\nPuedes dejar de recibir estos correos en la app, en tus preferencias.';

    // ---------- Plazas y lista de espera ----------
    const LISTAS = {
      inscripciones: ['actividades', 'actividadId', 'ACTIVA'], apuntados: ['turnos', 'turnoId', 'APUNTADO'], asistentes: ['eventos', 'eventoId', 'APUNTADO'],
    };
    const cuantas = (x) => x.personas || 1;
    const pagadoDe = (id) => leer('pagos').some((p) => p.refId === id && p.estado === 'CONFIRMADO');
    function plazas(t, padre) {
      const def = LISTAS[t];
      const filas = leer(t).filter((x) => x[def[1]] === padre.id);
      const ocupadas = filas.filter((x) => x.estado === def[2]).reduce((n, x) => n + cuantas(x), 0);
      return { ocupadas: ocupadas, libres: padre.plazas === '' ? null : Math.max(0, padre.plazas - ocupadas), espera: filas.filter((x) => x.estado === 'ESPERA').length };
    }
    function entrarEnLista(t, padre, datos) {
      const p = plazas(t, padre);
      const cabe = p.libres === null || (p.libres >= cuantas(datos) && p.espera === 0);
      const f = Object.assign({ estado: cabe ? LISTAS[t][2] : 'ESPERA' }, datos);
      f[LISTAS[t][1]] = padre.id;
      // Quien se dio de baja habiendo pagado recupera su plaza: no se le cobra otra vez.
      const antes = leer(t).filter((x) => x.estado === 'BAJA' && x[LISTAS[t][1]] === padre.id && x.familiaId === f.familiaId && x.alumnoId === f.alumnoId && cuantas(datos) <= cuantas(x) && pagadoDe(x.id))[0];
      if (antes && cabe) return actualizar(t, antes, f);
      // Si toca esperar, pasa al final de la cola (la cola va por orden de fila) conservando su número y su pago.
      if (antes) { borrar(t, antes.id); return insertar(t, Object.assign({}, antes, f, { id: antes.id })); }
      return insertar(t, f);
    }
    // Al quedar una plaza libre entra la primera familia que espera, por orden.
    function promover(t, padreId) {
      const def = LISTAS[t];
      const padre = leer(def[0]).filter((x) => x.id === padreId)[0];
      if (!padre) return;
      const cola = leer(t).filter((x) => x[def[1]] === padreId && x.estado === 'ESPERA');
      for (let i = 0; i < cola.length; i++) {
        const p = plazas(t, padre);
        if (p.libres !== null && p.libres < cuantas(cola[i])) return;
        actualizar(t, cola[i], { estado: def[2] });
        const f = leer('familias').filter((x) => x.id === cola[i].familiaId)[0];
        const va = padre.titulo_va || padre.nombre_va; const es = padre.titulo_es || padre.nombre_es;
        if (f && f.estado !== 'BAJA') repartir([f.email], 'plaza:' + cola[i].id, 'AFA: ja tens plaça / ya tienes plaza', 'Ja tens plaça en: ' + va + '\n\nYa tienes plaza en: ' + es + pie());
      }
    }
    const precioPara = (f, x) => (esSocia(f) || x.precio_no_socio === '' ? x.precio : x.precio_no_socio) || 0;

    // ---------- Pagos ----------
    // Recibos, referencias y movimientos se leen en bruto: una fila mal escrita también cuenta para no repetirlos.
    const pagosEnBruto = () => env.db.leer('pagos');
    function siguienteRecibo() {
      const anyo = hoy().slice(0, 4);
      let max = 0;
      pagosEnBruto().forEach((p) => { const m = /^\s*(\d{4})-(\d{4,})\s*$/.exec(p.recibo); if (m && m[1] === anyo) max = Math.max(max, Number(m[2])); });
      const n = String(max + 1);
      return anyo + '-' + ('000' + n).slice(-Math.max(4, n.length));
    }
    function nuevaReferencia() {
      const usadas = {};
      pagosEnBruto().forEach((p) => { usadas[p.referencia] = true; });
      for (;;) {
        let r = 'AFA-';
        for (let i = 0; i < 5; i++) r += ALFABETO[azar(ALFABETO.length)];
        if (!usadas[r]) return r;
      }
    }
    // Qué se paga y cuánto. El importe sale de la hoja, nunca del cliente (salvo el donativo libre).
    function calcularPago(tipo, fam, refId, importe) {
      const pagos = leer('pagos').filter((p) => p.familiaId === fam.id && p.tipo === tipo);
      const de = (ref, estado) => pagos.filter((p) => p.refId === ref && p.estado === estado)[0] || null;
      if (tipo === 'CUOTA') {
        const curso = config().curso;
        if (de(curso, 'CONFIRMADO')) throw fallo('YA_PAGADA');
        if (exenta(fam)) throw fallo('NADA_QUE_PAGAR');
        return { refId: curso, concepto: 'Cuota ' + curso + ' ' + fam.ref, importe: cuotaDe(fam), pendiente: de(curso, 'PENDIENTE') };
      }
      if (tipo === 'CAMPANA') {
        return { refId: '', concepto: 'Donativo campaña ' + fam.ref, importe: euros(importe, 'importe', 1, 5000), pendiente: null, abiertos: pagos.filter((p) => p.estado === 'PENDIENTE').length };
      }
      if (tipo === 'TIENDA') {
        const p = porId('pedidos', refId);
        if (p.familiaId !== fam.id) throw fallo('NO_ENCONTRADO');
        if (p.estado !== 'PENDIENTE' || de(p.id, 'CONFIRMADO')) throw fallo('YA_PAGADA');
        return { refId: p.id, concepto: 'Tienda ' + fam.ref, importe: p.importe, pendiente: de(p.id, 'PENDIENTE') };
      }
      if (tipo === 'ACTIVIDAD' || tipo === 'EVENTO') {
        const t = tipo === 'ACTIVIDAD' ? 'inscripciones' : 'asistentes';
        const def = LISTAS[t]; const x = identificador(refId);
        const mias = leer(t).filter((i) => i.familiaId === fam.id && i.estado !== 'BAJA' && (i.id === x || i[def[1]] === x));
        if (!mias.length) throw fallo('NO_ENCONTRADO');
        const con = mias.filter((i) => i.estado === def[2]);
        if (!con.length) throw fallo('NADA_QUE_PAGAR'); // en lista de espera no se paga
        const i = con.filter((k) => !de(k.id, 'CONFIRMADO'))[0];
        if (!i) throw fallo('YA_PAGADA');
        const a = porId(def[0], i[def[1]]);
        const total = centimos(precioPara(fam, a) * cuantas(i));
        if (!(total > 0)) throw fallo('NADA_QUE_PAGAR');
        return { refId: i.id, concepto: ((tipo === 'EVENTO' ? 'Evento ' : 'Actividad ') + (a.nombre_es || a.titulo_es)).slice(0, 100) + ' ' + fam.ref, importe: total, pendiente: de(i.id, 'PENDIENTE') };
      }
      // Sirve el sorteo entero o una sola papeleta.
      const x = identificador(refId);
      const mias = leer('papeletas').filter((p) => p.familiaId === fam.id && p.estado === 'RESERVADA' && (p.sorteoId === x || p.id === x));
      const s = porId('sorteos', mias.length ? mias[0].sorteoId : x);
      const libres = mias.filter((p) => !p.pagoId);
      const pendiente = libres.length ? null : pagos.filter((p) => p.estado === 'PENDIENTE' && (p.refId === x || mias.some((m) => m.pagoId === p.id)))[0] || null;
      if (!libres.length && !pendiente) throw fallo('NADA_QUE_PAGAR');
      return { refId: s.id, concepto: 'Lotería ' + libres.length + ' papeletas ' + fam.ref, importe: centimos(libres.length * s.precio_papeleta), papeletas: libres, pendiente: pendiente };
    }
    // Hecho a fecha «dia»; con la fecha del sorteo mal escrita se da por hecho, para no cobrar a ciegas.
    function sorteoHecho(p, dia) {
      const ids = leer('papeletas').filter((x) => x.pagoId === p.id).map((x) => x.sorteoId);
      const sorteos = leer('sorteos');
      return ids.some((id) => { const x = sorteos.filter((y) => y.id === id)[0]; return !x || !/^\d{4}-\d{2}-\d{2}$/.test(x.fecha) || x.fecha <= (dia || hoy()); });
    }
    // Ya se soltó lo que se iba a pagar (o la familia se fue): aunque la orden siga aprobada, no se captura.
    function soltado(p) {
      if (p.familiaId && !leer('familias').some((f) => f.id === p.familiaId && f.estado !== 'BAJA')) return true;
      if (p.tipo === 'ACTIVIDAD' || p.tipo === 'EVENTO') return !leer(p.tipo === 'ACTIVIDAD' ? 'inscripciones' : 'asistentes').some((x) => x.id === p.refId && x.estado !== 'BAJA');
      if (p.tipo === 'TIENDA' && p.refId) return !leer('pedidos').some((x) => x.id === p.refId && x.estado !== 'ANULADO');
      return false;
    }
    // Antes de soltar un pago pendiente se mira si PayPal ya lo ha cobrado.
    // Con mirar=true nunca se captura: quien se da de baja o rechaza un pago no puede acabar cobrando.
    function sinCobrarEnPaypal(pagos, mirar) {
      pagos.filter((p) => p.paypal_orden && env.paypal).forEach((p) => {
        try { comprobarPaypal(p, mirar); } catch (e) { if (e.codigo !== 'PAYPAL_NO_COMPLETADO') throw e; return; }
        throw fallo('YA_PAGADA');
      });
    }
    // Para lo que no puede quedarse a medias (borrar la cuenta, quitar un hijo): devuelve los pagos que se pueden rechazar.
    // El que PayPal ya cobró queda confirmado, y el que no se ha podido mirar sigue pendiente para la tarea diaria.
    function sinCobro(pagos) {
      return pagos.filter((p) => {
        try { sinCobrarEnPaypal([p], true); return true; } catch (e) { if (!/^(YA_PAGADA|PAYPAL_|IMPORTE_)/.test(e.codigo)) throw e; return false; }
      });
    }
    // Reservas sin pagar que se dejan: quedan ANULADAS y vuelven a estar disponibles. Si iban en un pago pendiente, ese pago se anula
    // y sus otras papeletas siguen reservadas, sin pago.
    function anularPedido(p, actor) {
      const pagos = leer('pagos').filter((x) => x.tipo === 'TIENDA' && x.refId === p.id && x.estado === 'PENDIENTE');
      sinCobrarEnPaypal(pagos, actor !== 'caducidad');
      pagos.forEach((x) => actualizar('pagos', x, { estado: 'RECHAZADO', gestor: actor }));
      auditar(actor, 'pedido.anular', p.id);
      return actualizar('pedidos', p, { estado: 'ANULADO' });
    }
    function anularPapeletas(lista, actor) {
      lista = lista.filter((x) => x.entrega !== 'ENTREGADA');
      if (!lista.length) throw fallo('NO_ENCONTRADO');
      const ids = lista.map((x) => x.pagoId).filter((x, i, l) => x && l.indexOf(x) === i);
      const pagos = leer('pagos').filter((p) => ids.indexOf(p.id) >= 0 && p.estado === 'PENDIENTE');
      // Solo la caducidad automática puede capturar: quien anula a mano no puede acabar cobrando.
      sinCobrarEnPaypal(pagos, actor !== 'caducidad');
      pagos.forEach((p) => {
        actualizarVarios('papeletas', leer('papeletas').filter((x) => x.pagoId === p.id), { pagoId: '' });
        actualizar('pagos', p, { estado: 'RECHAZADO', gestor: actor });
      });
      actualizarVarios('papeletas', lista, { estado: 'ANULADA', pagoId: '' });
      insertarVarios('auditoria', lista.map((x) => ({ fecha: env.ahora().toISOString(), actor: actor, accion: 'papeleta.anular', objeto: x.id })));
      return { anuladas: lista.length };
    }
    // Las reservas sin pagar caducan y vuelven a la venta. Si la familia ya ha elegido cómo pagar, el plazo cuenta desde ese día,
    // y no caducan si su transferencia ya está en la carpeta Banco. Antes de soltarlas se mira si PayPal las ha cobrado.
    function caducarReservas(sorteoId) {
      const dias = Number(config().dias_reserva_loteria);
      const vence = (fecha) => Boolean(fecha) && sumarDias(fecha, dias) < hoy();
      const pagos = {}; const cobrados = {}; leer('pagos').forEach((p) => { if (p.estado === 'PENDIENTE') pagos[p.id] = p; else if (p.estado === 'CONFIRMADO') cobrados[p.id] = true; });
      const enBanco = {}; bancoPendiente().forEach((b) => { if (b.referencia) enBanco[b.referencia] = true; });
      const grupos = {};
      leer('papeletas').filter((x) => x.estado === 'RESERVADA' && x.entrega !== 'ENTREGADA' && (!sorteoId || x.sorteoId === sorteoId)).forEach((x) => {
        // Si el pago consta confirmado, la papeleta está pagada aunque la segunda escritura no llegara.
        if (cobrados[x.pagoId]) return void actualizar('papeletas', x, { estado: 'PAGADA' });
        const p = pagos[x.pagoId];
        if (p ? vence(p.fecha) && !enBanco[p.referencia] : vence(x.fecha)) (grupos[p ? p.id : ''] = grupos[p ? p.id : ''] || []).push(x);
      });
      let n = 0;
      Object.keys(grupos).forEach((k) => { try { n += anularPapeletas(grupos[k], 'caducidad').anuladas; } catch (e) { if (!e.codigo) throw e; } });
      return { caducadas: n };
    }
    function crearPago(f, tipo, c, metodo) {
      const p = insertar('pagos', { fecha: hoy(), familiaId: f.id, tipo: tipo, refId: c.refId, concepto: c.concepto, importe: c.importe, metodo: metodo, estado: 'PENDIENTE', referencia: nuevaReferencia() });
      actualizarVarios('papeletas', (c.papeletas || []), { pagoId: p.id });
      return p;
    }
    function confirmarPago(pago, gestor, extra) {
      const p = actualizar('pagos', pago, Object.assign({ estado: 'CONFIRMADO', recibo: siguienteRecibo(), gestor: gestor }, extra || {}));
      if (p.tipo === 'CUOTA') {
        const f = leer('familias').filter((x) => x.id === p.familiaId)[0];
        // Una familia de baja o suprimida no se reactiva por un pago tardío: el recibo consta y la Junta decide.
        // Tampoco vuelve atrás de curso por cobrar tarde la cuota de uno anterior.
        if (f && f.estado !== 'BAJA' && p.refId >= f.curso) actualizar('familias', f, { estado: 'SOCIA', curso: p.refId, alta: f.alta || hoy() });
      } else if (p.tipo === 'TIENDA' && p.refId) {
        leer('pedidos').filter((x) => x.id === p.refId).forEach((x) => actualizar('pedidos', x, { estado: 'PAGADO' }));
      } else if (p.tipo === 'LOTERIA') {
        actualizarVarios('papeletas', leer('papeletas').filter((x) => x.pagoId === p.id), { estado: 'PAGADA' });
      }
      return p;
    }
    // Un cobro confirmado por error se anula: vuelve atrás lo que dio (cuota, pedido o papeletas) y el ingreso del banco queda libre.
    // El recibo se queda con su número, que no se repite. No devuelve dinero.
    function anularPago(pago, motivo, gestor) {
      const libro = MARCA_LIBRO.exec(pago.motivo || '');
      const p = actualizar('pagos', pago, { estado: 'ANULADO', gestor: gestor, movimiento: '', motivo: libro ? (motivo + ' ' + libro[0].trim()).trim() : motivo });
      if (p.tipo === 'CUOTA') {
        const f = leer('familias').filter((x) => x.id === p.familiaId)[0];
        const cuotas = leer('pagos').filter((x) => x.familiaId === p.familiaId && x.tipo === 'CUOTA' && x.estado === 'CONFIRMADO');
        if (f && f.estado === 'SOCIA' && f.curso === p.refId && !cuotas.some((x) => x.refId === p.refId)) actualizar('familias', f, Object.assign({ estado: 'PENDIENTE_PAGO' }, cuotas.length ? {} : { alta: '' }));
      } else if (p.tipo === 'TIENDA' && p.refId) {
        // Si la prenda ya se había encargado, vuelve a pendiente sin plazo: no se anula sola.
        leer('pedidos').filter((x) => x.id === p.refId && ['PAGADO', 'ENCARGADO', 'LISTO'].indexOf(x.estado) >= 0).forEach((x) => actualizar('pedidos', x, { estado: 'PENDIENTE', limite_pago: x.estado === 'PAGADO' && x.limite_pago ? sumarDias(hoy(), DIAS_PAGO_TIENDA) : '' }));
      } else if (p.tipo === 'LOTERIA') {
        // El plazo para pagarlas vuelve a contar desde hoy.
        actualizarVarios('papeletas', leer('papeletas').filter((x) => x.pagoId === p.id && x.estado === 'PAGADA'), { estado: 'RESERVADA', pagoId: '', fecha: hoy() });
      }
      if (pago.movimiento) leer('banco').filter((b) => b.id === pago.movimiento && b.estado === 'CONFIRMADO').forEach((b) => actualizar('banco', b, { estado: 'PENDIENTE' }));
      return p;
    }
    // Lo mismo ya consta cobrado con otro apunte: no se confirma dos veces.
    const yaCobrado = (p) => p.tipo !== 'CAMPANA' && p.tipo !== 'LOTERIA' && Boolean(p.refId)
      && leer('pagos').some((x) => x.id !== p.id && x.familiaId === p.familiaId && x.tipo === p.tipo && x.refId === p.refId && x.estado === 'CONFIRMADO');
    function pagoVista(p) { const o = Object.assign({}, p); delete o.gestor; delete o.movimiento; delete o.paypal_orden; delete o.motivo; return o; }

    // Un pago puede tener varias órdenes abiertas, de la más antigua a la más nueva, separadas por espacios.
    const ordenesDe = (p) => String(p.paypal_orden || '').split(/\s+/).filter(Boolean);
    // Respuestas con las que PayPal deja claro que por esa orden no hay ni habrá cobro.
    const ORDEN_MUERTA = ['VOIDED', 'DECLINED', 'FAILED', 'REFUNDED'];
    const ordenPerdida = (e) => Boolean(e) && [400, 403, 404, 410, 422].indexOf(e.estado) >= 0;
    // PayPal: solo se confirma con una captura COMPLETED, en euros, por el importe exacto y de este mismo pago.
    // El dinero solo se mueve al capturar aquí, orden por orden. Ante una cobrada, en trámite o que no responde se para:
    // así nunca se cobran dos órdenes del mismo pago.
    function comprobarPaypal(p, mirar) {
      if (p.estado !== 'PENDIENTE') return p;
      const ordenes = ordenesDe(p); const vivas = [];
      if (!ordenes.length) throw fallo('PAYPAL_NO_COMPLETADO');
      // Si ya consta cobrado por otra vía no se captura el dinero.
      if (!mirar && yaCobrado(p)) throw fallo('YA_PAGADA');
      // Hecho el sorteo solo se mira: capturar sería cobrar un décimo con el resultado ya sabido.
      // Con transferencia elegida tampoco: la familia paga por otra vía y se cobraría dos veces.
      const soloMirar = mirar === true || p.metodo === 'TRANSFERENCIA' || soltado(p) || sorteoHecho(p);
      // La que está en trámite o no responde pasa a mirarse la primera: así no se captura antes una orden anterior.
      const primera = (i) => { if (i) actualizar('pagos', p, { paypal_orden: [ordenes[i]].concat(ordenes.filter((_, j) => j !== i)).join(' ') }); };
      for (let i = 0; i < ordenes.length; i++) {
        let r;
        try { r = env.paypal.comprobar(ordenes[i], soloMirar); } catch (e) {
          if (ordenPerdida(e)) continue;
          anotar('PayPal', e && e.message); primera(i); throw fallo('PAYPAL_ERROR');
        }
        const estado = r ? r.estado : '';
        if (estado === 'PENDING') { primera(i); throw fallo('PAYPAL_EN_CURSO'); }
        if (estado !== 'COMPLETED') { if (ORDEN_MUERTA.indexOf(estado) < 0) vivas.push(ordenes[i]); continue; }
        if (r.moneda !== 'EUR' || centimos(num(r.importe)) !== p.importe || r.pagoId !== p.id) { anotar('PayPal', 'Un cobro no coincide con el pago ' + p.referencia + '. Revísalo a mano'); throw fallo('IMPORTE_NO_COINCIDE'); }
        if (yaCobrado(p)) throw fallo('YA_PAGADA');
        auditar('PayPal', 'pago.confirmar', p.id);
        return confirmarPago(p, 'PayPal', { metodo: 'PAYPAL' });
      }
      if (vivas.length !== ordenes.length) actualizar('pagos', p, { paypal_orden: vivas.join(' ') });
      throw fallo('PAYPAL_NO_COMPLETADO');
    }
    // Lo llama el activador diario: quien pagó en PayPal y no volvió a la app también queda cobrado y con recibo.
    function cobrarPaypal() {
      const r = { confirmados: 0, pendientes: 0 };
      if (!env.paypal) return r;
      leer('pagos').filter((p) => p.estado === 'PENDIENTE' && p.paypal_orden).forEach((p) => {
        try { comprobarPaypal(p); r.confirmados++; } catch (e) { r.pendientes++; if (!e.codigo) anotar('PayPal', e.message); }
      });
      guardarNotas();
      return r;
    }
    function pagoAccesible(s, id) {
      const p = porId('pagos', id);
      const suyo = s.familia && s.familia.estado !== 'BAJA' && p.familiaId === s.familia.id;
      if (!suyo && !(s.rol === 'junta' && tieneCargo(s, TESORERIA))) throw fallo('NO_ENCONTRADO');
      return p;
    }

    // ---------- Banco ----------
    // De cada ingreso solo quedan fecha, importe y referencia, con una huella firmada. El texto del banco no se guarda.
    function movimientosDe(t) {
      const refs = {}; const veces = {};
      pagosEnBruto().forEach((p) => { if (p.referencia) refs[p.referencia] = true; });
      const leido = leerBanco(t, L.filasImportadas);
      const movs = leido.ingresos.map((m) => {
        const mias = referenciasEn(m.linea).filter((r, i, l) => refs[r] && l.indexOf(r) === i);
        const cent = Math.round(m.importe * 100);
        const base = m.fecha + '|' + cent + '|' + mias.join(' ');
        veces[base] = (veces[base] || 0) + 1;
        const huella = env.firmar('MOV|' + base + '|' + veces[base]).slice(0, 24);
        return { movimiento: huella + '.' + cent + '.' + env.firmar('MOVFIRMA|' + huella + '|' + cent).slice(0, 24), fecha: m.fecha, importe: m.importe, referencia: mias.join(' ') };
      });
      return { movs: movs, noLeidas: leido.noLeidas };
    }
    // El cliente devuelve tal cual el movimiento que recibió; la clave va firmada y manda sobre lo demás.
    const verMovimiento = (m) => ({ fecha: m.fecha, importe: m.importe, referencia: m.referencia, clave: m.movimiento });
    function leerMovimiento(x) {
      if (x && typeof x === 'object') x = x.clave;
      const m = /^([0-9a-f]{24})\.(\d{1,9})\.([0-9a-f]{24})$/.exec(String(x));
      if (!m || !coincide(env.firmar('MOVFIRMA|' + m[1] + '|' + m[2]).slice(0, 24), m[3])) throw fallo('MOVIMIENTO_INVALIDO');
      return { huella: m[1], importe: Number(m[2]) / 100 };
    }
    const huellasUsadas = () => { const u = {}; pagosEnBruto().forEach((p) => { if (p.movimiento) u[p.movimiento] = true; }); return u; };
    function clasificar(movs) {
      const pagos = leer('pagos'); const usadas = huellasUsadas(); const refFam = {};
      leer('familias').forEach((f) => { refFam[f.id] = f.ref; });
      const out = { confirmables: [], dudosos: [], sinPago: [], noEncontrados: [], yaConfirmados: 0 };
      const vistos = {};
      const ficha = (p) => ({ id: p.id, pagoId: p.id, referencia: p.referencia, concepto: p.concepto, familia: refFam[p.familiaId] || '', importePago: p.importe });
      movs.forEach((m) => {
        if (usadas[m.movimiento.split('.')[0]]) { out.yaConfirmados++; return; }
        const base = { movimiento: verMovimiento(m), fecha: m.fecha, importe: m.importe };
        const refs = m.referencia ? m.referencia.split(' ') : [];
        const p = refs.length ? pagos.filter((x) => x.referencia === refs[0])[0] : null;
        if (!p) {
          out.sinPago.push(Object.assign(base, { sugerencias: pagos.filter((x) => x.estado === 'PENDIENTE' && x.importe === m.importe).slice(0, 5).map(ficha) }));
          return;
        }
        const motivo = refs.length > 1 ? 'VARIAS_REFERENCIAS' : p.estado === 'RECHAZADO' ? 'PAGO_RECHAZADO' : p.estado === 'ANULADO' ? 'PAGO_ANULADO' : p.estado !== 'PENDIENTE' || yaCobrado(p) ? 'YA_PAGADO'
          : p.importe !== m.importe ? 'IMPORTE_DISTINTO' : vistos[p.id] ? 'INGRESO_REPETIDO' : p.tipo === 'LOTERIA' && sorteoHecho(p, m.fecha) ? 'TRAS_SORTEO' : '';
        vistos[p.id] = true;
        if (motivo) out.dudosos.push(Object.assign(ficha(p), base, { motivo: motivo })); else out.confirmables.push(Object.assign(ficha(p), base));
      });
      out.noEncontrados = pagos.filter((p) => p.estado === 'PENDIENTE' && p.metodo === 'TRANSFERENCIA' && !vistos[p.id]).map(ficha);
      return out;
    }
    const bancoPendiente = () => leer('banco').filter((b) => b.estado === 'PENDIENTE');
    function guardarBanco(movs) {
      const ya = {}; leer('banco').forEach((b) => { ya[b.id] = true; });
      const usadas = huellasUsadas();
      const nuevos = movs.map((m) => Object.assign({ id: m.movimiento.split('.')[0] }, m)).filter((m) => !ya[m.id] && !usadas[m.id]);
      insertarVarios('banco', nuevos.map((m) => ({ id: m.id, fecha: m.fecha, importe: m.importe, referencia: m.referencia, movimiento: m.movimiento, estado: 'PENDIENTE' })));
      return nuevos;
    }

    // ---------- Contenido ----------
    // Con bloque virtual, a la venta hay exactamente esos números.
    const conBloque = (x) => !vacio(x.virtual_desde) && !vacio(x.virtual_hasta);
    const cupo = (x) => (conBloque(x) ? Number(x.virtual_hasta) - Number(x.virtual_desde) + 1 : Number(x.disponibles) || 0);
    // Los primeros n números seguidos libres; si no hay un tramo así, los libres más bajos.
    function numerosLibres(x, filas, n) {
      if (!conBloque(x)) return [];
      const usados = {}; filas.forEach((p) => { if (p.sorteoId === x.id && (p.estado === 'RESERVADA' || p.estado === 'PAGADA') && !vacio(p.participacion)) usados[Number(p.participacion)] = true; });
      const libres = []; let tramo = [];
      for (let i = Number(x.virtual_desde); i <= Number(x.virtual_hasta); i++) {
        if (usados[i]) { tramo = []; continue; }
        libres.push(i); tramo.push(i);
        if (tramo.length === n) return tramo;
      }
      return libres.slice(0, n);
    }
    const ocupan = (filas, id) => filas.filter((x) => x.sorteoId === id && (x.estado === 'RESERVADA' || x.estado === 'PAGADA')).length;
    const conPlazas = (tabla, lista) => leer(tabla).map((x) => Object.assign(x, plazas(lista, x)));
    const conSocios = (s) => Boolean(s && (s.rol === 'junta' || esSocia(s.familia)));
    const visible = (s, audiencia) => audiencia === 'PUBLICO' || (audiencia === 'SOCIOS' && conSocios(s)) || (audiencia === 'JUNTA' && Boolean(s) && s.rol === 'junta');
    const asc = (a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
    function resultadosEncuesta(e, votos) {
      const r = {};
      opcionesDe(e.opciones).forEach((o) => { r[o] = 0; });
      votos.forEach((v) => { if (v.encuestaId === e.id && tiene(r, v.opcion)) r[v.opcion]++; });
      return r;
    }

    // ---------- Carnet ----------
    const firmaCarnet = (f) => env.firmar('CARNET|' + f.id + '|' + f.ref + '|' + cursoSocia(f)).slice(0, 20);
    const carnetDe = (f) => (esSocia(f) ? { codigo: 'AFA.' + f.ref + '.' + cursoSocia(f) + '.' + firmaCarnet(f), ref: f.ref, curso: cursoSocia(f), titular: f.nombre } : null);

    // ---------- Asambleas ----------
    const puntosDe = (id) => leer('puntos').filter((p) => p.asambleaId === id).sort((a, b) => (a.orden || 0) - (b.orden || 0));
    const iniciada = (id) => puntosDe(id).some((p) => p.estado !== 'PENDIENTE');
    // Una delegación solo tiene efecto si las dos personas pueden votar y quien representa no ha delegado a su vez.
    // Al delegar no se avisa de lo contrario, para no revelar quién es socia: si no tiene efecto, quien delegó vota por sí misma.
    function delegacionesEfectivas(asambleaId, puede) {
      const todas = leer('delegaciones').filter((d) => d.asambleaId === asambleaId);
      const efectiva = (d, n) => n < 50 && puede(d.delegante) && puede(d.representante) && !todas.some((x) => x.delegante === d.representante && efectiva(x, n + 1));
      return todas.filter((d) => efectiva(d, 0));
    }
    // El censo se fija al abrir cada votación, con una huella por persona. Así, quitar a alguien y volver a invitarle, cambiar
    // de correo o darse de baja y de alta no da un segundo voto: ni entra en el censo ni se le olvida que ya votó.
    const huellaVoto = (p, email) => 'h' + env.firmar('CENSO|' + p.id + '|' + email).slice(0, 20);
    const lista = (s) => String(s || '').split(/\s+/).filter(Boolean);
    function censoDeHoy(p) {
      const v = {}; personasSocias().forEach((e) => { v[huellaVoto(p, e)] = true; });
      return { id: p.id, asambleaId: p.asambleaId, huellas: Object.keys(v).sort().join(' '), votado: '' };
    }
    // Situación de una persona en un punto: si está en el censo, si ya ha votado y por quién vota.
    function enCenso(p, email) {
      // Si alguien ha abierto el punto a mano en la hoja no hay censo: se fija con el primer voto.
      const fila = leer('censo').filter((x) => x.id === p.id)[0]; const c = fila || censoDeHoy(p);
      const censo = {}; const votado = {};
      lista(c.huellas).forEach((h) => { censo[h] = true; }); lista(c.votado).forEach((h) => { votado[h] = true; });
      const dels = delegacionesEfectivas(p.asambleaId, (e) => censo[huellaVoto(p, e)] === true);
      const mia = huellaVoto(p, email);
      return {
        fila: c, guardado: Boolean(fila), mia: mia, esta: censo[mia] === true, voto: votado[mia] === true, delegado: dels.some((d) => d.delegante === email),
        representa: dels.filter((d) => d.representante === email).map((d) => huellaVoto(p, d.delegante)).filter((h) => !votado[h]),
      };
    }
    const opcionesVoto = (p) => (p.opciones ? opcionesDe(p.opciones).concat('ABSTENCION') : OPCIONES_VOTO);
    // Personas presentes y representadas en la sala, o 0 si la Secretaría aún no lo ha apuntado.
    const enSala = (a) => (a && a.presentes !== '' ? (a.presentes || 0) + (a.representados || 0) : 0);
    function recuento(p, votos, a) {
      const r = {}; opcionesVoto(p).forEach((o) => { r[o] = 0; });
      votos.forEach((v) => { if (v.puntoId === p.id && tiene(r, v.opcion)) r[v.opcion] += v.peso || 1; });
      const total = Object.keys(r).reduce((n, o) => n + r[o], 0);
      const base = { conteo: r, total: total, orientativa: config().voto_valido !== 'SI' };
      if (total === 0) return Object.assign(base, { aprobado: false, resultado: 'SIN_VOTOS' });
      if (p.opciones) {
        // Gana la opción más votada; las abstenciones no cuentan.
        const ops = opcionesDe(p.opciones); const max = Math.max.apply(null, ops.map((o) => r[o]));
        const ganan = ops.filter((o) => max > 0 && r[o] === max);
        return Object.assign(base, { aprobado: ganan.length === 1, resultado: !ganan.length ? 'SIN_VOTOS' : ganan.length === 1 ? 'GANA' : 'EMPATE', ganadora: ganan.join(' / ') });
      }
      if (p.mayoria === 'DOS_TERCIOS') {
        // Dos tercios de las personas presentes o representadas, voten o no (art. 20.2). Sin ese dato no hay resultado.
        const sala = enSala(a);
        if (!sala) return Object.assign(base, { aprobado: false, resultado: 'FALTA_ASISTENCIA' });
        const n = Math.max(sala, total); const si = r.SI * 3 >= n * 2;
        return Object.assign(base, { aprobado: si, resultado: si ? 'APROBADO' : 'RECHAZADO', sobre: n });
      }
      return Object.assign(base, { aprobado: r.SI > r.NO, resultado: r.SI > r.NO ? 'APROBADO' : 'RECHAZADO' });
    }
    function asambleaVisible(id) {
      const a = porId('asambleas', id);
      if (a.estado === 'BORRADOR') throw fallo('NO_ENCONTRADO');
      return a;
    }
    const asambleaAbierta = (a) => { if (a.estado !== 'CONVOCADA') throw fallo('ASAMBLEA_CERRADA'); };
    function ponerAsistencia(asambleaId, s, respuesta) {
      const prev = leer('asistencias').filter((x) => x.asambleaId === asambleaId && x.email === s.email)[0];
      return prev ? actualizar('asistencias', prev, { respuesta: respuesta }) : insertar('asistencias', { asambleaId: asambleaId, familiaId: s.familia.id, email: s.email, respuesta: respuesta });
    }
    // Cómo se participa por medios electrónicos (arts. 17.2 y 19.3 de los Estatutos de 2026). Sin voto válido, se dice que es una consulta.
    function textoMedio(va) {
      const c = config(); const app = c.url_app ? ' (' + c.url_app + ')' : '';
      if (c.voto_valido !== 'SI') {
        return va ? 'En l’app de l’AFA' + app + ' es farà una consulta orientativa sobre estos punts. Els acords es voten en la sala.'
          : 'En la app del AFA' + app + ' se hará una consulta orientativa sobre estos puntos. Los acuerdos se votan en la sala.';
      }
      return va ? 'Vot electrònic: s’habilita l’app de l’AFA' + app + ' per a votar durant l’assemblea. S’entra amb el correu de cada persona associada i un codi personal d’un sol ús. Cada persona vota una vegada. En les votacions secretes no es guarda qui ha votat cada opció.'
        : 'Voto electrónico: se habilita la app del AFA' + app + ' para votar durante la asamblea. Se entra con el correo de cada persona asociada y un código personal de un solo uso. Cada persona vota una vez. En las votaciones secretas no se guarda quién ha votado cada opción.';
    }
    function textoConvocatoriaBloque(a, va) {
      const pts = puntosDe(a.id);
      const l = va ? 'va' : 'es';
      const extra = a.tipo === 'EXTRAORDINARIA';
      return '*' + a['titulo_' + l] + '*\n'
        + (va ? 'Convocatòria d’assemblea ' + (extra ? 'extraordinària' : 'ordinària') : 'Convocatoria de asamblea ' + (extra ? 'extraordinaria' : 'ordinaria')) + '\n'
        + (va ? 'Data: ' : 'Fecha: ') + a.fecha.split('-').reverse().join('/') + '\n'
        + (va ? 'Primera convocatòria: ' : 'Primera convocatoria: ') + a.hora + '\n'
        + (a.segunda_hora ? (va ? 'Segona convocatòria: ' : 'Segunda convocatoria: ') + a.segunda_hora + '\n' : '')
        + (va ? 'Lloc: ' : 'Lugar: ') + a.lugar + '\n\n' + (va ? 'Orde del dia:\n' : 'Orden del día:\n')
        + (a['orden_del_dia_' + l] || a.orden_del_dia_va || a.orden_del_dia_es || pts.map((p, i) => (i + 1) + '. ' + p['titulo_' + l] + (p.opciones ? ' (' + opcionesDe(p.opciones).join(', ') + ')' : '')).join('\n'))
        + (pts.length ? '\n\n' + textoMedio(va) : '');
    }
    function textoConvocatoria(a) {
      return textoConvocatoriaBloque(a, true) + '\n\n—\n\n' + textoConvocatoriaBloque(a, false) + (a.documentos ? '\n\n' + a.documentos : '') + pie('#/asambleas?id=' + encodeURIComponent(a.id));
    }
    function textoConvocatoriaIdioma(a, va) {
      return textoConvocatoriaBloque(a, va) + (a.documentos ? '\n\n' + a.documentos : '') + pie('#/asambleas?id=' + encodeURIComponent(a.id));
    }
    function textoActa(a, l) {
      const va = l === 'va';
      const censo = personasSocias().length;
      const dels = leer('delegaciones').filter((d) => d.asambleaId === a.id).length;
      const van = leer('asistencias').filter((x) => x.asambleaId === a.id && x.respuesta === 'SI').length;
      const votos = leer('votos'); const part = leer('participacion'); const orienta = config().voto_valido !== 'SI';
      const out = [
        (va ? 'ESBORRANY D’ACTA — ' : 'BORRADOR DE ACTA — ') + a['titulo_' + l],
        (va ? 'Data: ' : 'Fecha: ') + a.fecha.split('-').reverse().join('/') + ' · ' + (va ? 'Tipus: ' : 'Tipo: ') + (a.tipo === 'EXTRAORDINARIA' ? (va ? 'extraordinària' : 'extraordinaria') : (va ? 'ordinària' : 'ordinaria')) + ' · ' + (va ? 'Lloc: ' : 'Lugar: ') + a.lugar,
        (va ? 'Primera convocatòria: ' : 'Primera convocatoria: ') + a.hora + (a.segunda_hora ? ' · ' + (va ? 'Segona: ' : 'Segunda: ') + a.segunda_hora : ''),
        (va ? 'Persones sòcies en la data de l’esborrany: ' : 'Personas socias en la fecha del borrador: ') + censo
          + (va ? '. Quòrum en primera convocatòria (un terç): ' : '. Quórum en primera convocatoria (un tercio): ') + Math.ceil(censo / 3),
        (va ? 'Assistència anunciada en l’app: ' : 'Asistencia anunciada en la app: ') + van + (va ? '. Delegacions: ' : '. Delegaciones: ') + dels,
        enSala(a) ? (va ? 'Assistència en la sala: ' : 'Asistencia en la sala: ') + a.presentes + (va ? ' presents i ' : ' presentes y ') + (a.representados || 0) + (va ? ' representades' : ' representadas')
          : va ? 'Assistència en la sala: FALTA. Apunta-la en l’app, en «Assistència en la sala»' : 'Asistencia en la sala: FALTA. Apúntala en la app, en «Asistencia en la sala»',
        orienta ? (va ? 'Les votacions de l’app són una CONSULTA ORIENTATIVA. Els acords són els que s’han votat en la sala' : 'Las votaciones de la app son una CONSULTA ORIENTATIVA. Los acuerdos son los que se han votado en la sala') : null, '',
      ].filter((x) => x !== null);
      puntosDe(a.id).forEach((p, i) => {
        out.push((va ? 'Punt ' : 'Punto ') + (p.orden || i + 1) + '. ' + p['titulo_' + l]);
        out.push('  ' + (p.secreto === 'SI' ? (va ? 'Vot secret' : 'Voto secreto') : (va ? 'Vot obert' : 'Voto abierto')) + ' · '
          + (p.opciones ? (va ? 'opció més votada' : 'opción más votada') : p.mayoria === 'DOS_TERCIOS' ? (va ? 'majoria de dos terços de les persones presents o representades' : 'mayoría de dos tercios de las personas presentes o representadas') : (va ? 'majoria simple' : 'mayoría simple')));
        if (p.estado !== 'CERRADA') { out.push(va ? '  Votació no tancada' : '  Votación no cerrada'); return; }
        const r = recuento(p, votos, a); const c = r.conteo;
        const res = {
          APROBADO: orienta ? (va ? 'majoria a favor en la consulta' : 'mayoría a favor en la consulta') : va ? 'APROVAT' : 'APROBADO',
          RECHAZADO: orienta ? (va ? 'sense majoria a favor en la consulta' : 'sin mayoría a favor en la consulta') : va ? 'REBUTJAT' : 'RECHAZADO',
          SIN_VOTOS: va ? 'SENSE VOTS' : 'SIN VOTOS', EMPATE: (va ? 'EMPAT: ' : 'EMPATE: ') + r.ganadora, GANA: (va ? 'Més votada: ' : 'Más votada: ') + r.ganadora,
          FALTA_ASISTENCIA: va ? 'SENSE RESULTAT: falta l’assistència en la sala' : 'SIN RESULTADO: falta la asistencia en la sala',
        }[r.resultado];
        const abst = (va ? 'Abstencions: ' : 'Abstenciones: ') + c.ABSTENCION;
        out.push('  ' + (p.opciones ? opcionesDe(p.opciones).map((o) => o + ': ' + c[o]).concat(abst).join(' · ') : 'Sí: ' + c.SI + ' · No: ' + c.NO + ' · ' + abst)
          + ' · ' + (va ? 'Votants: ' : 'Votantes: ') + part.filter((x) => x.puntoId === p.id).length + ' → ' + res);
      });
      out.push('', va ? 'La Secretaria ha de completar l’assistència real, els debats i les firmes.' : 'La Secretaría debe completar la asistencia real, los debates y las firmas.');
      return out.join('\n');
    }
    // Al irse una persona: se borran sus delegaciones no empezadas y se quita su nombre de lo ya votado.
    function olvidarVoto(email, anonimo) {
      leer('delegaciones').filter((x) => x.delegante === email || x.representante === email).forEach((x) => {
        if (!iniciada(x.asambleaId)) borrar('delegaciones', x.id);
        else actualizar('delegaciones', x, x.delegante === email ? { delegante: anonimo } : { representante: anonimo });
      });
      ['participacion', 'votos'].forEach((t) => leer(t).filter((x) => x.votante === email).forEach((x) => actualizar(t, x, { votante: anonimo })));
      borrarSi('asistencias', (x) => x.email === email);
    }
    // Quien fue de la Junta deja su correo en los pagos que gestionó y en el registro de cambios: se quita al suprimir sus datos.
    function olvidarRastro(email, anonimo) {
      // Registros antiguos con el correo dentro de un texto.
      env.db.leer('auditoria').forEach((f) => {
        const partes = String(f.objeto || '').split(' ');
        if (f.id !== '' && partes.length > 1 && partes.some((x) => limpiarCorreo(x) === email)) actualizar('auditoria', { id: String(f.id) }, { objeto: partes.map((x) => (limpiarCorreo(x) === email ? anonimo : x)).join(' ') });
      });
      [['pagos', 'gestor'], ['ventas_loteria', 'vendedor'], ['auditoria', 'actor'], ['auditoria', 'objeto']].forEach((x) => {
        env.db.leer(x[0]).filter((f) => f.id !== '' && limpiarCorreo(f[x[1]]) === email).forEach((f) => { const c = {}; c[x[1]] = anonimo; actualizar(x[0], { id: String(f.id) }, c); });
      });
    }

    // ---------- Importaciones ----------
    function importarEscritos(t, actor) {
      const ls = renglones(t, L.filasImportadas);
      const sep = separador(ls[0]);
      const cab = celdas(ls[0], sep).map(sinTildes);
      if (['n', 'fecha', 'frente', 'asunto'].some((k) => cab.indexOf(k) < 0)) throw fallo('CABECERAS_INVALIDAS', 'n, fecha, frente, asunto');
      // Lista cerrada: notas, carpeta y justificante no se leen nunca.
      const campos = ['n', 'fecha', 'frente', 'destinatario', 'asunto', 'registro', 'expediente', 'estado', 'vencimiento'];
      const porN = {}; leer('escritos').forEach((e) => { porN[e.n] = e; });
      const r = { altas: 0, actualizadas: 0, sinCambios: 0, errores: [], revisar: [] };
      const nuevas = [];
      ls.slice(1).forEach((l, i) => {
        const c = celdas(l, sep); const f = {};
        campos.forEach((k) => { const j = cab.indexOf(k); f[k] = j >= 0 && c[j] != null ? c[j].slice(0, 300) : ''; });
        if (!f.n) { r.errores.push({ linea: i + 2, motivo: 'sin número' }); return; }
        if (!fechaIso(f.vencimiento)) f.vencimiento = '';
        const prev = porN[f.n];
        // Lo ya publicado no cambia de texto solo: el asunto nuevo podría llevar datos que nadie ha revisado.
        if (prev && prev.audiencia !== 'OCULTO') {
          // Salvo que se cierre: un estado fijo, sin texto libre, se puede aplicar sin revisar y así deja de salir como plazo.
          const cierra = /^(contestado|respondido|resuelto|archivado|cerrado)( \(\d{1,2}\/\d{1,2}\/\d{4}\))?$/.test(sinTildes(f.estado));
          ['asunto', 'destinatario', 'frente', 'estado', 'registro', 'expediente'].forEach((k) => { if (!(k === 'estado' && cierra) && f[k] !== prev[k]) { if (r.revisar.indexOf(f.n) < 0) r.revisar.push(f.n); delete f[k]; } });
        }
        let v;
        try { v = validarFila('escritos', f, prev || null, hoy()); } catch (e) { r.errores.push({ linea: i + 2, motivo: e.detalle || e.codigo }); return; }
        if (!prev) { v.audiencia = 'OCULTO'; nuevas.push(v); porN[f.n] = v; r.altas++; return; }
        delete v.audiencia;
        if (!prev.id || Object.keys(v).every((k) => String(v[k]) === String(prev[k]))) { r.sinCambios++; return; }
        actualizar('escritos', prev, v);
        r.actualizadas++;
      });
      insertarVarios('escritos', nuevas);
      auditar(actor, 'escritos.importar', r.altas + ' altas, ' + r.actualizadas + ' cambios');
      return r;
    }
    function importarSocios(t, actor) {
      const ls = renglones(t, 1000);
      const sep = separador(ls[0]);
      let orden = { email: 0, nombre: 1, telefono: 2 }; let desde = 0;
      if (ls[0].indexOf('@') < 0) {
        const cab = celdas(ls[0], sep).map(sinTildes);
        const buscar = (re) => cab.map((c) => re.test(c)).indexOf(true);
        orden = { email: buscar(/mail|correo|correu/), nombre: buscar(/^nom/), telefono: buscar(/^tel|movil|mobil/), pagada: buscar(/^pagad/), alumnos: buscar(/^alumn/) };
        if (orden.email < 0 || orden.nombre < 0) throw fallo('CABECERAS_INVALIDAS', 'email, nombre');
        desde = 1;
      }
      const r = { altas: 0, existentes: 0, marcadas: 0, errores: [] };
      const vistos = {}; const enFichero = {}; let max = maxRef(); const nuevas = []; const hijos = []; const apuntes = [];
      // Un mismo alumno: nombre, apellidos, etapa y curso (dos homónimos de cursos distintos no son el mismo).
      const claveHijo = (a) => claveAlumno(a) + '|' + a.etapa + '|' + Number(a.nivel);
      const curso = config().curso;
      const celda = (c, k) => (orden[k] >= 0 && c[orden[k]]) || '';
      // «Nombre|Apellidos|ETAPA|curso|grupo», un hijo detrás de otro separados por «;».
      const marcar = (f) => { if (marcarPagada(f, curso)) r.marcadas++; };
      ls.slice(desde).forEach((l, i) => {
        const c = celdas(l, sep);
        try {
          const pagada = /^si$/.test(sinTildes(celda(c, 'pagada')).trim());
          const suyos = leerHijos(celda(c, 'alumnos'));
          // Sin correo solo sirve una familia pagada con hijos: la reclama quien pida unirse y lo apruebe la Junta.
          const email = !celda(c, 'email') && pagada && suyos.length ? '' : correo(celda(c, 'email'));
          if (orden.alumnos >= 0 && c.length > ls[0].split(sep).length) throw fallo('CAMPO_INVALIDO', 'sobran columnas: entrecomilla la de alumnos');
          const claves = suyos.map(claveHijo);
          const porHijo = leer('alumnos').filter((x) => claves.indexOf(claveHijo(x)) >= 0)[0];
          const porCorreo = email && familiaDe(email);
          const otra = !porCorreo && porHijo && leer('familias').filter((f) => f.id === porHijo.familiaId)[0];
          // El alumno lo pudo declarar cualquiera al darse de alta: por sí solo no convierte a una familia en pagadora.
          if (otra && otra.consentimiento && !cuotaPagada(otra, curso)) throw fallo('CAMPO_INVALIDO', 'El alumno ya consta en una familia con otro correo: ' + otra.ref);
          const ya = porCorreo || otra;
          if (ya && pagada && ya.estado === 'BAJA') throw fallo('CAMPO_INVALIDO', 'está de baja en la app: ' + ya.ref);
          if (ya) {
            r.existentes++;
            if (pagada) marcar(ya);
            if (suyos.length && !leer('alumnos').some((x) => x.familiaId === ya.id)) insertarVarios('alumnos', suyos.map((x) => Object.assign(x, { familiaId: ya.id })));
            return;
          }
          if ((email && vistos[email]) || (!email && claves.some((k) => enFichero[k]))) { r.existentes++; return; }
          vistos[email] = true; claves.forEach((k) => { enFichero[k] = true; });
          let tel = ''; try { tel = telefono(celda(c, 'telefono')); } catch (e) { /* el teléfono es opcional */ }
          // Sin consentimiento: cada familia lo da al entrar y completar el alta.
          nuevas.push({ id: nuevoId(), ref: refFamilia(max + 1), email: email, nombre: linea(c[orden.nombre], 'nombre', 100), telefono: tel, estado: pagada ? 'SOCIA' : 'PENDIENTE_PAGO', curso: curso, comunicaciones: 'NO' });
          suyos.forEach((x) => hijos.push(Object.assign(x, { familiaId: nuevas[nuevas.length - 1].id })));
          if (pagada) apuntes.push(apunteCuota(nuevas[nuevas.length - 1], curso));
          max++; r.altas++;
        } catch (e) { r.errores.push({ linea: i + 1 + desde, motivo: e.detalle || e.codigo }); }
      });
      insertarVarios('familias', nuevas);
      insertarVarios('alumnos', hijos);
      insertarVarios('pagos', apuntes);
      auditar(actor, 'socios.importar', r.altas + ' altas, ' + r.marcadas + ' marcadas como pagadas');
      return r;
    }
    // Apunte a 0 €: deja constancia de la cuota (no se vuelve a cobrar y vale para el margen de renovación) sin sumar dinero.
    const apunteCuota = (f, curso) => ({ fecha: hoy(), familiaId: f.id, tipo: 'CUOTA', refId: curso, concepto: 'Cuota ' + curso + ' abonada antes de la app ' + f.ref, importe: 0, estado: 'CONFIRMADO' });
    const MARCA_LIBRO = /(?:^| )tes:(\d{4}-\d{2}):(F\d+)$/;
    const leerHijos = (x) => String(x || '').split(';').filter((h) => h.trim()).map((h) => { const v = h.split('|').map((y) => y.trim()); return alumno({ nombre: v[0], apellidos: v[1], etapa: v[2], nivel: v[3], grupo: v[4] }); });
    // Un mismo alumno: nombre, apellidos, etapa y curso (dos homónimos de cursos distintos no son el mismo).
    const claveHijo = (a) => claveAlumno(a) + '|' + a.etapa + '|' + Number(a.nivel);
    // Quien ya pagó queda como socia del curso sin apunte de dinero: el ingreso ya consta en la tesorería.
    function marcarPagada(f, curso) {
      if (cuotaPagada(f, curso)) return false;
      const cambia = f.estado !== 'SOCIA' || f.curso !== curso;
      if (cambia) actualizar('familias', f, { estado: 'SOCIA', curso: curso });
      // Un pago con orden de PayPal puede estar ya cobrado: se deja para que lo compruebe Tesorería.
      leer('pagos').filter((p) => p.familiaId === f.id && p.tipo === 'CUOTA' && p.estado === 'PENDIENTE' && !p.paypal_orden).forEach((p) => actualizar('pagos', p, { estado: 'RECHAZADO', motivo: 'Ya pagada antes de la app' }));
      insertar('pagos', apunteCuota(f, curso));
      return cambia;
    }

    // ---------- Libro de tesorería (carpeta «Tesorería») ----------
    // Los dos ficheros los genera «herramientas/exportar_tesoreria.py». Las filas que vienen del libro llevan id «tes-…».
    function tabla(texto, columnas) {
      const ls = renglones(texto, 2000); const sep = separador(ls[0]);
      const cab = celdas(ls[0], sep).map(sinTildes);
      columnas.forEach((k) => { if (cab.indexOf(k) < 0) throw fallo('CABECERAS_INVALIDAS', columnas.join(', ')); });
      const fin = /^fin\t(\d+)\s*$/.exec(ls[ls.length - 1]);
      if (!fin || Number(fin[1]) !== ls.length - 2) throw fallo('CAMPO_INVALIDO', 'fichero incompleto, vuelve a generarlo');
      return ls.slice(1, -1).map((l, i) => { const c = celdas(l, sep); const o = { linea: i + 2 }; columnas.forEach((k) => { o[k] = String(c[cab.indexOf(k)] || '').trim(); }); return o; });
    }
    // Todo o nada: con una línea mala no se toca ninguna cuenta.
    function importarCuentas(texto) {
      const filas = tabla(texto, ['id', 'partida', 'tipo', 'concepto', 'importe', 'fecha']).map((x) => {
        const tipo = mayus(x.tipo); const importe = num(x.importe); const fecha = fechaIso(x.fecha);
        if (!/^[a-z0-9-]{1,40}$/.test(x.id) || !x.partida || !x.concepto || (tipo !== 'INGRESO' && tipo !== 'GASTO') || !(importe >= 0) || !fecha) throw fallo('CAMPO_INVALIDO', 'línea ' + x.linea);
        return { id: 'tes-' + x.id, fecha: fecha, tipo: tipo, concepto: x.concepto.slice(0, 200), importe: centimos(importe), partida: x.partida.slice(0, 60), publicado: 'SI' };
      });
      const r = { cambios: 0, retirados: 0, ocultados: 0 };
      if (!filas.length) return r;
      const hay = {}; leer('movimientos').forEach((m) => { hay[m.id] = m; });
      const en = {}; filas.forEach((f) => { en[f.id] = true; });
      leer('movimientos').filter((m) => !en[m.id]).forEach((m) => {
        if (m.id.indexOf('tes-') === 0) { borrar('movimientos', m.id); r.retirados++; }
        // Lo metido a mano deja de verse para no contar dos veces. No se borra.
        else if (m.publicado === 'SI') { actualizar('movimientos', m, { publicado: 'NO' }); r.ocultados++; }
      });
      filas.forEach((f) => {
        const m = hay[f.id];
        if (!m) { insertar('movimientos', f); r.cambios++; return; }
        // La fecha sola no es un cambio: el fichero lleva la del día en que se genera.
        if (['tipo', 'concepto', 'partida', 'publicado'].some((k) => String(m[k]) !== String(f[k])) || Number(m.importe) !== f.importe) { actualizar('movimientos', m, f); r.cambios++; }
      });
      return r;
    }
    // Cada fila es una familia con la cuota pagada. La referencia del libro, con su curso, se guarda al final del «motivo»
    // del apunte de la cuota (las familias no lo ven): así no se duplica aunque no tenga correo ni alumnado.
    // Nunca da de baja ni desmarca, y ante la duda avisa en lugar de dar de alta.
    function importarFamiliasLibro(texto) {
      const filas = tabla(texto, ['ref', 'email', 'nombre', 'telefono', 'alumnos', 'curso']);
      const curso = config().curso;
      const otro = filas.filter((x) => x.curso !== curso)[0];
      if (otro) throw fallo('CAMPO_INVALIDO', 'el libro es del curso ' + otro.curso + ' y la app está en ' + curso);
      const r = { altas: 0, marcadas: 0, sinCorreo: 0, enLibro: filas.length, enApp: 0, sobran: [], errores: [] };
      const marca = (ref) => 'tes:' + curso + ':' + ref;
      const enlace = {}; const usada = {}; const anulada = {};
      const enlazar = (ref, id) => { enlace[ref] = id; usada[id] = ref; };
      leer('pagos').forEach((p) => {
        const m = p.tipo === 'CUOTA' && MARCA_LIBRO.exec(p.motivo || '');
        if (!m || m[1] !== curso) return;
        enlazar(m[2], p.familiaId); if (p.estado !== 'CONFIRMADO') anulada[m[2]] = true;
      });
      const enLibro = {};
      const datos = filas.map((x) => {
        try {
          if (!/^F\d{1,6}$/.test(x.ref) || enLibro[x.ref] || !x.nombre) throw fallo('CAMPO_INVALIDO', 'referencia o nombre');
          enLibro[x.ref] = true;
          let email = ''; try { if (x.email) email = correo(x.email); } catch (e) { r.errores.push(x.ref + ': correo no válido'); }
          let tel = ''; try { tel = telefono(x.telefono); } catch (e) { /* el teléfono es opcional */ }
          return { ref: x.ref, email: email, nombre: x.nombre, telefono: tel, hijos: leerHijos(x.alumnos) };
        } catch (e) { r.errores.push('línea ' + x.linea + ': ' + (e.detalle || e.codigo)); return null; }
      }).filter(Boolean);
      const porId_ = (id) => leer('familias').filter((f) => f.id === id)[0];
      // Primero por alumnado, para que dos familias con el mismo correo no se crucen.
      const porAlumno = (x) => { const claves = x.hijos.map(claveHijo); return leer('alumnos').filter((a) => claves.indexOf(claveHijo(a)) >= 0).map((a) => porId_(a.familiaId)).filter((f) => f && !usada[f.id])[0]; };
      const porCorreo = (x) => { const f = x.email && familiaDe(x.email); return f && !usada[f.id] && f; };
      const porNombre = (x) => leer('familias').filter((f) => !usada[f.id] && sinTildes(f.nombre) === sinTildes(x.nombre))[0];
      const retenidas = {};
      [porAlumno, porCorreo, porNombre].forEach((por) => datos.filter((x) => !enlace[x.ref] && !retenidas[x.ref]).forEach((x) => {
        const f = por(x); if (!f) return;
        // El alumno o el nombre los pudo poner cualquiera al darse de alta: por sí solos no convierten en pagadora.
        if (f.consentimiento && !cuotaPagada(f, curso) && f.email !== x.email) { retenidas[x.ref] = true; r.errores.push(x.ref + ': coincide con ' + f.ref + ', que no ha pagado y tiene otro correo. Compruébalo y márcala a mano'); return; }
        enlazar(x.ref, f.id);
      }));
      const nuevas = datos.filter((x) => !enlace[x.ref] && !retenidas[x.ref]).map((x) => x.ref);
      const frenar = nuevas.length > 0 && leer('familias').some((f) => f.estado === 'SOCIA' && f.curso === curso && !usada[f.id]);
      if (frenar) r.errores.push('No se ha dado de alta a nadie: no sé si estas referencias ya están en la app con otro nombre: ' + nuevas.join(', '));
      let max = maxRef(); const marcados = [];
      datos.filter((x) => !retenidas[x.ref] && (enlace[x.ref] || !frenar)).forEach((x) => {
        let f = enlace[x.ref] && porId_(enlace[x.ref]);
        if (anulada[x.ref]) { r.errores.push(x.ref + ': su cuota se anuló en la app (' + (f ? f.ref : '') + '). Quítala del libro o márcala a mano'); return; }
        if (f && f.estado === 'BAJA') { r.errores.push(x.ref + ': está de baja en la app (' + f.ref + ')'); return; }
        // A quien se dio de alta por su cuenta con otro correo no se le copian datos del libro: podría no ser esa familia.
        const ajena = f && f.consentimiento && f.email !== x.email;
        // El correo de otra familia no se reparte.
        const correoLibre = x.email && !familiaDe(x.email) && !leer('tutores').some((t) => t.email === x.email) ? x.email : '';
        if (!f) {
          if (x.email && !correoLibre) r.sinCorreo++;
          f = insertar('familias', { ref: refFamilia(++max), email: correoLibre, nombre: linea(x.nombre, 'nombre', 100), telefono: x.telefono, estado: 'SOCIA', curso: curso, comunicaciones: 'NO' });
          enlazar(x.ref, f.id); r.altas++;
        } else if (!ajena) {
          // Lo que se completa después en el libro. Nada de lo que ya tenga la familia se cambia.
          const falta = {}; if (!f.email && correoLibre) falta.email = correoLibre; if (!f.telefono && x.telefono) falta.telefono = x.telefono;
          if (Object.keys(falta).length) f = actualizar('familias', f, falta);
        }
        const suyoYa = leer('alumnos').some((a) => a.familiaId === f.id);
        if (!suyoYa && !ajena && x.hijos.length) {
          const otros = {}; leer('alumnos').forEach((a) => { otros[claveHijo(a)] = true; });
          insertarVarios('alumnos', x.hijos.filter((h) => !otros[claveHijo(h)]).map((h) => Object.assign({}, h, { familiaId: f.id })));
        }
        if (marcarPagada(f, curso)) r.marcadas++;
        const cuotas = leer('pagos').filter((p) => p.familiaId === f.id && p.tipo === 'CUOTA' && p.estado === 'CONFIRMADO');
        if (cuotas.some((p) => (p.motivo || '').split(' ').indexOf(marca(x.ref)) >= 0)) return;
        const apunte = cuotas.filter((p) => p.refId === curso && !MARCA_LIBRO.test(p.motivo || ''))[0];
        if (apunte) marcados.push({ p: apunte, motivo: ((apunte.motivo || '') + ' ' + marca(x.ref)).trim() });
        else insertar('pagos', Object.assign(apunteCuota(f, curso), { motivo: marca(x.ref) }));
      });
      // De una vez: en la primera sincronización son todas.
      actualizarVarios('pagos', marcados.map((x) => x.p), (p, i) => ({ motivo: marcados[i].motivo }));
      const delCurso = leer('familias').filter((f) => f.estado === 'SOCIA' && f.curso === curso);
      r.enApp = delCurso.length;
      r.sobran = delCurso.filter((f) => !enLibro[usada[f.id]]).map((f) => f.ref);
      return r;
    }
    const refFamilia = (n) => 'F-' + ('000' + n).slice(-Math.max(4, String(n).length));
    // También se miran los pagos: si se ha recuperado una copia antigua de «familias», no se repite el número de quien falte.
    function maxRef() {
      let max = 0;
      pagosEnBruto().forEach((p) => { const m = /\bF-(\d{4,8})\s*$/.exec(p.concepto); if (m) max = Math.max(max, Number(m[1])); });
      env.db.leer('familias').forEach((x) => { const m = /^\s*F-(\d+)\s*$/.exec(x.ref); if (m) max = Math.max(max, Number(m[1])); });
      return max;
    }

    // ---------- Carpetas de Drive ----------
    const compartir = (f) => { if (env.compartir && f.fichero) env.compartir(f.fichero, f.publicado === 'SI' && f.audiencia !== 'JUNTA'); };
    function sincronizar(actor) {
      if (!env.carpetas) throw fallo('SIN_CARPETAS');
      const r = { documentos: { nuevos: 0, retirados: 0, sinPublicar: 0 }, escritos: null, banco: { ficheros: 0, ingresos: 0, noLeidos: 0, sinIngresos: 0, lineas: 0 }, tesoreria: { cuentas: null, familias: null }, errores: [] };
      const paso = (nombre, fn) => { try { fn(); } catch (e) { const d = e.detalle || e.codigo || e.message; r.errores.push(nombre + ': ' + d); anotar('Carpeta ' + nombre, d); } };
      paso('Documentos', () => {
        const lista = env.carpetas.documentos(); // si falla la lectura no se retira nada
        const actuales = {}; leer('documentos').forEach((d) => { if (d.fichero) actuales[d.fichero] = d; });
        const enHoja = {}; env.db.leer('documentos').forEach((d) => { if (d.fichero) enHoja[d.fichero] = String(d.id); });
        const vistos = {};
        lista.forEach((x) => {
          vistos[x.id] = true;
          const cat = tiene(CATEGORIAS, x.categoria) ? x.categoria : 'OTRO';
          const d = actuales[x.id];
          // La fila puede existir pero estar mal escrita: no se duplica, queda anotada.
          if (!d && enHoja[x.id]) return;
          // Lo que haya puesto la Junta en la hoja se respeta. Solo cambia si el fichero se mueve de carpeta.
          if (d && d.carpeta === cat) return;
          if (d && !d.carpeta) { actualizar('documentos', d, { carpeta: cat }); return; }
          const t = tituloFichero(x.nombre);
          const datos = { carpeta: cat, categoria: cat, audiencia: CATEGORIAS[cat][0], publicado: CATEGORIAS[cat][1], enlace: enlace(x.enlace) };
          if (d) actualizar('documentos', d, datos); else insertar('documentos', Object.assign(datos, { titulo_va: t, titulo_es: t, vigente: 'SI', fichero: x.id }));
          if (!d) r.documentos.nuevos++;
        });
        Object.keys(enHoja).forEach((k) => {
          if (vistos[k]) return;
          // Fuera de la carpeta, el enlace que se publicó deja de abrirse. Si no se puede cerrar, la fila se queda y mañana se reintenta.
          try { if (env.compartir) env.compartir(k, false); } catch (e) { anotar('Carpeta Documentos', 'Un documento retirado sigue abierto a quien tenga el enlace. Quítale el permiso en Drive'); env.db.actualizar('documentos', enHoja[k], { publicado: 'NO' }); delete cache.documentos; return; }
          borrar('documentos', enHoja[k]); r.documentos.retirados++;
        });
        // El permiso del enlace sigue a la hoja, también cuando alguien cambia «publicado» a mano.
        leer('documentos').filter((d) => d.fichero && vistos[d.fichero]).forEach((d) => { try { compartir(d); } catch (e) { anotar('Carpeta Documentos', 'No se ha podido cambiar el permiso de «' + d.titulo_es + '»'); } });
        r.documentos.sinPublicar = leer('documentos').filter((d) => d.publicado !== 'SI').length;
      });
      paso('Escritos', () => { const t = env.carpetas.escritos(); if (t) r.escritos = importarEscritos(t, actor); });
      paso('Banco', () => {
        env.carpetas.banco().forEach((x) => {
          if (x.texto == null) { r.banco.noLeidos++; anotar('Carpeta Banco', 'No se puede leer «' + x.nombre + '». Guárdalo como CSV'); return; }
          const m = x.texto.trim() ? movimientosDe(x.texto) : { movs: [], noLeidas: 0 };
          r.banco.ingresos += guardarBanco(m.movs).length;
          // Solo se archiva lo que se ha leído entero. Lo demás se queda en la carpeta; volver a leerlo no duplica nada.
          if (m.noLeidas) { r.banco.lineas += m.noLeidas; anotar('Carpeta Banco', '«' + x.nombre + '»: ' + m.noLeidas + ' líneas con un importe que no se entiende. El fichero sigue en la carpeta. Descárgalo separado por punto y coma'); return; }
          if (!m.movs.length) { r.banco.sinIngresos++; anotar('Carpeta Banco', '«' + x.nombre + '» no tiene ningún ingreso que se pueda leer. Sigue en la carpeta sin procesar'); return; }
          env.carpetas.archivarBanco(x.id);
          r.banco.ficheros++;
        });
      });
      if (env.carpetas.tesoreria) {
        let t = {};
        paso('Tesorería', () => { t = env.carpetas.tesoreria(); });
        paso('Tesorería', () => { if (t.cuentas) r.tesoreria.cuentas = importarCuentas(t.cuentas); });
        paso('Tesorería', () => {
          const f = t.familias && (r.tesoreria.familias = importarFamiliasLibro(t.familias));
          if (!f) return;
          f.errores.forEach((x) => anotar('Carpeta Tesorería', x));
          if (f.sobran.length) anotar('Carpeta Tesorería', 'Familias socias en la app que no están en el libro: ' + f.sobran.join(', '));
        });
      }
      auditar(actor, 'sincronizar', '');
      guardarNotas();
      return r;
    }
    // Repaso completo de la hoja, en lenguaje llano. Lo usa «Revisar y reparar».
    function revisar() {
      cache = {}; cfg = null; notas = [];
      // Lo que sigue mal se vuelve a anotar. Los avisos de PayPal y del correo se conservan 30 días.
      const viejo = ms() - 30 * DIA;
      // Un pedido con el pago confirmado queda pagado aunque al confirmar no llegara a apuntarse.
      seccion('pedidos', () => {
        const cobrados = {}; leer('pagos').forEach((p) => { if (p.tipo === 'TIENDA' && p.refId && p.estado === 'CONFIRMADO') cobrados[p.refId] = true; });
        leer('pedidos').filter((x) => x.estado === 'PENDIENTE' && cobrados[x.id]).forEach((x) => actualizar('pedidos', x, { estado: 'PAGADO' }));
      });
      // Peticiones para unirse sin resolver: nombre y curso de un menor y datos de quien pide. A los 90 días se borran.
      seccion('tutores', () => borrarSi('tutores', (t) => t.estado === 'SOLICITADO' && Date.parse(String(t.consentimiento).split(' ').pop()) < ms() - 90 * DIA));
      seccion('ventas_loteria', () => {
        const limite = sumarDias(hoy(), -120); const viejos = {}; leer('sorteos').forEach((x) => { if (x.fecha && x.fecha < limite) viejos[x.id] = true; });
        // La venta de un sorteo que ya no existe también se purga, con el plazo desde la venta.
        const hay = {}; env.db.leer('sorteos').forEach((x) => { hay[x.id] = true; });
        leer('ventas_loteria').filter((v) => (viejos[v.sorteoId] || (!hay[v.sorteoId] && v.fecha < limite)) && (v.comprador || v.contacto || v.ticket)).forEach((v) => {
          const m = /^(?:img|pdf):(.+)$/.exec(v.ticket || '');
          // Si Drive no deja retirarlo, se conserva la referencia para volver a intentarlo mañana.
          const queda = m && env.borrarAdjunto && env.borrarAdjunto(m[1]) === false ? v.ticket : '';
          actualizar('ventas_loteria', v, { comprador: '', contacto: '', ticket: queda });
        });
      });
      borrarSi('errores', (e) => /^(Pestaña|Sección|Carpeta)/.test(e.donde) || !(Date.parse(e.fecha) > viejo));
      Object.keys(TABLAS).forEach((t) => seccion(t, () => leer(t)));
      const c = seccion('config', config, { iban: '?', url_app: '?' });
      const lista = notas.map((n) => n.donde + '. ' + n.detalle);
      if (!c.iban) lista.push('Pestaña config. Falta el IBAN del AFA');
      if (!c.url_app) lista.push('Pestaña config. Falta la dirección de la app (url_app)');
      seccion('junta', () => { if (!leer('junta').some((j) => cargoClave(j.cargo) === 'PRESIDENCIA')) lista.push('Pestaña junta. No hay nadie con el cargo Presidencia'); });
      // Tras recuperar una copia puede faltar lo del último día.
      seccion('familias', () => {
        const hay = {}; env.db.leer('familias').forEach((f) => { hay[f.id] = true; });
        ['pagos', 'alumnos', 'tutores'].forEach((t) => { const n = leer(t).filter((x) => x.familiaId && !hay[x.familiaId]).length; if (n) lista.push('Pestaña ' + t + '. ' + n + (n === 1 ? ' fila es de una familia que no está' : ' filas son de familias que no están') + ' en «familias»'); });
      });
      guardarNotas();
      return lista;
    }

    // ==================== Acciones ====================
    // acción → [quién, función(datos, sesión)]. Quién: pub, opc (sesión opcional), fam, junta.
    const A = {};
    const CARGOS = { PRESIDENCIA: 'Presidencia', TESORERIA: 'Tesorería', SECRETARIA: 'Secretaría' };
    const sesionVista = (s) => ({ email: s.email, rol: s.rol, cargo: CARGOS[cargoClave(s.cargo)] && s.rol === 'junta' ? CARGOS[cargoClave(s.cargo)] : s.cargo, cargoNombre: s.cargo, todo: s.rol === 'junta' && todos(), familia: s.familia && s.familia.estado !== 'BAJA' ? familiaVista(s.familia) : null, invitaciones: invitacionesDe(s) });
    // Invitaciones que esperan respuesta. Hasta aceptar no se ve nada de la familia, solo quién invita.
    function invitacionesDe(s) {
      if (s.familia && s.familia.estado !== 'BAJA') return [];
      return leer('tutores').filter((t) => t.email === s.email && t.estado === 'INVITADO').map((t) => {
        const f = leer('familias').filter((x) => x.id === t.familiaId && x.estado !== 'BAJA')[0];
        return f ? { id: t.id, familia: f.nombre } : null;
      }).filter(Boolean);
    }

    // Código de 8 letras y números (unos 850.000 millones): no se acierta probando, así que los intentos ajenos no anulan nada.
    function codigoNuevo() {
      let c = '';
      for (let i = 0; i < 8; i++) c += (i === 4 ? '-' : '') + ALFABETO[azar(ALFABETO.length)];
      return c;
    }
    const codigoLimpio = (x) => String(x == null ? '' : x).toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 20);
    // Al eliminar una cuenta, sus accesos se quedan un día con esta huella en lugar del correo: el contador no vuelve a cero.
    const sello = (email) => env.firmar('BUZON|' + email).slice(0, 20);
    A['auth.pedirCodigo'] = ['pub', (d) => {
      const email = correo(d.email); const t = ms();
      borrarSi('accesos', (a) => !(Date.parse(a.creado) > t - DIA));
      const ultimos = leer('accesos');
      const suyo = sello(email);
      const mios = ultimos.filter((a) => a.email === email || a.email === suyo);
      // Cada código es un correo de los 100 diarios de Gmail: entrar y salir sin parar no puede gastarlos todos.
      // Solo gasta un código quien tiene el buzón, así que un tercero no deja fuera a nadie con esto.
      if (mios.filter((a) => !a.huella).length >= (cargoDe(email) ? L.entradasDia : L.enviosPorCorreoDia)) throw fallo('DEMASIADAS_ENTRADAS');
      // Nadie se queda fuera porque otra persona pida códigos con su correo: solo se niega otro si en su buzón hay uno que aún vale.
      const vale = mios.some((a) => a.huella && Number(a.caduca) > t);
      const muchos = mios.length >= L.enviosPorCorreoDia;
      if (vale && (muchos || mios.filter((a) => Date.parse(a.creado) > t - L.ventanaEnvios).length >= L.enviosPorCorreo)) throw fallo('DEMASIADOS_ENVIOS');
      const f = familiaDe(email);
      const tipo = cargoDe(email) ? 'JUNTA' : (f && f.estado !== 'BAJA') || leer('tutores').some((x) => x.email === email) ? 'CONOCIDO' : 'NUEVO';
      // Quien pida códigos en masa con correos inventados no agota el cupo de las familias ni el de la Junta.
      const quedan = env.cuotaCorreo ? env.cuotaCorreo() : Infinity;
      if (quedan <= 0) throw fallo('CORREO_NO_ENVIADO');
      const nuevos = tipo === 'NUEVO' ? ultimos.filter((a) => a.tipo === 'NUEVO').length : 0;
      const cabe = quedan > { NUEVO: L.reservaConocidos, CONOCIDO: L.reservaJunta, JUNTA: 0 }[tipo] && nuevos < L.enviosDiaDesconocidos;
      // Si hoy ya no cabe, la respuesta es la misma: un error aquí diría qué correos están en el AFA.
      if (!cabe) anotar('Correo', 'Hoy se ha agotado el cupo de códigos para ' + { NUEVO: 'correos nuevos', CONOCIDO: 'familias', JUNTA: 'la Junta' }[tipo] + '. Mañana se repone');
      if (nuevos >= L.accesosDiaDesconocidos) return { enviado: true };
      const codigo = codigoNuevo(); const dura = muchos ? L.caducidadLarga : L.ventanaEnvios; const horas = Math.round(dura / (60 * MIN));
      const id = nuevoId();
      const fila = insertar('accesos', { id: id, creado: env.ahora().toISOString(), email: email, tipo: tipo, huella: env.firmar('CODIGO|' + id + '|' + email + '|' + codigoLimpio(codigo)), caduca: String(t + dura) });
      if (!cabe || !recibe(email)) return { enviado: true }; // misma respuesta: no dice quién está en la lista
      const va = 'El teu codi per a entrar en l’app de l’AFA és ' + codigo + '. Caduca en ' + (horas === 1 ? '1 hora' : horas + ' hores') + ' i val una sola vegada. Si no l’has demanat, ignora este correu.';
      const es = 'Tu código para entrar en la app del AFA es ' + codigo + '. Caduca en ' + (horas === 1 ? '1 hora' : horas + ' horas') + ' y vale una sola vez. Si no lo has pedido, ignora este correo.';
      salida.push({
        enviar: () => { try { env.enviarCorreo(email, 'AFA CEIP Mediterráneo: ' + codigo, es + '\n\n' + va); return false; } catch (e) { return true; } },
        cerrar: () => { borrarSi('accesos', (x) => x.id === fila.id); anotar('Correo', 'No se ha podido enviar un código de acceso'); return respuestaDe(fallo('CORREO_NO_ENVIADO'), d.lang === 'es' ? 1 : 0); },
      });
      return env.demo ? { enviado: true, codigoDemo: codigo } : { enviado: true };
    }];
    A['auth.entrar'] = ['pub', (d) => {
      const email = correo(d.email);
      const codigo = codigoLimpio(d.codigo);
      if (codigo.length !== 8) throw fallo('CODIGO_INVALIDO');
      // Sirve cualquiera de los que siguen en su buzón, lo haya pedido quien lo haya pedido.
      const a = leer('accesos').filter((x) => x.email === email && x.huella && Number(x.caduca) > ms() && coincide(env.firmar('CODIGO|' + x.id + '|' + email + '|' + codigo), x.huella))[0];
      if (!a) throw fallo('CODIGO_INVALIDO');
      actualizar('accesos', a, { huella: '' }); // un solo uso
      const token = crearToken(email);
      return { token: token, sesion: sesionVista(sesionDe(token)) };
    }];
    A['auth.yo'] = ['fam', (d, s) => sesionVista(s)];
    A['auth.salir'] = ['fam', (d, s) => { cerrarSesiones(s.email); return { salido: true }; }];

    // ---------- Información pública ----------
    A['info.publica'] = ['opc', (d, s) => {
      const c = config(); const pub = {};
      // En beta, a quien no puede entrar no se le enseña nada de lo que la Junta está probando.
      if (betaCerrada() && !s) {
        return {
          beta: true, config: { cuota: c.cuota, curso: c.curso, correo: c.correo }, avisosPrivados: false, avisos: [], eventos: [], comedor: [], actividades: [], comercios: [], documentos: [], contactos: [], productos: [], turnos: [], sorteos: [],
          campana: { recaudado: 0, aportaciones: 0, objetivo: 0, texto_va: '', texto_es: '' },
        };
      }
      CONFIG_PUBLICA.forEach((k) => { pub[k] = c[k]; });
      // Quien tiene el enlace de un grupo entra y ve los teléfonos: solo socias y Junta. Un canal no los enseña.
      if (/^https:\/\/chat\.whatsapp\.com(?![\w.-])/i.test(pub.whatsapp_canal) && !conSocios(s)) pub.whatsapp_canal = '';
      if (s && s.rol === 'junta') { pub.config_varios = true; pub.beta_cerrada = c.beta_cerrada; pub.beta_probadores = c.beta_probadores; }
      pub.paypal_automatico = Boolean(env.paypal);
      pub.paypal_sandbox = Boolean(env.paypal && env.paypal.sandbox); // entorno de pruebas de PayPal
      const ver = (nombre, fn) => seccion(nombre, fn, []);
      seccionCaida = false;
      const respuesta = {
        config: pub,
        avisosPrivados: ver('avisos', () => leer('avisos').some((a) => !visible(s, a.audiencia))) === true,
        avisos: ver('avisos', () => leer('avisos').filter((a) => visible(s, a.audiencia)).sort((a, b) => (a.fijado !== b.fijado ? (a.fijado === 'SI' ? -1 : 1) : asc(b, a))).slice(0, 100)),
        eventos: ver('eventos', () => conPlazas('eventos', 'asistentes').filter((x) => !(x.fecha < sumarDias(hoy(), -365))).sort(asc)),
        comedor: ver('comedor', () => leer('comedor').filter((x) => !(x.fecha < sumarDias(hoy(), -62))).sort(asc)),
        actividades: ver('actividades', () => conPlazas('actividades', 'inscripciones')),
        comercios: ver('comercios', () => leer('comercios')),
        documentos: ver('documentos', () => leer('documentos').filter((x) => x.publicado === 'SI' && visible(s, x.audiencia)).map((x) => { delete x.fichero; delete x.carpeta; return x; })),
        contactos: ver('contactos', () => leer('contactos').sort((a, b) => (a.orden === '' ? 1e6 : a.orden) - (b.orden === '' ? 1e6 : b.orden))),
        productos: ver('productos', () => leer('productos')),
        turnos: ver('turnos', () => conPlazas('turnos', 'apuntados').sort(asc)),
        sorteos: ver('sorteos', () => { const p = leer('papeletas'); return leer('sorteos').map((x) => Object.assign(x, { disponibles: Math.max(0, cupo(x) - ocupan(p, x.id)) })); }),
        campana: seccion('campana', () => {
          const p = leer('pagos').filter((x) => x.tipo === 'CAMPANA' && x.estado === 'CONFIRMADO');
          return { recaudado: centimos(p.reduce((n, x) => n + x.importe, 0)), aportaciones: p.length, objetivo: num(c.objetivo_campana) || 0, texto_va: c.texto_campana_va, texto_es: c.texto_campana_es };
        }, { recaudado: 0, aportaciones: 0, objetivo: 0, texto_va: '', texto_es: '' }),
      };
      // Para que el inicio de una socia no pregunte por asambleas y encuestas cuando no hay ninguna.
      if (conSocios(s)) {
        respuesta.hayAsamblea = seccion('asambleas', () => leer('asambleas').some((a) => a.estado === 'CONVOCADA'), true);
        respuesta.hayEncuesta = seccion('encuestas', () => leer('encuestas').some((e) => e.abierta === 'SI'), true);
      }
      // Con una sección caída la respuesta sirve, pero no se guarda para los demás.
      if (seccionCaida) respuesta.incompleto = true;
      return respuesta;
    }];

    // ---------- Pagos de la familia ----------
    A['pago.datos'] = ['fam', () => { const c = config(); return { titular: c.titular, iban: c.iban, concepto_prefijo: c.concepto_prefijo }; }];
    // Una reserva sin pagar no se puede pagar cuando ya se ha celebrado el sorteo.
    function pagoDeFamilia(f, tipo, d) {
      const c = calcularPago(tipo, f, d.refId, d.importe);
      // Hecho el sorteo no se paga, tampoco un pago que ya estuviera abierto. La Junta sí puede confirmarlo si lo ve en el banco.
      if (tipo === 'LOTERIA' && porId('sorteos', c.refId).fecha <= hoy()) throw fallo('CERRADO');
      return c;
    }
    // Lo que se cobrará exactamente, para enseñarlo antes de elegir cómo pagar. No crea nada.
    A['pago.previo'] = ['fam', (d, s) => {
      const c = pagoDeFamilia(miFamilia(s), uno(d.tipo, 'tipo', TIPOS_PAGO), d);
      return { importe: c.pendiente ? c.pendiente.importe : c.importe, concepto: c.pendiente ? c.pendiente.concepto : c.concepto, papeletas: (c.papeletas || []).length, pendiente: c.pendiente ? pagoVista(c.pendiente) : null };
    }];
    A['pago.notificar'] = ['fam', (d, s) => {
      const f = miFamilia(s);
      const metodo = uno(d.metodo, 'metodo', ['TRANSFERENCIA', 'PAYPAL']);
      const tipo = uno(d.tipo, 'tipo', TIPOS_PAGO);
      const c = pagoDeFamilia(f, tipo, d);
      if (c.pendiente) return pagoVista(c.pendiente.metodo === metodo ? c.pendiente : actualizar('pagos', c.pendiente, { metodo: metodo }));
      if (c.abiertos >= L.donativosPendientes) throw fallo('LIMITE');
      return pagoVista(crearPago(f, tipo, c, metodo));
    }];
    A['pago.paypal.crear'] = ['fam', (d, s) => {
      let p = pagoAccesible(s, d.pagoId);
      if (!env.paypal) throw fallo('PAYPAL_NO_DISPONIBLE');
      if (p.estado !== 'PENDIENTE') throw fallo('PAGO_CERRADO');
      if (yaCobrado(p)) throw fallo('YA_PAGADA');
      if (sorteoHecho(p)) throw fallo('CERRADO');
      let previas = [];
      if (p.paypal_orden) {
        // Si la orden anterior ya está pagada o en trámite no se abre otra. Si solo da error, se abre otra y se conserva la primera:
        // comprobarPaypal la mira antes y no cobra la nueva mientras no sepa qué pasó con ella.
        let duda = false;
        try { p = comprobarPaypal(p); } catch (e) { duda = e.codigo === 'PAYPAL_ERROR'; if (!duda && e.codigo !== 'PAYPAL_NO_COMPLETADO') throw e; }
        if (p.estado !== 'PENDIENTE') throw fallo('YA_PAGADA');
        previas = ordenesDe(porId('pagos', p.id));
        if (!duda) previas = previas.slice(-3); // sin aprobar: nadie las ha cobrado ni las cobrará
        else if (previas.length >= 10) throw fallo('PAYPAL_ERROR');
      }
      let r;
      try { r = env.paypal.crear({ pagoId: p.id, importe: p.importe, concepto: p.concepto, referencia: p.referencia }); } catch (e) { anotar('PayPal', e && e.message); throw fallo('PAYPAL_ERROR'); }
      actualizar('pagos', p, { paypal_orden: previas.concat(r.ordenId).join(' '), metodo: 'PAYPAL' });
      return { url: r.url };
    }];
    A['pago.paypal.comprobar'] = ['fam', (d, s) => {
      const p = pagoAccesible(s, d.pagoId);
      if (!env.paypal) throw fallo('PAYPAL_NO_DISPONIBLE');
      try { return pagoVista(comprobarPaypal(p)); } catch (e) { if (e.codigo === 'PAYPAL_NO_COMPLETADO' || e.codigo === 'PAYPAL_EN_CURSO') return pagoVista(p); throw e; }
    }];

    // ---------- Familia ----------
    const listaAlumnos = (x) => {
      if (!Array.isArray(x) || !x.length || x.length > L.alumnos) throw fallo('CAMPO_INVALIDO', 'alumnos');
      return x.map((a) => Object.assign(alumno(a, true), { id: a.id ? String(a.id) : '' }));
    };
    const claveAlumno = (a) => sinTildes(a.nombre + '|' + a.apellidos);
    // Conserva a quien sigue (por id o por nombre), añade a quien es nuevo y quita al resto con sus inscripciones.
    function ponerAlumnos(f, lista) {
      const antes = leer('alumnos').filter((a) => a.familiaId === f.id); const quedan = {};
      lista.forEach((a) => {
        const prev = antes.filter((x) => !quedan[x.id] && (a.id ? x.id === a.id : claveAlumno(x) === claveAlumno(a)))[0];
        const datos = { nombre: a.nombre, apellidos: a.apellidos, etapa: a.etapa, nivel: a.nivel, grupo: a.grupo };
        if (prev) { quedan[prev.id] = true; actualizar('alumnos', prev, datos); } else insertar('alumnos', Object.assign(datos, { familiaId: f.id }));
      });
      antes.filter((x) => !quedan[x.id]).forEach((x) => {
        leer('inscripciones').filter((i) => i.alumnoId === x.id && i.estado !== 'BAJA').forEach((i) => darDeBaja('inscripciones', i, true));
        borrar('alumnos', x.id);
      });
    }
    // Baja en una actividad, turno o evento: anula su pago pendiente y deja entrar a quien espera.
    function darDeBaja(t, i, sinFallar) {
      if (i.estado === 'BAJA') return i;
      let pend = leer('pagos').filter((p) => p.refId === i.id && p.estado === 'PENDIENTE');
      if (sinFallar) pend = sinCobro(pend); else sinCobrarEnPaypal(pend, true);
      const r = actualizar(t, i, { estado: 'BAJA' });
      pend.forEach((p) => actualizar('pagos', p, { estado: 'RECHAZADO' }));
      promover(t, i[LISTAS[t][1]]);
      return r;
    }
    const cuotaPagada = (f, curso) => leer('pagos').some((p) => p.familiaId === f.id && p.tipo === 'CUOTA' && p.refId === curso && p.estado === 'CONFIRMADO');
    A['familia.alta'] = ['fam', (d, s) => {
      if (d.acepta !== true) throw fallo('CONSENTIMIENTO_REQUERIDO');
      let f = s.familia;
      if (f && (f.email !== s.email || (f.estado !== 'BAJA' && f.consentimiento))) throw fallo('FAMILIA_EXISTE');
      const alumnos = listaAlumnos(d.alumnos);
      const curso = config().curso;
      const datos = { nombre: linea(d.nombre, 'nombre', 100), telefono: telefono(d.telefono), consentimiento: VERSION_POLITICA + ' ' + env.ahora().toISOString(), comunicaciones: d.comunicaciones === true ? 'SI' : 'NO' };
      if (!f) f = insertar('familias', Object.assign(datos, { ref: refFamilia(maxRef() + 1), email: s.email, estado: 'PENDIENTE_PAGO', curso: curso }));
      else f = actualizar('familias', f, Object.assign(datos, f.estado === 'SOCIA' && f.curso === curso ? {} : { curso: curso, estado: exenta(f) || cuotaPagada(f, curso) ? 'SOCIA' : f.estado === 'NO_SOCIA' ? 'NO_SOCIA' : 'PENDIENTE_PAGO' }));
      ponerAlumnos(f, alumnos);
      return familiaVista(f);
    }];
    A['familia.preferencias'] = ['fam', (d, s) => {
      if (typeof d.comunicaciones !== 'boolean') throw fallo('CAMPO_INVALIDO', 'comunicaciones');
      const f = miFamilia(s); const c = { comunicaciones: d.comunicaciones ? 'SI' : 'NO' };
      // Cada persona decide sobre su propio correo.
      if (s.principal) actualizar('familias', f, c);
      else tutoresDe(f).filter((t) => t.email === s.email).forEach((t) => actualizar('tutores', t, c));
      return c;
    }];
    // Rectificar: cada persona sus datos, y cualquiera de las dos los del alumnado.
    A['familia.rectificar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const c = {};
      if (d.nombre !== undefined) c.nombre = linea(d.nombre, 'nombre', 100);
      if (d.telefono !== undefined) c.telefono = telefono(d.telefono);
      const alumnos = d.alumnos === undefined ? null : listaAlumnos(d.alumnos);
      if (Object.keys(c).length) {
        if (s.principal) actualizar('familias', f, c);
        else tutoresDe(f).filter((t) => t.email === s.email).forEach((t) => actualizar('tutores', t, c));
      }
      if (alumnos) ponerAlumnos(f, alumnos);
      auditar(f.ref, 'familia.rectificar', Object.keys(c).concat(alumnos ? 'alumnos' : []).join(', '));
      return { rectificado: true };
    }];
    const PROPIAS = ['alumnos', 'pagos', 'inscripciones', 'pedidos', 'papeletas', 'asistentes', 'apuntados', 'tutores'];
    A['familia.mia'] = ['fam', (d, s) => {
      const f = s.familia && s.familia.estado !== 'BAJA' ? s.familia : null;
      const r = { familia: familiaVista(f), carnet: f && f.consentimiento ? carnetDe(f) : null };
      PROPIAS.forEach((t) => { r[t] = f ? leer(t).filter((x) => x.familiaId === f.id) : []; });
      r.pagos = r.pagos.map(pagoVista);
      // Mis datos: los de la titular o los de la segunda persona, según quién entre.
      const yo = f && !s.principal ? r.tutores.filter((t) => t.email === s.email)[0] : f;
      r.yo = yo ? { nombre: yo.nombre, telefono: yo.telefono, comunicaciones: yo.comunicaciones, principal: s.principal } : null;
      return r;
    }];
    A['familia.tutor.invitar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const email = correo(d.email);
      // Que ese correo ya esté en otra familia no se dice: la invitación queda pendiente, igual que cualquier otra.
      if (email === f.email || tutoresDe(f).some((t) => t.email === email)) throw fallo('TUTOR_EXISTE');
      if (1 + tutoresDe(f).filter((t) => t.estado !== 'SOLICITADO').length >= L.personasPorFamilia) throw fallo('FAMILIA_COMPLETA');
      return insertar('tutores', { familiaId: f.id, email: email, nombre: linea(d.nombre, 'nombre', 100), telefono: telefono(d.telefono), estado: 'INVITADO', comunicaciones: 'NO' });
    }];
    // La persona invitada decide. Hasta que acepta no ve la familia; si rechaza, se borran los datos que puso quien invitó.
    A['familia.tutor.responder'] = ['fam', (d, s) => {
      const t = porId('tutores', d.id);
      if (t.email !== s.email || t.estado !== 'INVITADO') throw fallo('NO_ENCONTRADO');
      if (typeof d.acepta !== 'boolean') throw fallo('CAMPO_INVALIDO', 'acepta');
      if (!d.acepta) { borrar('tutores', t.id); return { aceptada: false }; }
      if (s.familia && s.familia.estado !== 'BAJA') throw fallo('FAMILIA_EXISTE');
      if (d.privacidad !== true) throw fallo('CONSENTIMIENTO_REQUERIDO');
      if (!leer('familias').some((f) => f.id === t.familiaId && f.estado !== 'BAJA')) throw fallo('NO_ENCONTRADO');
      if (1 + leer('tutores').filter((x) => x.familiaId === t.familiaId && x.estado === 'ACTIVO').length >= L.personasPorFamilia) throw fallo('FAMILIA_COMPLETA');
      actualizar('tutores', t, { estado: 'ACTIVO', consentimiento: VERSION_POLITICA + ' ' + env.ahora().toISOString(), comunicaciones: d.comunicaciones === true ? 'SI' : 'NO' });
      return { aceptada: true };
    }];
    // Otro progenitor que no consta: pide unirse diciendo quién es su hijo. La respuesta es siempre la misma, para no revelar quién está.
    const unPrimero = (x) => sinTildes(x).trim().split(/\s+/)[0];
    const clavePeticion = (a) => [unPrimero(a.nombre), unPrimero(a.apellidos), a.etapa, Number(a.nivel)].join('|');
    const avisarPersona = (email, asunto, cuerpo) => recibe(email) && salida.push({ enviar: () => { try { env.enviarCorreo(email, asunto, cuerpo); return false; } catch (e) { anotar('Correo', 'No se ha podido avisar de una petición para unirse a una familia'); return true; } }, cerrar: () => {} });
    // Tope de avisos en 24 h, por destino y en total, sin gastar el cupo reservado a los códigos de entrada. Se cuenta en la auditoría, que no se borra al suprimir datos.
    function cabeAviso(ref, maximo) {
      const hechos = leer('auditoria').filter((x) => x.accion === 'union.aviso' && Date.parse(x.fecha) > ms() - DIA);
      if (hechos.filter((x) => String(x.objeto) === (ref || 'JUNTA')).length >= maximo || hechos.length >= 15) return false;
      if (env.cuotaCorreo && env.cuotaCorreo() <= L.reservaConocidos) return false;
      auditar('app', 'union.aviso', ref || 'JUNTA');
      return true;
    }
    // La que apunta a una familia dada de baja ya no cuenta ni estorba.
    const peticionViva = (t) => Boolean(t.familiaId) && leer('familias').some((f) => f.id === t.familiaId && f.estado !== 'BAJA');
    A['familia.union.pedir'] = ['fam', (d, s) => {
      if (d.privacidad !== true) throw fallo('CONSENTIMIENTO_REQUERIDO');
      if (s.familia && s.familia.estado !== 'BAJA' && esSocia(s.familia)) throw fallo('FAMILIA_EXISTE');
      const a = alumno(Object.assign({ grupo: 'A' }, d.alumno), false);
      const nombre = linea(d.nombre, 'nombre', 100); const tel = telefono(d.telefono);
      const hecho = { enviada: true };
      const mias = leer('tutores').filter((t) => t.email === s.email && t.estado === 'SOLICITADO');
      if (mias.some(peticionViva)) return hecho;
      mias.forEach((t) => borrar('tutores', t.id)); // corrige una petición que no casaba
      const clave = clavePeticion(a);
      const vivas = {}; leer('familias').forEach((f) => { if (f.email !== s.email && esSocia(f)) vivas[f.id] = f; });
      const ids = leer('alumnos').filter((x) => vivas[x.familiaId] && clavePeticion(x) === clave).map((x) => x.familiaId).filter((x, i, l) => l.indexOf(x) === i);
      const fila = { email: s.email, telefono: tel, estado: 'SOLICITADO', consentimiento: VERSION_POLITICA + ' ' + env.ahora().toISOString(), comunicaciones: 'NO' };
      // Si no casa con una sola familia queda para la Junta, sin nada que quien pide pueda ver: no sabe si el alumno está.
      if (ids.length !== 1) {
        insertar('tutores', Object.assign(fila, { familiaId: '', nombre: nombre + ' · pide: ' + a.nombre + ' ' + a.apellidos + ' (' + a.etapa + ' ' + a.nivel + ')' }));
        if (cabeAviso('', 1)) avisarAfa('AFA: petición para unirse sin familia encontrada', 'Hay una petición para unirse que no casa con ninguna familia. Está en la app, en «Peticiones para unirse».', 'No se ha podido avisar a la Junta de una petición para unirse');
        return hecho;
      }
      const f = vivas[ids[0]];
      insertar('tutores', Object.assign(fila, { familiaId: f.id, nombre: nombre }));
      // El texto no lleva nada que escriba quien pide, salvo su correo.
      if (!cabeAviso(f.ref, 2)) return hecho;
      if (f.email) avisarPersona(f.email, 'AFA: alguien pide unirse a vuestra familia', s.email + ' pide entrar en la app como familia de vuestro hijo o hija. Si le conocéis, entrad en la app, «Mi cuenta», y aprobadlo. Si no, rechazadlo.');
      else avisarAfa('AFA: petición para unirse a una familia', 'Hay una petición para unirse a una familia sin correo. Está en la app, en «Peticiones para unirse».', 'No se ha podido avisar a la Junta de una petición para unirse');
      return hecho;
    }];
    // Resuelve la familia o, si no responde o no tiene correo, la Junta.
    function resolverUnion(t, acepta, actor) {
      if (typeof acepta !== 'boolean') throw fallo('CAMPO_INVALIDO', 'acepta');
      if (!acepta) { borrar('tutores', t.id); return { aceptada: false }; }
      if (!t.familiaId) throw fallo('NO_ENCONTRADO');
      const f = porId('familias', t.familiaId);
      if (f.estado === 'BAJA') throw fallo('NO_ENCONTRADO');
      // Quien pide no puede estar a la vez en otra familia: ni con la cuota pagada ni dejando a su pareja sin ficha.
      const propias = leer('familias').filter((x) => x.email === t.email && x.id !== f.id && x.estado !== 'BAJA');
      const enOtra = leer('tutores').filter((x) => x.email === t.email && x.estado === 'ACTIVO' && x.familiaId !== f.id);
      if (propias.some((x) => esSocia(x) || tutoresDe(x).some((u) => u.estado === 'ACTIVO')) || enOtra.some((x) => leer('familias').some((y) => y.id === x.familiaId && esSocia(y)))) throw fallo('FAMILIA_EXISTE');
      if (f.email && tutoresDe(f).filter((x) => x.estado === 'ACTIVO').length + 1 >= L.personasPorFamilia) throw fallo('FAMILIA_COMPLETA');
      // Si se había dado de alta por su cuenta sin pagar, esa ficha se da de baja: pasa a la que ya pagó.
      propias.forEach((x) => { soltarTodo(x); actualizar('familias', x, { estado: 'BAJA' }); });
      enOtra.forEach((x) => borrar('tutores', x.id));
      if (!f.email) { actualizar('familias', f, { email: t.email, nombre: t.nombre, telefono: t.telefono, consentimiento: t.consentimiento }); borrar('tutores', t.id); }
      else actualizar('tutores', t, { estado: 'ACTIVO' });
      auditar(actor, 'familia.union', f.ref);
      avisarPersona(t.email, 'AFA: ya formas parte de tu familia', 'Han aprobado tu petición. Entra en la app del AFA con este correo.');
      return { aceptada: true };
    }
    const peticion = (id) => { const t = porId('tutores', id); if (t.estado !== 'SOLICITADO') throw fallo('NO_ENCONTRADO'); return t; };
    A['familia.union.responder'] = ['fam', (d, s) => {
      const f = miFamilia(s); const t = peticion(d.id);
      if (t.familiaId !== f.id) throw fallo('NO_ENCONTRADO');
      return resolverUnion(t, d.acepta, f.ref);
    }];
    A['junta.union.listar'] = ['junta', () => {
      const fs = {}; leer('familias').forEach((f) => { fs[f.id] = f; });
      return leer('tutores').filter((t) => t.estado === 'SOLICITADO' && (!t.familiaId || (fs[t.familiaId] && fs[t.familiaId].estado !== 'BAJA'))).map((t) => ({ id: t.id, nombre: t.nombre, email: t.email, familia: fs[t.familiaId] ? fs[t.familiaId].nombre : '', ref: fs[t.familiaId] ? fs[t.familiaId].ref : '',
        alumnos: fs[t.familiaId] ? leer('alumnos').filter((a) => a.familiaId === t.familiaId).map((a) => a.nombre + ' ' + a.apellidos).join(', ') : '' }));
    }];
    A['junta.union.responder'] = ['junta', (d, s) => resolverUnion(peticion(d.id), d.acepta, s.email)];
    A['familia.tutor.quitar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const t = porId('tutores', d.id);
      if (t.familiaId !== f.id || (!s.principal && t.email !== s.email)) throw fallo('NO_ENCONTRADO');
      // Una invitación sin aceptar no da derecho a tocar nada de esa persona.
      if (t.estado === 'ACTIVO') olvidarVoto(t.email, 'baja-' + nuevoId());
      borrar('tutores', t.id);
      return { quitado: true };
    }];
    A['familia.renovar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const curso = config().curso;
      if (f.curso === curso && f.estado !== 'NO_SOCIA') throw fallo('YA_RENOVADA');
      if (d.alumnos !== undefined) ponerAlumnos(f, listaAlumnos(d.alumnos));
      return familiaVista(actualizar('familias', f, Object.assign({ curso: curso, estado: exenta(f) || cuotaPagada(f, curso) ? 'SOCIA' : 'PENDIENTE_PAGO' }, exenta(f) && !f.alta ? { alta: hoy() } : {})));
    }];

    // ---------- Actividades, turnos y eventos ----------
    A['actividad.inscribir'] = ['fam', (d, s) => {
      const f = miFamilia(s); const a = porId('actividades', d.actividadId); const al = porId('alumnos', d.alumnoId);
      if (al.familiaId !== f.id) throw fallo('NO_ENCONTRADO');
      if (a.abierta !== 'SI' || config().url_extraescolares) throw fallo('CERRADO');
      if (leer('inscripciones').some((i) => i.actividadId === a.id && i.alumnoId === al.id && i.estado !== 'BAJA')) throw fallo('YA_INSCRITO');
      return entrarEnLista('inscripciones', a, { fecha: hoy(), familiaId: f.id, alumnoId: al.id });
    }];
    const bajaPropia = (t) => (d, s) => {
      const i = porId(t, d.id);
      if (i.familiaId !== miFamilia(s).id) throw fallo('NO_ENCONTRADO');
      return darDeBaja(t, i);
    };
    A['actividad.baja'] = ['fam', bajaPropia('inscripciones')];
    A['turno.listar'] = ['fam', (d, s) => {
      const mios = s.familia ? leer('apuntados').filter((x) => x.familiaId === s.familia.id && x.estado !== 'BAJA') : [];
      return conPlazas('turnos', 'apuntados').sort(asc).map((t) => { const m = mios.filter((x) => x.turnoId === t.id)[0]; return Object.assign(t, { miApuntado: m ? { id: m.id, estado: m.estado } : null }); });
    }];
    A['turno.apuntar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const t = porId('turnos', d.turnoId);
      if (t.abierta !== 'SI' || (t.fecha && t.fecha < hoy())) throw fallo('CERRADO');
      if (leer('apuntados').some((x) => x.turnoId === t.id && x.familiaId === f.id && x.estado !== 'BAJA')) throw fallo('YA_INSCRITO');
      return entrarEnLista('apuntados', t, { familiaId: f.id });
    }];
    A['turno.baja'] = ['fam', bajaPropia('apuntados')];
    A['evento.inscribir'] = ['fam', (d, s) => {
      const f = miFamilia(s); const e = porId('eventos', d.eventoId);
      if (e.inscripcion !== 'SI' || e.fecha < hoy()) throw fallo('CERRADO');
      const personas = entero(d.personas, 'personas', 1, 10);
      if (e.plazas !== '' && personas > e.plazas) throw fallo('CAMPO_INVALIDO', 'personas');
      if (leer('asistentes').some((x) => x.eventoId === e.id && x.familiaId === f.id && x.estado !== 'BAJA')) throw fallo('YA_INSCRITO');
      return entrarEnLista('asistentes', e, { familiaId: f.id, personas: personas });
    }];
    A['evento.baja'] = ['fam', bajaPropia('asistentes')];

    // ---------- Tienda, lotería, consultas ----------
    A['tienda.pedir'] = ['fam', (d, s) => {
      const f = miFamilia(s); const p = porId('productos', d.productoId);
      if (p.disponible !== 'SI' || p.venta === 'SOLICITUD' || !(Number(p.precio) > 0)) throw fallo('NO_DISPONIBLE');
      if (p.fecha_limite && p.fecha_limite < hoy()) throw fallo('CERRADO');
      const tallas = p.tallas.split(/[,;/]/).map((x) => x.trim()).filter(Boolean);
      const talla = linea(d.talla, 'talla', 40, true);
      if (tallas.length ? tallas.indexOf(talla) < 0 : talla) throw fallo('CAMPO_INVALIDO', 'talla');
      const n = entero(d.cantidad, 'cantidad', 1, 20);
      if (leer('pedidos').filter((x) => x.familiaId === f.id && x.estado === 'PENDIENTE').length >= L.pedidosPendientes) throw fallo('LIMITE');
      return insertar('pedidos', { fecha: hoy(), familiaId: f.id, productoId: p.id, talla: talla, cantidad: n, importe: centimos(p.precio * n), estado: 'PENDIENTE' });
    }];
    // Cesta sin pago: la familia dice qué le interesa y la Junta decide después si se encarga. Repetir corrige la cantidad.
    A['tienda.solicitar'] = ['fam', (d, s) => {
      const f = miFamilia(s);
      if (!Array.isArray(d.items) || !d.items.length || d.items.length > 20) throw fallo('CAMPO_INVALIDO', 'items');
      const lineas = d.items.map((x) => {
        const p = porId('productos', (x || {}).productoId);
        if (p.disponible !== 'SI' || p.venta !== 'SOLICITUD') throw fallo('NO_DISPONIBLE');
        if (p.fecha_limite && p.fecha_limite < hoy()) throw fallo('CERRADO');
        const tallas = p.tallas.split(/[,;/]/).map((y) => y.trim()).filter(Boolean);
        const talla = linea(x.talla, 'talla', 40, true);
        if (tallas.length ? tallas.indexOf(talla) < 0 : talla) throw fallo('CAMPO_INVALIDO', 'talla');
        const n = entero(x.cantidad, 'cantidad', 1, 20);
        return { p: p, talla: talla, n: n };
      });
      const mias = () => leer('pedidos').filter((x) => x.familiaId === f.id && x.estado === 'SOLICITADO');
      const nuevas = lineas.filter((l) => !mias().some((x) => x.productoId === l.p.id && x.talla === l.talla)).length;
      if (mias().length + nuevas > L.solicitudes) throw fallo('LIMITE');
      lineas.forEach((l) => {
        const previa = mias().filter((x) => x.productoId === l.p.id && x.talla === l.talla)[0];
        const datos = { fecha: hoy(), cantidad: l.n, importe: centimos((Number(l.p.precio) || 0) * l.n) };
        if (previa) actualizar('pedidos', previa, datos);
        else insertar('pedidos', Object.assign({ familiaId: f.id, productoId: l.p.id, talla: l.talla, estado: 'SOLICITADO' }, datos));
      });
      return { solicitadas: lineas.length };
    }];
    A['tienda.retirar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const x = porId('pedidos', d.id);
      if (x.familiaId !== f.id || (x.estado !== 'SOLICITADO' && x.estado !== 'PENDIENTE')) throw fallo('NO_ENCONTRADO');
      if (x.estado === 'PENDIENTE') { anularPedido(x, s.email); return { retirada: true }; }
      // Era solo una intención: se quita, para que pedir y retirar no llene la hoja.
      borrar('pedidos', x.id);
      return { retirada: true };
    }];
    A['loteria.reservar'] = ['fam', (d, s) => {
      const f = miFamilia(s); const x = porId('sorteos', d.sorteoId);
      if (x.abierto !== 'SI' || x.fecha <= hoy()) throw fallo('CERRADO');
      const n = entero(d.cantidad, 'cantidad', 1, L.papeletasPorPedido);
      let todas = leer('papeletas');
      if (ocupan(todas, x.id) + n > cupo(x) && caducarReservas(x.id).caducadas) todas = leer('papeletas');
      if (todas.filter((p) => p.familiaId === f.id && p.estado === 'RESERVADA').length + n > L.papeletasSinPagar) throw fallo('LIMITE');
      if (ocupan(todas, x.id) + n > cupo(x)) throw fallo('SIN_STOCK');
      const numeros = numerosLibres(x, todas, n);
      const entrega = d.entrega === 'RECOGER' ? 'RECOGER' : 'CUSTODIA';
      const nuevas = [];
      for (let i = 0; i < n; i++) nuevas.push({ id: nuevoId(), fecha: hoy(), familiaId: f.id, sorteoId: x.id, numero: x.numero, codigo: 'LOT-' + env.aleatorio().slice(0, 12).toUpperCase(), estado: 'RESERVADA', pagoId: '', participacion: i < numeros.length ? numeros[i] : '', entrega: entrega });
      insertarVarios('papeletas', nuevas);
      // El importe es el que se cobrará: incluye las que ya tenía reservadas sin pagar de este sorteo.
      const c = calcularPago('LOTERIA', f, x.id);
      return { papeletas: nuevas, importe: c.importe, sinPagar: c.papeletas.length, refId: x.id, pagarAntesDe: [sumarDias(hoy(), Number(config().dias_reserva_loteria)), sumarDias(x.fecha, -1)].sort()[0] };
    }];
    A['loteria.anular'] = ['fam', (d, s) => {
      const f = miFamilia(s); const x = identificador(d.id); // una papeleta o el sorteo entero
      const mias = leer('papeletas').filter((p) => p.familiaId === f.id && (p.id === x || p.sorteoId === x));
      if (!mias.length) throw fallo('NO_ENCONTRADO');
      const sinPagar = mias.filter((p) => p.estado === 'RESERVADA');
      if (!sinPagar.length) throw fallo('ESTADO_INVALIDO');
      return anularPapeletas(sinPagar, s.email);
    }];
    // El panel de la campaña es un HTML que genera la tesorería. Se enseña sin programas ni fuentes incrustadas,
    // y solo si lleva su propia marca de «sin datos personales»: otro fichero con ese nombre no se publica.
    const huellaVisto = (email) => env.firmar('VISTO|' + email).slice(0, 20);
    A['campana.panel'] = ['opc', (d, s) => {
      if (betaCerrada() && !s) return { html: '', actualizado: '', privado: true };
      const x = env.panelCampana ? env.panelCampana() : null;
      if (!x || !/sin datos personales/i.test(x.html)) return { html: '', actualizado: '' };
      const html = String(x.html).replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/@font-face\s*\{[^}]*\}/gi, '')
        .replace(/ES\d{2}(?:(?:\s|&nbsp;)?\d{4}){5}/g, '—') // la cuenta solo se da a socios y maestros
        .replace('</head>', '<style>.pay-card,.toast,.no-print,button{display:none!important}body{overflow:hidden}.wrap{padding-left:0!important;padding-right:0!important}.grid-2{grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr))!important}table{table-layout:auto;word-break:break-word}</style></head>');
      // «privado»: en beta no se guarda en la copia que comparte todo el mundo.
      return Object.assign({ html: html, actualizado: x.actualizado }, betaCerrada() ? { privado: true } : null);
    }];
    // Las cifras de la campaña para su página pública: solo cuatro datos agregados, también con la beta cerrada.
    // Salen de la marca que escribe la tesorería en el panel; sin marca no se enseña ninguna cifra.
    A['campana.cifras'] = ['opc', () => {
      const x = env.panelCampana ? env.panelCampana() : null;
      const m = x && /sin datos personales/i.test(x.html) && /<meta name="afa-resumen" content="recaudado=(\d+(?:\.\d{1,2})?);aportaciones=(\d+);objetivo=(\d+(?:\.\d{1,2})?);fecha=(\d{4}-\d{2}-\d{2})">/.exec(x.html);
      return m ? { recaudado: Number(m[1]), aportaciones: Number(m[2]), objetivo: Number(m[3]), fecha: m[4] } : {};
    }];
    A['consulta.enviar'] = ['fam', (d, s) => {
      if (leer('consultas').filter((c) => c.email === s.email && c.fecha === hoy()).length >= L.consultasDia) throw fallo('LIMITE');
      const primera = !leer('consultas').some((c) => c.fecha === hoy());
      const nueva = insertar('consultas', { fecha: hoy(), email: s.email, asunto: linea(d.asunto, 'asunto', 120), texto: texto(d.texto, 'texto', 2000), estado: 'ABIERTA' });
      // Un aviso al día como mucho y sin gastar la reserva de correos de acceso. Sin el texto: se lee en la app.
      if (primera && !(env.cuotaCorreo && env.cuotaCorreo() <= L.reservaConocidos)) avisarAfa('AFA: consulta nueva en la app', 'Hay una consulta nueva. Se contesta en la app: Junta → Consultas.', 'No se ha podido avisar de una consulta nueva');
      return nueva;
    }];
    A['consulta.mias'] = ['fam', (d, s) => leer('consultas').filter((c) => c.email === s.email).sort((a, b) => asc(b, a))];

    A['encuesta.listar'] = ['fam', (d, s) => {
      const f = socia(s); const votos = leer('encuestas_votos');
      return leer('encuestas').map((e) => {
        const m = votos.filter((v) => v.encuestaId === e.id && v.familiaId === f.id)[0];
        return Object.assign(e, { miVoto: m ? m.opcion : null, resultados: m || e.abierta !== 'SI' ? resultadosEncuesta(e, votos) : null });
      });
    }];
    A['encuesta.votar'] = ['fam', (d, s) => {
      const f = socia(s); const e = porId('encuestas', d.id);
      if (e.abierta !== 'SI') throw fallo('CERRADO');
      if (opcionesDe(e.opciones).indexOf(d.opcion) < 0) throw fallo('CAMPO_INVALIDO', 'opcion');
      if (leer('encuestas_votos').some((v) => v.encuestaId === e.id && v.familiaId === f.id)) throw fallo('YA_VOTO');
      insertar('encuestas_votos', { fecha: hoy(), encuestaId: e.id, familiaId: f.id, opcion: d.opcion });
      return { votado: true };
    }];

    // ---------- Escritos y cuentas ----------
    A['escritos.listar'] = ['opc', (d, s) => {
      if (betaCerrada() && !s) return [];
      const frente = sinTildes(d.frente); const estado = sinTildes(d.estado);
      const pasa = (x) => visible(s, x.audiencia) && (!frente || sinTildes(x.frente) === frente);
      return {
        escritos: leer('escritos').filter((x) => pasa(x) && (!estado || sinTildes(x.estado) === estado)).sort((a, b) => asc(b, a)),
        reclamaciones: leer('reclamaciones').filter(pasa),
      };
    }];
    A['cuentas.resumen'] = ['fam', (d, s) => {
      if (s.rol !== 'junta') socia(s);
      const movs = leer('movimientos').filter((m) => m.publicado === 'SI').sort((a, b) => asc(b, a));
      const r = { ingresos: 0, gastos: 0, saldo: 0, partidas: [], movimientos: movs.map((m) => { delete m.publicado; return m; }) };
      const por = {};
      movs.forEach((m) => {
        const k = m.tipo === 'GASTO' ? 'gastos' : 'ingresos'; const n = m.partida || 'Otros';
        if (!tiene(por, n)) { por[n] = { partida: n, ingresos: 0, gastos: 0 }; r.partidas.push(por[n]); }
        por[n][k] = centimos(por[n][k] + m.importe); r[k] = centimos(r[k] + m.importe);
      });
      r.saldo = centimos(r.ingresos - r.gastos);
      return r;
    }];

    // ---------- Asambleas ----------
    function conVotaciones() { if (config().votaciones !== 'SI') throw fallo('VOTACIONES_DESACTIVADAS'); }
    A['asamblea.listar'] = ['fam', (d, s) => {
      socia(s);
      const part = leer('participacion'); const votos = leer('votos');
      const delegaciones = leer('delegaciones'); const asistencias = leer('asistencias');
      const socias = {}; personasSocias().forEach((e) => { socias[e] = true; });
      const seVota = config().votaciones === 'SI';
      return leer('asambleas').filter((a) => a.estado !== 'BORRADOR').sort((a, b) => asc(b, a)).map((a) => {
        const sala = Object.assign({}, a);
        const del = delegaciones.filter((x) => x.asambleaId === a.id && x.delegante === s.email)[0];
        const asis = asistencias.filter((x) => x.asambleaId === a.id && x.email === s.email)[0];
        delete a.presentes; delete a.representados;
        return Object.assign(a, {
          votaciones: seVota, faltaCuota: seVota && !puedeVotar(s.familia), orientativa: config().voto_valido !== 'SI', miAsistencia: del ? 'DELEGO' : asis ? asis.respuesta : null, miDelegacion: del ? del.representante : null,
          miPeso: del ? 0 : 1 + delegacionesEfectivas(a.id, (e) => socias[e] === true).filter((x) => x.representante === s.email).length,
          puntos: (seVota ? puntosDe(a.id) : []).map((p) => {
            const mio = votos.filter((v) => v.puntoId === p.id && v.votante === s.email)[0];
            const c = p.estado === 'ABIERTA' ? enCenso(p, s.email) : null;
            return Object.assign(p, {
              heVotado: (c && c.voto && !c.delegado) || part.some((x) => x.puntoId === p.id && x.votante === s.email), puedoVotar: Boolean(c && c.esta && !c.voto && !c.delegado), miVoto: mio && p.secreto !== 'SI' ? mio.opcion : null,
              resultados: p.estado === 'CERRADA' ? recuento(p, votos, sala) : null,
            });
          }),
        });
      });
    }];
    A['asamblea.asistencia'] = ['fam', (d, s) => {
      socia(s); const a = asambleaVisible(d.asambleaId); asambleaAbierta(a);
      const respuesta = uno(d.respuesta, 'respuesta', ['SI', 'NO']);
      const del = leer('delegaciones').filter((x) => x.asambleaId === a.id && x.delegante === s.email)[0];
      if (del) { if (iniciada(a.id)) throw fallo('DELEGACION_FUERA_DE_PLAZO'); borrar('delegaciones', del.id); }
      ponerAsistencia(a.id, s, respuesta);
      return { respuesta: respuesta };
    }];
    A['asamblea.delegar'] = ['fam', (d, s) => {
      conVotaciones(); socia(s); const a = asambleaVisible(d.asambleaId); asambleaAbierta(a);
      if (iniciada(a.id)) throw fallo('DELEGACION_FUERA_DE_PLAZO');
      if (!puedeVotar(s.familia)) throw fallo('CUOTA_PARA_VOTAR');
      const rep = correo(d.representanteEmail);
      if (rep === s.email) throw fallo('DELEGACION_INVALIDA');
      const del = leer('delegaciones').filter((x) => x.asambleaId === a.id);
      if (del.some((x) => x.delegante === s.email)) throw fallo('YA_DELEGADO');
      if (del.some((x) => x.representante === s.email)) throw fallo('CADENA_DELEGACION');
      if (del.filter((x) => x.representante === rep).length >= MAX_DELEGACIONES) throw fallo('LIMITE_DELEGACIONES');
      insertar('delegaciones', { asambleaId: a.id, delegante: s.email, representante: rep });
      ponerAsistencia(a.id, s, 'DELEGO');
      return { representante: rep };
    }];
    A['asamblea.votar'] = ['fam', (d, s) => {
      conVotaciones(); socia(s); const a = asambleaVisible(d.asambleaId); asambleaAbierta(a);
      const p = porId('puntos', d.puntoId);
      if (p.asambleaId !== a.id) throw fallo('NO_ENCONTRADO');
      if (p.estado !== 'ABIERTA') throw fallo('VOTACION_NO_ABIERTA');
      const opcion = p.opciones ? opcionesVoto(p).filter((o) => o === String(d.opcion).trim())[0] : uno(d.opcion, 'opcion', OPCIONES_VOTO);
      if (!opcion) throw fallo('CAMPO_INVALIDO', 'opcion');
      const c = enCenso(p, s.email);
      if (!c.esta) throw fallo(puedeVotar(s.familia) ? 'FUERA_DE_CENSO' : 'CUOTA_PARA_VOTAR');
      if (c.delegado) throw fallo('VOTO_DELEGADO');
      // Con el censo guardado basta: apunta a todas las personas que ya han votado.
      if (c.voto || (!c.guardado && leer('participacion').some((x) => x.puntoId === p.id && x.votante === s.email))) throw fallo('YA_VOTO');
      const peso = 1 + c.representa.length;
      // Se anota antes que el voto, ordenado: el orden no dice quién votó antes.
      if (!c.guardado) insertar('censo', c.fila);
      actualizar('censo', c.fila, { votado: lista(c.fila.votado).concat(c.mia, c.representa).sort().join(' ') });
      insertar('participacion', { asambleaId: a.id, puntoId: p.id, votante: s.email, peso: peso, fecha: hoy() });
      if (p.secreto !== 'SI') insertar('votos', { asambleaId: a.id, puntoId: p.id, opcion: opcion, votante: s.email, peso: peso });
      else {
        // Papeletas sueltas y barajadas: ni el orden de las filas ni el peso dicen de quién es cada una.
        for (let i = 0; i < peso; i++) {
          const urna = leer('votos').filter((v) => v.puntoId === p.id);
          const j = azar(urna.length + 1);
          insertar('votos', { asambleaId: a.id, puntoId: p.id, opcion: j < urna.length ? urna[j].opcion : opcion, votante: '', peso: 1 });
          if (j < urna.length) actualizar('votos', urna[j], { opcion: opcion });
        }
      }
      return { votado: true, peso: peso };
    }];

    // ---------- Mis datos ----------
    A['datos.exportar'] = ['fam', (d, s) => {
      const f = s.familia; const mio = (t, k) => leer(t).filter((x) => x[k] === s.email);
      const r = { generado: env.ahora().toISOString(), email: s.email, cargo: s.cargo, familia: f };
      PROPIAS.concat(['encuestas_votos']).forEach((t) => { r[t] = f ? leer(t).filter((x) => x.familiaId === f.id) : []; });
      r.pagos = r.pagos.map(pagoVista);
      r.invitaciones = mio('tutores', 'email').filter((t) => t.estado !== 'ACTIVO').map((t) => (t.estado === 'SOLICITADO' ? { email: t.email, estado: t.estado } : t));
      r.consultas = mio('consultas', 'email'); r.asistencias = mio('asistencias', 'email'); r.participacion = mio('participacion', 'votante'); r.votos = mio('votos', 'votante');
      r.delegaciones = leer('delegaciones').filter((x) => x.delegante === s.email || x.representante === s.email);
      return r;
    }];
    // Lo que una familia deja libre al irse: plazas, reservas, pedidos y pagos sin hacer.
    function soltarTodo(f) {
      const suyo = (t, estado) => leer(t).filter((x) => x.familiaId === f.id && x.estado === estado);
      // Primero se confirma lo que PayPal ya cobró, antes de anular sus papeletas o pedidos.
      sinCobro(suyo('pagos', 'PENDIENTE'));
      Object.keys(LISTAS).forEach((t) => leer(t).filter((x) => x.familiaId === f.id && x.estado !== 'BAJA').forEach((x) => darDeBaja(t, x, true)));
      actualizarVarios('papeletas', suyo('papeletas', 'RESERVADA').filter((x) => x.entrega !== 'ENTREGADA'), { estado: 'ANULADA', pagoId: '' });
      suyo('pedidos', 'PENDIENTE').concat(suyo('pedidos', 'SOLICITADO')).forEach((x) => actualizar('pedidos', x, { estado: 'ANULADO' }));
      sinCobro(suyo('pagos', 'PENDIENTE')).forEach((x) => actualizar('pagos', x, { estado: 'RECHAZADO' }));
    }
    const ANONIMA = { email: '', nombre: 'Familia suprimida', telefono: '', estado: 'BAJA', consentimiento: '', comunicaciones: 'NO', cuota: '' };
    A['datos.suprimir'] = ['fam', (d, s) => {
      if (d.confirmar !== 'SUPRIMIR') throw fallo('CONFIRMACION_REQUERIDA');
      if (s.rol === 'junta') throw fallo('CESE_PREVIO');
      const f = s.familia; const anonimo = 'baja-' + nuevoId();
      const olvidar = (email) => {
        olvidarVoto(email, anonimo);
        ['consultas', 'cola_correos', 'envios'].forEach((t) => borrarSi(t, (x) => x.email === email));
        leer('accesos').filter((x) => x.email === email).forEach((x) => actualizar('accesos', x, { email: sello(email), huella: '' }));
        borrarSi('tutores', (x) => x.email === email);
        cerrarSesiones(email);
        olvidarRastro(email, anonimo);
        if (env.olvidarVisto) env.olvidarVisto(huellaVisto(email));
      };
      const otro = f && s.principal ? tutoresDe(f).filter((t) => t.estado === 'ACTIVO')[0] : null;
      if (f && !s.principal) olvidar(s.email);
      else if (f && otro && f.estado !== 'BAJA') {
        // La otra persona sigue: pasa a ser la titular y conserva la familia.
        borrar('tutores', otro.id);
        actualizar('familias', f, { email: otro.email, nombre: otro.nombre, telefono: otro.telefono, consentimiento: otro.consentimiento || f.consentimiento, comunicaciones: otro.comunicaciones });
        olvidar(s.email);
      } else {
        if (f) {
          soltarTodo(f);
          Object.keys(LISTAS).forEach((t) => borrarSi(t, (x) => x.familiaId === f.id));
          borrarSi('papeletas', (x) => x.familiaId === f.id && x.estado === 'ANULADA');
          borrarSi('alumnos', (x) => x.familiaId === f.id);
          borrarSi('encuestas_votos', (x) => x.familiaId === f.id);
          // Quien solo había pedido unirse no es de la familia: se borra su petición, no sus datos.
          tutoresDe(f).filter((t) => t.estado === 'ACTIVO').forEach((t) => olvidar(t.email));
          borrarSi('tutores', (x) => x.familiaId === f.id);
          // Quedan los recibos, por obligación contable, sin nada que identifique a la familia.
          actualizar('familias', f, ANONIMA);
        }
        olvidar(s.email);
      }
      // Sus fichas anteriores (al unirse a otra familia, o dadas de baja por la Junta) guardaban sus datos y los del alumnado.
      leer('familias').filter((x) => x.email === s.email && x.estado === 'BAJA' && (!f || x.id !== f.id)).forEach((x) => {
        soltarTodo(x);
        Object.keys(LISTAS).forEach((t) => borrarSi(t, (y) => y.familiaId === x.id));
        borrarSi('papeletas', (y) => y.familiaId === x.id && y.estado === 'ANULADA');
        ['alumnos', 'encuestas_votos', 'tutores'].forEach((t) => borrarSi(t, (y) => y.familiaId === x.id));
        actualizar('familias', x, ANONIMA);
      });
      auditar('persona usuaria', 'datos.suprimir', f ? f.ref + (!s.principal || (otro && f.estado !== 'BAJA') ? ' solo una persona' : ' familia entera') : '');
      return { suprimido: true };
    }];

    // ==================== Junta ====================
    const nombreDe = () => { const m = {}; leer('familias').forEach((f) => { m[f.id] = f; }); return m; };
    A['junta.resumen'] = ['junta', (d, s) => {
      const n = (t, cond) => leer(t).filter(cond).length;
      const r = {
        familiasSocias: n('familias', esSocia), pendientesPago: n('familias', debeCuota), cuotasPagadas: n('familias', (f) => f.estado === 'SOCIA' && !debeCuota(f)),
        pagosPendientes: n('pagos', (p) => p.estado === 'PENDIENTE'),
        recaudado: centimos(leer('pagos').filter((p) => p.estado === 'CONFIRMADO').reduce((x, p) => x + p.importe, 0)),
        consultasAbiertas: n('consultas', (c) => c.estado !== 'RESPONDIDA'), pedidosPendientes: n('pedidos', (p) => ['PENDIENTE', 'PAGADO', 'ENCARGADO', 'LISTO'].indexOf(p.estado) >= 0),
        inscripciones: n('inscripciones', (i) => i.estado === 'ACTIVA'), ingresosBanco: bancoPendiente().length, correosEnCola: leer('cola_correos').length,
      };
      // Las cifras de dinero, solo para quien lleva los pagos.
      if (!tieneCargo(s, TESORERIA)) ['pagosPendientes', 'recaudado', 'ingresosBanco'].forEach((k) => { delete r[k]; });
      if (!tieneCargo(s, GESTION)) ['consultasAbiertas', 'correosEnCola'].forEach((k) => { delete r[k]; });
      if (env.vistos) {
        const vistos = env.vistos(); const desde = (min) => vistos.filter((x) => x > ms() - min * 60000).length;
        r.uso = { ahora: desde(15), hoy: desde(24 * 60), semana: desde(7 * 24 * 60), mes: desde(30 * 24 * 60), total: vistos.length };
      }
      return r;
    }];
    A['junta.listar'] = ['junta', (d, s) => {
      const t = String(d.tabla);
      if (LISTABLES.indexOf(t) < 0) throw fallo('NO_ENCONTRADO');
      exigirCargo(s, tiene(CARGO_LEER, t) ? CARGO_LEER[t] : null);
      if (t === 'actividades') return conPlazas(t, 'inscripciones');
      if (t === 'turnos') return conPlazas(t, 'apuntados');
      if (t === 'eventos') return conPlazas(t, 'asistentes');
      let filas = leer(t);
      // Un escrito OCULTO puede llevar datos personales sin revisar: solo lo ve quien lo gestiona.
      if ((t === 'escritos' || t === 'reclamaciones') && !tieneCargo(s, GESTION)) filas = filas.filter((x) => x.audiencia !== 'OCULTO');
      // Quien no ha renovado sale como pendiente, aunque la hoja conserve el curso que pagó.
      if (t === 'ventas_loteria' && !tieneCargo(s, GESTION)) filas = filas.map((x) => Object.assign({}, x, { contacto: '', vendedor: x.vendedor === s.email ? x.vendedor : '', ticket: x.vendedor === s.email ? x.ticket : '' }));
      if (t === 'familias') filas = filas.map((f) => Object.assign(familiaVista(f), { estado: debeCuota(f) ? 'PENDIENTE_PAGO' : f.estado }));
      if (t === 'encuestas') { const v = leer('encuestas_votos'); return filas.map((e) => Object.assign(e, { resultados: resultadosEncuesta(e, v) })); }
      if (['pedidos', 'inscripciones', 'papeletas'].indexOf(t) >= 0) {
        // Quien entrega un pedido o pasa lista necesita el nombre, aunque su cargo no vea la ficha de la familia.
        const fams = nombreDe(); const als = {}; leer('alumnos').forEach((x) => { als[x.id] = x.nombre + ' ' + x.apellidos; });
        const extra = {};
        if (t === 'papeletas') {
          // Lo que hay que cobrar por una reserva: su precio o, si ya va en un pago pendiente, el de ese pago entero.
          const precio = {}; leer('sorteos').forEach((x) => { precio[x.id] = x.precio_papeleta; });
          const pago = {}; leer('pagos').forEach((p) => { if (p.estado === 'PENDIENTE') pago[p.id] = p.importe; });
          const juntas = Object.create(null); filas.forEach((x) => { juntas[x.pagoId] = (juntas[x.pagoId] || 0) + 1; });
          filas.forEach((x) => { extra[x.id] = { porCobrar: x.estado !== 'RESERVADA' ? 0 : tiene(pago, x.pagoId) ? pago[x.pagoId] : precio[x.sorteoId] || 0, juntas: x.pagoId ? juntas[x.pagoId] : 1 }; });
        }
        return filas.map((x) => Object.assign(x, { familiaNombre: (fams[x.familiaId] || {}).nombre || '' }, extra[x.id], t === 'inscripciones' ? { alumnoNombre: als[x.alumnoId] || '' } : {}));
      }
      if (t === 'sorteos') { const p = leer('papeletas'); return filas.map((x) => Object.assign(x, { reservadas: ocupan(p, x.id) })); }
      if (t === 'puntos') {
        const v = leer('votos'); const part = leer('participacion'); const salas = {}; leer('asambleas').forEach((a) => { salas[a.id] = a; });
        // Con la votación abierta solo se ve cuánta gente ha votado, no el resultado.
        return filas.map((p) => Object.assign(p, { votantes: part.filter((x) => x.puntoId === p.id).length, resultados: p.estado === 'CERRADA' ? recuento(p, v, salas[p.asambleaId]) : null }));
      }
      return filas;
    }];
    // Carteles, fotos y PDF que suben la Junta. Se comprueba el contenido, no solo el nombre.
    const ADJUNTOS = { 'image/jpeg': ['img', '/9j/'], 'image/png': ['img', 'iVBOR'], 'image/webp': ['img', 'UklGR'], 'application/pdf': ['pdf', 'JVBER'] };
    A['junta.adjunto.subir'] = ['junta', (d, s) => {
      const tipo = String(d.tipo); const datos = String(d.datos || '');
      if (!tiene(ADJUNTOS, tipo) || datos.indexOf(ADJUNTOS[tipo][1]) !== 0 || datos.length > 4200000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(datos)) throw fallo('CAMPO_INVALIDO', 'adjunto');
      if (!env.guardarAdjunto) throw fallo('NO_DISPONIBLE');
      const id = env.guardarAdjunto(linea(d.nombre || 'adjunto', 'nombre', 120), tipo, datos, d.privado === true);
      auditar(s.email, 'adjunto.subir', id);
      return { adjunto: ADJUNTOS[tipo][0] + ':' + id };
    }];
    // Un adjunto que ya no usa nada se retira del Drive, para que su enlace deje de funcionar.
    const soltarAdjunto = (valor) => {
      if (!valor || !env.borrarAdjunto) return;
      const id = String(valor).split(':')[1];
      if (['avisos', 'eventos', 'productos'].some((t) => leer(t).some((x) => String(x.adjunto).split(':')[1] === id))) return;
      if (leer('ventas_loteria').some((v) => String(v.ticket).split(':')[1] === id)) return;
      if (env.borrarAdjunto(id) === false) anotar('Drive', 'No se ha podido retirar un adjunto: puede seguir abierto con su enlace');
    };
    // 2-3. Cambiar el bloque virtual nunca puede dejar un número en dos manos.
    const activas = (x) => leer('papeletas').filter((p) => p.sorteoId === x.id && (p.estado === 'RESERVADA' || p.estado === 'PAGADA'));
    function exigirBloque(x, previa) {
      const d = x.virtual_desde; const h = x.virtual_hasta;
      if (vacio(d) !== vacio(h)) throw fallo('CAMPO_INVALIDO', vacio(d) ? 'virtual_desde' : 'virtual_hasta');
      if (vacio(d) && vacio(x.disponibles)) throw fallo('CAMPO_INVALIDO', 'disponibles');
      if (!vacio(d) && (Number(h) < Number(d) || Number(h) - Number(d) >= 10000)) throw fallo('CAMPO_INVALIDO', 'virtual_hasta');
      if (!previa) return;
      const numeradas = activas(previa).filter((p) => !vacio(p.participacion));
      if (vacio(d)) { if (numeradas.length) throw fallo('NUMEROS_OCUPADOS'); return; }
      if (numeradas.some((p) => Number(p.participacion) < Number(d) || Number(p.participacion) > Number(h))) throw fallo('NUMEROS_OCUPADOS');
      if (leer('ventas_loteria').some((v) => v.sorteoId === previa.id && v.estado === 'VALIDA' && Number(d) <= Number(v.hasta) && Number(h) >= Number(v.desde))) throw fallo('NUMEROS_OCUPADOS');
      if (activas(previa).length > Number(h) - Number(d) + 1) throw fallo('SIN_STOCK');
    }
    // 9. Lo reservado antes de definir el bloque recibe su número.
    function numerarPendientes(x) {
      if (!conBloque(x)) return;
      const sin = activas(x).filter((p) => vacio(p.participacion));
      const libres = numerosLibres(x, leer('papeletas'), sin.length);
      actualizarVarios('papeletas', sin.slice(0, libres.length), (p, i) => ({ participacion: libres[i] }));
    }
    A['junta.guardar'] = ['junta', (d, s) => {
      const t = String(d.tabla);
      if (CONTENIDO.indexOf(t) < 0) throw fallo('SIN_PERMISO');
      exigirCargo(s, tiene(CARGO_ESCRIBIR, t) ? CARGO_ESCRIBIR[t] : null);
      const previa = d.fila && d.fila.id ? porId(t, d.fila.id) : null;
      const v = validarFila(t, d.fila, previa, hoy());
      const completa = Object.assign({}, previa || {}, v);
      if (t === 'productos' && (completa.venta || 'PAGO') === 'PAGO' && !(Number(completa.precio) > 0)) throw fallo('CAMPO_INVALIDO', 'precio');
      if (t === 'sorteos') exigirBloque(completa, previa);
      if (t === 'reclamaciones') v.actualizado = hoy();
      const anterior = previa ? previa.adjunto : '';
      const f = previa ? actualizar(t, previa, v) : insertar(t, v);
      if (t === 'sorteos') numerarPendientes(f);
      if (anterior && anterior !== f.adjunto) soltarAdjunto(anterior);
      // La fila ya está guardada: si Drive falla al compartir, se avisa sin dar el guardado por perdido.
      let sinCompartir = false;
      if (t === 'documentos') { try { compartir(f); } catch (e) { sinCompartir = true; console.error('No se pudo compartir: ' + (e && e.message)); } }
      Object.keys(LISTAS).forEach((l) => { if (previa && LISTAS[l][0] === t) promover(l, f.id); });
      auditar(s.email, 'junta.guardar ' + t, f.id);
      return sinCompartir ? Object.assign({}, f, { sinCompartir: true }) : f;
    }];
    A['junta.guardarVarios'] = ['junta', (d, s) => {
      const t = String(d.tabla);
      // Sorteos y productos tienen reglas propias: solo se guardan de uno en uno.
      if (CONTENIDO.indexOf(t) < 0 || t === 'sorteos' || t === 'productos') throw fallo('SIN_PERMISO');
      exigirCargo(s, tiene(CARGO_ESCRIBIR, t) ? CARGO_ESCRIBIR[t] : null);
      if (!Array.isArray(d.filas) || !d.filas.length || d.filas.length > 62) throw fallo('CAMPO_INVALIDO', 'filas');
      // Primera pasada atómica: si una fila falla no se guarda ninguna.
      // El menú es uno por día: reenviar el mes (se perdió la respuesta) lo sustituye, no lo duplica.
      const menus = t === 'comedor' ? leer(t) : []; const vistas = {};
      const plan = d.filas.map((item) => {
        let previa = item && item.id ? porId(t, item.id) : null;
        if (t === 'comedor' && item) {
          if (vistas[item.fecha]) throw fallo('CAMPO_INVALIDO', 'filas');
          vistas[item.fecha] = true;
          if (!previa) previa = menus.filter((x) => x.fecha === item.fecha)[0] || null;
        }
        const v = validarFila(t, item, previa, hoy());
        if (t === 'reclamaciones') v.actualizado = hoy();
        return { previa: previa, v: v };
      });
      const nuevas = [];
      const guardadas = [];
      const actualizadas = [];
      plan.forEach((x) => {
        if (x.previa) {
          const f = actualizar(t, x.previa, x.v);
          guardadas.push(f);
          actualizadas.push(f);
        } else {
          const f = preparar(t, x.v);
          nuevas.push(f);
          guardadas.push(f);
        }
      });
      if (nuevas.length) insertarVarios(t, nuevas);
      if (t === 'documentos') guardadas.forEach(compartir);
      Object.keys(LISTAS).forEach((l) => { if (actualizadas.length && LISTAS[l][0] === t) actualizadas.forEach((f) => promover(l, f.id)); });
      auditar(s.email, 'junta.guardarVarios ' + t, guardadas.length + ' filas');
      return { guardadas: guardadas };
    }];
    const HIJOS = { actividades: ['inscripciones', 'actividadId'], eventos: ['asistentes', 'eventoId'], turnos: ['apuntados', 'turnoId'], productos: ['pedidos', 'productoId'], sorteos: ['papeletas', 'sorteoId'], encuestas: ['encuestas_votos', 'encuestaId'] };
    A['junta.borrar'] = ['junta', (d, s) => {
      const t = String(d.tabla);
      if (BORRABLES.indexOf(t) < 0) throw fallo('SIN_PERMISO');
      exigirCargo(s, tiene(CARGO_ESCRIBIR, t) ? CARGO_ESCRIBIR[t] : null);
      const f = porId(t, d.id);
      if (t === 'documentos' && f.fichero) throw fallo('BORRAR_EN_DRIVE');
      if (t === 'sorteos' && leer('ventas_loteria').some((v) => v.sorteoId === f.id && v.estado === 'VALIDA')) throw fallo('TIENE_DATOS');
      if (tiene(HIJOS, t) && leer(HIJOS[t][0]).some((x) => x[HIJOS[t][1]] === f.id && ['BAJA', 'ANULADO', 'ANULADA'].indexOf(x.estado) < 0)) throw fallo('TIENE_DATOS');
      const anterior = f.adjunto;
      borrar(t, f.id);
      const enCola = { avisos: 'aviso', eventos: 'evento', sorteos: 'sorteo', encuestas: 'encuesta' }[t];
      if (enCola) retirarDeCola(enCola + ':' + f.id);
      soltarAdjunto(anterior);
      auditar(s.email, 'junta.borrar ' + t, f.id);
      return { borrado: true };
    }];

    // ---------- Tesorería ----------
    A['junta.pago.confirmar'] = ['junta', (d, s) => {
      const p = porId('pagos', d.id);
      if (p.estado !== 'PENDIENTE') throw fallo('PAGO_CERRADO');
      if (yaCobrado(p)) throw fallo('YA_PAGADA');
      auditar(s.email, 'pago.confirmar', p.id);
      return confirmarPago(p, s.email);
    }];
    A['junta.pago.rechazar'] = ['junta', (d, s) => {
      const p = porId('pagos', d.id);
      if (p.estado !== 'PENDIENTE') throw fallo('PAGO_CERRADO');
      sinCobrarEnPaypal([p], true);
      actualizarVarios('papeletas', leer('papeletas').filter((x) => x.pagoId === p.id), { pagoId: '' });
      auditar(s.email, 'pago.rechazar', p.id);
      return actualizar('pagos', p, { estado: 'RECHAZADO', gestor: s.email });
    }];
    A['junta.pago.anular'] = ['junta', (d, s) => {
      const p = porId('pagos', d.id); const motivo = linea(d.motivo, 'motivo', 200);
      if (p.estado !== 'CONFIRMADO') throw fallo('ESTADO_INVALIDO');
      auditar(s.email, 'pago.anular', (p.id + ' ' + p.recibo + '. ' + motivo).trim());
      return anularPago(p, motivo, s.email);
    }];
    // Cuota de una familia: vacía = la general, un importe = reducida, 0 = exenta. No se pide el motivo: puede ser un dato delicado.
    A['junta.familia.cuota'] = ['junta', (d, s) => {
      let f = porId('familias', d.id);
      if (f.estado === 'BAJA') throw fallo('NO_ENCONTRADO');
      const cuota = vacio(d.importe) ? '' : euros(d.importe, 'importe', 0, 1000); const curso = config().curso;
      const pend = leer('pagos').filter((p) => p.familiaId === f.id && p.tipo === 'CUOTA' && p.estado === 'PENDIENTE');
      const era = exenta(f); const cambia = cuotaDe(Object.assign({}, f, { cuota: cuota })) !== cuotaDe(f);
      // El pago a medias llevaba el importe de antes: se deja y la familia lo vuelve a empezar.
      if (cambia) { sinCobrarEnPaypal(pend, true); pend.forEach((p) => actualizar('pagos', p, { estado: 'RECHAZADO', gestor: s.email })); }
      f = actualizar('familias', f, { cuota: cuota });
      if (exenta(f) && f.curso === curso && f.estado !== 'SOCIA') f = actualizar('familias', f, { estado: 'SOCIA', alta: f.alta || hoy() });
      else if (!exenta(f) && f.curso === curso && f.estado === 'SOCIA' && era && !cuotaPagada(f, curso)) f = actualizar('familias', f, { estado: 'PENDIENTE_PAGO' });
      auditar(s.email, 'familia.cuota', f.ref + ' ' + (cuota === '' ? 'general' : importeTexto(cuota)));
      return familiaVista(f);
    }];
    // Familias que solo compran lotería o similares: ni deben cuota ni se les recuerda.
    A['junta.familia.nosocia'] = ['junta', (d, s) => {
      const f = porId('familias', d.id);
      if (f.estado === 'BAJA' || esSocia(f)) throw fallo('ESTADO_INVALIDO');
      const pend = leer('pagos').filter((p) => p.familiaId === f.id && p.tipo === 'CUOTA' && p.estado === 'PENDIENTE');
      if (d.noSocia === true) { sinCobrarEnPaypal(pend, true); pend.forEach((p) => actualizar('pagos', p, { estado: 'RECHAZADO', gestor: s.email })); }
      auditar(s.email, 'familia.nosocia', f.ref + ' ' + (d.noSocia === true ? 'SI' : 'NO'));
      return familiaVista(actualizar('familias', f, d.noSocia === true ? { estado: 'NO_SOCIA' } : { estado: 'PENDIENTE_PAGO', curso: config().curso }));
    }];
    // Lo que una familia tiene por pagar de un tipo, para enlazar un cobro en mano aunque no se diga a qué corresponde.
    function porPagar(tipo, f) {
      const de = (t, estado, campo) => leer(t).filter((x) => x.familiaId === f.id && x.estado === estado).map((x) => x[campo]);
      const ids = tipo === 'TIENDA' ? de('pedidos', 'PENDIENTE', 'id') : tipo === 'ACTIVIDAD' ? de('inscripciones', 'ACTIVA', 'id')
        : tipo === 'EVENTO' ? de('asistentes', 'APUNTADO', 'id') : de('papeletas', 'RESERVADA', 'sorteoId').filter((x, i, l) => l.indexOf(x) === i);
      const out = [];
      ids.forEach((id) => { try { out.push(calcularPago(tipo, f, id)); } catch (e) { if (!e.codigo) throw e; } });
      if (tipo === 'LOTERIA') {
        // Con papeletas sin pagar del mismo sorteo, el pago ya avisado quedaba tapado: se ofrece aparte.
        const ya = {}; out.forEach((c) => { if (c.pendiente) ya[c.pendiente.id] = true; });
        const reservadas = leer('papeletas').filter((x) => x.familiaId === f.id && x.estado === 'RESERVADA' && x.pagoId);
        leer('pagos').filter((p) => p.familiaId === f.id && p.tipo === 'LOTERIA' && p.estado === 'PENDIENTE' && !ya[p.id]).forEach((p) => {
          const suya = reservadas.filter((x) => x.pagoId === p.id)[0];
          if (suya) out.push({ refId: suya.sorteoId, elegir: p.id, importe: p.importe, pendiente: p });
        });
      }
      return out;
    }
    // Cosas que valen lo mismo (dos hijos en la misma actividad, dos artículos iguales): da igual cuál se apunte primero.
    const IGUALES = { TIENDA: ['pedidos', 'productoId', 'talla', 'cantidad'], ACTIVIDAD: ['inscripciones', 'actividadId'], EVENTO: ['asistentes', 'eventoId', 'personas'] };
    function mismaCosa(tipo, casan) {
      const g = IGUALES[tipo];
      if (!g) return false;
      const sellos = casan.map((c) => { const x = porId(g[0], c.refId); return g.slice(1).map((k) => String(x[k])).join('|'); });
      return sellos.every((s) => s === sellos[0]);
    }
    // Lo que se le enseña a Tesorería para que sepa qué está cobrando.
    function detalleCobro(tipo, c, lang) {
      const es = lang === 'es'; const nombre = (x, k) => (es ? x[k + '_es'] || x[k + '_va'] : x[k + '_va'] || x[k + '_es']) || '';
      let t = '';
      if (tipo === 'TIENDA') {
        const p = porId('pedidos', c.refId); const prod = leer('productos').filter((x) => x.id === p.productoId)[0];
        t = (prod ? nombre(prod, 'nombre') : c.concepto) + (p.talla ? ' · talla ' + p.talla : '') + ' × ' + p.cantidad;
      } else if (tipo === 'ACTIVIDAD') {
        const i = porId('inscripciones', c.refId); const a = leer('actividades').filter((x) => x.id === i.actividadId)[0]; const al = leer('alumnos').filter((x) => x.id === i.alumnoId)[0];
        t = (a ? nombre(a, 'nombre') : c.concepto) + (al ? ' · ' + al.nombre + ' ' + al.apellidos : '');
      } else if (tipo === 'EVENTO') {
        const i = porId('asistentes', c.refId); const e = leer('eventos').filter((x) => x.id === i.eventoId)[0];
        t = (e ? nombre(e, 'titulo') : c.concepto) + ' · ' + i.personas + (es ? ' personas' : ' persones');
      } else {
        const so = porId('sorteos', c.refId);
        const n = c.pendiente ? leer('papeletas').filter((p) => p.pagoId === c.pendiente.id).length : c.papeletas.length;
        t = nombre(so, 'nombre') + ' · ' + n + (es ? ' papeletas' : ' paperetes');
      }
      return t + (c.pendiente ? (es ? ' (ya avisó de que lo paga)' : ' (ja va avisar que ho paga)') : '');
    }
    A['junta.pago.porcobrar'] = ['junta', (d) => {
      const f = porId('familias', d.familiaId);
      if (f.estado === 'BAJA') throw fallo('NO_ENCONTRADO');
      const tipo = uno(d.tipo, 'tipo', ['TIENDA', 'ACTIVIDAD', 'EVENTO', 'LOTERIA']);
      return porPagar(tipo, f).map((c) => ({ refId: c.elegir || c.refId, importe: c.pendiente ? c.pendiente.importe : c.importe, detalle: detalleCobro(tipo, c, d.lang) }));
    }];
    // Quien paga en mano y todavía no está: se crea la familia y después se le cobra.
    // El consentimiento queda vacío: lo da la propia familia la primera vez que entra.
    A['junta.familia.alta'] = ['junta', (d, s) => {
      const email = correo(d.email);
      const alumnos = listaAlumnos(d.alumnos);
      const claves = alumnos.map(claveAlumno);
      const conocidos = leer('familias').filter((x) => x.estado !== 'BAJA').map((x) => x.id);
      if (familiaDe(email) || leer('tutores').some((x) => x.email === email)) throw fallo('FAMILIA_EXISTE', 'correo');
      if (leer('alumnos').some((a) => conocidos.indexOf(a.familiaId) >= 0 && claves.indexOf(claveAlumno(a)) >= 0)) throw fallo('FAMILIA_EXISTE', 'alumno');
      const f = insertar('familias', { ref: refFamilia(maxRef() + 1), nombre: linea(d.nombre, 'nombre', 100), email: email, telefono: telefono(d.telefono), estado: d.soloLoteria === true ? 'NO_SOCIA' : 'PENDIENTE_PAGO', curso: config().curso, comunicaciones: 'NO', consentimiento: '' });
      ponerAlumnos(f, alumnos);
      auditar(s.email, 'junta.familia.alta', f.id);
      return familiaVista(f);
    }];
    A['junta.pago.registrar'] = ['junta', (d, s) => {
      const f = porId('familias', d.familiaId);
      if (f.estado === 'BAJA') throw fallo('NO_ENCONTRADO');
      const tipo = uno(d.tipo, 'tipo', TIPOS_PAGO);
      const metodo = uno(d.metodo, 'metodo', ['DATAFONO', 'EFECTIVO', 'TRANSFERENCIA', 'PAYPAL']);
      const importe = euros(d.importe, 'importe', 0.01, 5000);
      const debe = (c) => (c.pendiente ? c.pendiente.importe : c.importe);
      let c;
      // El pago de lotería ya avisado se elige por su propio identificador.
      const avisado = tipo === 'LOTERIA' && !vacio(d.refId) ? porPagar(tipo, f).filter((x) => x.elegir === d.refId)[0] : null;
      if (tipo === 'CUOTA' || tipo === 'CAMPANA' || !vacio(d.refId)) {
        c = avisado || calcularPago(tipo, f, d.refId, importe);
        if (debe(c) !== importe) throw fallo('IMPORTE_NO_COINCIDE', importeTexto(debe(c)));
      } else {
        // Si Tesorería dice que es otra cosa, no se enlaza aunque el importe coincida.
        let casan = d.sinEnlazar === true ? [] : porPagar(tipo, f).filter((x) => debe(x) === importe);
        // Si casa con una reserva sin pagar y con un pago ya avisado, se apunta a la reserva, como hasta ahora.
        if (casan.some((x) => !x.elegir)) casan = casan.filter((x) => !x.elegir);
        // Con candidatos distintos el cobro consta igual y no se enlaza a ciegas; si son la misma cosa, se apunta a una sin pago en marcha.
        const vale = casan.length === 1 || (casan.length > 1 && mismaCosa(tipo, casan));
        c = vale ? casan.filter((x) => !x.pendiente)[0] || casan[0] : { refId: '', concepto: 'Cobro en mano ' + tipo.toLowerCase() + ' ' + f.ref, importe: importe, sinEnlazar: true };
      }
      const p = confirmarPago(c.pendiente || crearPago(f, tipo, c, metodo), s.email, { metodo: metodo });
      auditar(s.email, 'pago.registrar', p.id);
      return c.sinEnlazar ? Object.assign(p, { sinEnlazar: true }) : p;
    }];
    const MOTIVOS = {
      VARIAS_REFERENCIAS: ['Porta més d’una referència', 'Lleva más de una referencia'], PAGO_RECHAZADO: ['El pagament estava rebutjat', 'El pago estaba rechazado'], PAGO_ANULADO: ['El pagament es va anul·lar', 'El pago se anuló'],
      YA_PAGADO: ['Ja constava pagat', 'Ya constaba pagado'], IMPORTE_DISTINTO: ['L’import no coincidix', 'El importe no coincide'], INGRESO_REPETIDO: ['Hi ha dos ingressos amb la mateixa referència', 'Hay dos ingresos con la misma referencia'], TRAS_SORTEO: ['L’ingrés és del dia del sorteig o posterior', 'El ingreso es del día del sorteo o posterior'],
    };
    // Cruza lo que se pega con lo que llegó por la carpeta Banco. No confirma nada.
    A['junta.banco.cruzar'] = ['junta', (d) => {
      const leido = vacio(d.texto) ? { movs: [], noLeidas: 0 } : movimientosDe(d.texto); const ya = {}; const carpeta = {};
      leido.movs.forEach((m) => { ya[m.movimiento] = true; });
      const guardados = bancoPendiente(); guardados.forEach((m) => { carpeta[m.movimiento] = true; });
      const r = clasificar(leido.movs.concat(guardados.filter((m) => !ya[m.movimiento])));
      // Lo que llegó por la carpeta se puede descartar; lo pegado no se guarda en ningún sitio.
      r.confirmables.concat(r.dudosos, r.sinPago).forEach((x) => { x.guardado = Boolean(carpeta[x.movimiento.clave]); });
      r.noLeidas = leido.noLeidas;
      const i = d.lang === 'es' ? 1 : 0;
      r.dudosos.forEach((x) => { x.codigoMotivo = x.motivo; x.motivo = MOTIVOS[x.motivo][i]; });
      return r;
    }];
    A['junta.banco.confirmar'] = ['junta', (d, s) => {
      if (!Array.isArray(d.ids) || !d.ids.length || d.ids.length > 300 || !d.movimientos || typeof d.movimientos !== 'object') throw fallo('CAMPO_INVALIDO', 'ids');
      const r = { confirmados: [], errores: [] }; const usadas = huellasUsadas(); const rastro = [];
      d.ids.forEach((id, i) => {
        try {
          const mov = leerMovimiento(Array.isArray(d.movimientos) ? d.movimientos[i] : tiene(d.movimientos, id) ? d.movimientos[id] : '');
          if (usadas[mov.huella]) throw fallo('MOVIMIENTO_USADO');
          const p = porId('pagos', id);
          if (p.estado !== 'PENDIENTE') throw fallo('PAGO_CERRADO');
          if (yaCobrado(p)) throw fallo('YA_PAGADA');
          if (p.importe !== mov.importe) throw fallo('IMPORTE_NO_COINCIDE');
          r.confirmados.push(confirmarPago(p, s.email, { movimiento: mov.huella }));
          usadas[mov.huella] = true;
          leer('banco').filter((b) => b.id === mov.huella).forEach((b) => actualizar('banco', b, { estado: 'CONFIRMADO' }));
          rastro.push({ fecha: env.ahora().toISOString(), actor: s.email, accion: 'banco.confirmar', objeto: p.id });
        } catch (e) {
          if (!e.codigo) throw e;
          r.errores.push({ id: String(id).slice(0, 80), error: e.codigo, mensaje: MENSAJES[e.codigo][d.lang === 'es' ? 1 : 0] });
        }
      });
      insertarVarios('auditoria', rastro);
      if (!r.confirmados.length) throw fallo(r.errores[0].error);
      return r;
    }];
    A['junta.banco.descartar'] = ['junta', (d, s) => {
      const h = leerMovimiento(d.movimiento).huella;
      const b = porId('banco', h);
      if (b.estado !== 'PENDIENTE') throw fallo('ESTADO_INVALIDO');
      auditar(s.email, 'banco.descartar', h);
      actualizar('banco', b, { estado: 'DESCARTADO' });
      return { descartado: true };
    }];
    A['junta.config.guardar'] = ['junta', (d, s) => {
      const varios = Boolean(d.cambios && typeof d.cambios === 'object');
      const pedidos = varios ? d.cambios : { [String(d.clave)]: d.valor };
      const claves = Object.keys(pedidos);
      if (!claves.length || claves.length > 40) throw fallo('CAMPO_INVALIDO', 'clave');
      // Primero se comprueban todos: si uno está mal no se guarda ninguno.
      const valores = claves.map((clave) => {
        // El IBAN solo se escribe en la hoja: desde la app no se puede desviar el cobro.
        if (!tiene(CONFIG_INICIAL, clave) || clave === 'iban' || clave === 'junta_todos') throw fallo('CAMPO_INVALIDO', 'clave');
        return validarConfig(clave, pedidos[clave]);
      });
      const antes = Object.assign({}, config());
      claves.forEach((clave, n) => {
        const valor = valores[n];
        const filas = leer('config').filter((f) => sinTildes(f.clave || f.id).replace(/\s+/g, '_') === clave);
        if (filas.length) filas.forEach((f) => actualizar('config', f, { valor: valor })); else insertar('config', { id: clave, clave: clave, valor: valor, nota: CONFIG_INICIAL[clave][1] });
        auditar(s.email, 'config.guardar', clave);
        cfg = null; // el aviso de un cambio de correo va ya a la dirección nueva
        if (antes[clave] !== valor && (clave === 'correo' || /^(url_|paypal_|whatsapp_)|^comedor_codigo$/.test(clave))) {
          // Cambiar dónde se cobra o a quién se avisa es la vía típica de estafa.
          avisarAfa('AFA: ha cambiado un dato de cobro, de aviso o un enlace de la app', 'Se ha cambiado «' + clave + '» en Configuración. Lo ha hecho: ' + s.email + '.\nSi nadie de la Junta lo ha pedido, revisadlo ya.', 'No se ha podido avisar del cambio de ' + clave, clave === 'correo' ? antes[clave] : '');
        }
      });
      cfg = null;
      if (!varios) return { clave: claves[0], valor: valores[0] };
      return { cambios: claves.reduce((o, clave, n) => Object.assign(o, { [clave]: valores[n] }), {}) };
    }];

    // ---------- La Junta y las familias ----------
    const presidencias = (l) => l.filter((j) => /^presiden[tc]/.test(sinTildes(j.cargo)));
    A['junta.cargo.listar'] = ['junta', () => leer('junta')];
    A['junta.cargo.guardar'] = ['junta', (d, s) => {
      const previa = d.id ? porId('junta', d.id) : null;
      const antes = previa ? previa.email : ''; // antes de actualizar la fila
      const v = { email: correo(d.email), nombre: linea(d.nombre, 'nombre', 100), cargo: CARGOS_JUNTA.filter((c) => c === d.cargo)[0] };
      if (!v.cargo) throw fallo('CAMPO_INVALIDO', 'cargo');
      const resto = leer('junta').filter((j) => !previa || j.id !== previa.id);
      if (resto.some((j) => j.email === v.email)) throw fallo('CARGO_EXISTE');
      if (!presidencias(resto.concat(v)).length) throw fallo('ULTIMA_PRESIDENCIA');
      const j = previa ? actualizar('junta', previa, v) : insertar('junta', v);
      // Una sesión de la Junta no debe sobrevivir como sesión de familia de un año.
      if (antes && antes !== v.email) cerrarSesiones(antes);
      auditar(s.email, 'junta.cargo', j.id + ' ' + v.cargo);
      avisoJunta(s, v.email + ' tiene el cargo ' + v.cargo + (antes && antes !== v.email ? '. Sustituye a ' + antes : ''), antes);
      return j;
    }];
    A['junta.cargo.quitar'] = ['junta', (d, s) => {
      const j = porId('junta', d.id);
      if (!presidencias(leer('junta').filter((x) => x.id !== j.id)).length) throw fallo('ULTIMA_PRESIDENCIA');
      borrar('junta', j.id);
      cerrarSesiones(j.email);
      auditar(s.email, 'junta.cese', j.id);
      avisoJunta(s, j.email + ' ya no está en la Junta', j.email);
      return { quitado: true };
    }];
    // Dar un cargo da acceso a los datos de las familias: se avisa siempre.
    function avisoJunta(s, que, afectada) { avisarAfa('AFA: cambio en la Junta de la app', que + '.\nLo ha hecho: ' + s.email + '.\nSi nadie de la Junta lo ha pedido, revisadlo ya en Configuración.', 'No se ha podido avisar de un cambio en la Junta', afectada); }
    // Baja a petición de la familia. Conserva sus datos y sus recibos; para borrarlos está «Eliminar mi cuenta».
    A['junta.familia.baja'] = ['junta', (d, s) => {
      const f = porId('familias', d.id);
      if (f.estado === 'BAJA') throw fallo('ESTADO_INVALIDO');
      sinCobrarEnPaypal(leer('pagos').filter((p) => p.familiaId === f.id && p.estado === 'PENDIENTE'), true);
      soltarTodo(f);
      // Sin esto, la segunda persona recuperaría el acceso si la familia volviera a darse de alta.
      borrarVarios('tutores', tutoresDe(f).map((x) => x.id));
      auditar(s.email, 'familia.baja', f.ref);
      return familiaVista(actualizar('familias', f, { estado: 'BAJA', comunicaciones: 'NO' }));
    }];

    // ---------- Gestión ----------
    A['junta.agendas'] = ['junta', () => {
      const curso = config().curso;
      const socias = {}; leer('familias').filter((f) => f.estado === 'SOCIA' && f.curso === curso).forEach((f) => { socias[f.id] = true; });
      let esteCurso = 0; let cursoQueViene = 0; const familias = {};
      leer('alumnos').filter((a) => socias[a.familiaId]).forEach((a) => {
        const primaria = a.etapa === 'PRIMARIA';
        if (primaria) { esteCurso++; familias[a.familiaId] = true; }
        // El curso que viene entra Infantil 5 años y sale 6.º.
        if (primaria ? Number(a.nivel) < 6 : a.etapa === 'INFANTIL' && Number(a.nivel) === 5) cursoQueViene++;
      });
      return { esteCurso: esteCurso, cursoQueViene: cursoQueViene, familias: Object.keys(familias).length };
    }];
    A['junta.pedido.anular'] = ['junta', (d, s) => {
      const p = porId('pedidos', d.id);
      if (p.estado !== 'SOLICITADO' && p.estado !== 'PENDIENTE') throw fallo('ESTADO_INVALIDO');
      if (p.estado === 'PENDIENTE') exigirCargo(s, TESORERIA); // anula también un pago
      return anularPedido(p, s.email);
    }];
    A['junta.pedido.entregar'] = ['junta', (d, s) => {
      const p = porId('pedidos', d.id);
      if (p.estado === 'PENDIENTE') throw fallo('SIN_COBRAR');
      if (['PAGADO', 'ENCARGADO', 'LISTO'].indexOf(p.estado) < 0) throw fallo('ESTADO_INVALIDO');
      auditar(s.email, 'pedido.entregar', p.id);
      return actualizar('pedidos', p, { estado: 'ENTREGADO' });
    }];
    // Agrupa pedidos por familia y prepara líneas en valencià y castellano para los correos de seguimiento.
    function agruparPedidosCorreo(lista, prods, fams) {
      const porFamilia = {};
      lista.forEach((ped) => { if (fams[ped.familiaId]) (porFamilia[ped.familiaId] = porFamilia[ped.familiaId] || []).push(ped); });
      return Object.keys(porFamilia).map((fid) => {
        const fam = fams[fid];
        const suyos = porFamilia[fid];
        const desc = (ped, es) => {
          const pr = prods[ped.productoId] || {};
          const nom = (es ? pr.nombre_es || pr.nombre_va : pr.nombre_va || pr.nombre_es) || 'Producto';
          return '• ' + ped.cantidad + ' × ' + nom + (ped.talla ? ' (' + ped.talla + ')' : '');
        };
        return {
          fam: fam,
          lista: suyos,
          va: suyos.map((ped) => desc(ped, false)).join('\n'),
          es: suyos.map((ped) => desc(ped, true)).join('\n'),
        };
      });
    }
    // Etapa 1 tras el pago: la Junta confirma que el pedido pagado queda encargado al proveedor.
    A['junta.tienda.encargar'] = ['junta', (d, s) => {
      const prodFiltro = !d.id && d.productoId ? porId('productos', d.productoId) : null;
      let candidatos;
      if (d.id) {
        const p = porId('pedidos', d.id);
        if (p.estado !== 'PAGADO') throw fallo('ESTADO_INVALIDO');
        candidatos = [p];
      } else {
        candidatos = leer('pedidos').filter((ped) => ped.estado === 'PAGADO' && (!prodFiltro || ped.productoId === prodFiltro.id));
        if (!candidatos.length) throw fallo('NO_ENCONTRADO');
      }
      actualizarVarios('pedidos', candidatos, { estado: 'ENCARGADO' });
      const prods = {}; leer('productos').forEach((x) => { prods[x.id] = x; });
      const fams = {}; leer('familias').forEach((x) => { if (x.estado !== 'BAJA') fams[x.id] = x; });
      const grupos = agruparPedidosCorreo(candidatos, prods, fams);
      let r = { enviados: 0, pendientes: 0 };
      if (d.enviarCorreo === true && grupos.length) {
        const envios = grupos.map((g) => ({
          correos: correosDe(g.fam),
          clave: 'tiendaencargado:' + g.fam.id + ':' + g.lista[0].id + ':' + hoy(),
          texto: 'La teua comanda de la botiga de l’AFA està confirmada i encarregada al proveïdor:\n\n' + g.va + '\n\nT’avisarem per correu quan arribe al local de l’AFA per a passar a recollir-la.'
            + '\n\n—\n\nTu pedido de la tienda del AFA está confirmado y encargado al proveedor:\n\n' + g.es + '\n\nTe avisaremos por correo cuando llegue al local del AFA para pasar a recogerlo.' + pie('#/tienda'),
        }));
        r = repartirCada(envios, 'AFA: comanda confirmada / pedido confirmado');
      }
      auditar(s.email, 'tienda.encargar', d.id || (prodFiltro ? prodFiltro.id : 'todos') + ' (' + candidatos.length + ')');
      return { pedidos: candidatos.length, familias: grupos.length, enviados: r.enviados, pendientes: r.pendientes };
    }];
    // Etapa 2 tras el pago: la Junta marca que el pedido ya está listo para recoger en el local del AFA y avisa a cada familia.
    A['junta.tienda.listo'] = ['junta', (d, s) => {
      const prodFiltro = !d.id && d.productoId ? porId('productos', d.productoId) : null;
      const horario = d.horario ? linea(d.horario, 'horario', 300, true) : '';
      let candidatos;
      if (d.id) {
        const p = porId('pedidos', d.id);
        if (p.estado !== 'ENCARGADO' && p.estado !== 'PAGADO') throw fallo('ESTADO_INVALIDO');
        candidatos = [p];
      } else {
        candidatos = leer('pedidos').filter((ped) => {
          const okEst = ped.estado === 'ENCARGADO' || (d.incluirPagados === true && ped.estado === 'PAGADO');
          return okEst && (!prodFiltro || ped.productoId === prodFiltro.id);
        });
        if (!candidatos.length) throw fallo('NO_ENCONTRADO');
      }
      actualizarVarios('pedidos', candidatos, { estado: 'LISTO' });
      const prods = {}; leer('productos').forEach((x) => { prods[x.id] = x; });
      const fams = {}; leer('familias').forEach((x) => { if (x.estado !== 'BAJA') fams[x.id] = x; });
      const grupos = agruparPedidosCorreo(candidatos, prods, fams);
      let r = { enviados: 0, pendientes: 0 };
      if (d.enviarCorreo !== false && grupos.length) {
        const extraVa = horario ? '\n' + horario : '';
        const extraEs = horario ? '\n' + horario : '';
        const envios = grupos.map((g) => ({
          correos: correosDe(g.fam),
          clave: 'tiendalisto:' + g.fam.id + ':' + g.lista[0].id + ':' + hoy(),
          texto: 'La teua comanda de la botiga de l’AFA ja està llesta per a recollir al local de l’AFA:\n\n' + g.va + extraVa
            + '\n\n—\n\nTu pedido de la tienda del AFA ya está listo para recoger en el local del AFA:\n\n' + g.es + extraEs + pie('#/tienda'),
        }));
        r = repartirCada(envios, 'AFA: comanda llesta per a recollir / pedido listo para recoger');
      }
      auditar(s.email, 'tienda.listo', d.id || (prodFiltro ? prodFiltro.id : 'todos') + ' (' + candidatos.length + ')');
      return { pedidos: candidatos.length, familias: grupos.length, enviados: r.enviados, pendientes: r.pendientes };
    }];
    // Cierra las solicitudes pendientes (todas o las de un producto) al precio anunciado,
    // crea el pago PENDIENTE y envía a cada familia un correo con el desglose y su enlace directo de pago por PayPal.
    A['junta.tienda.cobrar'] = ['junta', (d, s) => {
      const prodFiltro = d.productoId ? porId('productos', d.productoId) : null;
      const limitePago = d.fechaLimitePago ? validarCampo('fecha', d.fechaLimitePago, 'fecha') : sumarDias(hoy(), DIAS_PAGO_TIENDA);
      if (limitePago < hoy()) throw fallo('CAMPO_INVALIDO', 'fecha_limite');
      const prods = {}; leer('productos').forEach((x) => { prods[x.id] = x; });
      const fams = {}; leer('familias').forEach((x) => { if (x.estado !== 'BAJA') fams[x.id] = x; });
      const candidatos = leer('pedidos').filter((ped) => {
        if (ped.estado !== 'SOLICITADO') return false;
        if (prodFiltro && ped.productoId !== prodFiltro.id) return false;
        const pr = prods[ped.productoId];
        return Boolean(pr && Number(pr.precio) > 0 && fams[ped.familiaId]);
      });
      if (!candidatos.length) throw fallo('NADA_QUE_PAGAR');

      const porFamilia = {};
      candidatos.forEach((ped) => { (porFamilia[ped.familiaId] = porFamilia[ped.familiaId] || []).push(ped); });
      const envios = [];
      let totalGlobal = 0; let nPedidos = 0;
      const diaFmt = (iso) => iso.split('-').reverse().join('/');

      Object.keys(porFamilia).forEach((fid) => {
        const fam = fams[fid];
        const lista = porFamilia[fid];
        let totalFam = 0;
        const lineasVa = []; const lineasEs = [];
        const enlacesVa = []; const enlacesEs = [];
        lista.forEach((ped) => {
          const pr = prods[ped.productoId];
          const importeFinal = centimos(Number(pr.precio) * Number(ped.cantidad));
          actualizar('pedidos', ped, { estado: 'PENDIENTE', importe: importeFinal, limite_pago: limitePago });
          const concepto = ('Tienda ' + (pr.nombre_es || pr.nombre_va) + (ped.talla ? ' ' + ped.talla : '') + ' ' + fam.ref).slice(0, 100);
          const pago = crearPago(fam, 'TIENDA', { refId: ped.id, concepto: concepto, importe: importeFinal }, 'PAYPAL');
          let urlPago = '';
          if (env.paypal) {
            try {
              const res = env.paypal.crear({ pagoId: pago.id, importe: pago.importe, concepto: pago.concepto, referencia: pago.referencia });
              actualizar('pagos', pago, { paypal_orden: res.ordenId, metodo: 'PAYPAL' });
              urlPago = res.url || '';
            } catch (e) { anotar('PayPal', e && e.message); }
          }
          if (!urlPago && config().url_app) urlPago = urlApp('#/pago?pagoId=' + encodeURIComponent(pago.id));
          const descVa = ped.cantidad + ' × ' + (pr.nombre_va || pr.nombre_es) + (ped.talla ? ' (' + ped.talla + ')' : '') + ' — ' + importeTexto(importeFinal);
          const descEs = ped.cantidad + ' × ' + (pr.nombre_es || pr.nombre_va) + (ped.talla ? ' (' + ped.talla + ')' : '') + ' — ' + importeTexto(importeFinal);
          lineasVa.push('• ' + descVa + ' [Ref. ' + pago.referencia + ']');
          lineasEs.push('• ' + descEs + ' [Ref. ' + pago.referencia + ']');
          if (urlPago) {
            enlacesVa.push('Pagar ' + descVa + ' amb PayPal:\n' + urlPago);
            enlacesEs.push('Pagar ' + descEs + ' con PayPal:\n' + urlPago);
          }
          totalFam += importeFinal; totalGlobal += importeFinal; nPedidos++;
        });
        const plazoVa = '\nData límit de pagament: ' + diaFmt(limitePago) + '. Si no es paga, la comanda s’anul·la.';
        const plazoEs = '\nFecha límite de pago: ' + diaFmt(limitePago) + '. Si no se paga, el pedido se anula.';
        const bloqueVa = 'Ja està obert el pagament de la teua comanda de la botiga de l’AFA:\n\n' + lineasVa.join('\n') + '\n\nTotal a pagar: ' + importeTexto(totalFam) + plazoVa
          + (enlacesVa.length ? '\n\n' + enlacesVa.join('\n\n') : '');
        const bloqueEs = 'Ya está abierto el pago de tu pedido de la tienda del AFA:\n\n' + lineasEs.join('\n') + '\n\nTotal a pagar: ' + importeTexto(totalFam) + plazoEs
          + (enlacesEs.length ? '\n\n' + enlacesEs.join('\n\n') : '');
        envios.push({
          correos: correosDe(fam),
          clave: 'tienda:' + fam.id + ':' + lista[0].id + ':' + hoy(),
          texto: bloqueVa + '\n\n—\n\n' + bloqueEs + pie('#/tienda'),
        });
      });

      let r = { enviados: 0, pendientes: 0 };
      if (d.enviarCorreo !== false) r = repartirCada(envios, 'AFA: pagament de comanda / pago de pedido');
      auditar(s.email, 'tienda.cobrar', prodFiltro ? prodFiltro.id : 'todos');
      return { pedidos: nPedidos, familias: Object.keys(porFamilia).length, importeTotal: centimos(totalGlobal), enviados: r.enviados, pendientes: r.pendientes };
    }];
    A['junta.inscripcion.baja'] = ['junta', (d, s) => {
      const i = porId('inscripciones', d.id);
      // La baja rechaza el pago sin confirmar: eso es de Tesorería, como al anular un pedido.
      if (i.estado !== 'BAJA' && leer('pagos').some((p) => p.refId === i.id && p.estado === 'PENDIENTE')) exigirCargo(s, TESORERIA);
      auditar(s.email, 'inscripcion.baja', i.id);
      return darDeBaja('inscripciones', i);
    }];
    // ---------- Lotería: venta en mano, titulares y premios ----------
    const tramos = (nums) => {
      const o = nums.filter((x) => !vacio(x)).map(Number).sort((a, b) => a - b); const out = [];
      o.forEach((x) => { const u = out[out.length - 1]; if (u && x === u[1] + 1) u[1] = x; else out.push([x, x]); });
      return out.map((t) => (t[0] === t[1] ? String(t[0]) : t[0] + '-' + t[1])).join(', ');
    };
    A['junta.loteria.venta'] = ['junta', (d, s) => {
      const x = porId('sorteos', d.sorteoId);
      if (x.fecha <= hoy()) throw fallo('CERRADO'); // con el sorteo hecho no se apuntan ventas
      const n = entero(d.cantidad, 'cantidad', 1, 500); const desde = entero(d.desde, 'desde', 0, 100000); const hasta = desde + n - 1;
      const pisa = (a, b) => desde <= Number(b) && hasta >= Number(a);
      if (conBloque(x) && pisa(x.virtual_desde, x.virtual_hasta)) throw fallo('NUMEROS_OCUPADOS');
      if (leer('ventas_loteria').some((v) => v.sorteoId === x.id && v.estado === 'VALIDA' && pisa(v.desde, v.hasta))) throw fallo('NUMEROS_OCUPADOS');
      const metodo = uno(d.metodo, 'metodo', ['EFECTIVO', 'DATAFONO', 'PAYPAL', 'TRANSFERENCIA']);
      const ticket = d.ticket ? validarCampo('adjunto', d.ticket, 'ticket') : '';
      const v = insertar('ventas_loteria', { fecha: hoy(), sorteoId: x.id, vendedor: s.email, cantidad: n, desde: desde, hasta: hasta, importe: centimos(n * x.precio_papeleta), metodo: metodo,
        comprador: linea(d.comprador, 'comprador', 80, true), contacto: linea(d.contacto, 'contacto', 80, true), ticket: ticket, estado: 'VALIDA' });
      auditar(s.email, 'loteria.venta', v.id);
      return v;
    }];
    A['junta.loteria.venta.anular'] = ['junta', (d, s) => {
      const v = porId('ventas_loteria', d.id);
      if (v.estado !== 'VALIDA') throw fallo('ESTADO_INVALIDO');
      if (porId('sorteos', v.sorteoId).fecha <= hoy()) throw fallo('CERRADO');
      if (v.vendedor !== s.email) exigirCargo(s, GESTION); // cada cual anula lo suyo
      auditar(s.email, 'loteria.venta.anular', v.id);
      const fila = actualizar('ventas_loteria', v, { estado: 'ANULADA' });
      return tieneCargo(s, GESTION) ? fila : Object.assign({}, fila, { contacto: '' });
    }];
    // Quién lleva qué números y cuánto le toca. Solo cuentan las papeletas cobradas.
    function titularesDe(x) {
      const premio = Number(x.premio_papeleta) || 0; const fams = {}; leer('familias').forEach((f) => { fams[f.id] = f; });
      const suyas = leer('papeletas').filter((p) => p.sorteoId === x.id); const porFamilia = {};
      suyas.filter((p) => p.estado === 'PAGADA').forEach((p) => { (porFamilia[p.familiaId] = porFamilia[p.familiaId] || []).push(p); });
      const virtuales = Object.keys(porFamilia).map((id) => {
        const l = porFamilia[id]; const f = fams[id] || {};
        return { familiaId: id, nombre: f.nombre || '', contacto: [f.email, f.telefono].filter(Boolean).join(' · '), numeros: tramos(l.map((p) => p.participacion)), cantidad: l.length, premio: centimos(l.length * premio), canal: 'APP',
          recoger: l.filter((p) => p.entrega === 'RECOGER').length };
      });
      const mano = leer('ventas_loteria').filter((v) => v.sorteoId === x.id && v.estado === 'VALIDA').map((v) => ({ familiaId: '', nombre: v.comprador, contacto: v.contacto,
        numeros: v.desde === v.hasta ? String(v.desde) : v.desde + '-' + v.hasta, cantidad: Number(v.cantidad), premio: centimos(v.cantidad * premio), canal: 'MANO', recoger: 0 }));
      const titulares = virtuales.concat(mano).sort((a, b) => parseInt(a.numeros, 10) - parseInt(b.numeros, 10));
      const cantidad = titulares.reduce((n, t) => n + t.cantidad, 0);
      // Lo cobrado de verdad, aunque después haya cambiado el precio.
      const pagos = {}; suyas.forEach((p) => { if (p.estado === 'PAGADA' && p.pagoId) pagos[p.pagoId] = true; });
      const cobrado = leer('pagos').filter((p) => pagos[p.id] && p.estado === 'CONFIRMADO').reduce((n, p) => n + p.importe, 0)
        + leer('ventas_loteria').filter((v) => v.sorteoId === x.id && v.estado === 'VALIDA').reduce((n, v) => n + Number(v.importe), 0);
      return { sorteo: x, titulares: titulares, total: { cantidad: cantidad, recaudado: centimos(cobrado), premio: centimos(cantidad * premio), sinPagar: suyas.filter((p) => p.estado === 'RESERVADA').length } };
    }
    A['junta.loteria.entregada'] = ['junta', (d, s) => {
      const x = porId('sorteos', d.sorteoId); const f = porId('familias', d.familiaId);
      const l = leer('papeletas').filter((p) => p.sorteoId === x.id && p.familiaId === f.id && p.estado === 'PAGADA' && p.entrega === 'RECOGER');
      if (!l.length) throw fallo('NO_ENCONTRADO');
      actualizarVarios('papeletas', l, { entrega: 'ENTREGADA' });
      auditar(s.email, 'loteria.entregada', f.id);
      return { entregadas: l.length };
    }];
    A['junta.loteria.titulares'] = ['junta', (d, s) => {
      const r = titularesDe(porId('sorteos', d.sorteoId));
      // Correo y teléfono, como en la lista de familias: solo para quien puede verla.
      if (!tieneCargo(s, GESTION)) r.titulares.forEach((t) => { t.contacto = ''; });
      return r;
    }];
    A['junta.loteria.avisar'] = ['junta', (d, s) => {
      const x = porId('sorteos', d.sorteoId);
      if (!Number(x.premio_papeleta)) throw fallo('CAMPO_INVALIDO', 'premio_papeleta');
      if (x.fecha > hoy()) throw fallo('CERRADO'); // antes del sorteo no hay premio que anunciar
      const fams = {}; leer('familias').forEach((f) => { fams[f.id] = f; });
      const avisos = titularesDe(x).titulares.filter((t) => t.familiaId && fams[t.familiaId]).map((t) => ({
        correos: correosDe(fams[t.familiaId]), clave: 'premio:' + x.id + ':' + t.familiaId + ':' + t.premio,
        texto: 'La vostra loteria «' + x.nombre_va + '» ha sigut premiada. Paperetes ' + (t.numeros || t.cantidad) + ': us toquen ' + importeTexto(t.premio) + '.\n\n'
          + 'Vuestra lotería «' + x.nombre_es + '» ha sido premiada. Papeletas ' + (t.numeros || t.cantidad) + ': os tocan ' + importeTexto(t.premio) + '.' + pie('#/loteria'),
      }));
      // Un aviso con un importe ya corregido que siga en cola no debe salir.
      borrarVarios('cola_correos', leer('cola_correos').filter((e) => String(e.clave).indexOf('premio:' + x.id + ':') === 0 && !enCurso(e)).map((e) => e.id));
      const r = repartirCada(avisos, 'AFA: loteria premiada / lotería premiada');
      const correos = r.enviados + r.pendientes;
      auditar(s.email, 'loteria.avisar', x.id);
      return { correos: correos };
    }];
    A['junta.papeleta.anular'] = ['junta', (d, s) => {
      const x = porId('papeletas', d.id);
      if (x.estado !== 'RESERVADA') throw fallo('ESTADO_INVALIDO');
      return anularPapeletas([x], s.email);
    }];
    // El teléfono y el correo, solo para quien ve las fichas de las familias.
    const personasEn = (s, t, campo, id) => {
      const fams = nombreDe(); const todo = tieneCargo(s, CARGO_LEER.familias);
      return leer(t).filter((x) => x[campo] === id && x.estado !== 'BAJA').map((x) => {
        const f = fams[x.familiaId] || {};
        return Object.assign(x, { nombre: f.nombre || '', ref: f.ref || '' }, todo ? { email: f.email || '', telefono: f.telefono || '' } : {});
      });
    };
    A['junta.turno.apuntados'] = ['junta', (d, s) => personasEn(s, 'apuntados', 'turnoId', porId('turnos', d.turnoId).id)];
    A['junta.evento.asistentes'] = ['junta', (d, s) => personasEn(s, 'asistentes', 'eventoId', porId('eventos', d.eventoId).id)];
    A['junta.consulta.responder'] = ['junta', (d, s) => {
      const c = porId('consultas', d.id);
      const r = actualizar('consultas', c, { respuesta: texto(d.respuesta, 'respuesta', 4000), estado: 'RESPONDIDA' });
      auditar(s.email, 'consulta.responder', c.id);
      if (c.email) repartir([c.email], 'consulta:' + c.id, 'AFA: resposta a la teua consulta / respuesta a tu consulta', c.asunto + '\n\n' + r.respuesta + pie());
      return r;
    }];
    A['junta.carnet.verificar'] = ['junta', (d) => {
      const m = /^AFA\.(F-\d{4,8})\.(\d{4}-\d{2})\.([0-9a-f]{20})$/.exec(String(d.codigo == null ? '' : d.codigo).trim());
      const f = m && leer('familias').filter((x) => x.ref === m[1])[0];
      if (!f || !esSocia(f) || cursoSocia(f) !== m[2] || !coincide(firmaCarnet(f), m[3])) return { valido: false, ref: '', curso: '', titular: '' };
      return { valido: true, ref: f.ref, curso: m[2], titular: f.nombre, cursoVigente: m[2] === config().curso };
    }];
    A['junta.socios.importar'] = ['junta', (d, s) => importarSocios(d.texto, s.email)];
    A['junta.escritos.importar'] = ['junta', (d, s) => importarEscritos(d.texto, s.email)];
    A['junta.sincronizar'] = ['junta', (d, s) => {
      const r = sincronizar(s.email); const va = d.lang !== 'es'; const D = r.documentos; const l = [];
      l.push((va ? 'Documents nous: ' : 'Documentos nuevos: ') + D.nuevos + (va ? '. Retirats: ' : '. Retirados: ') + D.retirados + (va ? '. Sense publicar: ' : '. Sin publicar: ') + D.sinPublicar + '.');
      if (r.escritos) {
        l.push((va ? 'Escrits nous: ' : 'Escritos nuevos: ') + r.escritos.altas + (va ? '. Actualitzats: ' : '. Actualizados: ') + r.escritos.actualizadas + '.');
        if (r.escritos.revisar && r.escritos.revisar.length) l.push((va ? 'Escrits ja publicats amb canvis en el registre (revisa’ls): ' : 'Escritos ya publicados con cambios en el registro (revísalos): ') + r.escritos.revisar.join(', ') + '.');
      }
      l.push((va ? 'Ingressos del banc nous: ' : 'Ingresos del banco nuevos: ') + r.banco.ingresos + '.');
      if (r.banco.noLeidos) l.push((va ? 'Fitxers del banc que no es poden llegir (guarda’ls en CSV): ' : 'Ficheros del banco que no se pueden leer (guárdalos en CSV): ') + r.banco.noLeidos + '.');
      if (r.banco.sinIngresos) l.push((va ? 'Fitxers del banc sense cap ingrés llegible (seguixen en la carpeta): ' : 'Ficheros del banco sin ningún ingreso legible (siguen en la carpeta): ') + r.banco.sinIngresos + '.');
      if (r.banco.lineas) l.push((va ? 'Línies del banc amb un import que no s’entén (el fitxer seguix en la carpeta): ' : 'Líneas del banco con un importe que no se entiende (el fichero sigue en la carpeta): ') + r.banco.lineas + '.');
      const tc = r.tesoreria.cuentas; const tf = r.tesoreria.familias;
      if (tc) l.push((va ? 'Comptes de tresoreria amb canvis: ' : 'Cuentas de tesorería con cambios: ') + tc.cambios + (va ? '. Retirats: ' : '. Retiradas: ') + tc.retirados + (va ? '. Ocultats els posats a mà: ' : '. Ocultadas las metidas a mano: ') + tc.ocultados + '.');
      if (tf) {
        l.push((va ? 'Famílies del llibre: ' : 'Familias del libro: ') + tf.enLibro + (va ? '. Sòcies en l’app: ' : '. Socias en la app: ') + tf.enApp + (va ? '. Altes: ' : '. Altas: ') + tf.altas + (va ? '. Marcades com a pagades: ' : '. Marcadas como pagadas: ') + tf.marcadas + '.');
        if (tf.sobran.length) l.push((va ? 'Sòcies en l’app que no estan al llibre: ' : 'Socias en la app que no están en el libro: ') + tf.sobran.join(', ') + '.');
        if (tf.errores.length) l.push((va ? 'Famílies per a revisar: ' : 'Familias para revisar: ') + tf.errores.join(' · ') + '.');
      }
      if (r.errores.length) l.push((va ? 'Amb problemes: ' : 'Con problemas: ') + r.errores.join('; ') + '.');
      return Object.assign(r, { texto: l.join('\n') });
    }];

    // ---------- Asambleas (Junta) ----------
    A['junta.asamblea.guardar'] = ['junta', (d, s) => {
      const previa = d.fila && d.fila.id ? porId('asambleas', d.fila.id) : null;
      if (previa && previa.estado === 'CELEBRADA') throw fallo('ASAMBLEA_CERRADA');
      const v = validarFila('asambleas', d.fila, previa, hoy());
      const estado = mayus(d.fila.estado);
      if (previa && estado === 'CELEBRADA') {
        if (previa.estado !== 'CONVOCADA' || puntosDe(previa.id).some((p) => p.estado === 'ABIERTA')) throw fallo('ESTADO_INVALIDO');
        v.estado = 'CELEBRADA';
      } else if (estado && estado !== (previa ? previa.estado : 'BORRADOR')) throw fallo('ESTADO_INVALIDO');
      if (!previa) v.estado = 'BORRADOR';
      if (previa && previa.estado === 'CONVOCADA' && d.confirmar !== true && ['fecha', 'hora', 'segunda_hora', 'lugar', 'tipo', 'orden_del_dia_va', 'orden_del_dia_es'].some((k) => v[k] !== undefined && String(v[k]) !== String(previa[k]))) throw fallo('ASAMBLEA_CONVOCADA');
      const a = previa ? actualizar('asambleas', previa, v) : insertar('asambleas', v);
      auditar(s.email, 'asamblea.guardar', a.id);
      return a;
    }];
    A['junta.punto.guardar'] = ['junta', (d, s) => {
      const previa = d.fila && d.fila.id ? porId('puntos', d.fila.id) : null;
      if (previa && previa.estado !== 'PENDIENTE') throw fallo('PUNTO_INICIADO');
      const v = validarFila('puntos', d.fila, previa, hoy());
      const a = porId('asambleas', previa ? previa.asambleaId : v.asambleaId);
      if (a.estado === 'CELEBRADA') throw fallo('ASAMBLEA_CERRADA');
      if (a.estado === 'CONVOCADA' && d.confirmar !== true) throw fallo('ASAMBLEA_CONVOCADA');
      v.asambleaId = a.id;
      if (!previa) { v.estado = 'PENDIENTE'; if (v.orden === '') v.orden = puntosDe(a.id).length + 1; }
      const p = previa ? actualizar('puntos', previa, v) : insertar('puntos', v);
      auditar(s.email, 'punto.guardar', p.id);
      return p;
    }];
    A['junta.punto.estado'] = ['junta', (d, s) => {
      const p = porId('puntos', d.id); const estado = uno(d.estado, 'estado', ESTADOS.puntos);
      const a = porId('asambleas', p.asambleaId);
      if (a.estado === 'CELEBRADA') throw fallo('ASAMBLEA_CERRADA');
      // Una votación cerrada no se reabre.
      if (a.estado !== 'CONVOCADA' || estado !== { PENDIENTE: 'ABIERTA', ABIERTA: 'CERRADA' }[p.estado]) throw fallo('ESTADO_INVALIDO');
      auditar(s.email, 'punto.' + estado, p.id);
      borrarSi('censo', (x) => x.id === p.id);
      if (estado === 'ABIERTA') { conVotaciones(); insertar('censo', censoDeHoy(p)); }
      return actualizar('puntos', p, { estado: estado });
    }];
    A['junta.asamblea.convocar'] = ['junta', (d, s) => {
      let a = porId('asambleas', d.id);
      if (a.estado === 'CELEBRADA') throw fallo('ASAMBLEA_CERRADA');
      if (!puntosDe(a.id).length && !a.orden_del_dia_va && !a.orden_del_dia_es) throw fallo('SIN_PUNTOS');
      const t = textoConvocatoria(a); const clave = 'asamblea:' + a.id + ':' + env.firmar(t).slice(0, 12); const porCorreo = d.enviarCorreo === true;
      const plazo = plazoConvocatoria(a, porCorreo ? clave : '');
      const ruta = '#/asambleas?id=' + encodeURIComponent(a.id);
      const vista = Object.assign({ texto: t, texto_va: textoConvocatoriaIdioma(a, true), texto_es: textoConvocatoriaIdioma(a, false), ruta: ruta, enlaceWhatsapp: enlaceWhatsapp(t) }, plazo);
      // Antes de convocar se enseña cuántos días tardarán los correos. No cambia nada.
      if (d.previo === true) return vista;
      if (a.estado === 'BORRADOR') {
        if (!plazo.llega && d.fueraDePlazo !== true) throw fallo('PLAZO_CONVOCATORIA', plazo.ultimo.split('-').reverse().join('/'));
        a = actualizar('asambleas', a, { estado: 'CONVOCADA', convocada: hoy() });
      }
      // La convocatoria es un acto estatutario: va a todas las personas con derecho a voto, acepten o no otros avisos.
      if (porCorreo) retirarDeCola('asamblea:' + a.id);
      const r = porCorreo ? repartir(personasSocias(), clave, 'AFA: convocatòria / convocatoria. ' + a.titulo_va, t) : { enviados: 0, pendientes: 0 };
      auditar(s.email, 'asamblea.convocar', a.id + (plazo.llega ? '' : ' fuera de plazo'));
      return Object.assign(vista, r);
    }];
    // Gmail deja enviar pocos correos al día: cuándo llegaría el último y si queda la antelación debida.
    function plazoConvocatoria(a, clave) {
      const pend = clave ? sinEnviar(personasSocias(), clave).length : 0; const ya = Math.min(pend, clave ? cupoCorreo(L.correosPorTanda) : 0);
      // La convocatoria anterior de esta misma asamblea, con otro texto, se va a retirar: no cuenta.
      const vieja = (e) => e.clave !== clave && String(e.clave).indexOf('asamblea:' + a.id + ':') === 0;
      const cola = clave ? leer('cola_correos').filter((e) => urge(e) && !enCurso(e) && !vieja(e)).length : 0;
      // La cuota de Gmail se repone a las 24 h del primer envío: si queda cola, el primer día cuenta solo por lo que queda hoy.
      const resto = pend - ya + cola; const hoyMas = clave ? Math.max(0, cupoCorreo(porDia()) - ya) : 0;
      const dias = resto > 0 ? 1 + Math.ceil(Math.max(0, resto - hoyMas) / porDia()) : 0; const ultimo = sumarDias(hoy(), dias); const antelacion = Number(config().dias_convocatoria);
      return {
        personas: personasSocias().length, dias: dias, ultimo: ultimo, antelacion: antelacion, llega: sumarDias(ultimo, antelacion) <= a.fecha,
        // Familias que pagaron el curso pasado y no este: no votan ni se las convoca.
        sinCuota: leer('familias').filter((f) => esSocia(f) && !puedeVotar(f)).length,
      };
    }
    // Cuántas personas hay en la sala, contando las representadas con autorización en papel. Sirve para los dos tercios y para el acta.
    A['junta.asamblea.sala'] = ['junta', (d, s) => {
      const a = porId('asambleas', d.id);
      if (a.estado === 'BORRADOR') throw fallo('ESTADO_INVALIDO');
      const c = { presentes: entero(d.presentes, 'presentes', 1, 5000), representados: vacio(d.representados) ? 0 : entero(d.representados, 'representados', 0, 5000) };
      auditar(s.email, 'asamblea.sala', a.id + ' ' + c.presentes + '+' + c.representados);
      return actualizar('asambleas', a, c);
    }];
    A['junta.asamblea.acta'] = ['junta', (d) => {
      const a = porId('asambleas', d.id);
      const va = textoActa(a, 'va'); const es = textoActa(a, 'es');
      return { texto: d.lang === 'es' ? es : va, texto_va: va, texto_es: es };
    }];

    // ---------- Difusión ----------
    A['junta.difundir'] = ['junta', (d, s) => {
      let cuerpoVa = ''; let cuerpoEs = ''; let ruta = ''; let soloDef = false; let claveId = ''; let objeto = 'texto';
      if (d.avisoId) {
        const aviso = porId('avisos', d.avisoId);
        cuerpoVa = '*' + aviso.titulo_va + '*\n' + aviso.texto_va;
        cuerpoEs = '*' + aviso.titulo_es + '*\n' + aviso.texto_es;
        ruta = '#/canal?id=' + encodeURIComponent(aviso.id);
        soloDef = aviso.audiencia === 'SOCIOS';
        claveId = 'aviso:' + aviso.id;
        objeto = aviso.id;
      } else if (d.eventoId) {
        const ev = porId('eventos', d.eventoId);
        const fTxt = ev.fecha.split('-').reverse().join('/') + (ev.hora ? ' · ' + ev.hora : '');
        cuerpoVa = ['*' + ev.titulo_va + '*', fTxt, ev.lugar, ev.texto_va, ev.inscripcion === 'SI' ? 'Cal apuntar-se en l’app.' : ''].filter(Boolean).join('\n');
        cuerpoEs = ['*' + ev.titulo_es + '*', fTxt, ev.lugar, ev.texto_es, ev.inscripcion === 'SI' ? 'Hay que apuntarse en la app.' : ''].filter(Boolean).join('\n');
        ruta = ev.inscripcion === 'SI' ? '#/inscripciones-eventos?id=' + encodeURIComponent(ev.id) : '#/agenda?mes=' + String(ev.fecha).slice(0, 7);
        claveId = 'evento:' + ev.id + ':' + env.firmar(cuerpoVa + cuerpoEs).slice(0, 8);
        objeto = ev.id;
      } else if (d.sorteoId) {
        const so = porId('sorteos', d.sorteoId);
        const fSor = so.fecha.split('-').reverse().join('/');
        cuerpoVa = ['*' + so.nombre_va + '*', 'Número: ' + so.numero + ' · Sorteig: ' + fSor, 'Papereta: ' + importeTexto(so.precio_papeleta) + (so.donativo ? ' (donatiu ' + importeTexto(so.donativo) + ')' : ''), 'Reserva en l’app.'].join('\n');
        cuerpoEs = ['*' + so.nombre_es + '*', 'Número: ' + so.numero + ' · Sorteo: ' + fSor, 'Papeleta: ' + importeTexto(so.precio_papeleta) + (so.donativo ? ' (donativo ' + importeTexto(so.donativo) + ')' : ''), 'Reserva en la app.'].join('\n');
        ruta = '#/loteria';
        claveId = 'sorteo:' + so.id + ':' + env.firmar(cuerpoVa + cuerpoEs).slice(0, 8);
        objeto = so.id;
      } else if (d.encuestaId) {
        const en = porId('encuestas', d.encuestaId);
        cuerpoVa = '*' + en.pregunta_va + '*\nDona la teua opinió en l’app.';
        cuerpoEs = '*' + en.pregunta_es + '*\nDa tu opinión en la app.';
        ruta = '#/encuestas';
        soloDef = true;
        claveId = 'encuesta:' + en.id + ':' + env.firmar(cuerpoVa + cuerpoEs).slice(0, 8);
        objeto = en.id;
      } else {
        if (d.ruta != null && String(d.ruta).trim() !== '') {
          const rRaw = String(d.ruta).trim();
          if (!/^#\/[a-z0-9._-]+(?:\?[a-z0-9._%&=-]+)?$/i.test(rRaw)) throw fallo('ENLACE_INVALIDO');
          ruta = rRaw;
        }
        cuerpoVa = cuerpoEs = texto(d.texto, 'texto', 5000);
      }
      // Lo escrito solo en castellano está copiado en valenciano: se manda una vez, no repetido.
      const origen = d.avisoId ? ['avisos', d.avisoId, ['titulo', 'texto']] : d.eventoId ? ['eventos', d.eventoId, ['titulo', 'texto']] : d.sorteoId ? ['sorteos', d.sorteoId, ['nombre']] : d.encuestaId ? ['encuestas', d.encuestaId, ['pregunta']] : null;
      const repetido = origen ? origen[2].every((k) => { const x = porId(origen[0], origen[1]); return x[k + '_va'] === x[k + '_es']; }) : false;
      if (repetido) cuerpoVa = cuerpoEs;
      const p = pie(ruta);
      const tVa = cuerpoVa + p;
      const tEs = cuerpoEs + p;
      const t = (origen && !repetido ? cuerpoVa + '\n\n—\n\n' + cuerpoEs : cuerpoVa) + p;
      let r = { enviados: 0, pendientes: 0 };
      if (d.enviarCorreo === true) {
        const asunto = linea(d.asunto, 'asunto', 150);
        const solo = d.soloSocios === true || soloDef;
        const a = leer('familias').filter((f) => f.estado !== 'BAJA' && (!solo || esSocia(f))).reduce((l, f) => l.concat(correosAvisos(f)), []);
        // Se retira lo que se vuelve a mandar y el texto ya cambiado; si el contenido es solo para socias, todo. El resto sigue esperando cupo.
        const restringido = soloDef || Boolean(d.avisoId && porId('avisos', d.avisoId).audiencia !== 'PUBLICO');
        const van = {}; a.forEach((x) => { van[x] = true; });
        if (claveId) retirarDeCola(claveId.split(':').slice(0, 2).join(':'), (e) => restringido || van[e.email] || String(e.texto).trim() !== (t + BAJA_CORREO).trim());
        r = repartir(a, claveId || 'texto:' + env.firmar(hoy() + asunto + t).slice(0, 16), asunto, t + BAJA_CORREO);
      }
      auditar(s.email, 'difundir', objeto);
      // Lo de socias no debe acabar entero en un grupo o canal abierto: se ofrece solo el título y el enlace.
      const soloSocios = d.soloSocios === true || soloDef || Boolean(d.avisoId && porId('avisos', d.avisoId).audiencia !== 'PUBLICO');
      const textoBreve = (objeto === 'texto' ? 'AFA: hi ha novetats per a les famílies sòcies. / Hay novedades para las familias socias.' : cuerpoVa.split('\n')[0] + (cuerpoEs.split('\n')[0] === cuerpoVa.split('\n')[0] ? '' : '\n' + cuerpoEs.split('\n')[0])) + p;
      return Object.assign({ soloSocios: soloSocios, textoBreve: textoBreve, texto: t, texto_va: tVa, texto_es: tEs, ruta: ruta, enlaceWhatsapp: enlaceWhatsapp(t) }, r);
    }];
    A['junta.recordatorio.cuota'] = ['junta', (d, s) => {
      const c = config(); const ruta = '#/pagos';
      const conLang = (n, va) => (va ? 'Recordatori de la quota de l’AFA ' + c.curso + ': ' + importeTexto(n) + ' per família. Es paga en l’app, en «Quota i pagaments». Si ja l’has pagada, gràcies.'
        : 'Recordatorio de la cuota del AFA ' + c.curso + ': ' + importeTexto(n) + ' por familia. Se paga en la app, en «Cuota y pagos». Si ya la has pagado, gracias.') + pie(ruta);
      const con = (n) => 'Recordatori de la quota de l’AFA ' + c.curso + ': ' + importeTexto(n) + ' per família. Es paga en l’app, en «Quota i pagaments». Si ja l’has pagada, gràcies.\n\n'
        + 'Recordatorio de la cuota del AFA ' + c.curso + ': ' + importeTexto(n) + ' por familia. Se paga en la app, en «Cuota y pagos». Si ya la has pagado, gracias.' + pie(ruta);
      const t = con(c.cuota);
      let r = { enviados: 0, pendientes: 0 };
      if (d.enviarCorreo === true) {
        // Es gestión de la cuota, no un aviso voluntario: va a quien dejó su correo, acepte o no otras comunicaciones. A cada cual, su importe.
        const deben = leer('familias').filter((f) => debeCuota(f) && !exenta(f)); const importes = deben.map(cuotaDe).filter((x, i, l) => l.indexOf(x) === i);
        // Quien ya lo tiene en cola de un día anterior no recibe otro igual.
        const enCola = leer('cola_correos').filter((e) => String(e.clave).indexOf('cuota:' + c.curso + ':') === 0).map((e) => e.email);
        importes.forEach((n) => {
          const x = repartir(deben.filter((f) => cuotaDe(f) === n).reduce((l, f) => l.concat(correosDe(f)), []).filter((e) => enCola.indexOf(e) < 0), 'cuota:' + c.curso + ':' + hoy(), 'AFA: quota / cuota ' + c.curso, con(n));
          r = { enviados: r.enviados + x.enviados, pendientes: x.pendientes };
        });
        // Los que siguen en cola de otro día también están por salir.
        r.pendientes += leer('cola_correos').filter((e) => String(e.clave).indexOf('cuota:' + c.curso + ':') === 0 && e.clave !== 'cuota:' + c.curso + ':' + hoy()).length;
        auditar(s.email, 'recordatorio.cuota', c.curso);
      }
      return Object.assign({ texto: t, texto_va: conLang(c.cuota, true), texto_es: conLang(c.cuota, false), ruta: ruta, enlaceWhatsapp: enlaceWhatsapp(t) }, r);
    }];

    A['junta.pendientes'] = ['junta', (d, s) => {
      const out = []; const n = (t, cond) => leer(t).filter(cond).length;
      const pon = (cargos, va, es, cuantos, pantalla, params) => {
        if ((!cargos || tieneCargo(s, cargos)) && cuantos > 0) {
          const item = { titulo_va: va, titulo_es: es, n: cuantos, pantalla: pantalla };
          if (params) item.params = params;
          out.push(item);
        }
      };
      pon(TESORERIA, 'Falta posar l’IBAN de l’AFA', 'Falta poner el IBAN del AFA', config().iban ? 0 : 1, 'junta-config');
      pon(TESORERIA, 'Pagaments per comprovar', 'Pagos por comprobar', n('pagos', (p) => p.estado === 'PENDIENTE'), 'junta-tesoreria');
      pon(TESORERIA, 'Ingressos del banc per creuar', 'Ingresos del banco por cruzar', bancoPendiente().length, 'junta-tesoreria', { pestana: 'banco' });
      const enBanco = {}; bancoPendiente().forEach((b) => { if (b.referencia) enBanco[b.referencia] = true; });
      const dias = Number(config().dias_reserva_loteria);
      pon(TESORERIA, 'Loteria per transferència a punt de caducar: creua el banc', 'Lotería por transferencia a punto de caducar: cruza el banco', n('pagos', (p) => p.tipo === 'LOTERIA' && p.estado === 'PENDIENTE' && p.metodo === 'TRANSFERENCIA' && !enBanco[p.referencia] && p.fecha && sumarDias(p.fecha, dias - 3) < hoy()), 'junta-tesoreria', { pestana: 'banco' });
      pon(GESTION, 'Consultes sense respondre', 'Consultas sin responder', n('consultas', (c) => c.estado !== 'RESPONDIDA'), 'junta-consultas');
      pon(null, 'Comandes pagades per confirmar al proveïdor', 'Pedidos pagados por confirmar al proveedor', n('pedidos', (p) => p.estado === 'PAGADO'), 'junta-tienda', { estado: 'PAGADO' });
      pon(null, 'Comandes llestes per a entregar', 'Pedidos listos para entregar', n('pedidos', (p) => p.estado === 'LISTO'), 'junta-tienda', { estado: 'LISTO' });
      pon(SECRETARIA, 'Peticions per a unir-se a una família', 'Peticiones para unirse a una familia', n('tutores', (t) => t.estado === 'SOLICITADO' && (!t.familiaId || peticionViva(t))), 'junta-uniones');
      pon(SECRETARIA, 'Documents sense publicar', 'Documentos sin publicar', n('documentos', (x) => x.publicado !== 'SI'), 'junta-documentos', { sinPublicar: '1' });
      pon(SECRETARIA, 'Votacions obertes', 'Votaciones abiertas', n('puntos', (p) => p.estado === 'ABIERTA'), 'junta-asambleas');
      const bajas = {}; ['inscripciones', 'asistentes'].forEach((t) => leer(t).forEach((x) => { if (x.estado === 'BAJA' || x.estado === 'ESPERA') bajas[x.id] = true; }));
      pon(TESORERIA, 'Pagat i sense plaça', 'Pagado y sin plaza', n('pagos', (p) => p.estado === 'CONFIRMADO' && bajas[p.refId]), 'junta-tesoreria');
      pon(TESORERIA, 'Famílies amb la quota pendent', 'Familias con la cuota pendiente', n('familias', debeCuota), 'junta-recordatorio');
      pon(null, 'Dades mal escrites en el full (pestanya «errores»)', 'Datos mal escritos en la hoja (pestaña «errores»)', leer('errores').length, '');
      return out;
    }];

    // ---------- Entrada única ----------
    function respuestaDe(e, i) {
      const codigo = e && e.codigo && tiene(MENSAJES, e.codigo) ? e.codigo : 'ERROR_INTERNO';
      let detalle = e && e.detalle && codigo !== 'ERROR_INTERNO' ? String(e.detalle) : '';
      // El nombre interno del dato («telefono», «titulo_es») se cambia por el que ve la persona.
      if (codigo === 'CAMPO_INVALIDO' || codigo === 'DATO_BANCARIO') {
        const base = detalle.replace(/_(es|va)$/, '');
        if (tiene(NOMBRE_CAMPO, base)) detalle = NOMBRE_CAMPO[base][i];
      }
      return { ok: false, error: codigo, mensaje: MENSAJES[codigo][i] + (detalle ? ' (' + detalle + ')' : '') };
    }
    function correr(accion, d, token) {
      const def = typeof accion === 'string' && tiene(A, accion) ? A[accion] : null;
      if (!def) throw fallo('ACCION_DESCONOCIDA');
      let s = null;
      if (def[0] === 'opc') { if (token) { try { s = sesionDe(token); } catch (e) { if (!e.codigo) throw e; } } } else if (def[0] !== 'pub') s = sesionDe(token);
      if (def[0] === 'junta') {
        if (s.rol !== 'junta') throw fallo('SIN_PERMISO');
        exigirCargo(s, tiene(CARGO_ACCION, accion) ? CARGO_ACCION[accion] : null);
      }
      // Para que la Junta sepa cuánta gente usa la app: una huella por persona, sin correo ni nombre.
      if (s && env.visto) env.visto(huellaVisto(s.email));
      return def[1](d, s);
    }
    // Varias lecturas en una sola petición: cada una con su permiso, y cada pestaña se lee una vez.
    function lote(d, token) {
      const lista = d.peticiones;
      if (!Array.isArray(lista) || !lista.length || lista.length > 12) throw fallo('CAMPO_INVALIDO', 'peticiones');
      const i = d.lang === 'va' ? 0 : 1;
      return lista.map((x) => {
        const accion = x && x.action;
        try {
          if (accion === 'lote' || accion === 'campana.cifras' || (typeof accion === 'string' && tiene(A, accion) && LECTURAS.indexOf(accion) < 0)) throw fallo('SIN_PERMISO');
          const datos = x && x.data && typeof x.data === 'object' && !Array.isArray(x.data) ? x.data : {};
          return { ok: true, data: correr(accion, Object.assign({}, datos, { lang: d.lang }), token) };
        } catch (e) {
          const r = respuestaDe(e, i);
          if (r.error === 'ERROR_INTERNO') anotar('Acción ' + String(accion).slice(0, 60), e && e.message);
          if (r.error === 'PESTANA_PERDIDA') anotar('Pestaña ' + e.detalle, e.message);
          return r;
        }
      });
    }
    function ejecutar(peticion) {
      const p = peticion && typeof peticion === 'object' ? peticion : {};
      const d = p.data && typeof p.data === 'object' && !Array.isArray(p.data) ? p.data : {};
      const i = d.lang === 'va' ? 0 : 1;
      cache = {}; cfg = null; salida = [];
      let r;
      try {
        r = { ok: true, data: p.action === 'lote' ? lote(d, p.token) : correr(p.action, d, p.token) };
      } catch (e) {
        r = respuestaDe(e, i);
        if (r.error === 'ERROR_INTERNO') anotar('Acción ' + String(p.action).slice(0, 60), e && e.message);
        if (r.error === 'PESTANA_PERDIDA') anotar('Pestaña ' + e.detalle, e.message);
      }
      guardarNotas();
      return env.diferir ? r : terminar(r, seguido);
    }
    function nivelInfo(token) {
      if (!token) return 'info';
      try {
        const s = sesionDe(token);
        if (s.rol === 'junta') return 'info_jun';
        if (conSocios(s)) return 'info_soc';
        if (betaCerrada()) return null; // un probador no comparte la copia que se sirve a los de fuera
      } catch (e) { if (!e.codigo) throw e; }
      return 'info';
    }
    // Al abrir, la app pide de paso quién es la persona: lo mismo que auth.yo, en la petición que trae lo público.
    function vistaSesion(token) {
      try {
        const s = sesionDe(token);
        if (env.visto) env.visto(huellaVisto(s.email));
        return { sesion: sesionVista(s) };
      } catch (e) {
        if (!e.codigo) throw e;
        return { sesionError: e.codigo };
      }
    }
    return { tipo: (a) => (a === 'lote' ? 'opc' : typeof a === 'string' && tiene(A, a) ? A[a][0] : null), nivelInfo: nivelInfo, vistaSesion: vistaSesion, ejecutar: ejecutar, terminar: terminar, tareas: { recordarPagosTienda: recordarPagosTienda, caducarTienda: caducarTienda, procesarCola: procesarCola, recordarTurnos: recordarTurnos, sincronizar: sincronizar, revisar: revisar, cobrarPaypal: cobrarPaypal, caducarReservas: () => caducarReservas() } };
  }

  // Acciones que no escriben: Codigo.gs las atiende sin esperar turno.
  const LECTURAS = ['lote', 'info.publica', 'campana.panel', 'campana.cifras', 'auth.yo', 'pago.datos', 'pago.previo', 'familia.mia', 'turno.listar', 'consulta.mias', 'encuesta.listar', 'escritos.listar', 'cuentas.resumen', 'asamblea.listar', 'datos.exportar',
    'junta.resumen', 'junta.agendas', 'junta.loteria.titulares', 'junta.pago.porcobrar', 'junta.listar', 'junta.banco.cruzar', 'junta.turno.apuntados', 'junta.evento.asistentes', 'junta.carnet.verificar', 'junta.asamblea.acta', 'junta.pendientes', 'junta.union.listar', 'junta.cargo.listar'];

  globalThis.AFALogica = { crearApi: crearApi, TABLAS: TABLAS, CONTENIDO: CONTENIDO, ESQUEMAS: ESQUEMAS, ESTADOS: ESTADOS, SINO: SINO, NUMERICAS: NUMERICAS, CONFIG_INICIAL: CONFIG_INICIAL, MENSAJES: MENSAJES, LECTURAS: LECTURAS, LIMITES: LIMITES, CARGOS_JUNTA: CARGOS_JUNTA };
})();
