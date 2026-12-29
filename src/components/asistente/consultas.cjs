const {estados,normalizar,fechaChile,filtrarFacturas,esPendiente,pendientesOrdenados,tiemposTramitacion,compararProvincias,claveFactura} = require('./operaciones.cjs');
const meses='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const referencia = f => [f.documento, f.empresa, f.cliente, f.provincia].join(' | ');
const responsable = usuario => usuario && !/^null$/i.test(usuario) ? usuario : 'Sin usuario registrado';
const nombreFactura = (f, todas) => 'Factura ' + f.documento + ' · ' + f.empresa + (todas ? ' · ' + f.provincia : '');
const enlaceFactura = f => f.documento && f.empresa && f.cliente && f.provincia ? {tipo:'factura',documento:f.documento,empresa:f.empresa,cliente:f.cliente,provincia:f.provincia} : null;
const ruta = (destino, label) => ({tipo:'ruta',destino,label});
const limpiar = s => normalizar(s).replace(/^¿/,'').replace(/[?.!]+$/,'').replace(/^y /,'');
const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const contieneNombre = (texto,nombre) => nombre && new RegExp('(^|[^\\p{L}\\p{N}])'+escapar(nombre)+'(?=$|[^\\p{L}\\p{N}])','u').test(texto);
const nombresUnicos = nombres => [...new Map(nombres.filter(Boolean).map(n=>[normalizar(n),n])).values()].sort((a,b)=>b.length-a.length);
const camposActividad = [['registro','Registro de cuentas'],['firma','Envío a firma'],['envioPago','Envío a pago'],['registroPago','Registro de pago']];
const usuarioIdentificado = u => Boolean(u && !/^null$/i.test(String(u).trim()) && String(u).trim());
function actividadUsuarios(facturas) {
  const mapa=new Map(), faltantes=Object.fromEntries(camposActividad.map(([k])=>[k,0]));
  for(const f of facturas) for(const [campo] of camposActividad){
    const usuario=String(f[campo]??'').trim();
    if(!usuarioIdentificado(usuario)){faltantes[campo]++;continue;}
    const clave=normalizar(usuario);
    if(!mapa.has(clave))mapa.set(clave,{usuario,registro:0,firma:0,envioPago:0,registroPago:0});
    mapa.get(clave)[campo]++;
  }
  return {usuarios:[...mapa.values()],faltantes};
}
function campoActividad(texto){
  if(/\bfirma\b/.test(texto))return 'firma';
  if(/\benvi\w*\s+(?:a |de )?pago\b/.test(texto))return 'envioPago';
  if(/\b(?:pago|pagos)\b/.test(texto))return 'registroPago';
  return 'registro';
}

