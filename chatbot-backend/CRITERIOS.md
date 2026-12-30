# Asistente de SICOBA en staging/asistente

## Auditoría y recorrido de una consulta

El clasificador inicial admitía dos propiedades y rechazaba consultas completas por una palabra desconocida. Los informes específicos y las búsquedas por fecha tampoco compartían siempre la selección del turno anterior.

1. server.js verifica la sesión, el rol, la provincia y el turno. La memoria dura diez minutos por sesión y ámbito. Al cambiar de selección el servidor descarta el contexto incompatible.
2. interpretar.js resuelve entidades contra el conjunto permitido. Conserva los identificadores como texto, identifica nombres con separadores y detecta colisiones. El perfil es un resumen de actividad visible. El catálogo de usuarios de acceso no se expone.
3. plan.js extrae restricciones, medida, actividad, período, orden, agrupación y límite. Las preguntas de navegación, fichas, comparaciones y tiempos pueden usar el motor especializado de consultas.cjs.
4. Granite recibe conceptos controlados y marcadores, nunca las filas. Puede proponer acción, etapa, dimensión y medida de un conjunto permitido. El servidor comprueba que el criterio esté respaldado por la consulta. La IA no aporta cifras ni modifica permisos. Los conteos directos y cálculos explícitos se ejecutan localmente. Si falla la clasificación, se usa la interpretación local disponible o se solicita precisión.
5. La selección se recalcula con datos autorizados en cada turno. Los CSV se generan en la interfaz. Una agrupación exporta sus filas y un conteo exporta el detalle correspondiente. Los datos pueden cambiar entre consulta y descarga si se refresca la fuente.

## Criterios

- Cada fila de factura cuenta una vez. Una búsqueda ambigua por número pide más datos. En catálogo se cuentan relaciones por provincia. Un cliente puede aparecer en dos provincias.
- El registro de cuenta usa Usuario registro cuenta. Envíos y pagos usan sus propias columnas de responsable. El total de usuarios activos cuenta identificadores distintos observados en cualquiera de esas cuatro columnas. Los rankings miden actividad visible. La recepción no acredita la fecha de digitación.
- La etapa proviene de las fechas válidas de firma, envío a pago y pago. Las inconsistencias de secuencia se separan para revisión. Un pago registrado no garantiza cancelación completa. Los pendientes no acreditan deuda. La antigüedad se mide en días calendario desde el hito anterior disponible para esa etapa.
- El monto total, el pagado y el registrado provienen de columnas distintas. Se admiten importes enteros CLP y formatos con decimales cero. Los cálculos de pagos consideran importes positivos. Las sumas y promedios omiten valores inválidos e informan exclusiones. Los promedios usan la cantidad de importes válidos. Se controla el rango entero seguro.
- Los porcentajes de etapa dividen sus filas por las filas con los demás filtros, dentro de cada grupo. Las series son por mes de recepción y no rellenan meses sin observaciones. Los máximos y mínimos respetan empates en la clasificación. El PDF asociado se determina por el identificador del archivo.
- Emisión solo tiene mes. Recepción y pago admiten año y mes. La ausencia de factura no confirma omisión sin periodicidad y vigencia del suministro. No se atribuye un atraso con esos datos incompletos.

## Validación reproducible

Desde la raíz ejecutar `node --test chatbot-backend/*.test.js`. Las pruebas de desarrollo en evaluacion.test.js incluyen 120 variaciones de conteo y filtros, cálculos, consultas de actividad, seguridad, continuidad y caché. Las 15 pruebas separadas de validacion.test.js usan otra población ficticia. Se comprueban acciones, filtros, filas, resultados y rechazo de accesos. El resto cubre autenticación, fuente, motor, servidor y conversación.

Una medición local con 100 consultas alternando cinco preguntas sobre seis documentos, sin red, dio 0,29 ms de mediana y 0,94 ms de percentil 95. No mide el tiempo de Render, Cloudflare o Sheets. Dos consultas equivalentes con empresas distintas usan una llamada simulada al proveedor. La caché de hasta 256 planes anónimos dura cinco minutos. Sheets conserva la caché previa de 60 segundos para datos y 15 para usuarios. No se midieron consumo real de neuronas ni latencia del proveedor.

## Límites

- No se probó Granite real en esta ejecución. El script probar-granite.js sirve para una comprobación del proveedor con las variables de entorno del servidor. Nunca introducir claves en el repositorio.
- La interpretación es híbrida. Aún puede pedir reformular vocabulario no reconocido, condiciones incompatibles, exclusiones o varios períodos. Se admite una agrupación por vez. La memoria cubre selecciones estructuradas y no reconstruye cualquier conversación libre.
- No se implementan escrituras, recordatorios externos, predicciones de deuda ni imputación automática de meses faltantes. La sincronización y el tiempo de actividad del proveedor afectan las consultas en línea.
