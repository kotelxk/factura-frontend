'use strict';
// Funciones puras que pueden utilizar tanto el asistente como herramientas de un modelo de IA.
const estados = ['Pendiente de envío a firma', 'Pendiente de envío a pago',
  'Pendiente de registro de pago', 'Pago registrado', 'Revisar registro'];
const normalizar = valor => String(valor ?? '').normalize('NFD')
  .replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/g,' ');
const fechaValida = valor => {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(valor + 'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0,10)===valor;
};
function diasEntre(desde,hasta) {
  if(!fechaValida(desde)||!fechaValida(hasta)||hasta<desde)return null;
  return (Date.parse(hasta)-Date.parse(desde))/86_400_000;
}
function fechaChile(ms=Date.now()) {
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ms));
  const v=Object.fromEntries(p.map(x=>[x.type,x.value]));
  return v.year+'-'+v.month+'-'+v.day;
}
const esPendiente = f => estados.slice(0,3).includes(f.estado);
function filtrarFacturas(facturas,{empresa,cliente,documento,periodoRecepcion,mesEmision,estado}={}) {
  return facturas.filter(f=>
    (!empresa||normalizar(f.empresa)===normalizar(empresa)) &&
    (!cliente||normalizar(f.cliente)===normalizar(cliente)) &&
    (!documento||normalizar(f.documento)===normalizar(documento)) &&
    (!periodoRecepcion||f.fechaRecepcion?.startsWith(periodoRecepcion)) &&
    (!mesEmision||normalizar(f.mesEmision)===normalizar(mesEmision)) &&
    (!estado||f.estado===estado)
  );
}
function antiguedad(f,fechaConsulta) {
  if(!esPendiente(f))return null;
  const campos=['fechaRecepcion','fechaEnvioFirma','fechaEnvioPago'];
  const nombres=['Recepción','Envío a firma','Envío a pago'];
  const i=estados.indexOf(f.estado);
  const desde=f[campos[i]], dias=diasEntre(desde,fechaConsulta);
  return dias===null?null:{desde,etapaAnterior:nombres[i],dias};
}
function pendientesOrdenados(facturas,fechaConsulta,{estado,dias,estricto=false}={}) {
  const pendientes=facturas.filter(f=>esPendiente(f)&&(!estado||f.estado===estado));
  const evaluados=pendientes.map(f=>({factura:f,espera:antiguedad(f,fechaConsulta)}));
  const validos=evaluados.filter(x=>x.espera && (dias===undefined||(estricto?x.espera.dias>dias:x.espera.dias>=dias)));
  validos.sort((a,b)=>b.espera.dias-a.espera.dias || String(a.factura.documento).localeCompare(String(b.factura.documento)));
  return {resultados:validos,sinFecha:evaluados.filter(x=>!x.espera).length,totalPendientes:pendientes.length};
}
const tramos=[
  ['Recepción → envío a firma','fechaRecepcion','fechaEnvioFirma'],
  ['Envío a firma → envío a pago','fechaEnvioFirma','fechaEnvioPago'],
  ['Envío a pago → fecha de pago registrada','fechaEnvioPago','fechaPago'],
  ['Recepción → fecha de pago registrada','fechaRecepcion','fechaPago']
];
function tiemposTramitacion(facturas) {
  const coherentes=facturas.filter(f=>f.estado!==estados[4]);
  return {excluidas:facturas.length-coherentes.length,tramos:tramos.map(([nombre,desde,hasta])=>{
    const duraciones=coherentes.map(f=>diasEntre(f[desde],f[hasta])).filter(x=>x!==null).sort((a,b)=>a-b);
    const n=duraciones.length;
    return {nombre,cantidad:n,promedio:n?Math.round(duraciones.reduce((a,b)=>a+b,0)/n*10)/10:null,
      mediana:n?(duraciones[Math.floor((n-1)/2)]+duraciones[Math.ceil((n-1)/2)])/2:null};
  })};
}
function compararProvincias(grupos,estado) {
  return grupos.map(g=>{
    const pendientes=g.facturas.filter(f=>estado?f.estado===estado:esPendiente(f)).length;
    return {provincia:g.provincia,pendientes,total:g.facturas.length,revisar:g.facturas.filter(f=>f.estado===estados[4]).length};
  }).sort((a,b)=>b.pendientes-a.pendientes||a.provincia.localeCompare(b.provincia,'es'));
}
function claveFactura(f) {return [f.documento,f.empresa,f.cliente,f.provincia].map(normalizar).join('\u001f');}
module.exports={estados,normalizar,fechaValida,diasEntre,fechaChile,esPendiente,filtrarFacturas,antiguedad,pendientesOrdenados,tiemposTramitacion,compararProvincias,claveFactura};
