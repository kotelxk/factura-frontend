'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {crearGranite}=require('./granite');
const {interpretar}=require('./interpretar');
const datos=require('../src/components/asistente/demo.json');
const env={SICOBA_IA:'granite',CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'simulado'};
const consultar=(pregunta,extra={})=>interpretar({pregunta,alcance:datos,provinciasConocidas:datos,fechaConsulta:'2026-12-29',...extra});
const mock=plan=>({ok:true,json:async()=>({success:true,result:{response:JSON.stringify(plan)}})});
test('si Granite confunde espera con conteo, SICOBA ordena por días desde envío a pago',async()=>{
  const original=datos.flatMap(g=>g.facturas).find(f=>f.documento==='005');
  const grupo={...datos.find(g=>g.provincia===original.provincia),facturas:[
    {...original,documento:'010',fechaEnvioPago:'2026-12-27'},
    {...original,documento:'020',fechaEnvioPago:'2026-12-01'}
  ]};
  let llamadas=0;
  const ia=crearGranite(env,async()=>{llamadas++;return mock({accion:'contar',etapa:'registro_pago'});});
  const r=await consultar('Qué facturas llevan caleta de tiempo esperando que les registren el pago',{ia,alcance:[grupo]});
  assert.equal(llamadas,1);
  assert.equal(r.filtros.accion,'antiguedad');
  assert.equal(r.filtros.etapa,'registro_pago');
  assert.match(r.respuesta.filas[0][0],/020/);
  assert.match(r.respuesta.filas[0][1],/^28 días/);
  assert.match(r.respuesta.filas[1][1],/^2 días/);
});
test('sin configuración no contacta a Cloudflare',()=>assert.equal(crearGranite({}),null));
test('Granite recibe solo categorías y el cálculo utiliza el usuario y empresa locales',async()=>{
  let entrada;
  const ia=crearGranite(env,async(url,opts)=>{
    entrada=JSON.parse(opts.body).messages[1].content;
    return mock({accion:'contar',etapa:'todas'});
  });
  const r=await consultar('Cuántas facturas registró demo2 de Agua Demo en Quillota',{ia});
  assert.equal(entrada,'cuantas facturas registro USUARIO de EMPRESA en PROVINCIA');
  assert.match(r.respuesta.texto,/2 facturas/);
  assert.equal(r.respuesta.modo,'granite');
  assert.match((await consultar('Cuántas facturas registró demo2')).respuesta.texto,/3 facturas/);
  assert.equal((await consultar('Cuántas facturas registró desconocido',{ia})).respuesta.filas,undefined);
});
test('el modelo interpreta una formulación libre',async()=>{
  const ia=crearGranite(env,async()=>mock({accion:'ranking',etapa:'todas'}));
  assert.match((await consultar('Quién lidera los ingresos',{ia})).respuesta.texto,/demo2/);
});
test('conserva filtros al contar, cambiar de provincia y exportar',async()=>{
  let anterior;
  for(const [q,n] of [['Cuántas facturas tiene Agua Demo',5],['¿Y cuántas están pagadas?',2],['¿Y en Quillota?',1]]){
    const r=await consultar(q,{anterior});
    assert.match(r.respuesta.texto,new RegExp(n+' factura'));
    assert.equal(r.respuesta.filas,undefined);
    anterior=r.filtros;
  }
  const r=await consultar('Expórtamelas',{anterior});
  assert.equal(r.respuesta.exportar,true);
  assert.equal(r.respuesta.filas.length,1);
  assert.match(r.respuesta.filas[0][0],/001/);
  assert.equal((await consultar('Expórtamelas')).respuesta.exportar,undefined);
});
test('bloquea provincia no autorizada y texto con identificadores externos',async()=>{
  let llamadas=0;
  const ia=async()=>{llamadas++;};
  for(const pregunta of ['Facturas en Valparaíso','Cuántas facturas de nombre@dominio.cl','Facturas de empresa inexistente']){
    const r=await consultar(pregunta,{ia,alcance:[datos[0]]});
    assert.equal(r.respuesta.filas,undefined);
  }
  assert.equal(llamadas,0);
});
test('cuota y JSON con campos ajenos activan modo limitado sin ampliar búsqueda',async()=>{
  for(const out of [{ok:false,status:429},mock({accion:'contar',etapa:'todas',provincia:'Otra'})]){
    const ia=crearGranite(env,async()=>out);
    const r=await consultar('Cuántas facturas registró demo2',{ia});
    assert.match(r.respuesta.texto,/3 facturas/);
    assert.match(r.respuesta.nota,/Modo limitado/);
  }
});
test('antigüedad desde envío a pago y fecha de digitación desconocida',async()=>{
  const r=await consultar('Qué facturas llevan caleta de tiempo esperando que les registren el pago');
  assert.equal(r.respuesta.filas.length,1);
  assert.match(r.respuesta.filas[0][0],/005/);
  assert.match((await consultar('Quién ha metido más cuentas este año')).respuesta.texto,/recepción/);
});
