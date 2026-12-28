const destinos = new Set(['registrar-cuenta','historial-cuentas','enviar-firma','enviar-pago','registrar-pago']);
export function enlaceAccion(a) {
  if(!a)return null;
  if(a.tipo==='ruta'&&destinos.has(a.destino))return '/'+a.destino;
  if(a.tipo!=='factura'||['documento','empresa','cliente','provincia'].some(k=>typeof a[k]!=='string'||!a[k].trim()))return null;
  const q=new URLSearchParams({origen:'asistente',empresa:a.empresa,cliente:a.cliente,provincia:a.provincia});
  // El documento también se incluye en la consulta para conservar caracteres que el router podría decodificar.
  q.set('documento',a.documento);
  return '/detalle-cuenta/'+encodeURIComponent(a.documento)+'?'+q.toString();
}
export function generarCsv(filas, columnas) {
  const celda = valor => {
    let s=String(valor??'');
    if(/^\s*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  const encabezados=columnas||['Registro','Resultado'];
  return '\uFEFF'+[encabezados,...filas.map(f=>f.slice(0,encabezados.length))].map(f=>f.map(celda).join(';')).join('\r\n');
}
export function descargarCsv(filas, columnas, nombre='sicoba-consulta.csv') {
  const url=URL.createObjectURL(new Blob([generarCsv(filas,columnas)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=nombre;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
