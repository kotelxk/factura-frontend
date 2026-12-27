// Genera exclusivamente respuestas ficticias. Ejecutar con node chatbot-backend/exportarDemo.js
const fs = require('node:fs');
const path = require('node:path');
const { crearConsultas } = require('./motor');
const base = require('./demo');

// Ventana cerrada para la presentación. La prueba de cambio de año sigue en demo.js.
const periodos = ['2026-09', '2026-10', '2026-11'];
const [primera, segunda, tercera] = base.facturas;
const datos = {
  empresas: base.empresas,
  clientes: [...base.clientes, { Empresa: 'Luz Demo', Provincia: 'Quillota',
    'Cliente asociado': '019', Direccion: 'Calle ficticia 3' }],
  facturas: [
    primera, segunda,
    { ...tercera, 'Fecha de recepción': '2026-09-03', 'Mes de emisión': 'Septiembre' },
    { ...segunda, 'Número de documento': '004', 'Nombre de empresa': 'Luz Demo',
      'Número de cliente': '019', 'Monto total': 18000, 'Fecha de recepción': '2026-10-08',
      'Mes de emisión': 'Octubre' },
    { ...tercera, 'Número de documento': '005', 'Monto total': 14000, 'Monto pagado': 14000,
      'Fecha de recepción': '2026-10-14', 'Mes de emisión': 'Octubre' }
  ]
};

const motor = crearConsultas(datos, { rol: 'REGIONAL' });
const resultados = motor.consultarProvincias().map(provincia => {
  const q = { provincia };
  return {
    provincia,
    montos: motor.calcularMontos(q),
    empresas: motor.consultarEmpresas(q),
    clientes: motor.consultarClientes(q),
    facturas: motor.buscarFacturas(q),
    recepciones: periodos.flatMap(periodoRecepcion =>
      motor.detectarRegistrosPendientes({ ...q, periodoRecepcion }))
  };
});
fs.writeFileSync(path.join(__dirname, '../src/components/asistente/demo.json'),
  JSON.stringify(resultados, null, 2) + '\n');