function detalle(f) {
  const link=enlaceFactura(f);
  const filas=[['Cliente',f.cliente],['Recepción',f.fechaRecepcion||'Sin dato']];
  if(f.tienePdf)filas.push(['PDF asociado',f.pdfNombre||'Documento disponible en la ficha']);
  return {
    texto: nombreFactura(f,true), estado:f.estado, referencia:referencia(f), filas,
    pasos:[
      ['Cuenta registrada',true,responsable(f.registro),null],
      ['Envío a firma',!!f.fechaEnvioFirma,responsable(f.firma),f.fechaEnvioFirma],
      ['Envío a pago',!!f.fechaEnvioPago,responsable(f.envioPago),f.fechaEnvioPago],
      ['Registro de pago',!!f.fechaPago,responsable(f.registroPago),f.fechaPago]
    ],
    alertas:f.alertas,
    acciones:link?[{...link,label:'Abrir ficha en SICOBA'}]:[]
  };
}
function resumenTramitacion(facturas){return estados.map(e=>[e,facturas.filter(f=>f.estado===e).length]);}
function estadoSolicitado(texto){
  if(/\bpago registrado\b/.test(texto)&&!/\bsin pago registrado\b/.test(texto))return estados[3];
  if(/\bfirma\b/.test(texto))return estados[0];
  if(/\benvi(?:ar|o|adas?|ados?) (?:a |de )?pago\b/.test(texto))return estados[1];
  if(/\b(?:registr(?:ar|o) (?:el |de )?pago|sin pago registrado|pago)\b/.test(texto))return estados[2];
  return null;
}
function periodoSolicitado(texto){
  const iso=texto.match(/\b(20\d{2})-(0[1-9]|1[0-2])\b/);
  const mes=meses.find(m=>new RegExp('\\b'+m+'\\b').test(texto));
  const ano=texto.match(/\b(20\d{2})\b/)?.[1];
  const recepcion=/\b(?:recibid\w*|recepcion)\b/.test(texto);
  const emision=/\b(?:emitid\w*|emision)\b/.test(texto);
  // Un número de documento/cliente aislado jamás se interpreta como período.
  const tienePeriodo=Boolean(iso||mes||((recepcion||emision)&&ano));
  if(!tienePeriodo)return {};
  if(!recepcion&&!emision)return {error:'¿Te refieres al mes de emisión o a la fecha de recepción? Indica el mes y, si es recepción, el año.'};
  if(recepcion&&emision)return {error:'Indica un solo criterio de período: mes de emisión o fecha de recepción.'};
  if(emision){
    if(ano||iso)return {error:'SICOBA guarda el mes de emisión sin el año. Puedo filtrar por ese mes, o por la fecha de recepción completa.'};
    return mes?{mesEmision:mes,etiqueta:'Mes de emisión: '+mes+' (sin año)'}:{error:'Indica el mes de emisión.'};
  }
  if(mes&&!ano)return {error:'¿De qué año son las facturas recibidas en '+mes+'?'};
  const periodoRecepcion=iso?iso[0]:mes?ano+'-'+String(meses.indexOf(mes)+1).padStart(2,'0'):ano;
  return periodoRecepcion?{periodoRecepcion,etiqueta:'Recepción: '+periodoRecepcion}:{};
}
function ayudaUso(texto){
  if(!/^(?:como|ayuda|donde)\b/.test(texto))return null;
  if(/(?:registrar|registro|ingresar|ingreso) (?:el |un )?pago/.test(texto))return {
    texto:'Abre Registrar pago. Localiza la factura enviada a pago, revisa los datos y completa la fecha, los montos y el responsable según corresponda.',
    acciones:[ruta('registrar-pago','Ir a Registrar pago')]
  };
  if(/envi(?:ar|o) (?:a |de )?firma/.test(texto))return {
    texto:'Abre Enviar a firma. Selecciona una cuenta registrada y completa los campos de envío que solicita SICOBA.',
    acciones:[ruta('enviar-firma','Ir a Enviar a firma')]
  };
  if(/envi(?:ar|o) (?:a |de )?pago/.test(texto))return {
    texto:'Abre Enviar a pago. Selecciona una factura con envío a firma registrado y completa los datos de envío y el PDF correspondiente.',
    acciones:[ruta('enviar-pago','Ir a Enviar a pago')]
  };
  if(/(?:registrar|ingresar|registro) (?:una? |la )?(?:cuenta|factura)/.test(texto))return {
    texto:'Abre Registrar cuenta. Selecciona empresa, provincia y cliente, y completa los datos de la factura y su fecha de recepción.',
    acciones:[ruta('registrar-cuenta','Ir a Registrar cuenta')]
  };
  if(/(?:buscar|ver|encontrar|historial)\b/.test(texto))return {texto:'Puedes consultar documentos por su número aquí o abrir el historial de cuentas de SICOBA.',acciones:[ruta('historial-cuentas','Ir al historial')]};
  return null;
}

