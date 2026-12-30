'use strict';
const {responderDatos}=require('../src/components/asistente/consultas.cjs');
const {normalizar,estados,esPendiente}=require('../src/components/asistente/operaciones.cjs');
const vocabulario=new Set(('a al con cual cuales cuantos cuantas cuanto que quien quienes cuando donde por para sin se me te le les las los la el un una unos unas de del en y o hay han ha tiene tienen tenia estan esta van va tengo tenemos son es era fue mas mayor alto grande maximo dame dime oye puedes podrias mostrar muestra muestrame ver lista listado listar cantidad numero total contar cuentame facturas factura cuentas cuenta documentos documento boletas boleta ingreso ingresaron ingresado ingresa registro registraron registrado registradas registrados registrar metio metieron metido subio subido cargo cargado usuario usuarios funcionario funcionarios persona empresa provincia cliente pagos pago pagaron pagadas pagados pagado paga pendientes pendiente faltan falta enviar envio firma enviado enviadas tramites tramite tiempo llevan esperando caleta dias mucho antiguas antiguos antiguedad hace rato todavia aun siguen quedan ya resumen informe reporte genera exporta descarga actividad ranking gestion favor po saber quiero necesito conocer todas todos esas esos registren registrarles registrarle espera atrasadas completar tramitar faltaria toca podis cachar cachai sacame mostrarme mandame mandaron mandadas mandar hechas hizo hicieron cargaron metidas carga figuran registran aparece aparecen existen contabiliza contabilizar suma tirame panorama general lidera encabeza encabezo ingresos registros tope valor monto antiguo antigua viejas faltando solucionar resueltas resuelto saca ensename muestre buscar busca desglose completo').split(' '));
const mapa={firma:0,envio_pago:1,registro_pago:2,pagadas:3};
const etiquetas={todas:'',pendientes:'pendientes',pagadas:'con pago registrado',firma:'pendientes de envío a firma',envio_pago:'pendientes de envío a pago',registro_pago:'pendientes de registro de pago'};
const duda=(texto='¿Qué quieres consultar? Puedo contar facturas, buscar un documento o revisar quién registró más cuentas.')=>({respuesta:{texto}});
// El vocabulario limita lo que sale del servidor. Los nombres se resuelven localmente.
for(const palabra of ('suman llegan quedaron acumulamos acumulan contabilizadas ingresadas ingresados subidas cargadas anotadas registra gestionadas docs vamos andamos anda como marcha situacion estado balance avance global vista vistazo rapido dar darme haz hazme hacer haces pasa pasame indicar indicame calcular calcula calculame revisar revisa revisame consultar consulta consultame encontrar encontrarme cual lleva lider liderando primero primera cabeza sobresale trabajo personal personas movimiento movimientos realizadas realizado realizados actualmente exactamente aproximadamente hasta ahora fecha al dia hoy').split(' '))vocabulario.add(palabra);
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
  for(const [i,x] of palabras.entries()){
    if(vocabulario.has(x)||['EMPRESA','PROVINCIA','USUARIO'].includes(x)){seguras.push(x);continue;}
    // Omitir modificadores conversacionales solo en posiciones sin filtro.
    if(/^[a-z]+mente$/.test(x)&&(
      (i===0&&/^(cuantos|cuantas|quien|cuales|que)$/.test(palabras[i+1]))||
      (/^(cuantos|cuantas)$/.test(palabras[i-1])&&/^(facturas|cuentas|registros|documentos)$/.test(palabras[i+1]))||
      (/^(hay|tenemos|existen|figuran|aparecen)$/.test(palabras[i-1])&&i===palabras.length-1)
    ))continue;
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
  const saludo=/^(?:hola+|buenas(?: tardes| noches)?|buenos dias|holi)(?=$|[\s,!?.])/;
  const entrada=normalizar(pregunta).replace(/^[¿¡]+|[?!.]+$/g,'').trim();
  const original=limpiarConsulta(entrada.replace(saludo,'').replace(/^[\s,!?.¿¡]+/,''))
    .replace(/^quien (?:fue (?:el|la) que |fue quien )/,'quien ')
    .replace(/^quien (?:ha )?(?:registrado|ingresado|subido|cargado) /,'quien registro ')
    .replace(/^(?:que usuario|que persona|que funcionario|cual fue el usuario que) /,'quien ')
    .replace(/^quien registro (?:la |el )?(?:factura|documento|boleta|cuenta) (?:nro\.?|num\.?) /,'quien registro ');
  if(!original&&saludo.test(entrada))return {respuesta:{texto:'¡Hola! Puedo ayudarte a buscar facturas, revisar pendientes o consultar registros por usuario. ¿Qué quieres saber?'},filtros:anterior};
  if(!original)return duda();
  if(original!==entrada)pregunta=original;
  const provinciaDoc=original.match(/^(?:y )?(?:(?:a |de |en )?que provincia(?: es| corresponde| pertenece| esta| tiene)?|cual es la provincia(?: de)?)\s+(?:(?:la |el )?(?:factura|documento|boleta|cuenta)\s*)?(?:n[°º]?|#)?\s*(\d[\d./-]*)$/);
  const autorDoc=original.match(/^(?:y )?quien (registro|ingreso|subio|cargo|digito|metio|registro el pago de|envio a firma|envio a pago) (?:(?:la |el )?(?:factura|documento|boleta|cuenta)\s*)?(?:numero |n[°º]?|#)?\s*(\d[\d./-]*)$/);
  if(provinciaDoc||autorDoc){
    const numero=provinciaDoc?.[1]??autorDoc[2];
    const coincidencias=alcance.flatMap(g=>g.facturas).filter(f=>normalizar(f.documento)===numero);
    if(!coincidencias.length)return {respuesta:{texto:'No encontré ese documento en tu selección.'}};
    if(coincidencias.length>1)return {respuesta:{texto:'Hay varios documentos con ese número. Indica la empresa y el cliente para identificar la factura.'}};
    const f=coincidencias[0];
    const ficha=responderDatos('Factura '+numero,alcance,'','',provinciasConocidas,{fechaConsulta});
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
  if(!alcance.length || /^(como |ayuda |donde |elimina|modifica|registra |borra|actualiza|crea |agrega|ir al |abre |historial )/.test(original))return reglas();
  if(original.startsWith('ver listado de: ')){
    if(!anterior)return reglas();
    return interpretar({pregunta:'Ver resultados',alcance,provinciasConocidas,referencia,fechaConsulta,anterior,ia});
  }
  const exportar=/^(exportamelas|exportalos|exportalas|descargalas|descargamelas|exportar|exporta eso)$/.test(original);
  const detalle=/^(ver resultados|ver ranking completo|verlas|verlos|muestramelas|si|dale)$/.test(original);
  const sigue=exportar||detalle||/^(y |de esas |de esos )/.test(original);
  if(sigue&&!anterior&&original.startsWith('y '))return interpretar({pregunta:original.slice(2),alcance,provinciasConocidas,referencia,fechaConsulta,ia});
  if(sigue&&!anterior)return {respuesta:{texto:'Primero haz una consulta para seleccionar las facturas.'}};
  const facturas=alcance.flatMap(g=>g.facturas);
  const p=extraer(original,provinciasConocidas.map(g=>g.provincia),'PROVINCIA');
  const e=extraer(p.texto,[...facturas.map(f=>f.empresa),...alcance.flatMap(g=>g.empresas.map(x=>x.empresa))],'EMPRESA');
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
  const u=extraerUsuario(e.texto,facturas.map(f=>f.registro));
  if(u.ambiguo)return {respuesta:{texto:'Hay más de un usuario con ese nombre. Escribe el usuario exacto, incluyendo puntos o guiones.'}};
  const t=corregirTerminos(u.texto.replace(/[,¿?¡!]/g,' ').replace(/\s+/g,' ').trim())
    .replace(/\b(?:t+o+t+a+l+(?:e+s+)?|totla(?:es)?|toatles|totale)\b/g,'total')
    .replace(/\b(?:a cuanto asciende la cantidad de|cuantas son las|cuantos son los|cuantas van de|cuantas van en)\b/g,'cuantas')
    .replace(/\b(facturas|registros|cuentas|documentos) (?:en )?total\b/g,'total de $1')
    .replace(/\b(?:cuant[oa]s |cantidad de )?total de (facturas|registros|cuentas|documentos)\b/g,'cuantas $1');
  if([u,e,p].some(x=>x.valor===false))return duda('Encontré varios valores para el mismo filtro. Indica una sola empresa, persona o provincia.');
  if(!u.valor&&/\bcuant[ao]s (?:registros |facturas |cuentas )?hizo\b/.test(t))return {respuesta:{texto:'No identifiqué al funcionario en tu selección. Escribe su usuario de SICOBA.'}};
  if(!u.valor&&/\b(cuantas|cantidad de|cuantos)\b.*\b(registro|ingreso|metio|cargo|subio) (?!de pago|cada (usuario|funcionario)|el pago|pago)\S/.test(t))return duda('No identifiqué al funcionario. ¿Cuál es su usuario de SICOBA?');
  if(!sigue&&!u.valor&&/^(resumen por |conteo por |cuantas facturas (registro|ingreso) cada |funcionarios$|quien(es)? (registro|ingreso|envio) (las )?(cuentas|facturas)$)/.test(t))return reglas();
  if(!sigue&&!u.valor&&/\b(menos|menor)\b/.test(t)&&/\b(usuario|funcionario|quien|provincia)\b/.test(t))return reglas();
  if(p.valor&&!alcance.some(g=>normalizar(g.provincia)===normalizar(p.valor)))return {respuesta:{texto:'Esa provincia no está disponible en tu selección actual.'}};
  if(/\b(este ano|este mes|hoy|ayer|esta semana|ultimo mes)\b/.test(t))
    return {respuesta:{texto:'¿Quieres filtrar por recepción? Indica el mes y año de recepción. No tengo la fecha exacta de digitación.'}};
  if(!sigue&&!u.valor&&(/\b(pdf|inconsistencias|comparar|comparacion|clientes|empresas|tiempos|recepcion|recibid\w*|emitid\w*|emision|meses|saldo|montos|dinero|tramitacion)\b/.test(t)||
    /^(factura|cuenta|documento|boleta) |^\d+$|^que le falta|^en que estado|^quien la |^resumen por |^funcionarios$/.test(t)||
    /\b(?:cliente|documento|factura|boleta|cuenta)\s*(?:n[°º]?|#)?\s*[\w./-]*\d|(?:mas de|al menos|desde) \d+ dias/.test(t)))return reglas();
  if(!sigue&&/\b(sin pago|impagas|deuda)\b/.test(t)&&!t.includes('sin pago registrado'))
    return {respuesta:{texto:'¿Buscas las enviadas a pago sin registro de pago o todas las pendientes? La falta de registro no confirma una deuda.'}};
  if(!sigue&&!u.valor&&/\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/.test(t))return reglas();
  if(/\b(excepto|menos|salvo|excluye|excluyendo|no)\b/.test(t))return duda('No puedo aplicar esa exclusión. ¿Qué empresa, provincia o etapa quieres incluir?');
  if(/\b(?:de|del|en|para|por|(?:de|del|en|por|para) (?:la |el )?(?:empresa|provincia|usuario|funcionario|cliente))$/.test(t)&&!/\b(?:por usuario|por provincia)$/.test(t))
    return duda('Falta completar el filtro. ¿Qué empresa, usuario o provincia quieres consultar?');
  const modelo=exportar||detalle?{}:prepararModelo(t);
  if(modelo.error)return duda(modelo.error);
  const filtros={...(sigue?anterior:{}),...(p.valor?{provincia:p.valor}:{}),...(e.valor?{empresa:e.valor}:{}),...(u.valor?{usuario:u.valor}:{})};
  const grupos=alcance.filter(g=>!filtros.provincia||normalizar(g.provincia)===normalizar(filtros.provincia));
  if(!grupos.length)return duda();
  const conteo=/\b(cuantas|cuantos|cantidad|numero|contar|total de facturas|contabiliza|contabilizar)\b/.test(t);
  const ranking=/\b(quien|quienes|usuario|funcionario|persona)\b/.test(t)&&/\b(mas|mayor|primero|primera|lidera|encabeza)\b/.test(t);
  const propio=/\b(registro|ingreso|subio|metio|cargo|registraron|ingresaron)\b/.test(t);
  if(propio&&!u.valor&&!ranking&&conteo&&!/registro de pago/.test(t))return duda();
  if(/\b(cuanto|total pagado|monto total|suma)\b/.test(t))return duda();
  if(/\b(pagos?|firma)\b/.test(t)&&ranking)return reglas();
  if(/\b(registro de pago|pago registrado)\b/.test(t)&&/\b(mayor|maximo|mas alto)\b/.test(t))return reglas();
  const etapa=etapaLocal(t);
  let accion=ranking?'ranking':/\b(mayor|maximo|mas alto|mas grande)\b/.test(t)&&/\b(pago|pagado)\b/.test(t)?'mayor_pago':
    /\b(informe|reporte)\b/.test(t)&&/\b(usuarios|funcionarios)\b/.test(t)?'informe_usuarios':
    /\b(antiguedad|antiguas|antiguos|tiempo|caleta|rato)\b/.test(t)?'antiguedad':
    conteo?'contar':/\b(resumen|panorama|balance|vistazo)\b/.test(t)?'resumen':sigue?anterior.accion:
    /^(?:facturas|cuentas|pendientes|lista|ver |muestra|dame|que facturas|que cuentas)/.test(t)?'listar':null;
  let modo='local';
  const directo=/^(pendientes|resumen|facturas|cuentas|exporta informe de usuarios|cuant[oa]s (?:facturas|registros|cuentas|documentos)(?: hay)?)$/.test(t);
  if(ia&&!exportar&&!detalle&&!directo&&!/^y en PROVINCIA$/.test(t)){
    try{
      const plan=await ia(modelo.texto);
      if(plan.accion==='aclarar'&&!accion)return duda();
      if(plan.accion!=='aclarar'){
        if(!accion||(!conteo&&!ranking&&!sigue&&accion==='listar'))accion=plan.accion;
        if(accion===plan.accion)modo='granite';
      }
      if(!etapa&&plan.etapa!=='todas'&&/\b(pago|pagar|pagaron|pagadas|pendiente|firma)\b/.test(t)&&accion!=='mayor_pago'&&!ranking)filtros.etapa=plan.etapa;
    }catch{modo='limitado';}
  }
  if(modo==='limitado'&&!accion)return {respuesta:{texto:'Modo limitado. La IA no está disponible. Prueba «Resumen» o «Pendientes».',modo}};
  if(!etapa&&!filtros.etapa&&/\b(pagaron|pagos|pago)\b/.test(t)&&['contar','listar'].includes(accion))return duda();
  if(!accion||!['listar','contar','ranking','mayor_pago','antiguedad','informe_usuarios','resumen'].includes(accion))return duda();
  filtros.accion=accion;
  filtros.etapa=etapa||filtros.etapa||'todas';
  if(!Object.hasOwn(etiquetas,filtros.etapa))return duda();
  if(accion==='informe_usuarios'&&!/\b(usuarios|funcionarios)\b/.test(t)&&!sigue)return duda();
  if(accion==='antiguedad'&&filtros.etapa==='pagadas')return duda();
  const seleccion=grupos.map(g=>({...g,facturas:g.facturas.filter(f=>
    (!filtros.empresa||normalizar(f.empresa)===normalizar(filtros.empresa))&&
    (!filtros.usuario||normalizar(f.registro)===normalizar(filtros.usuario))&&
    (filtros.etapa==='todas'||(filtros.etapa==='pendientes'?esPendiente(f):f.estado===estados[mapa[filtros.etapa]])))}));
  const comando={contar:detalle||exportar?'Facturas':'Cuántas facturas hay',listar:'Facturas',ranking:detalle?'Resumen por usuario':'Quién registró más facturas',
    antiguedad:'Pendientes más antiguos',mayor_pago:'Mayor pago',resumen:'Resumen',informe_usuarios:'Exporta informe de usuarios'}[accion];
  const descargar=exportar||/^(exporta|descarga|genera) /.test(t);
  const respuesta=responderDatos((descargar&&accion!=='informe_usuarios'?'Exporta informe de ':'')+comando,seleccion,'','',provinciasConocidas,{fechaConsulta});
  const contexto=[filtros.empresa,filtros.usuario&&'Registradas por '+filtros.usuario,etiquetas[filtros.etapa]].filter(Boolean).join(' · ');
  respuesta.texto=respuesta.texto.replace(/^1 facturas registradas/,'1 factura registrada');
  if(contexto)respuesta.texto=contexto+' · '+respuesta.texto;
  if(respuesta.seguimientoConsulta)respuesta.seguimientoConsulta.consulta=respuesta.seguimientoConsulta.label;
  if(modo==='limitado')respuesta.nota=['Modo limitado. La IA no está disponible. Usé las reglas locales.',respuesta.nota].filter(Boolean).join(' ');
  respuesta.modo=modo;
  return {respuesta,filtros};
}
module.exports={interpretar};
