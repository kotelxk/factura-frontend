'use strict';

const texto = x => String(x ?? '').trim();
const clave = x => texto(x).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');
const iguales = (a, b) => clave(a) === clave(b);
const meses = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');

function pesos(valor, vacio = null) {
  let s = texto(valor).replace(/^\$ */, '');
  // Los importes en CLP pueden venir formateados por Sheets con dos decimales cero.
  if(/^(?:\d+|\d{1,3}(?:,\d{3})+)\.00$/.test(s))s=s.slice(0,-3).replaceAll(',','');
  else if(/^(?:\d+|\d{1,3}(?:\.\d{3})+),00$/.test(s))s=s.slice(0,-3);
  if (!s) return vacio;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(s)) return null;
  const n = Number(s.replace(/\./g, ''));
  return Number.isSafeInteger(n) ? n : null;
}

function recepcion(valor) {
  const s = texto(valor).replace(/^'/, '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s);
  return Number.isFinite(+d) && d.toISOString().startsWith(s) ? s : null;
}

const ETAPAS = [
  ['fechaEnvioFirma', 'Fecha de envío de firma'],
  ['fechaEnvioPago', 'Fecha de envío de pago'],
  ['fechaPago', 'Fecha de pago']
];
const estados = ['Pendiente de envío a firma', 'Pendiente de envío a pago', 'Pendiente de registro de pago', 'Pago registrado'];

function analizarTramitacion(f) {
  const fechas = Object.fromEntries(ETAPAS.map(([key, col]) => [key, recepcion(f[col])]));
  const alertas = [];
  let anterior = recepcion(f['Fecha de recepción']);
  let faltaAnterior = false;
  for (const [key, col] of ETAPAS) {
    const raw = texto(f[col]);
    if (raw && !/^null$/i.test(raw) && !fechas[key]) alertas.push(col + ' inválida');
    if (!fechas[key]) { faltaAnterior = true; continue; }
    if (faltaAnterior) alertas.push(col + ' registrada sin las etapas previas completas');
    if (anterior && fechas[key] < anterior) alertas.push(col + ' anterior a la fecha de la etapa previa');
    anterior = fechas[key];
  }
  const primerPendiente = ETAPAS.findIndex(([key]) => !fechas[key]);
  return { ...fechas, estado: alertas.length ? 'Revisar registro' : estados[primerPendiente === -1 ? 3 : primerPendiente], alertas };
}

function factura(f) {
  return {
    documento: texto(f['Número de documento']),
    provincia: texto(f.Provincia),
    empresa: texto(f['Nombre de empresa']),
    cliente: texto(f['Número de cliente']),
    fechaRecepcion: recepcion(f['Fecha de recepción']),
    mesEmision: texto(f['Mes de emisión']),
    total: pesos(f['Monto total']),
    registrado: pesos(f['Monto registrado']),
    pagoVacio: !texto(f['Monto pagado']),
    pagado: pesos(f['Monto pagado'], 0),
    registro: texto(f['Usuario registro cuenta']),
    firma: texto(f['Usuario de envío de firma']),
    envioPago: texto(f['Usuario de envío de pago']),
    registroPago: texto(f['Usuario registro pago']),
    pdfNombre: texto(f['Boleta PDF nombre']),
    tienePdf: Boolean(texto(f['Boleta PDF ID']) && !/^null$/i.test(texto(f['Boleta PDF ID']))),
    ...analizarTramitacion(f)
  };
}

function sumar(filas) {
  let total = 0, pagado = 0, pendiente = 0, incompletas = 0;
  for (const f of filas) {
    if (f.total === null || f.pagado === null) {
      incompletas++;
      continue;
    }
    total += f.total;
    pagado += f.pagado;
    pendiente += Math.max(0, f.total - f.pagado);
  }
  if (![total, pagado, pendiente].every(Number.isSafeInteger)) throw new RangeError('Suma fuera de rango');
  return { cantidad: filas.length, total, pagado, pendiente, incompletas };
}

function unicos(filas, campos) {
  const mapa = new Map();
  for (const fila of filas) {
    const id = JSON.stringify(campos.map(k => clave(fila[k])));
    if (!mapa.has(id)) mapa.set(id, fila);
  }
  return [...mapa.values()];
}

const camposFactura = ['provincia', 'empresa', 'cliente', 'documento', 'periodoRecepcion', 'mesEmision'];
const camposEmpresa = ['provincia', 'empresa', 'servicio'];

