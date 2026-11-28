# VIGILA

Sistema de Gestión y Videovigilancia con Arquitectura Escalable en la Nube.

**Versión 1.0.0** — prototipo académico local. La propuesta AWS es conceptual y no está
desplegada.

[Documentación](#documentación) · [Arquitectura](docs/architecture.md) ·
[API](docs/api.md) · [Instalación](docs/installation.md) ·
[Seguridad](docs/security.md) · [Limitaciones](docs/limitations.md) · [CHANGELOG](CHANGELOG.md)

## Proyecto académico - SENATI

## Tecnologías

- React 19
- Vite 8
- React Router 8 (navegación del frontend)
- Lucide React (iconografía)
- Node.js 24
- Express 5
- PostgreSQL 18 (conectado mediante `pg`)
- Multer (recepción de archivos multipart)
- bcryptjs (hash seguro de contraseñas)
- FFmpeg / FFprobe (metadatos, miniaturas y conversión a MP4)
- Almacenamiento local en `storage/`
- AWS (arquitectura propuesta, no desplegada)

## Estado del proyecto

En desarrollo.

Etapas completadas:

1. Frontend (React + Vite) y backend (Express) inicializados, comunicados mediante un
   proxy de desarrollo y un endpoint de verificación `GET /api/health`.
2. Dashboard e interfaz de gestión: layout con menú lateral, siete rutas navegables,
   vista 404 y estado real del backend compartido mediante un contexto de React.
3. Persistencia en PostgreSQL y gestión de cámaras: migraciones versionadas, API REST
   con CRUD completo, vista `/camaras` funcional y estado real de la base de datos en
   el dashboard y en Configuración.
4. Grabaciones locales de prueba: importación de archivos, validación por extensión y
   firma binaria, procesamiento con FFprobe/FFmpeg, miniaturas, reproducción HTML5 con
   soporte HTTP Range, edición y eliminación. Monitor de cuatro canales independientes
   y estado multimedia/almacenamiento en el dashboard y en Configuración.
5. Bloque C: autenticación con sesiones persistentes, CSRF, limitación de intentos y
   roles administrador/operador/observador; gestión de usuarios, eventos manuales y
   auditoría. El backend comprueba permisos en cada solicitud y protege también la
   reproducción de videos y miniaturas.
6. Bloque D: estabilización y entrega 1.0.0. Cola de procesamiento con concurrencia
   limitada, recuperación de grabaciones interrumpidas, limpieza de temporales, cierre
   ordenado, límite bcrypt por bytes, CI con PostgreSQL/FFmpeg y documentación completa.

Las cámaras son registros administrativos simulados: no hay conexiones físicas, RTSP ni
streaming. Las grabaciones son archivos locales importados manualmente y **nunca** se
presentan como transmisiones en directo. Los eventos se registran manualmente, sin
detección automática ni inteligencia artificial.

## Estructura

```
VIGILA/
├── backend/          API REST (Node.js + Express)
│   ├── src/
│   │   ├── auth/         Hash de contraseñas, tokens, cookies y rate limit
│   │   ├── config/       Lectura y validación de variables de entorno
│   │   ├── controllers/  Manejo HTTP de cada recurso
│   │   ├── db/           Pool de PostgreSQL y ejecutor de migraciones
│   │   ├── errors/       Errores de aplicación seguros
│   │   ├── media/        Validación de video y ejecución de FFmpeg/FFprobe
│   │   ├── middleware/   Autenticación, roles, CSRF y cabeceras
│   │   ├── repositories/ Consultas SQL parametrizadas
│   │   ├── routes/       Definición de rutas de la API
│   │   ├── services/     Procesamiento, usuarios y auditoría
│   │   ├── storage/      Resolución segura de rutas y métricas del almacenamiento
│   │   ├── validators/   Validación de datos de entrada
│   │   ├── app.js        Configuración de Express
│   │   └── server.js     Arranque del servidor HTTP
│   ├── scripts/      create-admin.js (primer administrador interactivo)
│   ├── test/         Pruebas automatizadas con node:test
│   ├── test-support/ Cliente HTTP de pruebas con cookies y CSRF
│   └── .env.example  Variables de entorno de ejemplo, sin credenciales reales
├── frontend/         Interfaz de usuario (React + Vite)
│   ├── src/
│   │   ├── app/         Router y definición declarativa de rutas
│   │   ├── components/  Componentes reutilizables (ui/, dashboard/, cameras/,
│   │   │                recordings/, events/, users/, auth/, system/)
│   │   ├── config/      Fuente única de navegación y rutas
│   │   ├── context/     Estado del backend, PostgreSQL y sesión autenticada
│   │   ├── hooks/       Hooks de cámaras, grabaciones, eventos, usuarios y auditoría
│   │   ├── layouts/     Shell: menú lateral y barra superior
│   │   ├── pages/       Una vista por ruta, incluida la pantalla de login
│   │   ├── services/    Comunicación con la API, CSRF y sesión
│   │   ├── styles/      CSS propio por capas (tokens, base, layout, componentes, páginas)
│   │   └── utils/       Formateadores, validaciones, roles y asignación de canales
│   └── test/         Pruebas automatizadas con node:test
├── database/         Scripts SQL, migraciones y configuración local de PostgreSQL
│   ├── bootstrap.sql     Creación del rol de aplicación y de las bases
│   ├── setup-local.ps1   Configuración asistida y generación de backend/.env
│   └── migrations/       Migraciones versionadas
│       ├── 001_create_cameras.sql
│       ├── 002_create_recordings.sql
│       ├── 003_create_auth.sql
│       └── 004_create_events.sql
├── storage/          Almacenamiento local de grabaciones (excluido de Git)
├── docs/             Documentación técnica, manual y propuesta AWS
├── .github/          Workflow de integración continua
└── README.md
```

## Documentación

| Documento | Contenido |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | Arquitectura general, autenticación y multimedia |
| [docs/database.md](docs/database.md) | Modelo ER, diccionario de datos e índices |
| [docs/api.md](docs/api.md) | Endpoints, permisos, errores y ejemplos |
| [docs/installation.md](docs/installation.md) | Instalación en Windows y CI |
| [docs/user-manual.md](docs/user-manual.md) | Manual de usuario por rol |
| [docs/security.md](docs/security.md) | Controles y limitaciones de seguridad |
| [docs/testing.md](docs/testing.md) | Estrategia, aislamiento y resultados |
| [docs/aws-architecture.md](docs/aws-architecture.md) | Propuesta conceptual AWS |
| [docs/limitations.md](docs/limitations.md) | Limitaciones reales del prototipo |
| [CHANGELOG.md](CHANGELOG.md) | Historial de versiones |

## Requisitos

| Herramienta | Versión usada |
| ----------- | ------------- |
| Node.js     | 24.22.1       |
| npm         | 11.19.1       |
| PostgreSQL  | 18.3 (puerto 5433) |
| FFmpeg      | 9.1           |
| FFprobe     | 9.1           |

FFmpeg y FFprobe deben estar disponibles en el `PATH`, o indicarse con
`FFMPEG_PATH` y `FFPROBE_PATH`. Sin ellos la aplicación sigue funcionando, pero las
grabaciones quedan en estado `failed` y `/api/health/media` informa el problema.

## Instalación

Ejecutar una sola vez, desde PowerShell en la raíz del proyecto:

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

Cada directorio genera su propio `package-lock.json` con las versiones exactas.

## Base de datos local

La aplicación usa una base exclusiva llamada `vigila` y el rol limitado `vigila_app`.
El script de configuración crea ambas cosas, crea también la base aislada
`vigila_test` para las pruebas de integración y escribe `backend/.env` con una
contraseña aleatoria. La contraseña administrativa de PostgreSQL se solicita de forma
interactiva y nunca se guarda en el proyecto.

```powershell
cd C:\Users\USUARIO\Proyectos\VIGILA
.\database\setup-local.ps1
```

Si PowerShell bloquea la ejecución de scripts:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\setup-local.ps1
```

El script imprime solamente el resultado; no muestra contraseñas. Si `backend/.env`
ya existe, se niega a reemplazarlo salvo que se indique `-Force`.

Si no se usa el script, `backend/.env.example` documenta todas las variables y puede
copiarse como `backend/.env` completando una contraseña propia.

Después de configurar las credenciales, aplicar las migraciones:

```powershell
cd backend
npm run db:migrate
```

Las migraciones viven en `database/migrations` y se aplican en orden alfabético dentro
de una transacción por archivo. La tabla `schema_migrations` guarda el nombre y la
suma SHA-256 de cada migración aplicada: si un archivo ya aplicado se modifica, el
ejecutor se detiene y pide crear una migración nueva. Las migraciones son idempotentes
(`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`) y no eliminan datos
existentes. Las migraciones `001` y `002` no se modifican; `003_create_auth.sql` agrega
roles, usuarios, sesiones y auditoría, y `004_create_events.sql` agrega eventos.

Si se prefiere una conexión única, se puede definir `DATABASE_URL` en `backend/.env`;
tiene prioridad sobre `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`.

## Ejecución en desarrollo (Windows)

Se necesitan **dos terminales** abiertas al mismo tiempo.

**Terminal 1 - Backend (puerto 3000):**

```powershell
cd C:\Users\USUARIO\Proyectos\VIGILA\backend
npm run dev
```

Salida esperada:

```
[VIGILA] Backend escuchando en http://127.0.0.1:3000
[VIGILA] Health check: http://127.0.0.1:3000/api/health
[VIGILA] Estado de PostgreSQL: http://127.0.0.1:3000/api/health/database
[VIGILA] PostgreSQL conectado (version 18.3).
```

Si PostgreSQL no está configurado o no responde, el backend sigue funcionando y lo
informa en la consola. Las rutas de cámaras y grabaciones responden HTTP 503 con el
código `DATABASE_UNAVAILABLE` mientras la base no esté disponible.

**Terminal 2 - Frontend (puerto 5173):**

```powershell
cd C:\Users\USUARIO\Proyectos\VIGILA\frontend
npm run dev
```

Salida esperada:

```
VITE ready
Local: http://127.0.0.1:5173/
```

Abrir el navegador en <http://127.0.0.1:5173/>. La aplicación muestra primero la pantalla
de inicio de sesión. Tras autenticarte, el dashboard muestra el estado real del backend,
de PostgreSQL, el total de cámaras, grabaciones y eventos abiertos.

Para detener cada servidor, presionar `Ctrl + C` en su terminal.

## Rutas de la interfaz

| Ruta                 | Vista                          | Acceso                                   |
| -------------------- | ------------------------------ | ---------------------------------------- |
| `/login`             | Inicio de sesión               | Público                                   |
| `/`                  | Dashboard                      | Todos los roles autenticados              |
| `/monitor`           | Monitor de 4 canales           | Todos los roles autenticados              |
| `/camaras`           | Gestión de cámaras             | Lectura: todos; escritura: admin/operador |
| `/grabaciones`       | Grabaciones                    | Lectura: todos; escritura: admin/operador |
| `/eventos`           | Registro de eventos            | Lectura: todos; escritura: admin/operador |
| `/usuarios`          | Administración de usuarios     | Solo administrador                        |
| `/auditoria`         | Auditoría                      | Solo administrador                        |
| `/configuracion`     | Configuración del sistema      | Administrador y operador                  |
| `/acceso-denegado`   | Acceso denegado (403)          | Todos los roles autenticados              |
| cualquiera otra      | Página no encontrada (404)     | Dentro del layout autenticado             |

Todas las rutas se definen en `frontend/src/config/navigation.js`, que es la única
fuente de verdad para el menú, los roles permitidos y el árbol de rutas. El estado del
backend se consulta mediante `useBackendHealth` dentro de `BackendStatusProvider`, el de
PostgreSQL mediante `useDatabaseStatus` y la sesión mediante `AuthProvider`.

La navegación oculta los módulos no permitidos y el router redirige a
`/acceso-denegado`; aun así, **el backend vuelve a comprobar el rol en cada endpoint**.

## Autenticación y sesiones

- Pantalla `/login` sin credenciales de ejemplo.
- Contraseñas con hash **bcrypt** (`bcryptjs`), nunca en claro ni versionadas.
- Sesión persistente en PostgreSQL con token opaco; la base solo guarda su SHA-256.
- Cookie de sesión `HttpOnly`, `SameSite=Lax` y `Secure` cuando
  `COOKIE_SECURE=true` o `NODE_ENV=production`.
- Expiración configurable (`SESSION_TTL_HOURS`, 8 horas por defecto), cierre de sesión y
  revocación al desactivar una cuenta o restablecer su contraseña.
- Token CSRF de doble envío (cookie legible + encabezado `X-CSRF-Token`) para login,
  logout y todas las operaciones que modifican datos. El token se rota al autenticar.
- Límite de intentos fallidos por IP y correo (5 intentos / 15 minutos en memoria del
  proceso).
- Los tokens de sesión **nunca** se guardan en `localStorage`.

### Crear el primer administrador

No existen credenciales predeterminadas. Después de aplicar las migraciones:

```powershell
cd backend
npm run create-admin
```

El script solicita correo, nombre y contraseña (entrada oculta) y se niega a ejecutarse
si ya existe un administrador activo. También admite correo y nombre por argumento, pero
**nunca** acepta la contraseña por argumento:

```powershell
npm run create-admin -- --email admin@ejemplo.com --name "Administrador VIGILA"
```

La contraseña debe tener al menos 12 caracteres e incluir letras y números. No se
imprime ni se guarda en ningún archivo.

## Gestión de cámaras

La vista `/camaras` permite:

- Consultar el inventario en una tabla con nombre, ubicación, descripción, estado
  administrativo y fecha de actualización.
- Buscar por nombre, ubicación o descripción, y filtrar por estado.
- Registrar y editar cámaras mediante un formulario validado.
- Eliminar una cámara con confirmación explícita.
- Ver estados de carga, error, lista vacía y notificaciones de éxito.

El nombre es único sin distinguir mayúsculas ni espacios al final. Los estados
admitidos son `enabled` (habilitada) y `disabled` (deshabilitada); una cámara nueva se
crea deshabilitada si no se indica el estado. Una cámara con grabaciones no puede
eliminarse: primero hay que eliminarlas o reasignarlas.

## Grabaciones locales

La vista `/grabaciones` permite:

- Importar un video local asociado a una cámara, con título opcional y fecha de
  grabación.
- Ver el progreso real de subida y el estado de procesamiento en segundo plano.
- Listar las grabaciones con miniatura, cámara, fecha, duración, resolución, tamaño y
  formato.
- Buscar por título o nombre de archivo, filtrar por cámara y por rango de fechas, y
  paginar los resultados.
- Reproducir el video en un reproductor modal HTML5 con controles nativos.
- Editar título, cámara y fecha, y eliminar la grabación junto con sus archivos.
- Ver estados de carga, error, lista vacía y notificaciones de éxito.

### Formatos y límites

Formatos aceptados: `mp4`, `m4v`, `mov`, `webm`, `mkv` y `avi`. El backend comprueba
la extensión y la firma binaria del archivo; no confía en el `Content-Type` enviado
por el navegador. El límite por defecto es **250 MB** (`RECORDINGS_MAX_BYTES`).

Los archivos que el navegador no puede reproducir (por ejemplo MKV/AVI, o códecs no
compatibles) se convierten a MP4 H.264/AAC con FFmpeg durante el procesamiento.

### Estados

| Estado       | Significado                                                        |
| ------------ | ------------------------------------------------------------------ |
| `processing` | El archivo se registró y FFprobe/FFmpeg lo están procesando         |
| `ready`      | Los metadatos y la miniatura están listos; se puede reproducir      |
| `failed`     | El procesamiento falló; la tarjeta muestra un mensaje seguro        |

La vista de grabaciones vuelve a consultar la API mientras existan archivos en
`processing`, para reflejar el resultado sin recargar la página.

### Procesamiento, cola y recuperación

- Los trabajos multimedia pasan por una cola en memoria con concurrencia limitada
  (`FFMPEG_CONCURRENCY`, 1–4; por defecto 2).
- Al arrancar se reencolan las grabaciones que quedaron en `processing` más de
  `PROCESSING_STALE_MINUTES` (15 por defecto), sin tocar trabajos recientes.
- Las subidas temporales antiguas de `storage/tmp` se eliminan al iniciar.
- Al apagar, la cola deja de aceptar trabajos y espera brevemente a los activos; los
  pendientes se recuperan en el siguiente arranque.
- La recuperación y la limpieza se registran en la consola del backend.

### Almacenamiento

```
storage/
├── recordings/   Archivos internos <uuid>.<ext> o <uuid>.mp4 convertidos
├── thumbnails/   Miniaturas JPEG <id>.jpg
└── tmp/          Subidas temporales upload-<uuid>.bin
```

El nombre original nunca se usa para construir rutas: el backend genera un UUID y
guarda el nombre saneado solo como metadato. `storage/`, los videos y las miniaturas
están excluidos de Git. La descarga y reproducción se sirven mediante
`/api/recordings/:id/video` con soporte de `Range`; las miniaturas mediante
`/api/recordings/:id/thumbnail`.

### Monitor de canales

`/monitor` muestra cuatro canales independientes en proporción 16:9. Cada canal
permite elegir una cámara y una grabación lista, reproducirla con controles de
play/pausa, silencio, volumen y pantalla completa. La asignación se guarda en
`localStorage` del navegador; no se almacena en PostgreSQL. Al seleccionar una cámara,
la lista de grabaciones se limita a las de esa cámara.

El monitor **no** representa una transmisión en directo: solo reproduce archivos ya
almacenados en `storage/recordings/`.

## Roles y permisos

| Rol             | Alcance                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| Administrador   | Acceso completo, gestión de usuarios y vista de auditoría               |
| Operador        | Cámaras, grabaciones y eventos; sin administración de usuarios ni auditoría |
| Observador      | Solo lectura del dashboard, monitor, cámaras, grabaciones y eventos     |

Un observador no puede crear, editar ni eliminar recursos. Un operador no puede acceder
a `/api/users` ni `/api/audit`. El backend responde `401` sin sesión y `403` cuando el
rol no alcanza. El último administrador activo no puede desactivarse ni degradarse.

## Gestión de usuarios

La vista `/usuarios` (solo administrador) permite:

- Listar, buscar, filtrar por rol/estado y paginar cuentas.
- Crear usuarios con contraseña temporal validada y rol asignado.
- Editar nombre, correo, rol y estado.
- Activar o desactivar cuentas; al desactivar se revocan sus sesiones.
- Restablecer contraseñas; se revocan todas las sesiones del usuario.
- Ver el último acceso y la fecha de creación.

## Eventos

La vista `/eventos` permite registrar incidencias manuales con cámara obligatoria y
grabación opcional, título, descripción, tipo, severidad, estado y fecha. Incluye
búsqueda, filtros, paginación, edición y eliminación. Los indicadores del dashboard y el
panel de eventos recientes usan datos reales.

Tipos: `intrusion`, `motion`, `technical`, `maintenance`, `other`.
Severidades: `low`, `medium`, `high`, `critical`.
Estados: `pending`, `in_review`, `resolved`.

## Auditoría

La vista `/auditoria` (solo administrador) muestra fecha, usuario, rol, acción, recurso
y detalle. Se registran inicios/cierres de sesión, intentos fallidos, gestión de
usuarios, cámaras, grabaciones y eventos. Nunca se guardan contraseñas, hashes ni tokens
de sesión.

## Compilación del frontend

```powershell
cd frontend
npm run build      # genera dist/
npm run preview    # sirve la versión compilada en http://127.0.0.1:4173/
```

El resultado de la compilación queda en `frontend/dist/` (ignorado por Git).

Tanto el servidor de desarrollo como `vite preview` devuelven `index.html` para rutas
profundas, por lo que `/configuracion` funciona al recargar. Si en el futuro se publica
en un hosting estático, habrá que configurar la reescritura de todas las rutas hacia
`index.html`.

## Integración continua

`.github/workflows/ci.yml` se ejecuta en Ubuntu con:

- PostgreSQL 18 como servicio (`vigila_test`).
- FFmpeg y FFprobe instalados por `apt`.
- `npm ci` en backend y frontend.
- Pruebas backend y frontend.
- `npm run build`.

El workflow define `CI=true`. Si falta `TEST_DATABASE_URL` válida o FFmpeg/FFprobe, las
pruebas fallan explícitamente en lugar de omitirse.

## Pruebas

Todas usan `node:test` y `node:assert` nativos, sin frameworks externos.

| Suite | Pruebas |
| --- | --- |
| Backend | **107** |
| Frontend | **58** |
| Total | **165** |

**Backend:**

```powershell
cd backend
npm test
```

Comprueba, entre otras cosas:

- `GET /api/health` responde HTTP 200 con JSON válido.
- El encabezado `X-Powered-By` no se envía.
- Las rutas inexistentes responden HTTP 404 en JSON.
- Un JSON malformado responde HTTP 400 (`INVALID_JSON`).
- Un cuerpo mayor a 100 KB responde HTTP 413 (`PAYLOAD_TOO_LARGE`).
- Las respuestas de error no exponen detalles internos ni trazas.
- `PORT`, `DB_PORT` y `RECORDINGS_MAX_BYTES` se validan correctamente.
- La validación de cámaras y grabaciones: campos obligatorios, límites, UUID y filtros.
- El CRUD completo, la búsqueda, el filtro y los totales de cámaras.
- La importación real de un video de prueba: FFprobe extrae duración y resolución,
  FFmpeg genera la miniatura y la grabación pasa a `ready`.
- La conversión de un MKV no reproducible a MP4 H.264, con eliminación del archivo
  original solo después de actualizar la fila.
- HTTP Range en la reproducción (200, 206 y 416), miniaturas y edición de metadatos.
- La eliminación de la fila y de sus archivos, y el bloqueo de borrado de una cámara
  con grabaciones.
- Rechazo de archivos sin video, con formato no permitido, contenido falso o tamaño
  excesivo, sin dejar archivos temporales.
- `GET /api/health/media` informa FFmpeg, FFprobe y el almacenamiento real.
- `resolveWithin` rechaza rutas absolutas y path traversal.
- Hash bcrypt, validación de contraseñas, sesiones, cookies HttpOnly/SameSite y CSRF.
- Login correcto/incorrecto, límite de intentos, logout, sesión expirada y revocación.
- Permisos por rol: observador sin escritura, operador sin usuarios/auditoría y admin
  con acceso completo.
- CRUD de usuarios, protección del último administrador, desactivación y restablecimiento
  de contraseñas con revocación de sesiones.
- CRUD de eventos con cámara/grabación, filtros, paginación, permisos y auditoría.
- Protección de la reproducción de video y miniaturas sin perder HTTP Range.
- Cabeceras de seguridad y validadores de usuarios, eventos, auditoría y rate limit.

Las pruebas de integración requieren `TEST_DATABASE_URL` (por defecto la crea
`setup-local.ps1` en `backend/.env`) y **solo se ejecutan si el nombre de la base es
exactamente `vigila_test`**. Cada prueba limpia `audit_log`, `events`, `recordings` y
`cameras` de esa base aislada, conserva los usuarios/sesiones de prueba y usa un
directorio temporal propio para los archivos; nunca escriben en `storage/` ni en la
base de desarrollo. Si la variable no está definida, esas pruebas se omiten.

**Frontend:**

```powershell
cd frontend
npm test
```

Comprueba:

- El servicio de health: respuesta exitosa con latencia, backend apagado, timeout,
  respuesta HTTP con error, respuesta no JSON y estado distinto de `ok`.
- El servicio de PostgreSQL: conexión activa, HTTP 503 como base no disponible,
  backend sin respuesta y respuesta no JSON.
- El servicio de cámaras: construcción de filtros, listado, resumen, alta, edición,
  baja y traducción de errores del backend.
- La validación del formulario de cámaras: campos obligatorios, longitudes,
  normalización y estado administrativo.
- La navegación declarativa, la definición de rutas y los formateadores.
- Las utilidades de grabaciones: duración, tamaño, resolución, fechas y estado.
- La asignación de grabaciones a los cuatro canales y la construcción de filtros de
  la API de grabaciones.
- Las utilidades de eventos y usuarios: etiquetas, estados, contraseñas y formularios.
- La navegación filtrada por rol y la construcción de filtros de eventos, usuarios y
  auditoría.

## Endpoints

| Método | Ruta                          | Descripción                                        |
| ------ | ----------------------------- | -------------------------------------------------- |
| GET    | `/api/health`                 | Estado del servidor HTTP                           |
| GET    | `/api/health/database`        | Estado real de la conexión con PostgreSQL          |
| GET    | `/api/health/media`           | Estado de FFmpeg, FFprobe y almacenamiento local   |
| GET    | `/api/auth/csrf`              | Emite token CSRF de doble envío                    |
| POST   | `/api/auth/login`             | Inicia sesión con CSRF y rate limit                |
| GET    | `/api/auth/me`                | Usuario y rol de la sesión actual                  |
| POST   | `/api/auth/logout`            | Revoca la sesión actual                            |
| GET    | `/api/users`                  | Listado de usuarios (solo admin)                   |
| POST   | `/api/users`                  | Crea una cuenta (solo admin)                       |
| PATCH  | `/api/users/:id`              | Edita rol, estado o datos (solo admin)             |
| PATCH  | `/api/users/:id/password`     | Restablece contraseña y revoca sesiones            |
| GET    | `/api/events`                 | Listado con búsqueda, filtros y paginación         |
| POST   | `/api/events`                 | Registra un evento (admin/operador)                |
| GET    | `/api/events/:id`             | Detalle de un evento                               |
| PATCH  | `/api/events/:id`             | Edita un evento (admin/operador)                   |
| DELETE | `/api/events/:id`             | Elimina un evento (admin/operador)                 |
| GET    | `/api/audit`                  | Registro de auditoría (solo admin)                 |
| GET    | `/api/cameras`                | Listado con búsqueda, filtro y paginación          |
| GET    | `/api/cameras/:id`            | Detalle de una cámara                              |
| POST   | `/api/cameras`                | Registra una cámara (admin/operador)               |
| PUT    | `/api/cameras/:id`            | Actualiza una cámara completa (admin/operador)     |
| DELETE | `/api/cameras/:id`            | Elimina una cámara (admin/operador)                |
| GET    | `/api/recordings`             | Listado con búsqueda, filtros y paginación         |
| POST   | `/api/recordings`             | Importa un video (admin/operador, 202)             |
| GET    | `/api/recordings/:id`         | Detalle de una grabación                           |
| PATCH  | `/api/recordings/:id`         | Edita título, cámara o fecha (admin/operador)      |
| DELETE | `/api/recordings/:id`         | Elimina la fila y sus archivos locales             |
| GET    | `/api/recordings/:id/video`   | Sirve el video con HTTP Range (autenticado)        |
| GET    | `/api/recordings/:id/thumbnail` | Sirve la miniatura JPEG (autenticado)            |

Todos los recursos salvo `/api/health*`, `/api/auth/csrf` y `/api/auth/login` exigen
sesión. Los métodos de escritura exigen además CSRF y rol suficiente.

Respuesta de ejemplo de `GET /api/health`:

```json
{
  "status": "ok",
  "service": "vigila-backend",
  "version": "1.0.0",
  "environment": "development",
  "uptimeSeconds": 12.4,
  "timestamp": "2026-11-26T16:53:26.646Z"
}
```

Respuesta de ejemplo de `GET /api/health/media`:

```json
{
  "status": "ok",
  "media": {
    "ffmpeg": { "available": true, "version": "9.1" },
    "ffprobe": { "available": true, "version": "9.1" }
  },
  "storage": {
    "recordingsCount": 1,
    "recordingsSizeBytes": 48213,
    "availableBytes": 105906176000,
    "totalBytes": 255203758080,
    "writable": true
  },
  "checkedAt": "2026-11-27T10:00:00.000Z"
}
```

Respuesta de ejemplo de `GET /api/recordings`:

```json
{
  "data": [
    {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "cameraId": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      "cameraName": "Entrada principal",
      "title": "Patio",
      "originalName": "patio.mp4",
      "format": "mp4",
      "mimeType": "video/mp4",
      "sizeBytes": 48213,
      "durationSeconds": 1.2,
      "width": 160,
      "height": 90,
      "status": "ready",
      "errorMessage": null,
      "recordedAt": "2026-11-20T10:00:00.000Z",
      "createdAt": "2026-11-27T10:00:00.000Z",
      "updatedAt": "2026-11-27T10:00:02.000Z",
      "videoUrl": "/api/recordings/7c9e6679-7425-40de-944b-e07fc1f90ae7/video",
      "thumbnailUrl": "/api/recordings/7c9e6679-7425-40de-944b-e07fc1f90ae7/thumbnail"
    }
  ],
  "meta": {
    "total": 1,
    "ready": 1,
    "processing": 0,
    "failed": 0,
    "totalSizeBytes": 48213,
    "filtered": 1,
    "limit": 24,
    "offset": 0
  }
}
```

Filtros de `GET /api/recordings`: `search` (título o nombre original), `cameraId`,
`from` y `to` (fecha `YYYY-MM-DD` o ISO), `status` (`processing`, `ready` o `failed`),
`limit` (1-100, por defecto 24) y `offset` (por defecto 0). Todas las consultas usan
parámetros enlazados y la búsqueda escapa los comodines de `LIKE`.

Filtros de `GET /api/events`: `search`, `cameraId`, `recordingId`, `type`, `severity`,
`status`, `from`, `to`, `limit` (1-100, por defecto 25) y `offset`.

Filtros de `GET /api/users`: `search`, `role`, `active` (`true`/`false`), `limit`
(1-100, por defecto 25) y `offset`.

Filtros de `GET /api/audit`: `search`, `action`, `userId`, `from`, `to`, `limit`
(1-200, por defecto 50) y `offset`.

### Importación de una grabación

`POST /api/recordings` recibe `multipart/form-data`:

| Campo        | Obligatorio | Descripción                                  |
| ------------ | ----------- | -------------------------------------------- |
| `video`      | sí          | Único archivo de video                       |
| `cameraId`   | sí          | UUID de una cámara existente                 |
| `title`      | no          | Máximo 180 caracteres; si falta se deriva del nombre |
| `recordedAt` | no          | Fecha ISO; si falta se usa la fecha actual   |

La respuesta es `202 Accepted` con la grabación en estado `processing` y el encabezado
`Location`. El procesamiento continúa en segundo plano.

Códigos de error (siempre en JSON, sin detalles internos):

| Situación                              | HTTP | `code`                    |
| -------------------------------------- | ---- | ------------------------- |
| Datos de cámara o grabación inválidos  | 400  | `VALIDATION_ERROR`        |
| Identificador que no es UUID           | 400  | `INVALID_CAMERA_ID` / `INVALID_RECORDING_ID` |
| Cámara inexistente                     | 404  | `CAMERA_NOT_FOUND`        |
| Grabación inexistente                  | 404  | `RECORDING_NOT_FOUND`     |
| Falta el archivo de video              | 400  | `VIDEO_REQUIRED`          |
| Formato no permitido                   | 400  | `UNSUPPORTED_VIDEO_FORMAT` |
| Archivo vacío                          | 400  | `EMPTY_VIDEO`             |
| Contenido no coincide con la extensión | 400  | `INVALID_VIDEO_CONTENT`   |
| Carga multipart inválida               | 400  | `INVALID_UPLOAD`          |
| Video mayor al límite                  | 413  | `VIDEO_TOO_LARGE`         |
| Grabación aún no procesada             | 409  | `RECORDING_NOT_READY`     |
| Archivo o miniatura ausente            | 404  | `RECORDING_FILE_NOT_FOUND` / `THUMBNAIL_NOT_FOUND` |
| Rango HTTP inválido                    | 416  | `INVALID_RANGE`           |
| Cámara con grabaciones                 | 409  | `CAMERA_HAS_RECORDINGS`   |
| Cámara con eventos                     | 409  | `CAMERA_HAS_EVENTS`       |
| Nombre de cámara duplicado             | 409  | `CAMERA_NAME_CONFLICT`    |
| Sin sesión                             | 401  | `UNAUTHENTICATED`         |
| Sesión expirada o revocada             | 401  | `SESSION_EXPIRED` / `ACCOUNT_DISABLED` |
| Credenciales incorrectas               | 401  | `INVALID_CREDENTIALS`     |
| Rol sin permiso                        | 403  | `FORBIDDEN`               |
| CSRF ausente o incorrecto              | 403  | `CSRF_INVALID`            |
| Demasiados intentos de login           | 429  | `TOO_MANY_ATTEMPTS`       |
| Último administrador activo            | 409  | `LAST_ADMIN`              |
| Correo de usuario duplicado            | 409  | `USER_EMAIL_CONFLICT`     |
| Usuario o evento inexistente           | 404  | `USER_NOT_FOUND` / `EVENT_NOT_FOUND` |
| Grabación de otra cámara en un evento  | 400  | `RECORDING_CAMERA_MISMATCH` |
| JSON malformado                        | 400  | `INVALID_JSON`            |
| Cuerpo JSON mayor a 100 KB             | 413  | `PAYLOAD_TOO_LARGE`       |
| Base de datos no disponible            | 503  | `DATABASE_UNAVAILABLE`    |
| Ruta inexistente                       | 404  | `NOT_FOUND`               |
| Error interno inesperado               | 500  | `INTERNAL_ERROR`          |

## Puertos

| Servicio   | Puerto | URL                            |
| ---------- | ------ | ------------------------------ |
| Frontend   | 5173   | http://127.0.0.1:5173/         |
| Backend    | 3000   | http://127.0.0.1:3000/         |
| PostgreSQL | 5433   | 127.0.0.1:5433 (base `vigila`) |

El frontend usa un proxy de Vite: toda solicitud a `/api/...` se reenvía a
`http://127.0.0.1:3000`, por lo que no se necesita CORS en desarrollo.

## Variables de entorno del backend

El backend funciona sin archivo `.env` para las rutas de health. Las funciones de base
de datos requieren configurarlo. La forma recomendada es ejecutar
`database/setup-local.ps1`, que genera el archivo con una contraseña aleatoria.
`backend/.env.example` muestra todas las claves sin credenciales reales.

| Variable              | Valor por defecto | Descripción                              |
| --------------------- | ----------------- | ---------------------------------------- |
| `PORT`                | `3000`            | Puerto HTTP (entero de 1 a 65535)        |
| `HOST`                | `127.0.0.1`       | Interfaz de red donde escucha            |
| `NODE_ENV`            | `development`     | Entorno publicado en `GET /api/health`   |
| `DB_HOST`             | `127.0.0.1`       | Host de PostgreSQL                       |
| `DB_PORT`             | `5433`            | Puerto de PostgreSQL                     |
| `DB_NAME`             | `vigila`          | Base de datos de desarrollo              |
| `DB_USER`             | `vigila_app`      | Rol de aplicación con permisos limitados |
| `DB_PASSWORD`         | vacío             | Contraseña del rol (solo en `.env`)      |
| `DATABASE_URL`        | no definida       | Cadena completa; tiene prioridad         |
| `TEST_DATABASE_URL`   | no definida       | Base aislada para pruebas (`vigila_test`) |
| `STORAGE_ROOT`        | `<raíz>/storage`  | Directorio raíz de grabaciones           |
| `RECORDINGS_MAX_BYTES`| `262144000`       | Tamaño máximo por video (250 MB)         |
| `FFMPEG_PATH`         | `ffmpeg`          | Ejecutable o ruta de FFmpeg              |
| `FFPROBE_PATH`        | `ffprobe`         | Ejecutable o ruta de FFprobe             |
| `FFMPEG_CONCURRENCY`  | `2`               | FFmpeg simultáneos en la cola (1-4)      |
| `PROCESSING_STALE_MINUTES` | `15`        | Umbral para reencolar `processing`       |
| `SESSION_TTL_HOURS`   | `8`               | Duración de la sesión en horas (1-168)   |
| `BCRYPT_ROUNDS`       | `12`              | Coste bcrypt (10-14)                     |
| `COOKIE_SECURE`       | `false`           | Cookies `Secure` para HTTPS futuro       |

El archivo `.env` está excluido de Git. `.env.example` no contiene credenciales.

## Seguridad

Medidas aplicadas en este prototipo local:

- El backend escucha únicamente en `127.0.0.1`.
- No se envía el encabezado `X-Powered-By`.
- El cuerpo de las solicitudes JSON está limitado a 100 KB.
- Los errores responden en JSON con mensajes genéricos (sin trazas ni detalles internos).
- Las credenciales se leen de variables de entorno y nunca se versionan.
- El rol `vigila_app` no es superusuario, no crea bases ni roles y tiene límite de
  conexiones; solo es propietario de `vigila` y `vigila_test`.
- Las bases no permiten conexiones de `PUBLIC`.
- Todas las consultas SQL usan parámetros enlazados y la búsqueda escapa comodines.
- La validación de datos se aplica en el frontend y se repite en el backend.
- Las subidas usan un nombre temporal generado por el servidor y un límite de tamaño
  aplicado por Multer y por la validación del backend.
- El tipo de video se comprueba por extensión y por firma binaria, no por el
  `Content-Type` declarado.
- Las rutas de almacenamiento se resuelven con `resolveWithin`, que rechaza rutas
  absolutas, segmentos `..`, cadenas vacías y caracteres nulos.
- FFmpeg y FFprobe se ejecutan con `spawn` y `shell: false`, con argumentos en arreglo
  y tiempos máximos de ejecución. Los nombres originales nunca se interpolan en
  comandos.
- La reproducción usa HTTP Range validado; un rango inválido responde 416.
- Las rutas internas de almacenamiento no se devuelven en la API.
- Contraseñas con bcrypt; la API nunca devuelve hashes.
- Límite de contraseña de 72 bytes para evitar el truncamiento de bcrypt.
- Sesiones opacas en PostgreSQL: solo se guarda SHA-256 del token y del CSRF.
- Cookies de sesión `HttpOnly` y `SameSite=Lax`; `Secure` configurable para HTTPS.
- CSRF de doble envío en todas las operaciones que modifican datos, con rotación al
  iniciar sesión y verificación contra la sesión.
- Límite de intentos fallidos de login (5 por 15 minutos por IP+correo).
- Autorización por rol comprobada en el backend; observador sin escritura y operador sin
  usuarios ni auditoría.
- Revocación de sesiones al desactivar cuentas o restablecer contraseñas.
- El último administrador activo no puede desactivarse ni degradarse.
- Cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, `Cross-Origin-Resource-Policy` y CSP restrictiva; HSTS cuando
  el despliegue es HTTPS/Secure.
- La reproducción de videos y miniaturas también exige sesión, sin perder HTTP Range.
- Auditoría de acciones sin contraseñas, hashes ni tokens.
- La cola limita FFmpeg simultáneos y recupera trabajos interrumpidos sin tocar los recientes.
- `npm audit` sin vulnerabilidades conocidas en backend ni frontend al preparar 1.0.0.
- `storage/`, los videos, las miniaturas, los archivos temporales y `.env` están
  excluidos de Git.

Pendiente para una etapa posterior: despliegue HTTPS real, limitación distribuida de
peticiones, rotación de secretos y una política de respaldo/restauración. El prototipo
sigue siendo exclusivamente local.

## Limitaciones conocidas

- No hay transmisión en directo, RTSP ni conexión con cámaras físicas.
- No hay reconocimiento facial ni detección de personas con inteligencia artificial.
- No hay despliegue en AWS ni uso de Docker; la arquitectura cloud es una propuesta
  académica.
- El limitador de intentos de login es en memoria del proceso; se reinicia con el
  servidor y no se comparte entre instancias.
- El procesamiento multimedia corre en el mismo proceso del backend. Si el servidor se
  reinicia durante el procesamiento, una grabación puede quedar en `processing` y
  requiere volver a importarla o corregir su estado manualmente.
- La asignación de canales del monitor se guarda solo en el navegador.
- Los videos se identifican siempre como grabaciones locales, no como señales en vivo.
- Las sesiones no se sincronizan entre dispositivos; cada navegador obtiene la suya.

## Solución de problemas

- **"El puerto 3000 ya está en uso"**: identifica y cierra el proceso que lo ocupa.
  ```powershell
  netstat -ano | findstr :3000
  taskkill /PID <PID> /F
  ```
- **"Port 5173 is already in use"**: Vite usa `strictPort: true` y falla en lugar de
  cambiar de puerto. Cierra el proceso anterior (misma técnica con `:5173`).
- **La pantalla muestra "Backend sin conexión"**: el backend no está en ejecución.
  Inicia la Terminal 1 y pulsa "Reintentar" en Configuración.
- **PostgreSQL aparece "Sin conexión"**: comprueba que el servicio esté activo en el
  puerto 5433 (`pg_isready -h 127.0.0.1 -p 5433`), que `backend/.env` exista y que se
  hayan aplicado las migraciones con `npm run db:migrate`.
- **`npm run db:migrate` indica que una migración cambió**: no edites archivos ya
  aplicados; crea una migración nueva con otro número.
- **Las pruebas de integración se omiten**: falta `TEST_DATABASE_URL` en `backend/.env`
  o el nombre de la base no es exactamente `vigila_test`. Ejecuta
  `database/setup-local.ps1`.
- **Una grabación queda en `failed`**: revisa que `ffmpeg` y `ffprobe` estén en el
  `PATH` y que `/api/health/media` los detecte. El mensaje de la tarjeta no expone
  rutas ni detalles internos.
- **No se puede reproducir un video**: espera a que la tarjeta indique "Disponible".
  Los formatos no compatibles se convierten a MP4 durante el procesamiento.
- **No se puede iniciar sesión**: verifica que aplicaste `003_create_auth.sql` y que
  existe un administrador. Si no existe, ejecuta `npm run create-admin` en `backend`.
- **El login responde 403 `CSRF_INVALID`**: recarga la página para obtener un token CSRF
  nuevo; no uses peticiones manuales sin cookie y encabezado `X-CSRF-Token`.
- **El login responde 429**: espera 15 minutos o reinicia el backend local para limpiar
  el limitador en memoria.
- **Una vista responde 403 `FORBIDDEN`**: el rol de la cuenta no tiene permiso; un
  administrador debe ajustarlo en `/usuarios`.
- **La sesión se cierra sola**: la cuenta fue desactivada, la contraseña restablecida o
  la sesión expiró; vuelve a iniciar sesión.
- **El cambio de puerto del backend no se refleja**: actualiza `target` del proxy en
  `frontend/vite.config.js` y reinicia Vite.
