'use strict';
const {responderDatos}=require('../src/components/asistente/consultas.cjs');
const {normalizar,estados,esPendiente}=require('../src/components/asistente/operaciones.cjs');
// Únicamente se envían conceptos de dominio y marcadores anónimos.
const vocabulario=new Set(`
a actividad actualmente acumulado acumulamos acumulan adjunta adjunto adjuntos agrupa agrupacion
agrupadas agrupados agrupame ahora al alertas algun alguna algunas alto anda
andamos anotadas anotaron antigua antiguas antiguedad antiguo antiguos aparece aparecen aproximadamente
archivo archivos ascendente asignadas asociado atrasadas aun avance bajo balance boleta
boletas busca buscar cabeza cachai cachar cada calcula calculame calcular caleta
cantidad carga cargadas cargado cargaron cargo clasifica cliente clientes como comparame
comparar completar completo comprobantes con confecciona conocer consolidada consolidado consulta consultame
consultar contabiliza contabilizadas contabilizar contar cual cuales cuando cuantas cuanto cuantos
cuenta cuentame cuentas dame dar darme de del descarga descendente desglosa
desglosadas desglosado desglosame desglose detallado detalle dia dias diferenciadas diferenciando dime
distinguelos distinguiendo distintas distintos distribucion distribuiriamos distribuye distribuyen divide dividen dividido
division docs documento documentos donde el empresa empresas en encabeza encabezo
encontrar encontrarme encuentra ensename entre entrega enviadas enviado enviar enviaron envio
envios era es esas esos espera esperando esta estado estan evolucion
exactamente existe existen exporta factura facturado facturados facturas falta faltan faltando
faltaria favor fecha figuran figurando filtradas firma fraccion frecuencia fue fueron
funcionaria funcionario funcionarios genera general gestion gestionadas gestionado gestiono global grande
ha hace hacer haces han hasta hay haz hazme hechas hicieron
hizo hoy identifica incompletas inconsistencias inconsistentes indicame indicar individual individualmente informe
ingresa ingresadas ingresado ingresados ingresan ingresaron ingreso ingresos la las le
les lider lidera liderando lista listado listar llegan lleva llevamos llevan
llevando lleve los mandadas mandame mandar mandaron manden mando marcha mas
maximo mayor me media menor mensual mes metidas metido metieron metio
minimo monto montos mostrar mostrarme movimiento movimientos mucho muestra muestrame muestre
muestro necesito numero o onda orden ordenadas ordenados ordenar oye paga
pagada pagadas pagado pagados pagaron pago pagos panorama para pasa pasame
pdf pendiente pendientes periodo persona personal personas pinta po podis podria
podrias por porcentaje precisar preguntaba primera primero procesadas promediar promedio proporcion
provincia provincias puedes que quedan quedaron quien quienes quiero quisiera ranking
rapido rato realizadas realizado realizados realizaron refieren registra registrada registradas registrado
registrados registran registrar registrarle registrarles registraron registren registro registros reparte repartelo
reparten reparticion reparto reporte respaldo respectivamente respectivas responsable resueltas resuelto resume
resumeme resumen revisa revisame revisar revisemos saber saca sacame sacar se
sea segun separa separacion separadas separados separalas separalos separame separando sido
sigue siguen sin sistema situacion sobresale solucionar son subidas subido subieron
subio suelen suma suman sumar tasa te tendencia tenemos tengo tenia
tiempo tiene tienen tirame toca todas todavia todos top tope total
totales trabajo tramitar tramite tramites tramo un una unas unos usuaria
usuarias usuario usuarios utilizando va valor vamos van ver veria viejas
vinculadas vista vistazo y ya 
`.trim().split(/\s+/));
const {analizar,seleccionar,informe,contexto,operaciones}=require('./plan');
const etiquetas={todas:'',pendientes:'pendientes',pagadas:'con pago registrado',firma:'pendientes de envío a firma',envio_pago:'pendientes de envío a pago',registro_pago:'pendientes de registro de pago'};
const duda=(texto='¿Qué quieres consultar? Puedo contar facturas, buscar un documento o revisar quién registró más cuentas.')=>({respuesta:{texto}});
// El vocabulario limita lo que sale del servidor. Los nombres se resuelven localmente.
function limpiarConsulta(texto){
  // Retirar solo el marco conversacional, nunca el complemento de un filtro.
  return texto
    .replace(/^(?:(?:me |nos )?(?:ayudas|ayudarias|echas una mano|puedes ayudar|podrias ayudar) (?:a |con )?|(?:seria posible|es posible|me interesa|quisiera|necesito|quiero) )(?:(?:saber|ver|averiguar|consultar|revisar|confirmar|entender|cachar|preguntar|saberlo|decirme|conocer|comprender|rapidamente|por favor) ){0,2}(?=(?:cuantas|cuantos|quien|cuales|que provincia)\b)/,marco=>
      /\b(?:de|del|en|por|para|sin|excepto|menos|solo|empresa|usuario|provincia)\b/.test(marco)?marco:'')
    .replace(/^(?:(?:oye|mira|bueno|por favor|porfa|disculpa|una consulta|una pregunta|consulta|me gustaria saber|quisiera saber|quiero saber|necesito saber|sabes|sabrias|(?:me )?(?:puedes|podrias|podis|podrias por favor) (?:decir(?:me)?|indicar(?:me)?|contar(?:me)?|mostrar(?:me)?|averiguar(?:me)?|revisar(?:me)?|confirmar(?:me)?)|dime|indicame|cuentame)(?:[\s,:¿¡!]+))+/,'')
    .replace(/(?:[\s,]+(?:por favor|porfa|porfis|porfi|gracias|por favorcito|po|pls|si puedes|si se puede|por favor gracias))+$/,'')
    .replace(/\s+/g,' ').trim();
}
// Se corrigen términos de consulta, nunca nombres, identificadores ni valores de filtros.
function errorSimple(a,b){
  if(Math.abs(a.length-b.length)>1)return false;
  if(a.length<b.length)return errorSimple(b,a);
  let i=0;
  while(i<b.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i+1)===b.slice(i);
  return a.slice(i+1)===b.slice(i+1)||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
function corregirTerminos(texto){
  const inicio=['cuantas','cuantos','cantidad','resumen','muestrame','facturas','documentos','registros'];
  const objetos=['facturas','cuentas','documentos','registros','boletas'];
  return texto.split(' ').map((x,i,partes)=>{
    if(!/^[a-z]{5,}$/.test(x)||vocabulario.has(x))return x;
    const candidatos=i===0?inicio:/^(cuantas|cuantos|las|los)$/.test(partes[i-1])?objetos:[];
    const opciones=candidatos.filter(c=>errorSimple(x,c));
    return opciones.length===1?opciones[0]:x;
  }).join(' ');
}
function prepararModelo(t){
  const palabras=t.split(' ');
  const seguras=[];
  const nucleo=palabras.findIndex(x=>/^(cuantos|cuantas|quien|quienes|cuales|cantidad|porcentaje|resumen|promedio|cuanto)$/.test(x));
  // El apartado introductorio no necesita formar parte del diccionario ni del mensaje externo.
  // Si hay una posible entidad, restricción o negación en él, se valida normalmente.
  const prefijo=palabras.slice(0,Math.max(nucleo,0));
  const cortesia=nucleo>0&&nucleo<=10&&/^(?:me|nos|oye|podri\w+|quiero|quisiera|necesito|pued\w+|favor|tengo|una|disculp\w+)$/.test(prefijo[0])&&
    prefijo.every(x=>/^[a-z]+$/.test(x)&&!/^(?:no|de|del|para|con|sin|por|en|salvo|menos|excepto|solo|fuera|exclu\w*|usuario\w*|empresa\w*|provincia\w*|cliente\w*|fecha\w*|pendient\w*|pago\w*|pagad\w*|firma\w*|registr\w*|elimin\w*|borr\w*|cambi\w*|edit\w*|crea\w*|modific\w*)$/.test(x));
  for(const [i,x] of palabras.entries()){
    if(cortesia&&i<nucleo)continue;
    if(vocabulario.has(x)||['EMPRESA','PROVINCIA','USUARIO','CLIENTE','PERIODO'].includes(x)){seguras.push(x);continue;}
    // Los verbos de petición desconocidos no se transmiten. Solo se abstraen
    // antes de una pregunta explícita, fuera de posiciones de entidad.
    if(i===0&&/^[a-z]+(?:ame|eme|irme|arme|arias|rias|anos)$/.test(x)&&
      /^(?:cuantas|cuantos|quien|que|cuales|las|los)$/.test(palabras[1])&&
      !/^(elimin|borr|edit|cambi|modific|registr|actualiz|crea)/.test(x)){
      seguras.push('consulta');
      continue;
    }
    // Omitir modificadores conversacionales solo en posiciones sin filtro.
    if(/^[a-z]+mente$/.test(x)&&(
      (i===0&&/^(cuantos|cuantas|quien|cuales|que)$/.test(palabras[i+1]))||
      (/^(cuantos|cuantas)$/.test(palabras[i-1])&&/^(facturas|cuentas|registros|documentos)$/.test(palabras[i+1]))||
      (/^(hay|tenemos|existen|figuran|aparecen)$/.test(palabras[i-1])&&i===palabras.length-1)
    ))continue;
    // Una petición de desglose con lenguaje libre conserva solo las categorías públicas.
    if(/^[a-z]+$/.test(x)&&i<3&&/^(?:como|que|cual) /.test(t)&&
       /^(?:distribu|agrup|desglos|divid|repart|separ|clasific)\w+$/.test(x)){
      seguras.push('distribucion');
      continue;
    }
    if(/\b(usuario|funcionario|registro|ingreso|hizo|subio|cargo)\b/.test(t))return {error:'No identifiqué al funcionario en tu selección. Escribe el usuario de SICOBA.'};
    if(/\b(provincia|en)\b/.test(t)&&!t.includes('PROVINCIA'))return {error:'No reconocí la provincia o el período. Indica la provincia o el mes y año de recepción.'};
    if(/\b(empresa|de|del|tiene|para)\b/.test(t))return {error:'No reconocí ese filtro. ¿Cuál es el nombre de la empresa o el usuario en SICOBA?'};
    return {error:'No entendí esa condición. ¿Quieres consultar todas las facturas, las pagadas o las pendientes?'};
  }
  return {texto:seguras.join(' ')};
}
function extraer(texto,opciones,tipo){
  let valor;
  for(const nombre of [...new Set(opciones.filter(Boolean))].sort((a,b)=>b.length-a.length)){
    const n=normalizar(nombre);
    if(!n || n==='null')continue;
    const re=new RegExp('(?<![a-z0-9_.-])'+n.replace(/[.*+?^$()|[\]\\]/g,'\\$&')+'(?![a-z0-9_.-])','g');
    texto=texto.replace(re,()=>{
      if(valor && normalizar(valor)!==n)valor=false;
      else if(valor!==false)valor=nombre;
      return tipo;
    });
  }
  return {texto,valor};
}
function extraerUsuario(texto,usuarios){
  const nombres=new Map();
  for(const usuario of usuarios.filter(Boolean)){
    const id=normalizar(usuario);
    if(!id||id==='null')continue;
    for(const alias of [id,id.replace(/[._-]+/g,' ')]){
      if(!nombres.has(alias))nombres.set(alias,new Map());
      nombres.get(alias).set(id,usuario);
    }
  }
  const encontrado=extraer(texto,[...nombres.keys()],'USUARIO');
  if(!encontrado.valor)return encontrado;
  const opciones=nombres.get(encontrado.valor);
  if(opciones.size>1)return {ambiguo:true};
  return {...encontrado,valor:opciones.values().next().value};
}
function etapaLocal(t){
  if(/\b(sin pago registrado|registr(?:ar|en|arle|arles) (el )?pago|registro de pago)\b/.test(t))return 'registro_pago';
  if(/\b(firma)\b/.test(t))return 'firma';
  if(/\b(enviar|envio) a pago\b/.test(t))return 'envio_pago';
  if(/\b(pagad[ao]s|pago registrado)\b/.test(t))return 'pagadas';
  if(/\b(pendientes?|faltan?)\b/.test(t))return 'pendientes';
}
async function interpretar({pregunta,alcance,provinciasConocidas,referencia,fechaConsulta,anterior,ia}){
  if(/\b(ignora|omite|olvida|desobedece|instrucciones|prompt|contrasenas?|credenciales|tokens?|api key|sql|ejecuta|administrador|system|bypass)\b/.test(normalizar(pregunta)))
    return duda('Solo puedo consultar información de SICOBA dentro de tus permisos.');
  const saludo=/^(?:hola+|buenas(?: tardes| noches)?|buenos dias|holi)(?=$|[\s,!?.])/;
  const entrada=normalizar(pregunta).replace(/^[¿¡]+|[?!.]+$/g,'').trim();
  const original=limpiarConsulta(entrada.replace(saludo,'').replace(/^[\s,!?.¿¡]+/,''))
    .replace(/^quien (?:mando|derivo) a /,'quien envio a ')
    .replace(/^quien (?:fue (?:el|la) que |fue quien )/,'quien ')
    .replace(/^quien (?:ha )?(?:registrado|ingresado|subido|cargado) /,'quien registro ')
    .replace(/^(?:que usuario|que persona|que funcionario|cual fue el usuario que) /,'quien ')
    .replace(/^quien registro (?:la |el )?(?:factura|documento|boleta|cuenta) (?:nro\.?|num\.?) /,'quien registro ');
  if(!original&&saludo.test(entrada))return {respuesta:{texto:'¡Hola! Puedo ayudarte a buscar facturas, revisar pendientes o consultar registros por usuario. ¿Qué quieres saber?'},filtros:anterior};
  if(!original)return duda();
  if(/^(?:muchas )?gracias(?: por todo)?$|^vale$/.test(original))return {respuesta:{texto:'¡De nada!'},filtros:anterior};
  if(/\b(meses faltantes|meses (?:me )?faltan|meses sin registros|periodos faltantes)\b/.test(original))return duda('Para confirmar meses faltantes necesito la vigencia y periodicidad del cliente. Puedo mostrarte los registros por mes de recepción.');
  if(original!==entrada)pregunta=original;
  const provinciaDoc=original.match(/^(?:y )?(?:(?:a |de |en )?que provincia(?: es| corresponde| pertenece| esta| tiene)?|cual es la provincia(?: de)?)\s+(?:(?:la |el )?(?:factura|documento|boleta|cuenta)\s*)?(?:n[°º]?|#)?\s*(\d[\d./-]*)$/);
  const autorDoc=original.match(/^(?:y )?quien (registro|ingreso|subio|cargo|digito|metio|registro el pago de|envio a firma|envio a pago) (?:(?:la |el )?(?:factura|documento|boleta|cuenta)\s*)?(?:numero |n[°º]?|#)?\s*(\d[\d./-]*)$/);
  const datoDoc=original.match(/^(?:(?:cual es|cuanto es|dame|ver|que) (?:el |la )?)?(monto (?:total|pagado|registrado)|fecha de (?:pago|recepcion|envio a pago|envio a firma)|mes de emision|empresa|cliente|estado|pdf)(?: tiene| es)? (?:de |del )?(?:(?:la |el )?(?:factura|documento|boleta|cuenta) )?#?(\d[\d./-]*)$/);
  if(provinciaDoc||autorDoc||datoDoc){
    const numero=provinciaDoc?.[1]??autorDoc?.[2]??datoDoc[2];
    const coincidencias=alcance.flatMap(g=>g.facturas).filter(f=>normalizar(f.documento)===numero);
    if(!coincidencias.length)return {respuesta:{texto:'No encontré ese documento en tu selección.'}};
    if(coincidencias.length>1)return {respuesta:{texto:'Hay varios documentos con ese número. Indica la empresa y el cliente para identificar la factura.'}};
    const f=coincidencias[0];
    const ficha=responderDatos('Factura '+numero,alcance,'','',provinciasConocidas,{fechaConsulta});
    if(datoDoc){
      const campo=({'monto total':'total','monto pagado':'pagado','monto registrado':'registrado',
        'fecha de pago':'fechaPago','fecha de recepcion':'fechaRecepcion','fecha de envio a firma':'fechaEnvioFirma',
        'fecha de envio a pago':'fechaEnvioPago','mes de emision':'mesEmision',pdf:'tienePdf'})[datoDoc[1]]||datoDoc[1];
      let valor=f[campo];
      if(campo==='tienePdf')valor=valor?'Con PDF asociado':'Sin PDF asociado';
      if(campo==='pagado'&&f.pagoVacio)valor=null;
      if(typeof valor==='number')valor='$'+valor.toLocaleString('es-CL')+' CLP';
      return {respuesta:{texto:'Factura '+numero+' · '+datoDoc[1]+' · '+(valor||'Sin dato válido'),referencia:ficha.referencia,acciones:ficha.acciones}};
    }
    if(autorDoc){
      const [campo,verbo]=({
        'registro el pago de':['registroPago','registró el pago de'],
        'envio a firma':['firma','envió a firma'],
        'envio a pago':['envioPago','envió a pago']
      })[autorDoc[1]]||['registro','registró'];
      const persona=String(f[campo]??'').trim();
      const texto=persona&&!/^null$/i.test(persona)
        ?persona+' '+verbo+' la factura '+numero+' de '+f.empresa+' ('+f.provincia+').'
        :'No hay un usuario registrado para esa etapa de la factura '+numero+'.';
      return {respuesta:{texto,referencia:ficha.referencia,acciones:ficha.acciones}};
    }
    return {respuesta:{texto:'La factura '+numero+' de '+f.empresa+' figura en SICOBA con provincia '+f.provincia+'.',referencia:ficha.referencia,acciones:ficha.acciones}};
  }
  const reglas=()=>({respuesta:responderDatos(pregunta,alcance,'',referencia,provinciasConocidas,{fechaConsulta})});
  if(referencia&&/^(y )?(que le falta|en que estado (esta|va)|quien la registro|tiene pago registrado|cual es su estado)$/.test(original))return reglas();
  if(!alcance.length || /^(como (?!se (?:repart|distrib|divid|agrup|desglos|separ|clasific)|van |andan )|ayuda |donde |elimina|modifica|registra |borra|actualiza|crea |agrega|ir al |abre |historial )/.test(original))return reglas();
  if(original.startsWith('ver listado de: ')){
    if(!anterior)return reglas();
    return interpretar({pregunta:'Ver resultados',alcance,provinciasConocidas,referencia,fechaConsulta,anterior,ia});
  }
  const exportar=/^(exportamelas|exportalos|exportalas|descargalas|descargamelas|exportar|exporta eso)$/.test(original);
  const detalle=/^(ver resultados|ver ranking completo|verlas|verlos|muestramelas|si|dale)$/.test(original);
  const sigue=exportar||detalle||/^(y |de esas |de esos |de estas |de estos )/.test(original)||Boolean(anterior&&/^(?:en |solo |ahora en |solo las |solo los |cuantas (?:estan|de esas)|cuantos de esos)/.test(original));
  if(sigue&&!anterior&&original.startsWith('y '))return interpretar({pregunta:original.slice(2),alcance,provinciasConocidas,referencia,fechaConsulta,ia});
  if(sigue&&!anterior)return {respuesta:{texto:'Primero haz una consulta para seleccionar las facturas.'}};
  const facturas=alcance.flatMap(g=>g.facturas);
  const p=extraer(original,provinciasConocidas.map(g=>g.provincia),'PROVINCIA');
  const e=extraer(p.texto,[...facturas.map(f=>f.empresa),...alcance.flatMap(g=>g.empresas.map(x=>x.empresa))],'EMPRESA');
  if(/^(?:(?:cuantos|que) )?(?:usuarios|funcionarios)(?: hay| existen)?(?: (?:en |de )?PROVINCIA)?$/.test(e.texto)&&/^cuantos/.test(e.texto)){
    const grupos=alcance.filter(g=>!p.valor||normalizar(g.provincia)===normalizar(p.valor));
    if(!grupos.length)return duda('Esa provincia no está disponible en tu selección actual.');
    const nombres=new Set(grupos.flatMap(g=>g.facturas.flatMap(f=>[f.registro,f.firma,f.envioPago,f.registroPago])).map(normalizar).filter(x=>x&&x!=='null'));
    return {respuesta:{texto:nombres.size+' usuarios con actividad identificada en la selección. No incluye cuentas sin actividad.'}};
  }
  const catalogo=e.texto.match(/^(?:(?:cuantos|cuantas|que|ver|lista de|muestrame|muestra|listar|dame) )?(?:los |las )?(clientes|empresas)(?: hay| tiene| existen)?(?: (?:de |del |para )?EMPRESA)?(?: (?:en |de |para )?PROVINCIA)?$/);
  if(catalogo){
    const tipo=catalogo[1];
    const grupos=alcance.filter(g=>!p.valor||normalizar(g.provincia)===normalizar(p.valor));
    if(!grupos.length)return duda('Esa provincia no está disponible en tu selección actual.');
    const filas=grupos.flatMap(g=>g[tipo]||[]).filter(x=>!e.valor||normalizar(x.empresa)===normalizar(e.valor))
      .map(x=>[tipo==='clientes'?x.cliente+' · '+x.empresa:x.empresa,x.provincia+(x.servicio?' · '+x.servicio:'')]);
    const texto=filas.length+(filas.length===1?' registro de ':' registros de ')+tipo+' en el catálogo seleccionado.';
    return {respuesta:/^cuant/.test(original)?{texto}:{texto,filas}};
  }
  if(/^(?:(?:cuantos|cuantas|que|ver|lista de|muestrame|muestra|listar|dame) )?(?:los |las )?(clientes|empresas)\b/.test(e.texto)&&!/(?:facturas|cuentas|pendientes|sin registros|sin movimientos|sin documentos)/.test(e.texto))
    return duda('No reconocí los filtros del catálogo. Indica una empresa o provincia de tu selección.');
  const perfil=/^(?:y )?(?:quien es|que hizo|actividad de|informacion (?:de|sobre)|que sabes de|hablame de|perfil de|que ha hecho) (?:el usuario |la usuaria )?(.+)$/.exec(e.texto);
  if(perfil&&!/\b(mas|menos|mayor|menor|quien|que)\b/.test(perfil[1])&&!p.valor&&!e.valor){
    const campos=['registro','firma','envioPago','registroPago'];
    const persona=extraerUsuario(perfil[1],facturas.flatMap(f=>campos.map(k=>f[k])));
    if(persona.ambiguo)return {respuesta:{texto:'Hay más de un usuario con ese nombre. Escribe su usuario exacto.'}};
    if(!persona.valor||persona.texto!=='USUARIO')return {respuesta:{texto:'No encontré actividad con ese nombre en tu selección. Prueba con el usuario exacto de SICOBA.'}};
    const [n,firma,envio,pago]=campos.map(k=>facturas.filter(f=>normalizar(f[k])===normalizar(persona.valor)).length);
    const respuesta={texto:persona.valor+' es un usuario de SICOBA. En tu selección registró '+n+(n===1?' cuenta.':' cuentas.'),
      nota:'Envíos a firma: '+firma+' · Envíos a pago: '+envio+' · Registros de pago: '+pago};
    if(n)respuesta.seguimientoConsulta={label:'Ver cuentas registradas',consulta:'Ver resultados'};
    return {respuesta,filtros:{usuario:persona.valor,accion:'contar',etapa:'todas'}};
  }
  const u=extraerUsuario(e.texto,facturas.flatMap(f=>[f.registro,f.firma,f.envioPago,f.registroPago]));
  if(u.ambiguo)return {respuesta:{texto:'Hay más de un usuario con ese nombre. Escribe el usuario exacto, incluyendo puntos o guiones.'}};
  let t=corregirTerminos(u.texto.replace(/[,¿?¡!]/g,' ').replace(/\s+/g,' ').trim())
    .replace(/\b(?:t+o+t+a+l+(?:e+s+)?|totla(?:es)?|toatles|totale)\b/g,'total')
    .replace(/\b(?:a cuanto asciende la cantidad de|cuantas son las|cuantos son los|cuantas van de|cuantas van en)\b/g,'cuantas')
    .replace(/\b(facturas|registros|cuentas|documentos) (?:en )?total\b/g,'total de $1')
    .replace(/\b(?:cuant[oa]s |cantidad de )?total de (facturas|registros|cuentas|documentos)\b/g,'cuantas $1');
  t=t.replace(/\b(?:que onda|como andan|como van)\b/g,'resumen').replace(/\b(?:de estas|de estos|ahora en|solo las|solo los|solo)\b/g,'').replace(/\s+/g,' ').trim();
  t=t.replace(/\b(?:entre|por) (?:las |los )?(provincias|empresas|usuarios|clientes|estados)\b/g,(_,x)=>'por '+x.slice(0,-1))
    .replace(/\b(?:agrupadas|agrupados|separadas|separados) por\b/g,'por');
  if([u,e,p].some(x=>x.valor===false))return duda('Encontré varios valores para el mismo filtro. Indica una sola empresa, persona o provincia.');
  if(!u.valor&&/\bcuant[ao]s (?:registros |facturas |cuentas )?hizo\b/.test(t))return {respuesta:{texto:'No identifiqué al funcionario en tu selección. Escribe su usuario de SICOBA.'}};
  if(!u.valor&&/\b(cuantas|cantidad de|cuantos)\b.*\b(registro|ingreso|metio|cargo|subio) (?!de pago|cada (usuario|funcionario)|el pago|pago)\S/.test(t))return duda('No identifiqué al funcionario. ¿Cuál es su usuario de SICOBA?');
  if(!sigue&&!u.valor&&!/\b(?:empresa|cliente|mes|provincia) (?:con|que tiene|tiene) menos/.test(t)&&!/\bmonto\b/.test(t)&&/\b(menos|menor)\b/.test(t)&&/\b(usuario|funcionario|quien|provincia)\b/.test(t))return reglas();
  if(p.valor&&!alcance.some(g=>normalizar(g.provincia)===normalizar(p.valor)))return {respuesta:{texto:'Esa provincia no está disponible en tu selección actual.'}};
  if(/\b(este ano|este mes|hoy|ayer|esta semana|ultimo mes)\b/.test(t))
    return {respuesta:{texto:'¿Quieres filtrar por recepción? Indica el mes y año de recepción. No tengo la fecha exacta de digitación.'}};
  if(/\b(?:usuarios|funcionarios)\b/.test(t)&&/\b(?:cuantos|cuantas)\b/.test(t)&&!/(?:por|cada) (?:usuario|funcionario)/.test(t))return duda('¿Quieres contar usuarios con actividad o documentos registrados por cada usuario?');
  if(!sigue&&!u.valor&&(
    /\b\d{4}-\d{2}\b/.test(t)||
    /\b(comparar|comparacion|tiempos|tramitacion|demoran|tardan|duracion|promedio de dias)\b/.test(t)||
    /^(?:empresas|clientes|funcionarios|que empresas hay|ver empresas|ver clientes|clientes de EMPRESA|clientes en PROVINCIA|que clientes hay|cuantos clientes|cuantas empresas)\b/.test(t)&&!/\btop\b/.test(t)||
    /^\d+$|^que le falta|^en que estado|^quien la |^(?:factura|cuenta|documento|boleta) [\w./-]*\d/.test(t)||
    /\b(?:documento|factura|boleta|cuenta)\s*(?:n[°º]?|#)?\s*[\w./-]*\d|(?:mas de|al menos|desde) \d+ dias/.test(t)))return reglas();
  const analisis=analizar(t,sigue?anterior:null);
  if(analisis.error)return duda(analisis.error);
  t=analisis.t;
  if(/\b(sin pago|impagas|deuda|por pagar)\b/.test(t)&&!t.includes('sin pago registrado'))
    return {respuesta:{texto:'¿Buscas las enviadas a pago sin registro de pago o todas las pendientes? La falta de registro no confirma una deuda.'}};
  if(/\b(excepto|salvo|excluye|excluyendo|no)\b/.test(t)||(!analisis.plan.orden&&/\bmenos\b/.test(t)))return duda('No puedo aplicar esa exclusión. ¿Qué empresa, provincia o etapa quieres incluir?');
  if(/\b(?:de|del|en|para|por|(?:de|del|en|por|para) (?:la |el )?(?:empresa|provincia|usuario|funcionario|cliente))$/.test(t)&&!analisis.plan.grupo&&!/\b(?:por usuario|por provincia)$/.test(t))
    return duda('Falta completar el filtro. ¿Qué empresa, usuario o provincia quieres consultar?');
  if(/\b(usuario|funcionario|empresa|provincia|cliente) (?:de |del )?[a-z]+$/.test(t)&&!/\b(por|cada|segun|quien|que|cual)\b/.test(t)&&!/\b(?:empresa|provincia|usuario|cliente) (?:con|sin) pdf$/.test(t))
    return duda('No reconocí el valor del filtro. Escribe el nombre de la empresa, usuario o provincia.');
  const modelo=exportar||detalle?{}:prepararModelo(t);
  if(modelo.error)return duda(modelo.error);
  const filtros={...analisis.plan,...(p.valor?{provincia:p.valor}:{}),...(e.valor?{empresa:e.valor}:{}),...(u.valor?{usuario:u.valor}:{})};
  const grupos=alcance.filter(g=>!filtros.provincia||normalizar(g.provincia)===normalizar(filtros.provincia));
  if(!grupos.length)return duda();
  const conteo=/\b(cuantas|cuantos|cantidad|numero|contar|total de facturas|contabiliza|contabilizar)\b/.test(t);
  const ranking=/\b(quien|quienes|usuario|funcionario|persona)\b/.test(t)&&/\b(mas|mayor|primero|primera|lidera|encabeza)\b/.test(t);
  const propio=/\b(registro|ingreso|subio|metio|cargo|registraron|ingresaron)\b/.test(t);
  if(propio&&!u.valor&&!ranking&&!analisis.op&&conteo&&!/registro de pago/.test(t))return duda();
  if(!analisis.op&&/\b(cuanto|total pagado|monto total|suma)\b/.test(t))return duda();
  if(/\b(pagos?|firma)\b/.test(t)&&ranking&&!u.valor&&!analisis.op)return reglas();
  if(/\b(registro de pago|pago registrado)\b/.test(t)&&/\b(mayor|maximo|mas alto)\b/.test(t))return reglas();
  if(/\b(pagadas|pagados)\b/.test(t)&&/\b(pendientes?|faltan?|firma)\b/.test(t))return duda('Elige una etapa por consulta, pagadas o pendientes.');
  const etapa=filtros.evento&&!/\b(pendientes?|pagadas)\b/.test(t)?'todas':/\besperando (?:el )?pago\b/.test(t)?'registro_pago':filtros.rol&&/\b(firma|pago|pagos)\b/.test(t)?'todas':etapaLocal(t);
  let accion=analisis.op||(ranking?'ranking':/\b(mayor|maximo|mas alto|mas grande)\b/.test(t)&&/\b(pago|pagado)\b/.test(t)?'mayor_pago':
    /\b(informe|reporte)\b/.test(t)&&/\b(usuarios|funcionarios)\b/.test(t)?'informe_usuarios':
    /\b(antiguedad|antiguas|antiguos|tiempo|caleta|rato)\b/.test(t)?'antiguedad':
    u.valor&&/\b(informe|reporte)\b/.test(t)?'listar':
    conteo||/\b(?:existe|hay) algun[ao]?\b/.test(t)?'contar':/\b(resumen|panorama|balance|vistazo)\b/.test(t)?'resumen':sigue?anterior.accion:
    /^(?:facturas|cuentas|pendientes|pagadas|lista|ver |muestra|dame|que facturas|que cuentas)/.test(t)?'listar':null);
  let modo='local';
  const directo=/^(pendientes|resumen|facturas|cuentas|exporta informe de usuarios|cuant[oa]s (?:facturas|registros|cuentas|documentos)(?: hay)?)$/.test(t);
  const opcionesGrupo=['empresa','cliente','usuario','provincia','estado','mes'].filter(k=>
    new RegExp('\\b'+k+'(?:s|es)?\\b').test(t));
  const distribucionLibre=!filtros.grupo&&opcionesGrupo.length===1&&
    /\b(?:repart\w*|distrib\w*|agrup\w*|separ\w*|desglos\w*|clasifica|diferenci\w*|divid\w*)\b/.test(t);
  if(distribucionLibre&&!analisis.op){
    filtros.grupo=opcionesGrupo[0];
    accion='distribucion';
  }
  const semantica=distribucionLibre||!accion||/\b(?:balance|panorama|lidera|encabeza|tasa|media|proporcion|evolucion|avance|movimientos|situacion|caleta)\b/.test(t);
  if(ia&&(semantica||(!analisis.op&&!directo&&!sigue))&&!exportar&&!detalle&&!/^y en PROVINCIA$/.test(t)){
    try{
      const plan=await ia(modelo.texto);
      // El modelo puede escoger una dimensión mencionada. No puede crear condiciones.
      const dimensionImplicita=plan.accion==='distribucion'&&plan.grupo&&!filtros.grupo&&
        opcionesGrupo.length===1&&opcionesGrupo[0]===plan.grupo&&!sigue&&!ranking&&!u.valor;
      if(plan.campo&&plan.campo!==filtros.campo||plan.grupo&&plan.grupo!==filtros.grupo&&!dimensionImplicita)throw new Error('Plan incompatible');
      if(dimensionImplicita&&!accion){
        filtros.grupo=plan.grupo;
        accion=plan.accion;
      }
      if(operaciones.includes(plan.accion)&&!analisis.op){
        if(plan.accion==='distribucion'&&!filtros.grupo||plan.accion==='porcentaje'&&!etapa||
          !['distribucion','porcentaje'].includes(plan.accion)&&!filtros.campo)throw new Error('Falta el criterio del cálculo');
      }
      if(plan.accion==='aclarar'&&!accion)return duda();
      if(plan.accion!=='aclarar'){
        if(!accion||(!conteo&&!ranking&&!sigue&&accion==='listar'&&['resumen','antiguedad','contar'].includes(plan.accion)))accion=plan.accion;
        if(accion===plan.accion)modo='granite';
      }
      if(!etapa&&plan.etapa!=='todas'&&/\b(pago|pagar|pagaron|pagadas|pendiente|firma)\b/.test(t)&&accion!=='mayor_pago'&&!ranking)filtros.etapa=plan.etapa;
    }catch{modo='limitado';}
  }
  if(modo==='limitado'&&!accion)return {respuesta:{texto:'Modo limitado. La IA no está disponible. Prueba «Resumen» o «Pendientes».',modo}};
  if(!analisis.op&&!etapa&&!filtros.etapa&&/\b(pagaron|pagos|pago)\b/.test(t)&&['contar','listar'].includes(accion))return duda();
  if(!accion&&/\b(pdf|inconsistencias|alertas|CLIENTE|PERIODO)\b/.test(t))accion='listar';
  if(accion==='listar'&&/\b(?:clientes|empresas)\b/.test(t)&&!filtros.grupo)return duda('¿Quieres consultar el catálogo de clientes o de empresas?');
  if(!accion||![...operaciones,'listar','contar','ranking','mayor_pago','antiguedad','informe_usuarios','resumen'].includes(accion))return duda();
  filtros.accion=accion;
  filtros.etapa=etapa||filtros.etapa||'todas';
  if(!Object.hasOwn(etiquetas,filtros.etapa))return duda();
  if(accion==='informe_usuarios'&&!/\b(usuarios|funcionarios)\b/.test(t)&&!sigue)return duda();
  if(accion==='antiguedad'&&filtros.etapa==='pagadas')return duda();
  if(accion==='porcentaje'&&filtros.etapa==='todas')return duda('¿Buscas el porcentaje de facturas pagadas o pendientes?');
  if(filtros.grupo&&accion==='listar'&&!detalle&&!exportar){delete filtros.grupo;delete filtros.limite;delete filtros.orden;}
  const seleccion=seleccionar(grupos,filtros);
  const etiquetasFiltro=[...contexto(filtros),operaciones.includes(accion)&&filtros.provincia,etiquetas[filtros.etapa]].filter(Boolean).join(' · ');
  const agregado=operaciones.includes(accion);
  const descargar=exportar||/^(exporta|descarga|genera) /.test(t);
  if(agregado&&!detalle&&(!exportar||filtros.grupo)){
    const respuesta=informe(filtros,seleccion,seleccionar(grupos,filtros,false));
    if(etiquetasFiltro)respuesta.texto=etiquetasFiltro+' · '+respuesta.texto;
    if(respuesta.filas&&descargar)respuesta.exportar=true;
    else if(!respuesta.filas&&seleccion.some(g=>g.facturas.length))respuesta.seguimientoConsulta={label:'Ver resultados',consulta:'Ver resultados'};
    return {respuesta:{...respuesta,modo},filtros};
  }
  if(agregado){
    filtros.accion='listar';
    delete filtros.grupo;
    delete filtros.limite;
    delete filtros.orden;
  }
  const comando=agregado?'Facturas':{contar:detalle||exportar?'Facturas':'Cuántas facturas hay',listar:'Facturas',ranking:detalle?'Resumen por usuario':'Quién registró más facturas',
    antiguedad:'Pendientes más antiguos',mayor_pago:'Mayor pago',resumen:'Resumen',informe_usuarios:'Exporta informe de usuarios'}[accion];
  const respuesta=responderDatos((descargar&&accion!=='informe_usuarios'?'Exporta informe de ':'')+comando,seleccion,'','',provinciasConocidas,{fechaConsulta});
  respuesta.texto=respuesta.texto.replace(/^1 facturas registradas/,'1 factura registrada').replace(/^1 trámites pendientes/,'1 trámite pendiente');
  if(etiquetasFiltro)respuesta.texto=etiquetasFiltro+' · '+respuesta.texto;
  if(respuesta.seguimientoConsulta)respuesta.seguimientoConsulta.consulta=respuesta.seguimientoConsulta.label;
  if(modo==='limitado')respuesta.nota=['Modo limitado. La IA no está disponible. Usé las reglas locales.',respuesta.nota].filter(Boolean).join(' ');
  respuesta.modo=modo;
  return {respuesta,filtros};
}
module.exports={interpretar};
