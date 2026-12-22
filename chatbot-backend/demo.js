'use strict';
const { crearConsultas } = require('./motor');

// Datos inventados. Los encabezados siguen el formato del formulario de SICOBA.
const datos = {
  empresas: [
    { Empresa: 'Agua Demo', Provincias: 'Quillota, Valparaíso', 'Tipo de servicio': 'Agua' },
    { Empresa: 'Luz Demo', Provincias: 'Quillota', 'Tipo de servicio': 'Electricidad' }
  ],
  clientes: [
    { Empresa: 'Agua Demo', Provincia: 'Quillota', 'Cliente asociado': '008', Direccion: 'Calle ficticia 1' },
    { Empresa: 'Agua Demo', Provincia: 'Valparaíso', 'Cliente asociado': '008', Direccion: 'Calle ficticia 2' }
  ],
  facturas: [
    { 'Número de documento': '001', Provincia: 'Quillota', 'Nombre de empresa': 'Agua Demo',
      'Número de cliente': '008', 'Monto total': '$12.500', 'Monto pagado': '5000',
      'Mes de emisión': 'Octubre', 'Fecha de recepción': "'2026-11-02",
      'Usuario registro cuenta': 'demo1', 'Usuario registro pago': 'demo2' },
    { 'Número de documento': '002', Provincia: 'Quillota', 'Nombre de empresa': 'Agua Demo',
      'Número de cliente': '008', 'Monto total': 10000, 'Monto pagado': '',
      'Fecha de recepción': '2026-11-15', 'Mes de emisión': 'Noviembre', 'Usuario registro cuenta': 'demo2' },
    { 'Número de documento': '003', Provincia: 'Valparaíso', 'Nombre de empresa': 'Agua Demo',
      'Número de cliente': '008', 'Monto total': 20000, 'Monto pagado': 20000,
      'Fecha de recepción': '2027-01-03', 'Mes de emisión': 'Diciembre', 'Usuario registro cuenta': 'demo3' }
  ]
};

if (require.main === module) {
  const motor = crearConsultas(datos, { rol: 'REGIONAL' });
  const filtros = { provincia: 'Quillota', periodoRecepcion: '2026-11' };
  console.log('Demostración con datos ficticios. Quillota, recepción en noviembre de 2026.');
  console.table([motor.calcularMontos(filtros)]);
  console.table(motor.consultarFuncionarios(filtros));
  console.table(motor.detectarRegistrosPendientes(filtros));
}
module.exports = datos;
