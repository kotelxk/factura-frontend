const base = (process.env.REACT_APP_ASISTENTE_API || '').replace(/\/+$/, '');
export const ASISTENTE_REAL = Boolean(base);
let token = '';
async function solicitar(ruta, opciones = {}) {
  if (!ASISTENTE_REAL) throw new Error('El asistente real no está configurado.');
  const destino = new URL(base, window.location.origin);
  if (destino.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(destino.hostname)) throw new Error('El asistente requiere HTTPS.');
  let r;
  try { r = await fetch(base + '/api/asistente/' + ruta, {
    method: opciones.method || 'GET',
    headers: { ...(opciones.body ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:'Bearer '+token} : {}) },
    ...(opciones.body ? {body:JSON.stringify(opciones.body)} : {}),
    cache:'no-store', signal:AbortSignal.timeout(20000)
  }); } catch { throw Object.assign(new Error('No se pudo conectar al asistente.'),{status:503}); }
  let data;
  try { data = await r.json(); } catch { throw Object.assign(new Error('Respuesta del asistente no disponible.'),{status:r.ok?503:r.status}); }
  if (!r.ok) {
    if (r.status === 401) token='';
    throw Object.assign(new Error(data.error || 'No se pudo consultar SICOBA.'),{status:r.status});
  }
  return data;
}
export async function iniciarSesionAsistente(usuario,contrasena) {
  token='';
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
