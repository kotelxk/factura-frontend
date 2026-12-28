// Genera exclusivamente respuestas ficticias. Ejecutar con node chatbot-backend/exportarDemo.js
const fs = require('node:fs');
const path = require('node:path');
const { crearConsultas } = require('./motor');
const base = require('./demo');

// Ventana cerrada para la presentación. La prueba de cambio de año sigue en demo.js.
const [primera, segunda, tercera] = base.facturas;
const datos = {
  empresas: base.empresas,
  clientes: [...base.clientes, { Empresa: 'Luz Demo', Provincia: 'Quillota',
    'Cliente asociado': '019', Direccion: 'Calle ficticia 3' }],
  facturas: [
    { ...primera, 'Fecha de envío de firma': '2026-11-03', 'Usuario de envío de firma': 'demo2',
      'Fecha de envío de pago': '2026-11-04', 'Usuario de envío de pago': 'demo2',
      'Fecha de pago': '2026-11-07', 'Boleta PDF nombre':'factura-demo-001.pdf', 'Boleta PDF ID':'FICTICIO-001' },
    { ...segunda },
    { ...tercera, 'Fecha de recepción': '2026-09-03', 'Mes de emisión': 'Septiembre',
      'Fecha de envío de firma': '2026-09-04', 'Usuario de envío de firma': 'demo3',
      'Fecha de envío de pago': '2026-09-07', 'Usuario de envío de pago': 'demo3',
      'Fecha de pago': '2026-09-10', 'Usuario registro pago': 'demo3' },
    { ...segunda, 'Número de documento': '004', 'Nombre de empresa': 'Luz Demo',
      'Número de cliente': '019', 'Monto total': 18000, 'Fecha de recepción': '2026-10-08',
      'Mes de emisión': 'Octubre', 'Fecha de envío de firma': '2026-10-09',
      'Usuario de envío de firma': 'demo1' },
    { ...tercera, 'Número de documento': '005', 'Monto total': 14000,
      'Fecha de recepción': '2026-10-14', 'Mes de emisión': 'Octubre', 'Monto pagado': '',
      'Fecha de envío de firma': '2026-10-15', 'Usuario de envío de firma': 'demo3',
      'Fecha de envío de pago': '2026-10-16', 'Usuario de envío de pago': 'demo3', 'Boleta PDF nombre':'factura-demo-005.pdf', 'Boleta PDF ID':'FICTICIO-005' },
    { ...segunda, 'Número de documento': '006', 'Fecha de recepción': '2026-11-18',
      'Fecha de pago': '2026-11-20', 'Usuario registro pago': 'demo2' }
  ]
};

const motor = crearConsultas(datos, { rol: 'REGIONAL' });
const resultados = motor.consultarProvincias().map(provincia => {
  const q = { provincia };
  return {
    provincia,
    empresas: motor.consultarEmpresas(q),
    clientes: motor.consultarClientes(q),
    facturas: motor.buscarFacturas(q)
  };
});
fs.writeFileSync(path.join(__dirname, '../src/components/asistente/demo.json'),
  JSON.stringify(resultados, null, 2) + '\n');
