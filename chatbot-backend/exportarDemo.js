// Genera exclusivamente respuestas ficticias. Ejecutar con node chatbot-backend/exportarDemo.js
const fs = require('node:fs');
const path = require('node:path');
const { crearConsultas } = require('./motor');
const datos = require('./demo');

const motor = crearConsultas(datos, { rol: 'REGIONAL' });
const resultados = motor.consultarProvincias().map(provincia => {
  const q = { provincia };
  return {
    provincia,
    montos: motor.calcularMontos(q),
    empresas: motor.consultarEmpresas(q),
    clientes: motor.consultarClientes(q),
    facturas: motor.buscarFacturas(q),
    noviembre: motor.detectarRegistrosPendientes({ ...q, periodoRecepcion: '2026-11' })
  };
});
fs.writeFileSync(path.join(__dirname, '../src/components/asistente/demo.json'),
  JSON.stringify(resultados, null, 2) + '\n');
