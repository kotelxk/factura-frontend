import datos from './demo.json';
const {responderDatos, resumenTramitacion, estados, claveProvincia} = require('./consultas.cjs');
export function provinciasDemo(rol, asignada) {
  if (rol === 'ADMIN' || rol === 'REGIONAL') return datos;
  if (rol === 'PROVINCIAL') return datos.filter(d => claveProvincia(d.provincia) === claveProvincia(asignada));
  return [];
}

export const responder = (pregunta, disponibles, anterior, referenciaAnterior) =>
  responderDatos(pregunta, disponibles, anterior, referenciaAnterior, datos);
export { resumenTramitacion, estados, claveProvincia };
