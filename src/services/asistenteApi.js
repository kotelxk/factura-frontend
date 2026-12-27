const base = (process.env.REACT_APP_ASISTENTE_API || '').replace(/\/+$/, '');
export const ASISTENTE_REAL = Boolean(base);
let token = '';
async function solicitar(ruta, opciones = {}) {
  if (!ASISTENTE_REAL) throw new Error('El asistente real no está configurado.');
  const destino = new URL(base, window.location.origin);
  if (destino.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(destino.hostname)) throw new Error('El asistente requiere HTTPS.');
  const r = await fetch(base + '/api/asistente/' + ruta, {
    method: opciones.method || 'GET',
    headers: { ...(opciones.body ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:'Bearer '+token} : {}) },
    ...(opciones.body ? {body:JSON.stringify(opciones.body)} : {}),
    cache:'no-store'
  });
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401) token='';
    throw new Error(data.error || 'No se pudo consultar SICOBA.');
  }
  return data;
}
export async function iniciarSesionAsistente(usuario,contrasena) {
  const r=await solicitar('login',{method:'POST',body:{usuario,contrasena}});
  token=r.token;
  return r.session;
}
export const tieneSesionAsistente = () => Boolean(token);
export function cerrarSesionAsistente() {
  if(token) solicitar('logout',{method:'POST'}).catch(()=>{});
  token='';
}
export const consultarContextoAsistente = () => solicitar('contexto');
export const consultarAsistente = (pregunta,provincia,referencia) => solicitar('consulta',{method:'POST',body:{pregunta,provincia,referencia:referencia||''}});
