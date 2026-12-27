import { provinciasDemo, responder, claveProvincia } from './responder';

const datos = provinciasDemo('REGIONAL');
test('mantiene la provincia para la siguiente consulta', () => {
  const r = responder('¿Cuántas facturas tiene Valparaíso?', datos);
  expect(r.texto).toContain('2 facturas');
  expect(responder('¿Y cuánto suman?', datos, claveProvincia(r.provincia)).filas[0][1]).toBe('$34.000');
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
  expect(responder('¿Cuántas facturas hay?', grupos).texto).toContain('5 facturas');
  expect(responder('Montos', grupos).filas[0][1]).toBe('$74.500');
  expect(responder('Empresas', grupos).filas).toContainEqual(['Agua Demo · Valparaíso', 'Agua']);
  const filtro = grupos.filter(g => g.provincia === 'Quillota');
  expect(responder('Facturas', filtro).texto).toContain('3 facturas');
  expect(responder('003', filtro).filas).toBeUndefined();
});

test('separa los meses vacíos de las empresas sin registros', () => {
  expect(responder('¿Qué provincias tienen meses sin registrar?', datos).filas)
    .toEqual([['Quillota', 'septiembre'], ['Valparaíso', 'noviembre']]);
  expect(responder('¿Qué empresas no tienen registros en noviembre?', datos).filas)
    .toEqual([['Luz Demo · Quillota', 'sin registros'], ['Agua Demo · Valparaíso', 'sin registros']]);
});
test('calcula saldos parciales y excluye pagos completos', () => {
  const r = responder('¿Cuáles son las facturas pendientes de pago?', datos);
  expect(r.texto).toContain('$35.500');
  expect(r.filas).toHaveLength(3);
  expect(r.filas[0][1]).toBe('$7.500');
  expect(responder('¿Cuánto se ha facturado este año?', datos).filas[0][1]).toBe('$74.500');
});
test('filtra clientes y responsables por el alcance seleccionado', () => {
  expect(responder('¿Qué clientes pertenecen a Agua Demo?', datos).filas).toHaveLength(2);
  expect(responder('¿Qué funcionarios han ingresado facturas?', datos, 'quillota').filas).toHaveLength(3);
  expect(responder('003', datos, 'quillota').filas).toBeUndefined();
  expect(responder('Clientes de otra empresa', datos).filas).toBeUndefined();
});