// La sesión debe proceder del servidor autenticado, nunca del modelo ni de React.
function crearConsultas({ facturas, empresas, clientes }, sesion) {
  const provincial = sesion?.rol === 'PROVINCIAL';
  const propia = texto(sesion?.provinciaAsignada);
  if (provincial ? (!propia || iguales(propia, 'Todas')) : !['ADMIN', 'REGIONAL'].includes(sesion?.rol)) {
    throw new Error('Acceso denegado');
  }
  const visible = f => !provincial || iguales(f.provincia, propia);
  const cuentas = facturas.map(factura).filter(visible).filter(f => f.documento);
  const duplicados = new Map();
  const idCompuesto = f => JSON.stringify(['documento','empresa','cliente','provincia'].map(k=>clave(f[k])));
  for(const f of cuentas) duplicados.set(idCompuesto(f),(duplicados.get(idCompuesto(f))||0)+1);
  const camposUsuarios = [['fechaEnvioFirma','firma','Envío a firma'],['fechaEnvioPago','envioPago','Envío a pago'],['fechaPago','registroPago','Registro de pago']];
  for(const f of cuentas) {
    if(duplicados.get(idCompuesto(f))>1) f.alertas.push('Posible duplicado: documento, empresa, cliente y provincia coinciden');
    if(!f.fechaRecepcion)f.alertas.push('Fecha de recepción ausente o inválida');
    if(!f.registro||/^null$/i.test(f.registro)) f.alertas.push('Responsable del ingreso sin registrar');
    for(const [fecha,usuario,etapa] of camposUsuarios) if(f[fecha]&&(!f[usuario]||/^null$/i.test(f[usuario])))
      f.alertas.push(etapa+': fecha registrada sin responsable');
  }
  const cobertura = empresas.flatMap(e => texto(e.Provincias).split(',').map(p => ({
    empresa: texto(e.Empresa), provincia: texto(p), servicio: texto(e['Tipo de servicio'])
  }))).filter(e => e.empresa && e.provincia && visible(e));
  const catalogo = clientes.map(c => ({
    empresa: texto(c.Empresa), provincia: texto(c.Provincia),
    cliente: texto(c['Cliente asociado']), direccion: texto(c.Direccion ?? c['Dirección'])
  })).filter(c => c.cliente && visible(c));

  function seleccionar(filas, filtros, permitidos) {
    if (!filtros || typeof filtros !== 'object' || Array.isArray(filtros)) throw new Error('Filtros inválidos');
    const pares = Object.entries(filtros);
    for (const [k, v] of pares) {
      if (!permitidos.includes(k) || typeof v !== 'string' || !texto(v)) throw new Error('Filtro inválido: ' + k);
      if (k === 'periodoRecepcion' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new Error('Use AAAA-MM');
      if (k === 'mesEmision' && !meses.includes(clave(v))) throw new Error('Mes inválido');
      if (k === 'provincia' && provincial && !iguales(v, propia)) throw new Error('Acceso denegado');
    }
    return filas.filter(f => pares.every(([k,v]) => k === 'periodoRecepcion'
      ? f.fechaRecepcion?.slice(0, 7) === v : iguales(f[k], v)));
  }

  const filtrar = (q = {}) => seleccionar(cuentas, q, camposFactura);
  const consultarEmpresas = (q = {}) => unicos(seleccionar(cobertura, q, camposEmpresa), camposEmpresa);
  const consultarClientes = (q = {}) => unicos(seleccionar(catalogo, q, ['empresa','cliente','provincia']),
    ['empresa','cliente','provincia','direccion']);

  function detectarRegistrosPendientes(q) {
    if (!q?.periodoRecepcion) throw new Error('Indique el período de recepción');
    seleccionar([], q, ['provincia', 'empresa', 'periodoRecepcion']);
    const { periodoRecepcion, ...filtros } = q;
    const filas = filtrar(q);
    // Una fecha desconocida impide asegurar que no hubo recepciones.
    const sinFecha = filtrar(filtros).filter(f => !f.fechaRecepcion);
    const coincide = e => f => iguales(e.empresa, f.empresa) && iguales(e.provincia, f.provincia);
    return unicos(consultarEmpresas(filtros), ['empresa','provincia']).map(e => {
      const cantidad = filas.filter(coincide(e)).length;
      const estado = cantidad ? 'con registros' : sinFecha.some(coincide(e)) ? 'indeterminado' : 'sin registros';
      return { empresa: e.empresa, provincia: e.provincia, periodoRecepcion, cantidad, estado };
    });
  }

  function generarResumen(q = {}, agruparPor = 'provincia') {
    if (provincial) throw new Error('Acceso denegado');
    if (!['provincia','empresa','cliente'].includes(agruparPor)) throw new Error('Agrupación inválida');
    const grupos = new Map();
    for (const f of filtrar(q)) {
      const grupo = agruparPor === 'cliente'
        ? { cliente: f.cliente, empresa: f.empresa, provincia: f.provincia }
        : { [agruparPor]: f[agruparPor] };
      const id = JSON.stringify(Object.values(grupo).map(clave));
      if (!grupos.has(id)) grupos.set(id, { grupo, filas: [] });
      grupos.get(id).filas.push(f);
    }
    return [...grupos.values()].map(({grupo, filas}) => ({ ...grupo, ...sumar(filas) }));
  }

  return {
    buscarFacturas: q => filtrar(q).map(f => ({ ...f, alertas: [...f.alertas] })),
    contarFacturas: q => filtrar(q).length,
    consultarTramitacion: (q = {}) => filtrar(q).map(({documento, provincia, empresa, cliente, fechaRecepcion, fechaEnvioFirma, fechaEnvioPago, fechaPago, estado, registro, firma, envioPago, registroPago, alertas}) =>
      ({documento, provincia, empresa, cliente, fechaRecepcion, fechaEnvioFirma, fechaEnvioPago, fechaPago, estado, registro, firma, envioPago, registroPago, alertas: [...alertas]})),
    calcularMontos: q => sumar(filtrar(q)),
    consultarFuncionarios: q => filtrar(q).map(({documento, provincia, registro, firma, envioPago, registroPago}) =>
      ({ documento, provincia, registro, firma, envioPago, registroPago })),
    consultarEmpresas: q => consultarEmpresas(q).map(e => ({ ...e })),
    consultarClientes: q => consultarClientes(q).map(c => ({ ...c })),
    consultarProvincias: q => unicos(consultarEmpresas(q), ['provincia']).map(e => e.provincia),
    detectarRegistrosPendientes,
    generarResumen
  };
}

module.exports = { crearConsultas };
