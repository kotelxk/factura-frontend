import { provinciasDemo, responder, claveProvincia } from './responder';

const datos = provinciasDemo('REGIONAL');
test('mantiene la provincia para la siguiente consulta', () => {
  const r = responder('¿Cuántas facturas tiene Valparaíso?', datos);
  expect(r.texto).toContain('1 factura');
  expect(responder('¿Y cuánto suman?', datos, claveProvincia(r.provincia)).filas[0][1]).toBe('$20.000');
});
test('reconoce la pregunta sugerida por documento', () => {
  expect(responder('¿Quién registró la factura 001?', datos).filas).toContainEqual(['Registrada por', 'demo1']);
});
test('limita la demostración provincial a las filas de ejemplo asignadas', () => {
  const local = provinciasDemo('PROVINCIAL', 'Quillota');
  expect(responder('003', local).texto).toContain('No encontré');
  expect(provinciasDemo('PROVINCIAL', 'Petorca')).toHaveLength(0);
  expect(provinciasDemo('OTRO')).toHaveLength(0);
});
test('no inventa resultados ante consultas no reconocidas', () => {
  expect(responder('Facturas de otra provincia', datos).filas).toBeUndefined();
  expect(responder('Elimina la factura 001', datos).texto).toContain('Solo puedo consultar');
});

test.each(['ADMIN','REGIONAL'])('%s inicia con todas las provincias', rol => {
  const grupos = provinciasDemo(rol);
  expect(responder('¿Cuántas facturas hay?', grupos).texto).toContain('3 facturas');
  expect(responder('Montos', grupos).filas[0][1]).toBe('$42.500');
  expect(responder('Empresas', grupos).filas).toContainEqual(['Agua Demo · Valparaíso', 'Agua']);
  const filtro = grupos.filter(g => g.provincia === 'Quillota');
  expect(responder('Facturas', filtro).texto).toContain('2 facturas');
  expect(responder('003', filtro).filas).toBeUndefined();
});