// Consultas de solo lectura. La interfaz envía preguntas; estas operaciones se ejecutan con grupos ya autorizados.
function responderDatos(pregunta, disponibles, anterior, referenciaAnterior, provinciasConocidas=disponibles, opciones={}) {
  let texto=limpiar(pregunta);
  const mostrarDetalle=texto.startsWith('ver listado de: ');
  if(mostrarDetalle)texto=limpiar(texto.slice('ver listado de: '.length));
  const soloConteo=/\b(?:cuant[oa]s|cantidad de|numero de (?:facturas|cuentas|clientes|empresas)|total de (?:facturas|cuentas|clientes|empresas))\b/.test(texto);
  const mayorPago=/\b(?:mayor|mas alto|mas alta|maximo|maxima|mas grande)\b/.test(texto)&&/\b(?:pago|pagado|pagada|pagados|pagadas)\b/.test(texto)&&!/\b(?:usuario|funcionario|quien|provincia|empresa) (?:que |con )?(?:mas|mayor)\b/.test(texto);
  const ayuda={texto:'Puedo consultar estados, empresas, clientes, funcionarios, tiempos, documentos PDF y trámites pendientes. Prueba una pregunta de ejemplo.'};
  if(/^(?:por favor )?(?:borra\w*|elimina\w*|actualiza\w*|modifica\w*|crea\w*|registra|agrega\w*)\b/.test(texto))
    return {texto:'Solo puedo consultar datos. No se realizó ningún cambio.'};
  if(!disponibles.length)return {texto:'No hay datos disponibles para tu provincia.'};
  if(/\b(?:montos|cuanto dinero|cuanto se ha facturado|monto total|saldo|meses faltan|meses sin registros)\b/.test(texto)&&!mayorPago)
    return {texto:'Esa consulta está reservada para una fase posterior del asistente.'};
  const guia=ayudaUso(texto);if(guia)return guia;
  const exportar=/^(?:genera(?:me)?|exporta|descarga)\s+(?:un\s+)?(?:informe|reporte|csv)(?:\s+de\s+|\s+con\s+|\s+)?/.test(texto);
  if(exportar)texto=texto.replace(/^(?:genera(?:me)?|exporta|descarga)\s+(?:un\s+)?(?:informe|reporte|csv)(?:\s+de\s+|\s+con\s+|\s+)?/,'').trim()||'resumen';
  const entidades=nombresUnicos(provinciasConocidas.map(g=>g.provincia));
  const indicada=entidades.find(p=>texto===normalizar(p)||new RegExp('(?:^|\\s)(?:en|de|para|provincia de|provincia)\\s+'+escapar(normalizar(p))+'(?=$|[^\\p{L}\\p{N}])','u').test(texto));
  if(indicada&&!disponibles.some(g=>normalizar(g.provincia)===normalizar(indicada)))
    return {texto:'Esa provincia no está disponible en tu selección actual.'};
  const clave=indicada?normalizar(indicada):anterior;
  const grupos=clave?disponibles.filter(g=>normalizar(g.provincia)===clave):disponibles;
  if(!grupos.length)return ayuda;
  let consulta=texto;
  if(indicada)consulta=consulta.replace(new RegExp('(?:^|\\s)(?:(?:en|de|para|provincia de|provincia)\\s+)?'+escapar(normalizar(indicada))+'(?=$|[^\\p{L}\\p{N}])','u'),' ').trim().replace(/\s+/g,' ');
  const todas=grupos.length>1;
  const lugar=todas?'Todas las provincias'+(opciones.demo?' de prueba':''):grupos[0].provincia;
  const todasFacturas=grupos.flatMap(g=>g.facturas);
  const empresas=grupos.flatMap(g=>g.empresas);
  const catalogo=grupos.flatMap(g=>g.clientes);
  const empresa=nombresUnicos([...empresas.map(e=>e.empresa),...todasFacturas.map(f=>f.empresa)]).find(n=>contieneNombre(consulta,normalizar(n)));
  const clienteMatch=consulta.match(/\b(?:numero de cliente|cliente(?:\s*n[°º#]?)?)\s+([a-z0-9][a-z0-9./-]*)\b/);
  const cliente=clienteMatch&&/\d/.test(clienteMatch[1])?clienteMatch[1]:undefined;
  const porDocumento=consulta.match(/\b(?:factura|cuenta|documento|boleta)\s*(?:n[°º]?|#)?\s*([a-z0-9][a-z0-9./-]*)\b/)||consulta.match(/^([a-z0-9][a-z0-9./-]*)$/);
  const num=porDocumento&&/\d/.test(porDocumento[1])?porDocumento[1]:undefined;
  // No confunde un cliente o una empresa que contiene el nombre de un mes con un filtro de fechas.
  const textoPeriodo=(empresa?consulta.replace(normalizar(empresa),''):consulta)
    .replace(num?new RegExp('\\b(?:factura|cuenta|documento|boleta)\\s*(?:n[°º]?|#)?\\s*'+escapar(num)+'\\b'):/^$/,'')
    .replace(cliente?new RegExp('\\b(?:numero de cliente|cliente(?:\\s*n[°º#]?)?)\\s+'+escapar(cliente)+'\\b'):/^$/,'');
  const periodo=periodoSolicitado(textoPeriodo);
  if(periodo.error)return {texto:periodo.error};
  if(!empresa&&/\b(?:empresa)\s+[a-z]/.test(consulta)&&!/\b(?:empresas|empresa y|empresa o)\b/.test(consulta))
    return {texto:'No reconocí esa empresa en la selección. Indica su nombre exacto.'};
  if(!indicada && /\b(?:en la provincia de|provincia de|provincia)\s+[a-z]/.test(consulta) &&
    !/\bprovincia (?:tiene|con|asignada)\b/.test(consulta))return {texto:'No reconocí la provincia indicada. Selecciona una provincia disponible.'};
  // Solo se aceptan filtros reconocidos. Un nombre desconocido no se convierte en una consulta global.
  if(!empresa&&!cliente&&!periodo.etiqueta&&/\b(?:facturas|cuentas|pendientes|pdf|tiempos|resumen|inconsistencias)\b/.test(consulta)){
    const cola=consulta.match(/\b(?:de|en|para)\s+(?:la\s+)?(.+)$/)?.[1];
    if(cola&&!/^(?:facturas|cuentas|gestion|tramitacion|recepcion|emision|pago|envio|firma|registro|las facturas|las cuentas|todas las provincias|mi provincia|cada provincia|dias|mas de)\b/.test(cola)&&
      !/^(?:\d+ dias|esta provincia)\b/.test(cola))
      return {texto:'No reconocí el filtro indicado. Prueba con el nombre exacto de la empresa, el cliente o la provincia.'};
    if(/\b(?:firma|pago|tramitacion)\s+(?:de|en|para)\s+\S/.test(consulta))
      return {texto:'No reconocí el filtro indicado. Prueba con el nombre exacto de la empresa, el cliente o la provincia.'};
  }
  const filtros={empresa,cliente,periodoRecepcion:periodo.periodoRecepcion,mesEmision:periodo.mesEmision};
  const etiquetaFiltro=[empresa,cliente?'Cliente '+cliente:null,periodo.etiqueta].filter(Boolean).join(' · ');
  const facturas=filtrarFacturas(todasFacturas,filtros);
  const resultado=(titulo,filas,extra={})=>({
    provincia:indicada,texto:titulo+' · '+lugar+(etiquetaFiltro?' · '+etiquetaFiltro:''),
    filas,...(exportar?{exportar:true}:{}),...extra
  });
  const seguimientoListado=()=>pregunta.length<=280?{consulta:'Ver listado de: '+pregunta,label:'Ver resultados'}:null;
  const listado=(titulo,filas,extra={})=>{
    if(soloConteo&&!exportar&&!mostrarDetalle){
      const siguiente=filas.length?seguimientoListado():null;
      return {provincia:indicada,texto:(empresa?empresa+': ':'')+titulo+' · '+lugar+(periodo.etiqueta?' · '+periodo.etiqueta:'')+(cliente?' · Cliente '+cliente:'')+'.'+(siguiente?' ¿Quieres ver los resultados?':''),...extra,
        ...(siguiente?{seguimientoConsulta:siguiente}:{} )};
    }
    return resultado(titulo,filas,extra);
  };
  const accionSegura=f=>todasFacturas.filter(x=>claveFactura(x)===claveFactura(f)).length===1?enlaceFactura(f):null;
  const fila=(f,valor)=>[nombreFactura(f,todas),valor,...(accionSegura(f)?[accionSegura(f)]:[])];
  if(mayorPago&&!num){
    const validas=facturas.filter(f=>Number.isSafeInteger(f.pagado)&&f.pagado>0);
    if(!validas.length)return {texto:'No encontré un monto pagado positivo y válido en los registros de la selección.'};
    const maximo=Math.max(...validas.map(f=>f.pagado));
    const empatadas=validas.filter(f=>f.pagado===maximo);
    const moneda=new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(maximo);
    const f=empatadas[0];
    const titulo=empatadas.length===1?'El mayor pago registrado es '+moneda+' CLP, correspondiente a la factura '+f.documento+' de '+f.empresa+' ('+f.provincia+').':'El mayor pago registrado es '+moneda+' CLP. Hay '+empatadas.length+' registros con ese importe.';
    return resultado(titulo,empatadas.map(x=>fila(x,moneda+(x.fechaPago?' · '+x.fechaPago:' · Sin fecha de pago'))),{nota:'Se utiliza la columna Monto pagado, no Monto total ni Monto registrado. Se excluyen importes vacíos, cero o inválidos; el monto registrado no acredita por sí solo el pago.'});
  }
  const seguimiento=/^(que (le )?falta|en que estado (esta|va)|quien (la )?(registro|envio a firma|envio a pago|registro el pago)|tiene (un )?pago registrado|cual es (su|el) (estado|siguiente paso))$/.test(consulta);
  if(num||seguimiento){
    const candidatos=num?filtrarFacturas(facturas,{documento:num}):facturas.filter(f=>referencia(f)===referenciaAnterior);
    if(!candidatos.length)return {texto:num?'No encontré ese documento en los datos disponibles.':'Indica primero el número de una factura.'};
    if(candidatos.length>1)return resultado('Hay varios registros con ese número. Indica la empresa y el cliente.',candidatos.map(f=>fila(f,'Cliente '+f.cliente+' · '+f.estado)));
    const d=detalle(candidatos[0]);if(!accionSegura(candidatos[0]))d.acciones=[];
    return {...d,provincia:indicada};
  }
  if(/^(?:que (?:facturas|cuentas|clientes|meses) faltan(?: por registrar)?|(?:que )?clientes no tienen facturas.*)$/.test(consulta))
    return {texto:'La detección de registros mensuales faltantes está reservada para una fase posterior. Puedo consultar etapas pendientes de facturas ya ingresadas.'};
  const estado=estadoSolicitado(consulta);
  if(/\b(?:comparacion|comparar|que provincia tiene mas|que provincia tiene menos)\b/.test(consulta)){
    if(grupos.length<2)return {texto:'La comparación requiere un perfil superior y seleccionar Todas las provincias.'};
    const comparacion=compararProvincias(grupos.map(g=>({...g,facturas:filtrarFacturas(g.facturas,filtros)})),estado);
    const menos=/\bmenos\b/.test(consulta);
    const lista=menos?[...comparacion].sort((a,b)=>a.pendientes-b.pendientes):comparacion;
    const mejor=lista.filter(x=>x.pendientes===lista[0].pendientes).map(x=>x.provincia).join(', ');
    return resultado((estado||'Trámites pendientes')+' · '+(menos?'Menor cantidad: ':'Mayor cantidad: ')+mejor,
      lista.map(x=>[x.provincia,x.pendientes+' de '+x.total+' facturas · '+x.revisar+' por revisar']));
  }
  if(/\b(?:tiempos?(?: de tramitacion)?|promedio de dias|demoran|tardan|cuanto demora|duracion)\b/.test(consulta)){
    const t=tiemposTramitacion(facturas);
    return resultado('Tiempos de tramitación en días calendario',t.tramos.map(x=>[x.nombre,x.cantidad?
      'Promedio '+x.promedio+' días · Mediana '+x.mediana+' · '+x.cantidad+' casos':'Sin fechas completas']),
      {nota:'Se excluyen '+t.excluidas+' registros con fechas incoherentes. Se usa la fecha de pago registrada; no es necesariamente la fecha de digitación. La recepción no equivale al día de ingreso en SICOBA.'});
  }
  const umbral=consulta.match(/\b(mas de|al menos|desde)\s+(\d{1,5})\s+dias\b/);
  if(umbral||/\b(?:mas antigu\w*|antiguedad|llevan mas tiempo)\b/.test(consulta)){
    const fecha=opciones.fechaConsulta||fechaChile();
    const t=pendientesOrdenados(facturas,fecha,{estado,dias:umbral?Number(umbral[2]):undefined,estricto:umbral?.[1]==='mas de'});
    const filas=t.resultados.map(({factura:f,espera})=>fila(f,espera.dias+' días desde '+espera.etapaAnterior.toLowerCase()+' ('+espera.desde+') · '+f.estado));
    return listado(filas.length+' trámites pendientes por antigüedad',filas,{nota:'Cálculo al '+fecha+' en días calendario. '+t.sinFecha+' pendientes sin fecha de referencia válida. No se presupone un plazo de atraso.'});
  }
  if(/\b(?:pdf|documentos adjuntos|boletas adjuntas)\b/.test(consulta)){
    const sinPdf=/\bsin (?:un )?pdf\b/.test(consulta);
    const nombrePdf=consulta.match(/\bpdf\s+(?:llamado|por nombre|nombre|que contenga)\s+(.+)$/)?.[1]?.trim();
    if(nombrePdf && nombrePdf.length<3)return {texto:'Indica al menos tres caracteres del nombre del PDF.'};
    const conPdf=facturas.filter(f=>(sinPdf?!f.tienePdf:f.tienePdf)&&(!nombrePdf||normalizar(f.pdfNombre).includes(nombrePdf)));
    return listado(conPdf.length+(sinPdf?' facturas sin ID de PDF registrado':' facturas con PDF registrado'),conPdf.map(f=>fila(f,sinPdf?'Sin ID de PDF':f.pdfNombre||'PDF asociado')),
      {nota:'La asociación viene del Sheet. Puedes abrir la ficha para revisar el archivo en SICOBA.'});
  }
  const rankingUsuarios=/\b(?:usuario|funcionario|quien|quienes|persona)\b/.test(consulta)&&/\b(?:mas|mayor|menos)\b/.test(consulta)&&/\b(?:registr\w*|ingres\w*|envi\w*|facturas|cuentas|pagos)\b/.test(consulta);
  const informeUsuarios=exportar&&/\b(?:usuarios?|funcionarios?)\b/.test(consulta);
  const resumenUsuarios=/\b(?:resumen por (?:funcionarios?|usuarios?)|conteo por (?:funcionarios?|usuarios?)|cuantas facturas (?:ingreso|registro) cada (?:funcionario|usuario))\b/.test(consulta);
  if(rankingUsuarios||informeUsuarios||resumenUsuarios){
    const campo=campoActividad(consulta), etiqueta=camposActividad.find(([k])=>k===campo)[1];
    if(/\b(?:este mes|esta semana|este ano|hoy|ayer|ultim\w* \d+ dias)\b/.test(consulta))return {texto:'Indica un período de recepción (mes y año). No se conoce la fecha exacta de digitación de las cuentas.'};
    const {usuarios,faltantes}=actividadUsuarios(facturas);
    if(informeUsuarios){
      const orden=usuarios.sort((a,b)=>b.registro-a.registro||a.usuario.localeCompare(b.usuario,'es'));
      return resultado('Informe de actividad por usuario · '+orden.length+' usuarios con actividad',orden.map(u=>[u.usuario,'Cuentas: '+u.registro+' · Firma: '+u.firma+' · Envío a pago: '+u.envioPago+' · Registro de pago: '+u.registroPago]),{
        csv:{columnas:['Usuario',...camposActividad.map(([,label])=>label)],filas:orden.map(u=>[u.usuario,...camposActividad.map(([k])=>u[k])])},
        nota:'El informe cuenta responsables registrados por etapa en las facturas visibles. No incluye contraseñas, datos de acceso ni usuarios sin actividad registrada.'});
    }
    const orden=usuarios.filter(u=>u[campo]>0).sort((a,b)=>(/\bmenos\b/.test(consulta)?a[campo]-b[campo]:b[campo]-a[campo])||a.usuario.localeCompare(b.usuario,'es'));
    if(!orden.length)return {texto:'No hay responsables identificados para esta etapa en los registros seleccionados.'};
    const nota=etiqueta+'. '+faltantes[campo]+' filas sin responsable identificado. Se cuentan registros, no productividad.'+(campo==='registro'?' La fecha exacta de digitación no está disponible.':'');
    const filas=orden.map(u=>[u.usuario,String(u[campo])]);
    if(rankingUsuarios&&!mostrarDetalle&&!exportar){
      const mejores=orden.filter(u=>u[campo]===orden[0][campo]);
      return {provincia:indicada,texto:(mejores.length===1?'El usuario '+mejores[0].usuario:'Empate entre '+mejores.map(u=>u.usuario).join(', '))+' tiene '+orden[0][campo]+' registros de '+etiqueta.toLowerCase().replace(/^registro de /,'')+' en la selección'+(etiquetaFiltro?' ('+etiquetaFiltro+')':'')+'.',nota,
        ...(seguimientoListado()?{seguimientoConsulta:{...seguimientoListado(),label:'Ver ranking completo'}}:{})};
    }
    return resultado(etiqueta+' · registros por funcionario',filas,{nota});
  }
  if(/^(?:resumen(?: de (?:facturas|gestion))?|estado de (?:las )?facturas|como va (?:la )?gestion|como va mi provincia)\b/.test(consulta))
    return resultado('Resumen de tramitación · '+facturas.length+' facturas',resumenTramitacion(facturas).map(([k,v])=>[k,String(v)]));
  if(/\b(?:inconsistencias|errores en (?:los )?registros|registros por revisar)\b/.test(consulta)){
    const revisar=facturas.filter(f=>f.alertas?.length);
    return resultado(revisar.length?revisar.length+' registros con posibles inconsistencias':'No se detectaron inconsistencias con las reglas disponibles',
      revisar.map(f=>fila(f,f.alertas.join('; '))),{nota:'Las advertencias requieren revisión humana y pueden tener justificación administrativa.'});
  }
  if(/\bsin pago\b/.test(consulta)&&!/\b(sin pago registrado|registro de pago|enviad\w* a pago)\b/.test(consulta))
    return {texto:'¿Buscas las facturas enviadas a pago que no tienen fecha de pago, o todas las facturas con trámites pendientes? No puedo confirmar una deuda solo por la fecha.'};
  const pendiente=/\b(pendientes?|faltan?|por (?:enviar|registrar)|sin (?:envio|pago|registrar pago))\b/.test(consulta);
  if(pendiente){
    const filas=facturas.filter(f=>estado?f.estado===estado:esPendiente(f));
    return listado((estado||'Trámites pendientes')+' · '+filas.length+' facturas',filas.map(f=>fila(f,f.estado)));
  }
  if(/^(empresas|que empresas hay|ver empresas)$/.test(consulta))
    return resultado('Empresas',empresas.map(e=>[e.empresa+(todas?' · '+e.provincia:''),e.servicio]));
  const preguntaClientes=consulta.match(/^(?:que |ver )?clientes(?: hay)?(?: (?:de|pertenecen a|tiene) (?:la empresa )?(.+))?$/);
  if(preguntaClientes){
    const nombre=empresa||preguntaClientes[1];
    const lista=catalogo.filter(c=>!nombre||normalizar(c.empresa)===normalizar(nombre));
    if(!lista.length)return {texto:'No encontré clientes de esa empresa en la selección.'};
    return resultado('Clientes',lista.map(c=>[c.empresa+' · '+c.cliente+(todas?' · '+c.provincia:''),c.direccion]));
  }
  if(/\b(?:funcionarios|quien|quienes)\b/.test(consulta)&&/\b(?:ingres\w*|registr\w*|envio|enviaron|funcionarios|firma|pago)\b/.test(consulta)){
    if(/\b(?:este mes|esta semana|este ano|hoy|ayer|ultim\w* \d+ dias)\b/.test(consulta)&&/\b(?:ingres\w*|registro de cuenta)\b/.test(consulta))
      return {texto:'SICOBA guarda el usuario de ingreso, pero no la fecha exacta de ingreso. Puedes consultarlos por fecha de recepción.'};
    let campo='registro',titulo='Registro de cuentas';
    if(/firma/.test(consulta)){campo='firma';titulo='Envío a firma';}
    else if(/envio|enviaron/.test(consulta)&&/pago/.test(consulta)){campo='envioPago';titulo='Envío a pago';}
    else if(/pago/.test(consulta)){campo='registroPago';titulo='Registro de pago';}
    return resultado(titulo,facturas.map(f=>fila(f,responsable(f[campo]))),campo==='registro'?{nota:'El usuario corresponde al registro de la cuenta. SICOBA no guarda la fecha exacta de digitación; los períodos de recepción no indican cuándo se ingresó.'}:{});
  }
  if(/\b(?:facturas|cuentas)\b/.test(consulta)&&(/^(?:cuantas|cantidad de|numero de|total de|facturas|cuentas|que facturas|buscar|busca|muestra|ver|muestrame)\b/.test(consulta)||etiquetaFiltro)){
    // No contesta con todas las cuentas si se indicó un filtro de empresa desconocido.
    if(!empresa&&!cliente&&!periodo.etiqueta&&/\b(?:de (?:la empresa )?|empresa |tiene )\S/.test(consulta)&&!indicada)
      return {texto:'No reconocí la empresa o filtro indicado. Prueba con el nombre exacto de la empresa, el cliente o una fecha de recepción.'};
    const pagadas=/\b(?:pago registrado|pagadas|pagados)\b/.test(consulta);
    const lista=pagadas?facturas.filter(f=>f.estado===estados[3]):facturas;
    return listado(lista.length+(pagadas?' facturas con pago registrado':' facturas registradas'),lista.map(f=>fila(f,f.estado)),pagadas?{nota:'Se considera que el pago está registrado por sus fechas; no certifica que el monto esté totalmente pagado.'}:{});
  }
  if(/^(?:ir al historial|abre historial|historial de cuentas)$/.test(consulta))return {texto:'Abre el historial de cuentas de SICOBA.',acciones:[ruta('historial-cuentas','Ir al historial')]};
  return ayuda;
}
module.exports={responderDatos,resumenTramitacion,estados,claveProvincia:normalizar};
