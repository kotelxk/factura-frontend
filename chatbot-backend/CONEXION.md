# Conexión de lectura de SICOBA

La integración no utiliza SheetDB ni escribe en los libros. El asistente consulta exclusivamente rangos configurados de Google Sheets con el alcance `spreadsheets.readonly`. El esquema de columnas se verifica en cada renovación de caché. Usuarios se consulta por separado y no se devuelve al cliente.

## Configuración previa

1. Crear un proyecto Google Cloud autorizado por el MOP y habilitar Google Sheets API.
2. Configurar una identidad de servicio autorizada. Preferir credenciales de aplicación (ADC) mediante una identidad federada donde esté disponible. Si la organización autoriza una clave de cuenta de servicio para Oracle, guardar el archivo fuera del repositorio con permisos restrictivos. No subirlo a GitHub ni incluirlo en React.
3. Compartir solo los libros necesarios con esa identidad como lector, con acceso a las tablas de facturas, empresas, clientes y usuarios. Confirmar títulos exactos y rangos. Si diferentes API de SheetDB apuntan al mismo libro, configurar ese rango una sola vez.
4. Copiar `sheets.config.example.json` a una ubicación privada fuera del repositorio, reemplazando los ID y nombres de pestañas. Cada tabla acepta un arreglo de rangos para libros diferentes. Primera fila: encabezados. La conexión falla ante columnas ausentes o repetidas.
5. Configurar `SICOBA_SHEETS_CONFIG` con la ruta absoluta del archivo privado. Configurar ADC para la identidad elegida. En caso de clave autorizada, `GOOGLE_APPLICATION_CREDENTIALS` apunta al archivo privado.
6. Desde la raíz del repositorio instalar dependencias con `npm install --prefix chatbot-backend` y levantar `npm start --prefix chatbot-backend`. Puerto predeterminado 3101, solo escucha en loopback. Para una instalación en Oracle, exponer por un proxy HTTPS propio con origen autorizado en `SICOBA_ASISTENTE_ORIGENES` (separados por coma). No publicar el servicio HTTP directo. En HTTPS configurar SICOBA_ASISTENTE_COOKIE_SECURE=1 y servir la API en el mismo sitio que SICOBA, idealmente mediante un proxy de mismo origen.
7. Durante pruebas locales, iniciar React con `REACT_APP_ASISTENTE_API=http://localhost:3101`. En un despliegue autorizado, usar la URL HTTPS del proxy. Sin esa variable el asistente sigue en modo demo en desarrollo; en producción permanece oculto.

## Sesión y lectura

Con el modo real configurado, el formulario de acceso autentica en el backend comparando los hashes de usuarios existentes. La sesión se conserva en una cookie de sesión HttpOnly y SameSite=Strict emitida por el backend. Expira tras 60 minutos sin uso o un máximo de 8 horas y se invalida al cerrar sesión. Si el servicio no está disponible al iniciar sesión, el sistema conserva el inicio de sesión existente de SICOBA sin autorizar al asistente. Al recargar, el asistente reutiliza la cookie. Si la sesión del backend expiró, el usuario vuelve a iniciar sesión en SICOBA; el chat nunca solicita la contraseña. El backend determina rol y provincia en cada solicitud y rechaza selecciones fuera del alcance. La tabla de usuarios se renueva cada 15 segundos y los otros libros cada 60 segundos. Solicitudes simultáneas comparten la lectura. Si Google falla se devuelve un error sin sustituir datos por la demo.

El análisis de lenguaje aún reconoce consultas programadas. No se envían datos a un proveedor de IA. Pruebas locales: `npm test --prefix chatbot-backend`, con fuente simulada. La autenticación real, los encabezados/rangos exactos y los permisos deben verificarse en el entorno autorizado antes de desplegar.
