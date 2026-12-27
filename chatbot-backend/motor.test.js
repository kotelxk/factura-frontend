'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { crearConsultas } = require('./motor');
const datos = require('./demo');
const regional = { rol: 'REGIONAL' };
const motor = crearConsultas(datos, regional);
const local = crearConsultas(datos, { rol: 'PROVINCIAL', provinciaAsignada: 'Quillota' });
const mes = { periodoRecepcion: '2026-11' };

test('busca documento exacto y conserva ceros', () => {
  assert.equal(motor.buscarFacturas({documento:'001'})[0].total, 12500);
  assert.equal(motor.contarFacturas({documento:'1'}), 0);
});
test('combina filtros sin exigir tildes ni mayúsculas', () => {
  assert.equal(motor.contarFacturas({provincia:' valparaiso ', empresa:'AGUA DEMO', cliente:'008'}), 1);
});
test('distingue recepción de emisión al cambiar de año', () => {
  assert.equal(motor.contarFacturas({periodoRecepcion:'2027-01', mesEmision:'diciembre'}), 1);
  assert.equal(motor.contarFacturas({periodoRecepcion:'2026-12'}), 0);
});
test('montos CLP, pago parcial y pago vacío', () => {
  assert.deepEqual(motor.calcularMontos(mes), {cantidad:2,total:22500,pagado:5000,pendiente:17500,incompletas:0});
});
test('identifica por separado registro de cuenta y pago', () => {
  const [f] = motor.consultarFuncionarios({documento:'001'});
  assert.equal(f.registro,'demo1');
  assert.equal(f.registroPago,'demo2');
});
test('distingue clientes con igual número', () => {
  assert.equal(motor.consultarClientes({cliente:'008'}).length, 2);
  assert.equal(motor.generarResumen({}, 'cliente').length, 2);
  assert.equal(local.consultarClientes()[0].direccion,'Calle ficticia 1');
});
test('consulta cobertura y tipo de servicio', () => {
  assert.deepEqual(motor.consultarProvincias({empresa:'Luz Demo'}), ['Quillota']);
  assert.equal(motor.consultarEmpresas({servicio:'Agua'}).length, 2);
});
test('incluye combinaciones del catálogo sin facturas', () => {
  assert.deepEqual(motor.detectarRegistrosPendientes(mes).map(x=>x.estado),
    ['con registros','sin registros','sin registros']);
});
test('resumen por empresa para admin', () => {
  const admin = crearConsultas(datos, {rol:'ADMIN'});
  assert.equal(admin.generarResumen({}, 'empresa')[0].total,42500);
});
test('provincial solo accede a su propia información', () => {
  assert.equal(local.contarFacturas(),2);
  assert.equal(local.calcularMontos().total,22500);
  assert.deepEqual(local.consultarProvincias(),['Quillota']);
  assert.equal(local.consultarClientes().length,1);
  assert.equal(local.consultarFuncionarios({documento:'003'}).length,0);
  assert.equal(local.detectarRegistrosPendientes(mes).length,2);
  assert.throws(()=>local.generarResumen(),/denegado/);
  assert.throws(()=>local.buscarFacturas({provincia:'Valparaíso'}),/denegado/);
});
test('rechaza sesiones incompletas o sin rol reconocido', () => {
  for (const s of [null, {}, {rol:'OTRO'}, {rol:'PROVINCIAL'}, {rol:'PROVINCIAL',provinciaAsignada:'Todas'}])
    assert.throws(()=>crearConsultas(datos,s),/denegado/);
});
test('rechaza filtros desconocidos o ambiguos', () => {
  for (const q of [{rol:'ADMIN'},{periodoRecepcion:'2026-13'},{empresa:''},{mesEmision:'2026'}])
    assert.throws(()=>motor.contarFacturas(q));
  assert.throws(()=>motor.detectarRegistrosPendientes({}));
});
test('fechas y montos dañados no dan falsa certeza', () => {
  const f = {...datos.facturas[0], 'Fecha de recepción':'2026-02-30', 'Monto total':'error'};
  const m = crearConsultas({...datos, facturas:[f]},regional);
  assert.equal(m.calcularMontos().incompletas,1);
  assert.equal(m.detectarRegistrosPendientes(mes)[0].estado,'indeterminado');
});
test('las respuestas no modifican registros ni exponen columnas ajenas', () => {
  const m = crearConsultas({...datos, facturas:[{...datos.facturas[0], extra:'oculto'}]},regional);
  const [f] = m.buscarFacturas();
  assert.equal(f.extra,undefined);
  f.total = 0;
  assert.equal(m.calcularMontos().total,12500);
});

test('determina cuatro etapas a partir de fechas y permite detectar incoherencias', () => {
  const base = {...datos.facturas[1]};
  const firma = {'Fecha de envío de firma':'2026-11-16'};
  const envio = {'Fecha de envío de pago':'2026-11-17'};
  const pago = {'Fecha de pago':'2026-11-18'};
  const casos = [
    [base, 'Pendiente de envío a firma'],
    [{...base,...firma}, 'Pendiente de envío a pago'],
    [{...base,...firma,...envio}, 'Pendiente de registro de pago'],
    [{...base,...firma,...envio,...pago}, 'Pago registrado'],
    [{...base,...pago}, 'Revisar registro'],
    [{...base,...firma,...envio,'Fecha de pago':'2026-11-16'}, 'Revisar registro'],
    [{...base,'Fecha de envío de firma':'2026-02-30'}, 'Revisar registro']
  ];
  for (const [factura, estado] of casos) {
    const m = crearConsultas({...datos, facturas:[factura]},regional);
    assert.equal(m.consultarTramitacion()[0].estado, estado);
  }
  assert.equal(local.consultarTramitacion({documento:'003'}).length, 0);
});
