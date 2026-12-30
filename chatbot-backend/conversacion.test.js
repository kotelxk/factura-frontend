'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {interpretar}=require('./interpretar');
const demo=require('../src/components/asistente/demo.json');
const grupos=demo.map(g=>({...g,facturas:g.facturas.map(f=>({...f,registro:f.registro==='demo2'?'ana.perez':f.registro}))}));
const preguntar=(pregunta,alcance=grupos,extra={})=>interpretar({pregunta,alcance,provinciasConocidas:grupos,...extra});
test('lenguaje informal, errores de escritura y documentos con ceros',async()=>{
  for(const q of ['Oye, me podrías decir cuántas facutras hay en total porfa','¿Cuántas concretamente facturas tenemos?', 'Y cuántos regsitros hay','Quisiera saber cuántas cuentas hay actualmente']){
    const r=await preguntar(q,[grupos[0]]);
    assert.match(r.respuesta.texto,/4 facturas/,q);
    assert.equal(r.respuesta.filas,undefined);
  }
  const autor=await preguntar('¿Me puedes confirmar quién fue el que registró la factura nro. 001 por favor?');
  assert.match(autor.respuesta.texto,/registró la factura 001/);
  assert.match((await preguntar('Háblame de Ana Pérez porfa')).respuesta.texto,/ana\.perez/);
});
test('Granite interpreta una frase libre sin ver los nombres y se respeta la provincia',async()=>{
  let entrada;
  const ia=async t=>{entrada=t;return {accion:'ranking',etapa:'todas'};};
  const r=await preguntar('Oye, ¿quién va primero en registros en Quillota?',grupos,{ia});
  assert.equal(entrada,'quien va primero en registros en PROVINCIA');
  assert.equal(r.filtros.accion,'ranking');
  assert.equal(r.filtros.provincia,'Quillota');
  assert.match(r.respuesta.texto,/ana\.perez/);
});
test('filtros no resueltos nunca se convierten en conteos generales',async()=>{
  let llamadas=0;
  const ia=async()=>{llamadas++;return {accion:'contar',etapa:'todas'};};
  for(const q of ['Cuántas facturas tiene Inventada','Cuántas facturas de Agua Demoo en Quillota','Cuántas cuentas de la empresa','Cuántas cuentas de Ana Peres','Cuántos registros en Desconocida','Cuántas facturas excepto Agua Demo','Cuántas facturas de nombre@dominio.cl']){
    const r=await preguntar(q,grupos,{ia});
    assert.equal(r.filtros,undefined,q);
    assert.equal(r.respuesta.filas,undefined,q);
    assert.doesNotMatch(r.respuesta.texto,/\d+ facturas/,q);
  }
  assert.equal(llamadas,0);
});
test('perfil por actividad y conteos de usuario no confunden la clasificación general',async()=>{
  for(const q of ['quien es ana perez','quien es ana.perez','cuantos registros hizo ana perez']){
    const r=await preguntar(q);
    assert.match(r.respuesta.texto,/ana\.perez/);
    assert.match(r.respuesta.texto,/3 (cuentas|facturas)/);
    assert.equal((await preguntar('Ver resultados',grupos,{anterior:r.filtros})).respuesta.filas.length,3);
  }
  assert.match((await preguntar('quien es la persona que mas registros hizo')).respuesta.texto,/ana\.perez/);
  assert.match((await preguntar('quien es ana perez',[grupos[1]])).respuesta.texto,/No encontré/);
});
test('total de registros con variaciones y errores conserva alcance y no hereda persona',async()=>{
  for(const q of ['cuantas facturas tottales','cuantas facturas totales','Cuantos registros totales','total de cuentas','cuantas facturas hay en total']){
    const r=await preguntar(q,[grupos[0]],{anterior:{usuario:'ana.perez'}});
    assert.match(r.respuesta.texto,/4 facturas/);
    assert.equal(r.respuesta.filas,undefined);
  }
});
test('responsables por documento y etapa con distintos usuarios y fechas faltantes',async()=>{
  const g=grupos[0],scope=[{...g,facturas:[{...g.facturas[0],documento:'00987',registro:'uno',registroPago:'dos',firma:''}]}];
  assert.match((await preguntar('quien registro 00987',scope)).respuesta.texto,/^uno registró/);
  assert.match((await preguntar('quien registro el pago de la factura 00987',scope)).respuesta.texto,/^dos registró/);
  assert.match((await preguntar('quien envio a firma 00987',scope)).respuesta.texto,/No hay un usuario/);
  assert.match((await preguntar('quien registro 00987',[...scope,...scope])).respuesta.texto,/varios documentos/);
  assert.match((await preguntar('quien registro 00987',grupos)).respuesta.texto,/No encontré/);
});
test('saludo solo y acompañado de una pregunta',async()=>{
  assert.match((await preguntar('¡Hola!')).respuesta.texto,/¡Hola!/);
  assert.match((await preguntar('Hola, ¿cuántos hizo Ana Pérez?')).respuesta.texto,/3 facturas/);
});
test('usuario con espacios, tildes o puntos mantiene el filtro y evita enviar nombres',async()=>{
  const r=await preguntar('cuantos hizo ana.perez');
  let mensaje;
  const otro=await preguntar('¿Cuántos hizo Ana Pérez?',grupos,{ia:async t=>{mensaje=t;return {accion:'contar',etapa:'todas'};}});
  assert.equal(mensaje,'cuantos hizo USUARIO');
  assert.equal(otro.respuesta.texto,r.respuesta.texto);
  const listado=await preguntar('Ver resultados',grupos,{anterior:otro.filtros});
  assert.equal(listado.respuesta.filas.length,3);
  assert.match((await preguntar('cuantos hizo nadie')).respuesta.texto,/No identifiqué/);
});
test('dos nombres similares necesitan usuario exacto',async()=>{
  const g=grupos[0],duplicado={...g.facturas[0],registro:'ana_perez'};
  const scope=[{...g,facturas:[...g.facturas,duplicado]}];
  assert.match((await preguntar('cuantos hizo ana perez',scope)).respuesta.texto,/más de un usuario/);
  assert.match((await preguntar('cuantos hizo ana_perez',scope)).respuesta.texto,/1 factura registrada/);
});
test('provincia de documento, ceros, duplicados y límites de acceso',async()=>{
  for(const q of ['que provincia es 001','¿A qué provincia pertenece la factura 001?','Cuál es la provincia de 001']){
    const {respuesta}=await preguntar(q);
    assert.match(respuesta.texto,/Quillota/);
    assert.ok(respuesta.referencia);
    assert.equal(respuesta.filas,undefined);
  }
  assert.match((await preguntar('que provincia es 001',[grupos[1]])).respuesta.texto,/No encontré/);
  assert.match((await preguntar('que provincia es 001',[grupos[0],grupos[0]])).respuesta.texto,/varios documentos/);
});
