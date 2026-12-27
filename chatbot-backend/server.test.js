'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const bcrypt=require('bcryptjs');
const {crearServidor}=require('./server');
const sample=require('./demo');
test('API solo entrega datos dentro del rol verificado y no confía en el cliente',async t=>{
  const hash=await bcrypt.hash('clave-ficticia',4);
  const usuarios=[{ID:'1',Usuario:'local',Contraseña:hash,Rol:'PROVINCIAL','Provincia asignada':'Quillota'},
    {ID:'2',Usuario:'superior',Contraseña:hash,Rol:'REGIONAL','Provincia asignada':''}];
  let dataCalls=0;
  const server=crearServidor({fuente:{usuarios:async()=>usuarios,datos:async()=>{dataCalls++;return {datos:sample,actualizadoEn:'2026-12-27T00:00:00Z'}}}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port+'/api/asistente/';
  const post=(ruta,body,token)=>fetch(base+ruta,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const anon=await post('consulta',{pregunta:'Facturas',rol:'ADMIN'});assert.equal(anon.status,401);assert.equal(dataCalls,0);
  assert.equal((await post('login',{usuario:'local',contrasena:'incorrecta'})).status,401);
  const login=await (await post('login',{usuario:'local',contrasena:'clave-ficticia'})).json();
  assert.equal(login.session.rol,'PROVINCIAL');assert.equal(login.session.Contraseña,undefined);
  const contexto=await (await fetch(base+'contexto',{headers:{Authorization:'Bearer '+login.token}})).json();
  assert.deepEqual(contexto.provincias,['Quillota']);
  const forzada=await post('consulta',{pregunta:'Facturas',provincia:'Valparaíso',rol:'ADMIN'},login.token);assert.equal(forzada.status,403);
  const propia=await (await post('consulta',{pregunta:'Facturas',rol:'ADMIN'},login.token)).json();
  assert.equal(propia.respuesta.filas.length,2);
  assert.ok(!JSON.stringify(propia).includes('Valparaíso'));
  const otra=await (await post('consulta',{pregunta:'003'},login.token)).json();assert.match(otra.respuesta.texto,/No encontré/);
  const admin=await (await post('login',{usuario:'superior',contrasena:'clave-ficticia'})).json();
  const todo=await (await post('consulta',{pregunta:'Facturas'},admin.token)).json();assert.equal(todo.respuesta.filas.length,3);
  // Si cambia la provincia en la fuente, el permiso del token deja de ser el anterior.
  usuarios[0]['Provincia asignada']='Valparaíso';
  const nueva=await (await post('consulta',{pregunta:'Facturas'},login.token)).json();assert.equal(nueva.respuesta.filas.length,1);
  await post('logout',{},login.token);
  assert.equal((await post('consulta',{pregunta:'Facturas'},login.token)).status,401);
});
