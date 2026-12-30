'use strict';
const {normalizar,esPendiente,estados,fechaValida}=require('../src/components/asistente/operaciones.cjs');
const meses='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const campos={total:'monto total',pagado:'monto pagado',registrado:'monto registrado'};
const roles={registro:'Registro de cuentas',firma:'Envío a firma',envioPago:'Envío a pago',registroPago:'Registro de pago'};
const operaciones=['suma','promedio','minimo','maximo','porcentaje','distribucion'];
const dimensiones={provincia:'provincia',empresa:'empresa',cliente:'cliente',usuario:'usuario',mes:'mes de recepción',estado:'estado'};
const moneda=n=>'$'+n.toLocaleString('es-CL',{maximumFractionDigits:2})+' CLP';
const error=texto=>({error:texto});
function analizar(t,previo){
  const plan={...previo};
  const fechas=t.split(' ').filter(x=>meses.includes(x));

  const clientes=[...t.matchAll(/\bcliente (?:numero |nro |#)?([a-z0-9.-]*\d[a-z0-9.-]*)\b/g)];
  const anos=t.replace(clientes[0]?.[0]||'','').match(/\b(?:19|20)\d{2}\b/g)||[];
  if(clientes.length>1||fechas.length>1||anos.length>1)return error('Indica un solo cliente y un período por consulta.');
  if(clientes.length){
    plan.cliente=clientes[0][1];
    t=t.replace(clientes[0][0],'CLIENTE');
  }
  if(fechas.length||(/\b(?:recepcion|recibid\w*|emision|emitid\w*|fecha de pago)\b/.test(t)&&anos.length)){
    const emision=/\b(?:emision|emitid\w*)\b/.test(t);
    const recepcion=/\b(?:recepcion|recibid\w*)\b/.test(t);
    const pago=t.includes('fecha de pago');
    if(Number(emision)+Number(recepcion)+Number(pago)!==1)return error('¿Te refieres al mes de emisión, la recepción o la fecha de pago?');
    if(emision&&anos.length)return error('Solo tengo el mes de emisión. Para filtrar por año indica la fecha de recepción o pago.');
    if(!emision&&!anos.length)return error('Indica también el año del período que quieres consultar.');
    plan.fecha=emision?'mesEmision':pago?'fechaPago':'fechaRecepcion';
    plan.periodo=emision?fechas[0]:anos[0]+(fechas.length?'-'+String(meses.indexOf(fechas[0])+1).padStart(2,'0'):'');
    t=t.replace(/\b(?:fecha de pago|recepcion|recibid\w*|emision|emitid\w*)\b/g,'PERIODO');
    if(fechas.length)t=t.replace(fechas[0],'');
    if(anos.length)t=t.replace(anos[0],'');
    t=t.replace(/\b(?:en|de|del)\s*$/,'').trim();
  }
  if(/\bpdf\b/.test(t)){
    if(!/\b(?:con|sin) (?:un )?pdf\b/.test(t)||/\bcon pdf\b.*\bsin pdf\b/.test(t))return error('¿Buscas documentos con PDF o sin PDF asociado?');
    plan.pdf=/\bcon (?:un )?pdf\b/.test(t);
  }
  if(/\b(inconsistencias|inconsistentes|incompletas|alertas|por revisar)\b/.test(t))plan.alertas=true;
  const actividad=/\b(?:envio|envios|mando|mandado|enviado|enviadas?|enviaron|mandaron)\b/.test(t);
  if(actividad&&!/\b(pendientes?|esperando|falta|faltan|por enviar)\b/.test(t)&&/\b(enviadas?|enviaron|envios|mando|mandaron|envio USUARIO)\b/.test(t)){
    if(/\bfirma\b/.test(t))plan.evento='fechaEnvioFirma';
    else if(/\ba pago\b/.test(t))plan.evento='fechaEnvioPago';
  }
  if(actividad&&/\b(?:USUARIO|usuario|funcionario|quien)\b/.test(t)&&/\bfirma\b/.test(t)&&!/\bpendientes?\b/.test(t))plan.rol='firma';
  else if(actividad&&/\b(?:USUARIO|usuario|funcionario|quien)\b/.test(t)&&/\ba pago\b/.test(t)&&!/\bpendientes?\b/.test(t))plan.rol='envioPago';
  else if(/\b(?:registro (?:el |los )?pagos?|registros de pago|pagos registro)\b/.test(t))plan.rol='registroPago';
  const lider=t.match(/\b(empresa|provincia|cliente|mes) (?:con|que tiene|tiene) (mas|menos) (?:cuentas|facturas|registros|documentos)\b/);
  if(lider){
    plan.grupo=lider[1];
    plan.orden=lider[2]==='menos'?'asc':'desc';
    plan.limite=1;
  }
  const agrupaciones=[...t.matchAll(/\b(?:por|cada|segun) (provincia|empresa|cliente|usuario|funcionario|estado|mes)\b/g)];
  if(agrupaciones.length>1)return error('Elige un criterio de agrupación a la vez.');
  if(agrupaciones.length)plan.grupo=agrupaciones[0][1].replace('funcionario','usuario');
  if(/\b(tendencia|mensual|mes a mes|evolucion)\b/.test(t))plan.grupo='mes';
  const top=t.match(/\btop (\d+)\b/);
  if(top){
    plan.limite=Number(top[1]);
    if(!plan.limite||plan.limite>100)return error('Elige entre 1 y 100 resultados.');
    t=t.replace(top[0],'top');
    if(!plan.grupo)plan.grupo=Object.keys(dimensiones).find(x=>t.includes(x+'s'));
    if(!plan.grupo)return error('¿Quieres ordenar usuarios, empresas, clientes o provincias?');
  }
  if(/\b(ascendente|menor a mayor)\b/.test(t))plan.orden='asc';
  if(/\b(descendente|mayor a menor)\b/.test(t))plan.orden='desc';
  if(/\b(?:porcentaje|proporcion|tasa)\b/.test(t))t=t.replace(/\bpagado\b/g,'pagadas').replace(/\bpagada\b/g,'pagadas');
  const medidas=[/\b(facturado|facturados|monto total|montos totales|importe total)\b/,/\b(pagado|montos pagados|se pago|pagos)\b/,/\b(monto registrado|montos registrados)\b/];
  const detectadas=Object.keys(campos).filter((k,i)=>medidas[i].test(t));
  if(detectadas.length>1)return error('Elige monto total, pagado o registrado para el cálculo.');
  if(detectadas.length)plan.campo=detectadas[0];
  let op=/\b(porcentaje|proporcion|tasa)\b/.test(t)?'porcentaje':
    /\b(media|promedio|promediar)\b/.test(t)&&!/\bdias\b/.test(t)?'promedio':
    /\b(minimo|menor|mas bajo)\b/.test(t)&&plan.campo?'minimo':
    /\b(maximo|mayor|mas alto)\b/.test(t)&&plan.campo&&(plan.campo!=='pagado'||plan.grupo)?'maximo':
    /\b(suma|sumar|cuanto|total pagado|total facturado|monto total|monto registrado)\b/.test(t)&&plan.campo?'suma':
    plan.grupo?'distribucion':null;
  if(op==='porcentaje'&&plan.campo)return error('¿Qué porcentaje de facturas buscas, pagadas o pendientes?');
  if(op==='promedio'&&!plan.campo)return error('¿Quieres el promedio del monto total, pagado o registrado?');
  if(plan.grupo&&/\b(?:suma|sumar)\b/.test(t)&&!plan.campo)return error('¿Qué monto quieres sumar?');
  if(op==='distribucion'&&previo?.grupo&&operaciones.includes(previo.accion)&&!agrupaciones.length)op=previo.accion;
  if(plan.rol&&plan.grupo==='usuario')plan.exigeResponsable=true;
  return {plan,op,t:t.replace(/\s+/g,' ').trim()};
}
function seleccionar(grupos,p,etapa=true){
  return grupos.filter(g=>!p.provincia||normalizar(g.provincia)===normalizar(p.provincia)).map(g=>({...g,facturas:g.facturas.filter(f=>
    (!p.evento||fechaValida(f[p.evento]))&&
    (!p.exigeResponsable||Boolean(f[p.rol])&&normalizar(f[p.rol])!=='null')&&
    (!p.empresa||normalizar(f.empresa)===normalizar(p.empresa))&&
    (!p.usuario||normalizar(f[p.rol||'registro'])===normalizar(p.usuario))&&
    (!p.cliente||normalizar(f.cliente)===p.cliente)&&
    (p.pdf===undefined||f.tienePdf===p.pdf)&&
    (!p.alertas||f.alertas?.length||f.estado===estados[4])&&
    (!p.periodo||(p.fecha==='mesEmision'?normalizar(f.mesEmision)===p.periodo:fechaValida(f[p.fecha])&&f[p.fecha].startsWith(p.periodo)))&&
    (!etapa||!p.etapa||p.etapa==='todas'||(p.etapa==='pendientes'?esPendiente(f):f.estado===estados[['firma','envio_pago','registro_pago','pagadas'].indexOf(p.etapa)]))
  )}));
}
function contexto(p){
  return [p.empresa,p.evento&&(p.evento==='fechaEnvioFirma'?'Envío a firma con fecha':'Envío a pago con fecha'),p.cliente&&'Cliente '+p.cliente,p.usuario&&(p.rol?roles[p.rol]+' por ':'Registradas por ')+p.usuario,
    p.pdf!==undefined&&(p.pdf?'Con PDF':'Sin PDF'),p.alertas&&'Con alertas',
    p.periodo&&({fechaPago:'Pago',fechaRecepcion:'Recepción',mesEmision:'Emisión'})[p.fecha]+' '+p.periodo].filter(Boolean);
}
function informe(p,seleccion,base){
  const filas=seleccion.flatMap(g=>g.facturas);
  const porcentaje=p.accion==='porcentaje';
  if(porcentaje&&p.etapa==='todas')return {texto:'¿Quieres el porcentaje de facturas pagadas o pendientes?'};
  const grupos=new Map();
  const clave=f=>p.grupo==='mes'?(fechaValida(f.fechaRecepcion)?f.fechaRecepcion.slice(0,7):'Sin fecha'):
    p.grupo==='usuario'?f[p.rol||'registro']:p.grupo?f[p.grupo]:'Total';
  for(const f of porcentaje?base.flatMap(g=>g.facturas):filas){
    const k=clave(f)||'Sin dato';
    if(!grupos.has(k))grupos.set(k,[]);
    grupos.get(k).push(f);
  }
  if(!grupos.size)return {texto:'No hay documentos que cumplan esos filtros.'};
  const conjunto=new Set(filas);
  let omitidos=0;
  const resultados=Array.from(grupos,([k,fs])=>{
    if(porcentaje){
      const n=fs.filter(f=>conjunto.has(f)).length;
      const v=n*100/fs.length;
      return [k,v,v.toLocaleString('es-CL',{maximumFractionDigits:2})+' % ('+n+' de '+fs.length+')'];
    }
    if(p.accion==='distribucion')return [k,fs.length,String(fs.length)];
    const valores=fs.map(f=>f[p.campo]).filter(n=>Number.isSafeInteger(n)&&n>=0&&(p.campo!=='pagado'||n>0));
    omitidos+=fs.length-valores.length;
    if(!valores.length)return [k,null,'Sin importes válidos'];
    let v=valores.reduce((a,b)=>p.accion==='minimo'?Math.min(a,b):p.accion==='maximo'?Math.max(a,b):a+b);
    if(!Number.isSafeInteger(v))return [k,null,'Importe fuera de rango'];
    if(p.accion==='promedio')v/=valores.length;
    return [k,v,moneda(v)+' ('+valores.length+' documentos)'];
  });
  resultados.sort((a,b)=>p.grupo==='mes'&&!p.orden?a[0].localeCompare(b[0]):(a[1]===null)-(b[1]===null)||(p.orden==='asc'?1:-1)*(a[1]-b[1]));
  const titulo=({suma:'Suma',promedio:'Promedio',minimo:'Mínimo',maximo:'Máximo',porcentaje:'Porcentaje',distribucion:'Registros'})[p.accion];
  const medida=['distribucion','porcentaje'].includes(p.accion)?'':' del '+campos[p.campo];
  const nota=omitidos?omitidos+' registros excluidos por importes ausentes, inválidos o pagos sin valor positivo.':undefined;
  if(!p.grupo)return {texto:titulo+medida+' · '+resultados[0][2],nota};
  const visibles=p.limite?resultados.filter((x,i)=>i<p.limite||x[1]===resultados[p.limite-1]?.[1]):resultados;
  return {texto:titulo+medida+' por '+dimensiones[p.grupo]+(p.limite===1?' · '+visibles.map(([k,,v])=>k+' ('+v+')').join(', '):''),nota,filas:visibles.map(([k,,v])=>[k,v])};
}
module.exports={analizar,seleccionar,informe,contexto,operaciones,dimensiones};
