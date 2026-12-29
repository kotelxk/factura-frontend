# Entorno provisional de SICOBA

Rama separada destinada exclusivamente a evaluar el asistente, no a producción. Usa el mismo aspecto, inicio de sesión, bienvenida y asistente de SICOBA. Las rutas operativas de la aplicación no se incluyen; la ficha de factura es de solo lectura. La sesión se verifica en el backend y esta versión no usa SheetDB en el navegador. Los roles existentes se respetan.

## Render

Crear un **Web Service nuevo** (no modificar el servicio de producción) con el Blueprint `render.yaml` de la rama `staging/asistente`. Acceso rápido: https://render.com/deploy?repo=https://github.com/kotelxk/factura-frontend/tree/staging/asistente

- Runtime: Node.
- Build Command: `npm ci && npm ci --prefix chatbot-backend && REACT_APP_SICOBA_STAGING=1 GENERATE_SOURCEMAP=false INLINE_RUNTIME_CHUNK=false DISABLE_ESLINT_PLUGIN=true CI=false npm run build`
- Start Command: `node chatbot-backend/provisional.js`
- Health Check Path: `/healthz`
- Instance: Free para evaluación, si está disponible.

Render pedirá dos variables secretas durante la creación del Blueprint:
- `SICOBA_GOOGLE_CREDENTIALS_JSON`: contenido completo del archivo JSON de la cuenta de servicio lectora de SICOBA.
- `SICOBA_SHEETS_CONFIG_JSON`: contenido completo de `sheets.config.json`, con los rangos de las cuatro planillas.

Alternativamente, configurar Secret Files y las variables `GOOGLE_APPLICATION_CREDENTIALS` y `SICOBA_SHEETS_CONFIG` con sus rutas. No se necesita una nueva cuenta de Google.

No poner contenidos de credenciales o identificadores de planillas en GitHub ni en variables del frontend. El backend usa `RENDER_EXTERNAL_URL` como origen y HTTPS con cookies Secure, HttpOnly y SameSite=Strict. Las consultas usan Google Sheets con alcance de solo lectura. El URL público sólo sirve la pantalla de inicio y archivos estáticos; una sesión válida es necesaria para consultar datos. No se envía información a modelos externos.

La rama no se debe fusionar a main: su punto de entrada y rutas están limitados a esta demostración. Cuando termine la evaluación, suspender el servicio o eliminar sus secretos.

## Validación

`npm ci --prefix chatbot-backend` y `node --test chatbot-backend/*.test.js`. Verificar después del despliegue que login, contexto y consultas solo funcionan con un usuario existente autorizado y que no existen rutas de escritura. Las pruebas usan datos ficticios.
