const base = (process.env.REACT_APP_ASISTENTE_API || '').replace(/\/+$/, '');
export const ASISTENTE_REAL = process.env.REACT_APP_SICOBA_STAGING === '1' || Boolean(base);
async function solicitar(ruta, opciones = {}) {
  if (!ASISTENTE_REAL) throw new Error('El asistente real no está configurado.');
  const destino = new URL(base || '/', window.location.origin);
  if (destino.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(destino.hostname)) throw new Error('El asistente requiere HTTPS.');
  let r;
  try { r = await fetch(base + '/api/asistente/' + ruta, {
    method: opciones.method || 'GET',
    headers: { ...(opciones.body ? {'Content-Type':'application/json'} : {}) },
    ...(opciones.body ? {body:JSON.stringify(opciones.body)} : {}),
    credentials:'include', cache:'no-store', signal:AbortSignal.timeout(20000)
  }); } catch { throw Object.assign(new Error('No se pudo conectar al asistente.'),{status:503}); }
  let data;
  try { data = await r.json(); } catch { throw Object.assign(new Error('Respuesta del asistente no disponible.'),{status:r.ok?503:r.status}); }
  if (!r.ok) {
    throw Object.assign(new Error(data.error || 'No se pudo consultar SICOBA.'),{status:r.status});
  }
  return data;
}
export async function iniciarSesionAsistente(usuario,contrasena) {
  const r=await solicitar('login',{method:'POST',body:{usuario,contrasena}});
  return r.session;
}
export function cerrarSesionAsistente() {
  if(ASISTENTE_REAL) return solicitar('logout',{method:'POST'}).catch(()=>{});
  return Promise.resolve();
}
export const consultarContextoAsistente = () => solicitar('contexto');
export const consultarAsistente = (pregunta,provincia,referencia,usuarioEsperado,turno) => solicitar('consulta',{method:'POST',body:{pregunta,provincia,referencia:referencia||'',usuarioEsperado,turno}});

export const consultarFichaAsistente = (documento,empresa,cliente,provincia) => solicitar('factura',{method:'POST',body:{documento,empresa,cliente,provincia}});
