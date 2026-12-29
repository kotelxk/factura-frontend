'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {crearServidor}=require('./server');
const {desdeEntorno}=require('./fuenteSheets');

const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.json':'application/json; charset=utf-8','.woff':'font/woff','.woff2':'font/woff2'};
function crearWeb(directorio,cookieSegura){
  const raiz=path.resolve(directorio);
  if(!fs.existsSync(path.join(raiz,'index.html')))throw new Error('Falta la compilación del frontend provisional.');
  return async(req,res,ruta)=>{
    if(!['GET','HEAD'].includes(req.method))return false;
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
    if(cookieSegura)res.setHeader('Strict-Transport-Security','max-age=86400');
    if(ruta==='/healthz'){res.statusCode=200;res.end(req.method==='HEAD'?undefined:'{"ok":true}');return true;}
    let archivo;
    if(/^\/(?:manifest\.json|favicon\.ico|logo192\.png|logo512\.png|VIALIDAD\.jpg)$/.test(ruta)||
       /^\/static\/(?:js|css|media)\/[A-Za-z0-9_.-]+\.(?:js|css|png|jpg|jpeg|svg|ico|woff2?)$/.test(ruta)){
      archivo=path.resolve(raiz,'.'+ruta);
    } else if(ruta==='/'||ruta==='/index.html'||/^\/[a-z][a-z-]*$/.test(ruta)||/^\/detalle-cuenta\/[^/]+$/.test(ruta)){
      archivo=path.join(raiz,'index.html');
    } else return false;
    if(!archivo.startsWith(raiz+path.sep))return false;
    let datos;
    try{datos=await fs.promises.readFile(archivo);}catch{res.statusCode=404;res.end('{"error":"Ruta no disponible"}');return true;}
    res.setHeader('Content-Type',mime[path.extname(archivo)]||'application/octet-stream');
    res.setHeader('Cache-Control','no-store');
    res.statusCode=200;res.end(req.method==='HEAD'?undefined:datos);
    return true;
  };
}
function crearServidorProvisional({fuente,origen,directorio=path.join(__dirname,'..','build'),cookieSegura=true,log}){
  const url=new URL(origen);
  if(url.protocol!=='https:'&&(cookieSegura||!['127.0.0.1','localhost'].includes(url.hostname)))throw new Error('El entorno provisional requiere HTTPS.');
  return crearServidor({fuente,origenes:[url.origin],cookieSegura,servirWeb:crearWeb(directorio,cookieSegura),log});
}
if(require.main===module){
  const origen=process.env.SICOBA_STAGING_ORIGIN||process.env.RENDER_EXTERNAL_URL;
  const local=process.env.SICOBA_STAGING_LOCAL==='1';
  if(!origen)throw new Error('Falta el origen del entorno provisional.');
  if(!process.env.SICOBA_GOOGLE_CREDENTIALS_JSON&&!process.env.GOOGLE_APPLICATION_CREDENTIALS)throw new Error('Faltan credenciales de Google.');
  if(!process.env.SICOBA_GOOGLE_CREDENTIALS_JSON)fs.accessSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,fs.constants.R_OK);
  const puerto=Number(process.env.PORT||10000);
  const server=crearServidorProvisional({fuente:desdeEntorno(),origen,cookieSegura:!local});
  server.requestTimeout=20000;server.headersTimeout=10000;
  server.listen(puerto,local?'127.0.0.1':'0.0.0.0',()=>console.log('SICOBA provisional listo en puerto '+puerto));
}
module.exports={crearServidorProvisional};
