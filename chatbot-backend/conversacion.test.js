'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {interpretar}=require('./interpretar');
const demo=require('../src/components/asistente/demo.json');
const grupos=demo.map(g=>({...g,facturas:g.facturas.map(f=>({...f,registro:f.registro==='demo2'?'ana.perez':f.registro}))}));
const preguntar=(pregunta,alcance=grupos,extra={})=>interpretar({pregunta,alcance,provinciasConocidas:grupos,...extra});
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
