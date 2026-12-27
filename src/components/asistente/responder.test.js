import { provinciasDemo, responder, claveProvincia, resumenTramitacion } from './responder';
const datos = provinciasDemo('REGIONAL');

test.each([['002','Pendiente de envío a firma'],['004','Pendiente de envío a pago'],
 ['005','Pendiente de registro de pago'],['003','Pago registrado'],['006','Revisar registro']])('reconoce el estado de %s', (num, estado) => {
  const r = responder('¿En qué estado está la factura ' + num + '?', datos);
  expect(r.estado).toBe(estado);
  expect(r.pasos).toHaveLength(4);
});
test('continúa consultando la misma factura', () => {
  const r = responder('005', datos);
  expect(responder('¿Y qué le falta?', datos, '', r.referencia).estado).toBe('Pendiente de registro de pago');
});
test('los usuarios provinciales no ven documentos ajenos', () => {
  const local = provinciasDemo('PROVINCIAL','Quillota');
  expect(responder('005', local).texto).toContain('No encontré');
  expect(responder('Pendientes de pago en Valparaíso', local).texto).toContain('no está disponible');
  expect(provinciasDemo('OTRO')).toHaveLength(0);
});
test('clasifica pendientes de cada etapa sin confundir un pago sin registro con deuda', () => {
  expect(responder('¿Qué facturas faltan por enviar a firma?',datos).filas.map(f=>f[0])).toEqual(['Factura 002 · Agua Demo · Quillota']);
  expect(responder('¿Qué facturas faltan por enviar a pago?',datos).filas.map(f=>f[0])).toEqual(['Factura 004 · Luz Demo · Quillota']);
  expect(responder('¿Qué facturas faltan por registrar pago?',datos).filas.map(f=>f[0])).toEqual(['Factura 005 · Agua Demo · Valparaíso']);
  expect(responder('Inconsistencias',datos).filas[0][0]).toContain('006');
});
test('el resumen tiene una categoría por registro', () => {
  expect(resumenTramitacion(datos.flatMap(d=>d.facturas)).map(x=>x[1])).toEqual([1,1,1,2,1]);
  expect(responder('Resumen',datos,claveProvincia('Quillota')).filas.map(x=>x[1])).toEqual(['1','1','0','1','1']);
});
test('la búsqueda de clientes y funcionarios respeta el alcance', () => {
  expect(responder('¿Qué clientes pertenecen a Agua Demo?',datos).filas).toHaveLength(2);
  expect(responder('Funcionarios',datos,'quillota').filas).toHaveLength(4);
});
test('deshabilita consultas retiradas y escrituras', () => {
  expect(responder('Montos',datos).texto).toContain('fase posterior');
  expect(responder('¿Qué meses faltan?',datos).texto).toContain('fase posterior');
  expect(responder('Elimina factura 001',datos).texto).toContain('Solo puedo consultar');
});
