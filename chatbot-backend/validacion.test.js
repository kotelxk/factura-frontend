'use strict';
// Casos de contraste con otra población y valores propios, sin los nombres de demo.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {interpretar}=require('./interpretar');
const {estados}=require('../src/components/asistente/operaciones.cjs');
const base={empresa:'Servicios Río Sur',cliente:'00271',registro:'flor.rios',provincia:'Litoral',estado:estados[3],tienePdf:false,fechaRecepcion:'2025-04-05',pagado:9800,total:12000};
const grupo={provincia:'Litoral',empresas:[base],clientes:[base],facturas:[{...base,documento:'034'},{...base,documento:'035',registro:'luis.diaz',estado:estados[0],total:9000,pagado:0}]};
const query=(pregunta,extra)=>interpretar({pregunta,alcance:[grupo],provinciasConocidas:[grupo,{provincia:'Interior'}],...extra});
for(const [q,re] of [
  ['Oye, ¿me serviría muchísimo saber cuántas facturas tiene Servicios Rio Sur?',/2 facturas/],
  ['¿Cuántos hizo Flor Ríos?',/1 factura /],
  ['Cuál es el monto pagado de la boleta 034',/9.800 CLP/],
  ['porcentaje pendiente del cliente 00271',/50 %/],
  ['promedio del monto total sin PDF en Litoral',/10.500 CLP/],
  ['cuántas facturas recibidas en abril de 2025 del cliente 00271',/2 facturas/],
  ['quién es Luis Díaz',/luis\.diaz/],
  ['facturas de Servicios Rio Sur en Interior',/no está disponible/],
  ['cuántos registros del cliente 271',/0 facturas/],
  ['quien registro 34',/No encontré/],
  ['cuántos registros de Servicios Río Sur en Litoral están pagados',/1 factura /],
  ['muéstrame los clientes de Servicios Río Sur',/1 registro de clientes/]
])test(q,async()=>assert.match((await query(q)).respuesta.texto,re));
test('se rechaza interpretar una segunda empresa inexistente como la primera',async()=>{
  const r=await query('¿Cuántas facturas tiene Servicios Río Sur y Empresa Inventada?');
  assert.equal(r.filtros,undefined);
});
test('clasificación simulada de distribución, sin exponer empresa ni datos',async()=>{
  let texto;
  const r=await query('situación de las provincias de Servicios Río Sur',{ia:async x=>{
    texto=x;
    return {accion:'distribucion',grupo:'provincia',etapa:'todas'};
  }});
  assert.equal(texto,'situacion de las provincias de EMPRESA');
  assert.deepEqual(r.respuesta.filas,[['Litoral','2']]);
});
test('se mantiene el ámbito al pedir un listado tras el cambio de filtro',async()=>{
  const a=await query('cuántas facturas sin pdf tiene Servicios Río Sur');
  const b=await query('y las pendientes',{anterior:a.filtros});
  const c=await query('ver resultados',{anterior:b.filtros});
  assert.equal(c.respuesta.filas.length,1);
  assert.match(c.respuesta.filas[0][0],/035/);
});
