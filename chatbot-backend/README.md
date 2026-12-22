# Motor de consultas de SICOBA

Módulo local de solo lectura, sin dependencias ni llamadas de red. Desde la raíz, con Node 22 o 24:

```sh
node chatbot-backend/demo.js
node --test chatbot-backend/motor.test.js
```

La demo usa filas ficticias con las columnas del formulario. Para probar otros filtros:

```js
const datos = require('./chatbot-backend/demo');
const { crearConsultas } = require('./chatbot-backend/motor');
const consultas = crearConsultas(datos, { rol: 'REGIONAL' }); // solo en la demo
const q = { provincia: 'Quillota', periodoRecepcion: '2026-11' };
console.log(consultas.contarFacturas(q));
console.log(consultas.generarResumen(q, 'empresa'));
```

## Contrato provisional

- buscarFacturas, contarFacturas, calcularMontos y consultarFuncionarios aceptan documento, empresa, cliente, provincia, periodoRecepcion (AAAA-MM) y mesEmision (nombre del mes, sin año). Filtros exactos y combinables, como texto. Se cuentan filas con documento. La recepción no indica cuándo se digitó la cuenta.
- generarResumen usa los mismos filtros y agrupa por provincia, empresa o cliente (con empresa y provincia). Solo ADMIN y REGIONAL.
- consultarEmpresas devuelve las asociaciones empresa/provincia/servicio del catálogo. consultarProvincias lista provincias únicas. Ambas filtran por empresa, provincia y servicio. consultarClientes filtra por empresa, provincia y cliente.
- detectarRegistrosPendientes requiere periodoRecepcion y acepta provincia y empresa. Contrasta el catálogo actual con las recepciones. No certifica atrasos ni obligaciones históricas. Una fecha desconocida puede dejar el resultado indeterminado.
- CLP enteros. Pago vacío se interpreta como cero. Pendiente es la suma de diferencias positivas por factura. Si incompletas > 0, los importes son parciales y hay que advertirlo. Se excluyen de las sumas las filas con importes inválidos.
- PROVINCIAL queda limitado a su provincia. Antes de conectar datos reales, verificar identidad, rol y provincia en el servidor. Nunca aceptar la sesión de un modelo o del navegador. Crear una instancia por sesión y conjunto de datos actualizado. Verificar que las fuentes estén completas antes de emitir avisos.
- Aún no incluye API HTTP, autenticación, SheetDB, interfaz, notificaciones ni modelo de lenguaje.
