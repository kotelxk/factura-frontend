import { provinciasDemo, responder } from './responder';
import { diasEntre, antiguedad, pendientesOrdenados, tiemposTramitacion } from './operaciones.cjs';
import { generarCsv, enlaceAccion } from './acciones';
const grupos = provinciasDemo('REGIONAL');
test('calcula días calendario y no acepta fechas imposibles o invertidas',()=>{
  expect(diasEntre('2026-12-24','2026-12-27')).toBe(3);
  expect(diasEntre('2026-02-30','2026-03-04')).toBeNull();
  expect(diasEntre('2026-12-27','2026-12-24')).toBeNull();
  expect(diasEntre('2026-12-27','2026-12-27')).toBe(0);
});
test('la antigüedad parte de la última etapa registrada y no del mes de emisión',()=>{
  const facturas=[
    {documento:'1',estado:'Pendiente de envío a firma',fechaRecepcion:'2026-12-01'},
    {documento:'2',estado:'Pendiente de registro de pago',fechaRecepcion:'2026-11-01',fechaEnvioPago:'2026-12-20'},
    {documento:'3',estado:'Pendiente de envío a pago'},
    {documento:'4',estado:'Revisar registro',fechaRecepcion:'2026-11-01'}
  ];
  expect(antiguedad(facturas[1],'2026-12-27').dias).toBe(7);
  const r=pendientesOrdenados(facturas,'2026-12-27',{dias:7});
  expect(r.resultados.map(x=>x.factura.documento)).toEqual(['1','2']);
  expect(r.sinFecha).toBe(1);
  expect(pendientesOrdenados(facturas,'2026-12-27',{dias:7,estricto:true}).resultados).toHaveLength(1);
});
test('los tiempos excluyen cronologías incoherentes y reportan tamaño de muestra',()=>{
  const r=tiemposTramitacion([
    {estado:'Pago registrado',fechaRecepcion:'2026-12-01',fechaEnvioFirma:'2026-12-03',fechaEnvioPago:'2026-12-05',fechaPago:'2026-12-06'},
    {estado:'Pago registrado',fechaRecepcion:'2026-12-01',fechaEnvioFirma:'2026-12-05',fechaEnvioPago:'2026-12-05',fechaPago:'2026-12-09'},
    {estado:'Revisar registro',fechaRecepcion:'2026-12-01',fechaEnvioFirma:'2026-12-20'},
  ]);
  expect(r.excluidas).toBe(1);
  expect(r.tramos[0]).toMatchObject({promedio:3,mediana:3,cantidad:2});
  expect(r.tramos[3].promedio).toBe(6.5);
});
test('combina empresa y cliente, conserva ceros y aclara períodos ambiguos',()=>{
  expect(responder('Facturas de Agua Demo en Quillota',grupos).filas.every(x=>x[0].includes('Agua Demo'))).toBe(true);
  expect(responder('Facturas cliente 999',grupos).filas).toHaveLength(0);
  expect(responder('Facturas de empresa desconocida',grupos).texto).toMatch(/No reconocí/);
  expect(responder('Pendientes de pago de empresa desconocida',grupos).texto).toMatch(/No reconocí/);
  expect(responder('Facturas de noviembre',grupos).texto).toMatch(/emisión o a la fecha de recepción/);
  expect(responder('Facturas recibidas en noviembre',grupos).texto).toMatch(/De qué año/);
  expect(responder('Facturas emitidas en noviembre 2026',grupos).texto).toMatch(/sin el año/);
  expect(responder('Facturas recibidas en noviembre 2026',grupos).filas.length).toBeGreaterThan(0);
});
test('comparaciones requieren todas las provincias y no suman registros incoherentes como pendientes',()=>{
  const r=responder('Comparar provincias',grupos);
  expect(r.filas).toHaveLength(2);
  expect(responder('Comparar provincias',provinciasDemo('PROVINCIAL','Quillota')).texto).toMatch(/perfil superior/);
});
test('PDF, enlaces internos y exportación segura',()=>{
  const r=responder('PDF',grupos);
  expect(r.filas.length).toBe(2);
  expect(responder('PDF por nombre inexistente',grupos).filas).toHaveLength(0);
  expect(responder('Resumen por funcionario',grupos).filas.reduce((s,f)=>s+Number(f[1]),0)).toBe(6);
  expect(enlaceAccion(r.filas[0][2])).toMatch(/^\/detalle-cuenta\//);
  expect(enlaceAccion({tipo:'ruta',destino:'https://ejemplo.com'})).toBeNull();
  expect(enlaceAccion({tipo:'ruta',destino:'registrar-pago'})).toBe('/registrar-pago');
  expect(generarCsv([['=1+1','coma; y "comillas"']])).toContain("\"'=1+1\";\"coma; y \"\"comillas\"\"\"");
  expect(responder('Exporta un informe de pendientes',grupos).exportar).toBe(true);
});
test('conteos devuelven solo el total y permiten recuperar el listado con el mismo criterio',()=>{
  const r=responder('¿Cuántas facturas tiene Agua Demo?',grupos);
  expect(r.texto).toContain('5 facturas');
  expect(r.filas).toBeUndefined();
  expect(responder(r.seguimientoConsulta.consulta,grupos).filas).toHaveLength(5);
  const todas=responder('¿Cuántas facturas hay?',grupos);
  expect(responder(todas.seguimientoConsulta.consulta,grupos).filas).toHaveLength(6);
  const local=provinciasDemo('PROVINCIAL','Quillota');
  expect(responder('Cuántas facturas tiene Agua Demo en Valparaíso',local).texto).toMatch(/no está disponible/);
  expect(responder('Cuántas facturas tiene Empresa inexistente',grupos).texto).toMatch(/No reconocí/);
});
test('ranking de usuarios y mayor monto pagado no confunden cuentas con pagos',()=>{
  const r=responder('Cuál era el usuario que más ha registrado',grupos);
  expect(r.texto).toContain('demo2');
  expect(r.texto).toContain('3 registros');
  expect(r.filas).toBeUndefined();
  expect(responder(r.seguimientoConsulta.consulta,grupos).filas).toHaveLength(3);
  const pago=responder('Cuál es el mayor pago de un documento',grupos);
  expect(pago.texto).toContain('$20.000');
  expect(pago.texto).toContain('factura 003');
  const local=responder('Cuál es el mayor pago de un documento',provinciasDemo('PROVINCIAL','Quillota'));
  expect(local.texto).not.toMatch(/003|Valparaíso/);
});
test('el informe de usuarios genera CSV con columnas de actividad, sin credenciales',()=>{
  const r=responder('Exporta informe de usuarios',grupos);
  expect(r.exportar).toBe(true);
  expect(r.csv.columnas).toEqual(['Usuario','Registro de cuentas','Envío a firma','Envío a pago','Registro de pago']);
  expect(r.csv.filas).toContainEqual(['demo2',3,1,1,2]);
  expect(generarCsv(r.csv.filas,r.csv.columnas)).toContain('"demo2";"3";"1";"1";"2"');
  expect(JSON.stringify(r.csv)).not.toMatch(/contraseña|password|hash/i);
});
