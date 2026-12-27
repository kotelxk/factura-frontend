import datos from './demo.json';

const normalizar = valor => String(valor || '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
export const estados = ['Pendiente de envío a firma', 'Pendiente de envío a pago',
  'Pendiente de registro de pago', 'Pago registrado', 'Revisar registro'];

export function provinciasDemo(rol, asignada) {
  if (rol === 'ADMIN' || rol === 'REGIONAL') return datos;
  if (rol === 'PROVINCIAL') return datos.filter(d => normalizar(d.provincia) === normalizar(asignada));
  return [];
}

const referencia = f => [f.documento, f.empresa, f.cliente, f.provincia].join(' | ');
const responsable = usuario => usuario || 'Sin usuario registrado';
const nombreFactura = (f, todas) => 'Factura ' + f.documento + ' · ' + f.empresa + (todas ? ' · ' + f.provincia : '');

function detalle(f) {
  return {
    texto: nombreFactura(f, true),
    estado: f.estado,
    referencia: referencia(f),
    filas: [['Cliente', f.cliente], ['Recepción', f.fechaRecepcion || 'Sin dato']],
    pasos: [
      ['Cuenta registrada', true, responsable(f.registro), null],
      ['Envío a firma', !!f.fechaEnvioFirma, responsable(f.firma), f.fechaEnvioFirma],
      ['Envío a pago', !!f.fechaEnvioPago, responsable(f.envioPago), f.fechaEnvioPago],
      ['Registro de pago', !!f.fechaPago, responsable(f.registroPago), f.fechaPago]
    ],
    alertas: f.alertas
  };
}

export function resumenTramitacion(facturas) {
  return estados.map(estado => [estado, facturas.filter(f => f.estado === estado).length]);
}

// Prototipo local: únicamente datos ficticios, consultas programadas y lectura.
export function responder(pregunta, disponibles, anterior, referenciaAnterior) {
  const texto = normalizar(pregunta).replace(/^¿/, '').replace(/[?.!]+$/, '').replace(/^y /, '');
  const ayuda = { texto: 'Puedo consultar estados, trámites pendientes, funcionarios, empresas y clientes de prueba. Prueba una sugerencia.' };
  if (/^(?:por favor )?(?:borra\w*|elimina\w*|actualiza\w*|modifica\w*|crea\w*|registra|agrega\w*)\b/.test(texto))
    return { texto: 'Solo puedo consultar datos. No se realizó ningún cambio.' };
  if (!disponibles.length) return { texto: 'No hay datos de prueba para tu provincia.' };
  if (/\b(?:montos|cuanto dinero|cuanto se ha facturado|monto total|saldo|meses faltan|meses sin registros)\b/.test(texto))
    return { texto: 'Esa consulta está reservada para una fase posterior del asistente.' };
  const indicada = datos.find(g => texto === normalizar(g.provincia) ||
    texto.endsWith(' ' + normalizar(g.provincia)));
  if (indicada && !disponibles.some(g => g.provincia === indicada.provincia))
    return { texto: 'Esa provincia no está disponible en tu selección actual.' };
  const clave = indicada ? normalizar(indicada.provincia) : anterior;
  const grupos = clave ? disponibles.filter(g => normalizar(g.provincia) === clave) : disponibles;
  if (!grupos.length) return ayuda;
  const consulta = indicada ? texto.slice(0, -indicada.provincia.length).trim()
    .replace(/ (en|de|para|tiene|hay en)$/, '') : texto;
  const todas = grupos.length > 1;
  const lugar = todas ? 'Todas las provincias de prueba' : grupos[0].provincia;
  const facturas = grupos.flatMap(g => g.facturas);
  const resultado = (titulo, filas) => ({
    provincia: indicada?.provincia, texto: titulo + ' · ' + lugar, filas
  });
  const num = consulta.match(/\b(?:factura|cuenta|documento)\s*(?:n[°º]?|#)?\s*(\d+)\b/) ||
    consulta.match(/^(\d+)$/);
  const seguimiento = /^(que (le )?falta|en que estado (esta|va)|quien (la )?(registro|envio a firma|envio a pago|registro el pago)|tiene (un )?pago registrado|cual es (su|el) (estado|siguiente paso))$/.test(consulta);
  if (num || seguimiento) {
    const candidatos = num ? facturas.filter(f => f.documento === num[1]) :
      facturas.filter(f => referencia(f) === referenciaAnterior);
    if (!candidatos.length) return { texto: num ? 'No encontré ese documento en los datos de prueba disponibles.' : 'Indica primero el número de una factura.' };
    if (candidatos.length > 1) return resultado('Hay varios registros con ese número. Revisa la empresa y el cliente.', candidatos.map(f =>
      [nombreFactura(f, todas), 'Cliente ' + f.cliente + ' · ' + f.estado]));
    return { ...detalle(candidatos[0]), provincia: indicada?.provincia };
  }
  if (/^(?:resumen(?: de (?:facturas|gestion))?|estado de (?:las )?facturas|como va (?:la )?gestion|como va mi provincia)$/.test(consulta))
    return resultado('Resumen de tramitación · ' + facturas.length + ' facturas',
      resumenTramitacion(facturas).map(([k,v]) => [k, String(v)]));
  if (/^(?:inconsistencias|(?:hay|que) (?:posibles )?(?:inconsistencias|errores)(?: en (?:los )?registros)?|registros por revisar)$/.test(consulta)) {
    const revisar = facturas.filter(f => f.alertas.length);
    return resultado(revisar.length ? revisar.length + ' registros por revisar' : 'No se detectaron incoherencias de fechas',
      revisar.map(f => [nombreFactura(f, todas), f.alertas.join('; ')]));
  }
  if (/^(?:que (?:facturas|cuentas|clientes|meses) faltan(?: por registrar)?|(?:que )?clientes no tienen facturas.*)$/.test(consulta))
    return { texto: 'La detección de registros mensuales faltantes está reservada para una fase posterior. Puedo consultar etapas pendientes de facturas ya ingresadas.' };
  const pendiente = /\b(pendientes?|faltan?|por (?:enviar|registrar)|sin (?:envio|pago|registrar pago))\b/.test(consulta);
  if (pendiente) {
    const estado = /firma/.test(consulta) ? estados[0] :
      /envi(?:ar|o) (?:a |de )?pago/.test(consulta) ? estados[1] :
      /(?:registr(?:ar|o) (?:el |de )?pago|sin pago registrado|pago)/.test(consulta) ? estados[2] : null;
    const filas = facturas.filter(f => estado ? f.estado === estado : estados.slice(0, 3).includes(f.estado));
    return resultado((estado || 'Trámites pendientes') + ' · ' + filas.length + ' facturas',
      filas.map(f => [nombreFactura(f, todas), f.estado]));
  }
  if (/^(?:cuantas (?:facturas|cuentas)(?: hay| hay registradas)?|facturas|cuentas)$/.test(consulta))
    return resultado(facturas.length + ' facturas registradas',
      facturas.map(f => [nombreFactura(f, todas), f.estado]));
  const empresas = grupos.flatMap(g => g.empresas);
  if (/^(empresas|que empresas hay|ver empresas)$/.test(consulta))
    return resultado('Empresas', empresas.map(e => [e.empresa + (todas ? ' · ' + e.provincia : ''), e.servicio]));
  const clientes = consulta.match(/^(?:que |ver )?clientes(?: hay)?(?: (?:de|pertenecen a|tiene) (?:la empresa )?(.+))?$/);
  if (clientes) {
    const lista = grupos.flatMap(g => g.clientes).filter(c => !clientes[1] || normalizar(c.empresa) === clientes[1]);
    if (!lista.length) return { texto: 'No encontré clientes de esa empresa en la selección.' };
    return resultado('Clientes', lista.map(c => [c.empresa + ' · ' + c.cliente + (todas ? ' · ' + c.provincia : ''), c.direccion]));
  }
  if (/^(quien las registro|quien (registro|ingreso) (las )?(facturas|cuentas|datos)|funcionarios|(?:que funcionarios|quienes) (?:han ingresado|ingresaron|registraron) (facturas|cuentas|datos))$/.test(consulta))
    return resultado('Registro de cuentas', facturas.map(f => [nombreFactura(f, todas), responsable(f.registro)]));
  return ayuda;
}
export const claveProvincia = normalizar;
