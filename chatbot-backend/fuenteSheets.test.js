'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {filasDesdeValores,crearFuenteSheets}=require('./fuenteSheets');
const cfg=Object.fromEntries(['facturas','empresas','clientes','usuarios'].map(k=>[k,{spreadsheetId:k,range:"'Hoja'!A1:Z"}]));
test('mantiene ceros de identificadores, normaliza encabezados y no expone columnas ajenas',()=>{
 const filas=filasDesdeValores('clientes', [['Empresa',' Provincia ','Cliente asociado','Dirección','Extra'],['Demo','Quillota','001','Calle','oculto']]);
 assert.deepEqual(filas,[{Empresa:'Demo',Provincia:'Quillota','Cliente asociado':'001',Direccion:'Calle'}]);
 assert.throws(()=>filasDesdeValores('clientes',[['Empresa']]),/Falta columna/);
 assert.throws(()=>filasDesdeValores('clientes',[['Empresa','Empresa']]),/duplicado/);
});
test('la lectura agrupa solicitudes simultáneas y respeta expiración',async()=>{
 let t=1000,llamadas=0;
 const fuente=crearFuenteSheets({config:cfg,ahora:()=>t,ttlUsuarios:1000,solicitar:async url=>{
   llamadas++; assert.match(url,/^https:\/\/sheets.googleapis.com\/v4\/spreadsheets\/usuarios\/values\//);
   assert.match(url,/valueRenderOption=FORMATTED_VALUE/);
   return {values:[['ID','Usuario','Contraseña','Rol','Provincia asignada'],['1','demo','hash','PROVINCIAL','Quillota']]};
 }});
 const a=await Promise.all([fuente.usuarios(),fuente.usuarios(),fuente.usuarios()]);
 assert.equal(llamadas,1); assert.equal(a[0][0].Usuario,'demo');
 t+=999;await fuente.usuarios(); assert.equal(llamadas,1);
 t+=1;await fuente.usuarios();assert.equal(llamadas,2);
});
test('si Google falla, no presenta datos anteriores como actuales',async()=>{
 let t=0,fallar=false,llamadas=0;
 const fuente=crearFuenteSheets({config:cfg,ahora:()=>t,ttlUsuarios:10,solicitar:async()=>{
   llamadas++; if(fallar)throw Error('Google no disponible');
   return {values:[['ID','Usuario','Contraseña','Rol','Provincia asignada']]};
 }});
 await fuente.usuarios();t=11;fallar=true;
 await assert.rejects(fuente.usuarios(),/Google no disponible/);
 await assert.rejects(fuente.usuarios(),/temporalmente/);
 assert.equal(llamadas,2);
});

test('normaliza fechas chilenas sin interpretar el mes de emisión como fecha de recepción',()=>{
 const heads=['Número de documento','Provincia','Nombre de empresa','Número de cliente','Fecha de recepción','Mes de emisión','Fecha de envío de firma','Fecha de envío de pago','Fecha de pago','Usuario registro cuenta','Usuario de envío de firma','Usuario de envío de pago','Usuario registro pago','Monto total','Monto pagado'];
 const [f]=filasDesdeValores('facturas',[heads,['009','Quillota','Demo','001','4/12/2026','Noviembre','04/12/2026','2026-12-05','','demo']]);
 assert.equal(f['Fecha de recepción'],'2026-12-04');
 assert.equal(f['Mes de emisión'],'Noviembre');
 assert.equal(f['Fecha de pago'],'');
});

test('acepta la tabla de usuarios real sin una columna ID',()=>{
 const [u]=filasDesdeValores('usuarios',[['Usuario','Contraseña','Rol','Provincia asignada'],['demo','hash','PROVINCIAL','Quillota']]);
 assert.equal(u.Usuario,'demo');
 assert.equal(u.ID,undefined);
});