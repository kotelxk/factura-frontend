'use strict';
const fs = require('node:fs');
const READONLY = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const cabeceras = {
  facturas: ['Número de documento','Provincia','Nombre de empresa','Número de cliente','Fecha de recepción','Mes de emisión','Fecha de envío de firma','Fecha de envío de pago','Fecha de pago','Usuario registro cuenta','Usuario de envío de firma','Usuario de envío de pago','Usuario registro pago','Monto total','Monto pagado'],
  empresas: ['Empresa','Provincias','Tipo de servicio'],
  clientes: ['Empresa','Provincia','Cliente asociado','Direccion'],
  usuarios: ['Usuario','Contraseña','Rol','Provincia asignada']
};
const clave = x => String(x ?? '').normalize('NFD').replace(/\p{M}/gu,'').replace(/^\uFEFF/,'').trim().toLowerCase().replace(/\s+/g,' ');
const fechas = new Set(['Fecha de recepción','Fecha de envío de firma','Fecha de envío de pago','Fecha de pago']);
function normalizarFecha(valor) {
  const s = String(valor ?? '').trim();
  // Las fechas de la aplicación suelen estar guardadas como texto ISO. También acepta DD/MM/AAAA de Chile.
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return m ? m[3] + '-' + m[2].padStart(2,'0') + '-' + m[1].padStart(2,'0') : s;
}

function filasDesdeValores(tabla, values) {
  const requeridas = cabeceras[tabla];
  if (!requeridas || !Array.isArray(values) || !Array.isArray(values[0])) throw new Error('Tabla sin encabezados: ' + tabla);
  const indices = new Map();
  values[0].forEach((h,i) => {
    const k = clave(h);
    if (!k) return;
    if (indices.has(k)) throw new Error('Encabezado duplicado: ' + tabla);
    indices.set(k,i);
  });
  const columnas = requeridas.map(h => {
    if (!indices.has(clave(h))) throw new Error('Falta columna en ' + tabla + ': ' + h);
    return [h,indices.get(clave(h))];
  });
  const opcionales = {usuarios:['ID'],facturas:['Ubicación','Boleta PDF nombre','Boleta PDF ID','Monto registrado'],empresas:['Rut empresa']};
  for (const h of opcionales[tabla]||[]) if(indices.has(clave(h))) columnas.push([h,indices.get(clave(h))]);
  return values.slice(1).filter(f => Array.isArray(f) && f.some(v => String(v ?? '').trim()))
    .map(f => Object.fromEntries(columnas.map(([h,i]) => [h, fechas.has(h) ? normalizarFecha(f[i]) : String(f[i] ?? '').trim()])));
}

function validarConfig(config) {
  if (!config || typeof config !== 'object') throw new Error('Configura los libros y rangos de SICOBA');
  return Object.fromEntries(Object.keys(cabeceras).map(k => {
    const entradas = Array.isArray(config[k]) ? config[k] : [config[k]];
    if (!entradas.length || entradas.some(x => !x || !/^[A-Za-z0-9_-]+$/.test(x.spreadsheetId || '') ||
      !x.range || typeof x.range !== 'string' || !x.range.includes('!')))
      throw new Error('Configura el identificador y rango explícito de ' + k);
    if (new Set(entradas.map(x=>JSON.stringify([x.spreadsheetId,x.range]))).size !== entradas.length)
      throw new Error('Rango repetido en ' + k);
    return [k,entradas.map(({spreadsheetId,range})=>({spreadsheetId,range}))];
  }));
}

function crearFuenteSheets({ config, solicitar, ahora = Date.now, ttl = 60_000, ttlUsuarios = 15_000 }) {
  const tablas = validarConfig(config);
  const cache = new Map();
  async function leer(tabla) {
    if (!tablas[tabla]) throw new Error('Tabla desconocida');
    let entrada = cache.get(tabla);
    if (entrada?.dato && ahora() < entrada.expira) return entrada.dato;
    if (entrada?.promesa) return entrada.promesa;
    if (entrada?.reintentar > ahora()) throw new Error('Origen temporalmente no disponible');
    entrada = {};
    cache.set(tabla,entrada);
    entrada.promesa = (async () => {
      try {
        const partes = await Promise.all(tablas[tabla].map(async ({spreadsheetId,range}) => {
          const url = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(spreadsheetId) +
            '/values/' + encodeURIComponent(range) + '?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE';
          const respuesta = await solicitar(url);
          return filasDesdeValores(tabla,respuesta.values);
        }));
        entrada.dato = { filas: partes.flat(), actualizadoEn: new Date(ahora()).toISOString() };
        entrada.expira = ahora() + (tabla === 'usuarios' ? ttlUsuarios : ttl);
        return entrada.dato;
      } catch (err) {
        entrada.reintentar = ahora() + 10_000;
        throw err;
      } finally { entrada.promesa = null; }
    })();
    return entrada.promesa;
  }
  async function datos() {
    const claves = ['facturas','empresas','clientes'];
    const tablas = await Promise.all(claves.map(leer));
    return {
      datos: Object.fromEntries(claves.map((k,i)=>[k,tablas[i].filas])),
      actualizadoEn: tablas.map(t=>t.actualizadoEn).sort()[0]
    };
  }
  return { usuarios: async()=> (await leer('usuarios')).filas, datos };
}

function desdeEntorno(env = process.env) {
  if (!env.SICOBA_SHEETS_CONFIG_JSON && !env.SICOBA_SHEETS_CONFIG) throw new Error('Falta la configuración de rangos de SICOBA.');
  let config,credentials;
  try {config=JSON.parse(env.SICOBA_SHEETS_CONFIG_JSON||fs.readFileSync(env.SICOBA_SHEETS_CONFIG,'utf8'));}
  catch {throw new Error('Configuración de rangos inválida.');}
  if(env.SICOBA_GOOGLE_CREDENTIALS_JSON){
    try {credentials=JSON.parse(env.SICOBA_GOOGLE_CREDENTIALS_JSON);}
    catch {throw new Error('Credenciales de Google inválidas.');}
    if(credentials?.type!=='service_account'||typeof credentials.private_key!=='string'||typeof credentials.client_email!=='string')
      throw new Error('Se requiere una cuenta de servicio de Google.');
  }
  const { GoogleAuth } = require('google-auth-library');
  const auth = new GoogleAuth({ scopes:[READONLY],...(credentials?{credentials}:{}) });
  return crearFuenteSheets({ config, solicitar: async url => {
    const client = await auth.getClient();
    const r = await client.request({ url, method:'GET', timeout:12_000, retry:true, retryConfig:{retry:1,noResponseRetries:1,retryDelay:400} });
    return r.data;
  } });
}
module.exports = { crearFuenteSheets, filasDesdeValores, desdeEntorno, READONLY };
