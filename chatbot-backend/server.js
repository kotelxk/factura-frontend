'use strict';
const http = require('node:http');
const { randomBytes, createHash } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { crearConsultas } = require('./motor');
const { claveProvincia } = require('../src/components/asistente/consultas.cjs');
const { interpretar } = require('./interpretar');
const { crearGranite } = require('./granite');
const { fechaChile } = require('../src/components/asistente/operaciones.cjs');
const { desdeEntorno } = require('./fuenteSheets');

const normal = s => String(s ?? '').trim().toLowerCase();
const roles = new Set(['ADMIN','REGIONAL','PROVINCIAL']);
const error = (status, message) => Object.assign(new Error(message),{apiStatus:status});
const huella = s => createHash('sha256').update(s).digest('hex');
function usuarioValido(filas,nombre) {
  const matches = filas.filter(u=>normal(u.Usuario)===normal(nombre));
  const u = matches.length === 1 ? matches[0] : null;
  const rol = String(u?.Rol ?? '').trim().toUpperCase();
  const provinciaAsignada = String(u?.['Provincia asignada'] ?? '').trim();
  if (!u || !roles.has(rol) || (rol === 'PROVINCIAL' && (!provinciaAsignada || claveProvincia(provinciaAsignada)==='todas'))) return null;
  const hash = String(u['Contraseña'] ?? '');
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) return null;
  return { session:{ id:u.ID, usuario:u.Usuario, rol, provinciaAsignada, isLoggedIn:true }, hash };
}
async function cuerpo(req) {
  let bytes = 0, chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 8192) throw error(413,'Solicitud demasiado grande');
    chunks.push(chunk);
  }
  try {
    const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error();
    return obj;
  } catch { throw error(400,'Solicitud inválida'); }
}
function gruposDesdeDatos(datos, sesion) {
  const motor = crearConsultas(datos,sesion);
  const facturas = motor.buscarFacturas(), empresas=motor.consultarEmpresas(), clientes=motor.consultarClientes();
  const nombres = new Map();
  for (const fila of [...facturas,...empresas,...clientes]) {
    if (fila.provincia) nombres.set(claveProvincia(fila.provincia),fila.provincia);
  }
  if (sesion.rol==='PROVINCIAL') nombres.set(claveProvincia(sesion.provinciaAsignada),sesion.provinciaAsignada);
  return [...nombres.entries()].map(([clave,provincia])=>({
    provincia, facturas:facturas.filter(f=>claveProvincia(f.provincia)===clave),
    empresas:empresas.filter(f=>claveProvincia(f.provincia)===clave),
    clientes:clientes.filter(f=>claveProvincia(f.provincia)===clave)
  })).sort((a,b)=>a.provincia.localeCompare(b.provincia,'es'));
}
function crearServidor({ fuente, origenes = ['http://localhost:3000','http://127.0.0.1:3000'], ahora=Date.now, ttlSesion=60*60_000, ttlAbsoluto=8*60*60_000, cookieSegura=false, servirWeb=null, log=console, ia=crearGranite() }) {
  const sesiones = new Map(), limites = new Map();
  const dummy = bcrypt.hashSync(randomBytes(24).toString('hex'),10);
  function limite(key,max,ms) {
    const t=ahora();
    for (const [k,v] of limites) if (v.expira<=t) limites.delete(k);
    const v=limites.get(key) || {n:0,expira:t+ms};
    if (v.n>=max || (!limites.has(key) && limites.size>=10000)) throw error(429,'Demasiadas solicitudes. Intenta más tarde.');
    v.n++; limites.set(key,v);
  }
  const nombreCookie = 'sicoba_asistente';
  function token(req) {
    const valor = String(req.headers.cookie || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(nombreCookie+'='))?.slice(nombreCookie.length+1);
    return /^[A-Za-z0-9_-]{43}$/.test(valor||'') ? valor : null;
  }
  function cookie(res,valor,expirar=false) {
    res.setHeader('Set-Cookie',nombreCookie+'='+valor+'; Path=/api/asistente; HttpOnly; SameSite=Strict'+
      (cookieSegura?'; Secure':'')+(expirar?'; Max-Age=0':''));
  }
  async function autorizar(req) {
    const t=token(req), s=t && sesiones.get(t);
    if (!s || s.expira<=ahora()) { if(t)sesiones.delete(t); throw error(401,'Inicia sesión de nuevo.'); }
    const u=usuarioValido(await fuente.usuarios(),s.usuario);
    if (!u || huella(u.hash)!==s.hash) { sesiones.delete(t); throw error(401,'Inicia sesión de nuevo.'); }
    s.expira=Math.min(ahora()+ttlSesion,s.limiteAbsoluto);
    return u.session;
  }
  return http.createServer(async (req,res)=>{
    const origin=req.headers.origin;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(origin && origenes.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin',origin);
      res.setHeader('Vary','Origin');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      res.setHeader('Access-Control-Allow-Credentials','true');
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    }
    const enviar=(status,obj)=>{res.statusCode=status;res.end(JSON.stringify(obj));};
    try {
      if (origin && !origenes.includes(origin)) throw error(403,'Origen no autorizado');
      const ruta=new URL(req.url,'http://localhost').pathname;
      if(servirWeb && !ruta.startsWith('/api/asistente/') && await servirWeb(req,res,ruta))return;
      if (req.method==='OPTIONS') {res.statusCode=204;return res.end();}
      if (ruta==='/api/asistente/login' && req.method==='POST') {
        const ip=req.socket.remoteAddress;
        limite('login-ip:'+ip,15,15*60_000);
        const {usuario,contrasena}=await cuerpo(req);
        if(typeof usuario!=='string'||typeof contrasena!=='string'||!usuario.trim()||usuario.length>150||!contrasena||contrasena.length>256)
          throw error(400,'Credenciales inválidas.');
        limite('login-usuario:'+normal(usuario),5,15*60_000);
        const u=usuarioValido(await fuente.usuarios(),usuario);
        const coincide=await bcrypt.compare(contrasena,u?.hash||dummy);
        if(!u||!coincide)throw error(401,'Credenciales inválidas.');
        for (const [t,s] of sesiones) if(s.expira<=ahora())sesiones.delete(t);
        if(sesiones.size>=10000)throw error(503,'Intenta más tarde.');
        const anterior=token(req);if(anterior)sesiones.delete(anterior);
        const t=randomBytes(32).toString('base64url');
        sesiones.set(t,{usuario:u.session.usuario,hash:huella(u.hash),expira:ahora()+Math.min(ttlSesion,ttlAbsoluto),limiteAbsoluto:ahora()+ttlAbsoluto});
        cookie(res,t);
        return enviar(200,{session:u.session});
      }
      if (ruta==='/api/asistente/logout'&&req.method==='POST') {
        const t=token(req); if(t)sesiones.delete(t);
        cookie(res,'',true);
        return enviar(200,{ok:true});
      }
      if (!['/api/asistente/contexto','/api/asistente/consulta','/api/asistente/factura'].includes(ruta)) throw error(404,'Ruta no disponible');
      const sesion=await autorizar(req);
      limite('consulta:'+normal(sesion.usuario),45,60_000);
      if(ruta==='/api/asistente/contexto'&&req.method==='GET') {
        const {datos,actualizadoEn}=await fuente.datos();
        const grupos=gruposDesdeDatos(datos,sesion);
        return enviar(200,{usuario:sesion.usuario,rol:sesion.rol,provinciaAsignada:sesion.provinciaAsignada,
          provincias:grupos.map(g=>g.provincia), pendientes:grupos.map(g=>({provincia:g.provincia,cantidad:g.facturas.filter(f=>f.estado.startsWith('Pendiente')).length})),actualizadoEn});
      }
      if(ruta==='/api/asistente/factura'&&req.method==='POST') {
        const {documento,empresa,cliente,provincia}=await cuerpo(req);
        const campos={'Número de documento':documento,'Nombre de empresa':empresa,'Número de cliente':cliente,Provincia:provincia};
        if(Object.values(campos).some(v=>typeof v!=='string'||!v.trim()||v.length>200))throw error(400,'Identificación incompleta de factura');
        if(sesion.rol==='PROVINCIAL'&&claveProvincia(provincia)!==claveProvincia(sesion.provinciaAsignada))throw error(403,'Provincia no autorizada');
        const {datos}=await fuente.datos();
        const coincidencias=datos.facturas.filter(f=>Object.entries(campos).every(([k,v])=>claveProvincia(f[k])===claveProvincia(v)));
        if(coincidencias.length!==1)throw error(coincidencias.length?409:404,coincidencias.length?'Hay registros duplicados. Revisa el historial.':'Factura no encontrada.');
        const permitidos=['Número de documento','Provincia','Nombre de empresa','Número de cliente','Fecha de recepción','Mes de emisión','Fecha de envío de firma','Fecha de envío de pago','Fecha de pago','Usuario registro cuenta','Usuario de envío de firma','Usuario de envío de pago','Usuario registro pago','Monto total','Monto pagado','Monto registrado','Ubicación','Boleta PDF nombre','Boleta PDF ID'];
        const cuenta=Object.fromEntries(permitidos.filter(k=>Object.hasOwn(coincidencias[0],k)&&(!servirWeb||k!=='Boleta PDF ID')).map(k=>[k,coincidencias[0][k]]));
        const ruts=[...new Set(datos.empresas.filter(e=>claveProvincia(e.Empresa)===claveProvincia(empresa)&&String(e.Provincias||'').split(',').some(p=>claveProvincia(p)===claveProvincia(provincia))).map(e=>e['Rut empresa']).filter(Boolean))];
        return enviar(200,{cuenta,rutEmpresa:!servirWeb&&ruts.length===1?ruts[0]:''});
      }
      if(ruta==='/api/asistente/consulta'&&req.method==='POST') {
        const {pregunta,provincia='',referencia='',usuarioEsperado,turno}=await cuerpo(req);
        if(usuarioEsperado!==undefined && normal(usuarioEsperado)!==normal(sesion.usuario))throw error(401,'La sesión de SICOBA cambió. Vuelve a iniciar sesión.');
        if(typeof pregunta!=='string'||!pregunta.trim()||pregunta.length>300||
          typeof provincia!=='string'||provincia.length>100||typeof referencia!=='string'||referencia.length>300)
          throw error(400,'Consulta inválida');
        const {datos,actualizadoEn}=await fuente.datos();
        const grupos=gruposDesdeDatos(datos,sesion);
        if (provincia&&!grupos.some(g=>claveProvincia(g.provincia)===claveProvincia(provincia))) throw error(403,'Provincia no autorizada');
        const alcance=provincia?grupos.filter(g=>claveProvincia(g.provincia)===claveProvincia(provincia)):grupos;
        const provinciasConocidas=[...datos.facturas.map(f=>f.Provincia),...datos.clientes.map(f=>f.Provincia),
          ...datos.empresas.flatMap(e=>String(e.Provincias||'').split(','))].filter(Boolean).map(p=>({provincia:String(p).trim()}));
        const ses=sesiones.get(token(req));
        if(!ses)throw error(401,'Sesión cerrada.');
        const ambito=JSON.stringify([sesion.rol,sesion.provinciaAsignada,provincia]);
        const previo=ses.memoria;
        const anterior=previo&&previo.id===turno&&previo.ambito===ambito&&previo.hasta>ahora()?previo.filtros:null;
        const {respuesta,filtros}=await interpretar({pregunta,alcance,referencia,provinciasConocidas,anterior,ia,fechaConsulta:fechaChile(ahora())});
        if(sesiones.get(token(req))!==ses)throw error(401,'Sesión cerrada.');
        if(filtros){
          respuesta.turno=randomBytes(16).toString('hex');
          ses.memoria={id:respuesta.turno,ambito,filtros,hasta:ahora()+600000};
        }else delete ses.memoria;
        const maxFilas=respuesta.exportar?1000:100;
        if(respuesta.filas?.length>maxFilas){respuesta.totalFilas=respuesta.filas.length;respuesta.filas=respuesta.filas.slice(0,maxFilas);}
        if(respuesta.csv?.filas?.length>maxFilas)respuesta.csv.filas=respuesta.csv.filas.slice(0,maxFilas);
        return enviar(200,{respuesta,actualizadoEn});
      }
      throw error(405,'Método no permitido');
    } catch(e) {
      if(!e.apiStatus)log.error('SICOBA asistente: error de origen o consulta', { tipo:e.name, codigo:e.code, http:e.response?.status, causa:e.cause?.code, motivoGoogle:e.response?.data?.error?.errors?.[0]?.reason || e.response?.data?.error?.status, enfriamiento:e.message==='Origen temporalmente no disponible' }); // Sin datos, tokens ni contraseñas.
      if(!res.headersSent)enviar(e.apiStatus||503,{error:e.apiStatus?e.message:'No fue posible consultar la fuente. Intenta nuevamente.'});
    }
  });
}
if(require.main===module){
  const fuente=desdeEntorno();
  const origenes=(process.env.SICOBA_ASISTENTE_ORIGENES||'http://localhost:3000,http://127.0.0.1:3000').split(',').map(s=>s.trim()).filter(Boolean);
  const puerto=Number(process.env.SICOBA_ASISTENTE_PORT||3101);
  const servidor=crearServidor({fuente,origenes,cookieSegura:process.env.SICOBA_ASISTENTE_COOKIE_SECURE==='1'});
  servidor.requestTimeout=20_000;
  servidor.headersTimeout=10_000;
  servidor.listen(puerto,'127.0.0.1',()=>console.log('Asistente SICOBA escuchando en puerto '+puerto));
}
module.exports={crearServidor,gruposDesdeDatos};
