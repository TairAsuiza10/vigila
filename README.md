# VIGILA

Sistema de Gestión y Videovigilancia con Arquitectura Escalable en la Nube.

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

Autenticación, eventos y usuarios aún no están implementados. Las cámaras son registros
administrativos simulados: no hay conexiones físicas, RTSP ni streaming. Las
grabaciones son archivos locales importados manualmente y **nunca** se presentan como
transmisiones en directo.

## Estructura

```
VIGILA/
├── backend/          API REST (Node.js + Express)
│   ├── src/
│   │   ├── config/       Lectura y validación de variables de entorno
│   │   ├── controllers/  Manejo HTTP de cada recurso
│   │   ├── db/           Pool de PostgreSQL y ejecutor de migraciones
│   │   ├── errors/       Errores de aplicación seguros
│   │   ├── media/        Validación de video y ejecución de FFmpeg/FFprobe
│   │   ├── repositories/ Consultas SQL parametrizadas
│   │   ├── routes/       Definición de rutas de la API
│   │   ├── services/     Procesamiento de grabaciones en segundo plano
│   │   ├── storage/      Resolución segura de rutas y métricas del almacenamiento
│   │   ├── validators/   Validación de datos de entrada
│   │   ├── app.js        Configuración de Express
│   │   └── server.js     Arranque del servidor HTTP
│   ├── test/         Pruebas automatizadas con node:test
│   └── .env.example  Variables de entorno de ejemplo, sin credenciales reales
├── frontend/         Interfaz de usuario (React + Vite)
│   ├── src/
│   │   ├── app/         Router y definición declarativa de rutas
│   │   ├── components/  Componentes reutilizables (ui/, dashboard/, cameras/,
│   │   │                recordings/, system/)
│   │   ├── config/      Fuente única de navegación y rutas
│   │   ├── context/     Estado compartido del backend y de PostgreSQL
│   │   ├── hooks/       Hooks personalizados (cámaras, grabaciones, multimedia)
│   │   ├── layouts/     Shell: menú lateral y barra superior
│   │   ├── pages/       Una vista por ruta
│   │   ├── services/    Comunicación con la API
│   │   ├── styles/      CSS propio por capas (tokens, base, layout, componentes, páginas)
│   │   └── utils/       Formateadores, validaciones y asignación de canales
│   └── test/         Pruebas automatizadas con node:test
├── database/         Scripts SQL, migraciones y configuración local de PostgreSQL
│   ├── bootstrap.sql     Creación del rol de aplicación y de las bases
│   ├── setup-local.ps1   Configuración asistida y generación de backend/.env
│   └── migrations/       Migraciones versionadas
│       ├── 001_create_cameras.sql
│       └── 002_create_recordings.sql
├── storage/          Almacenamiento local de grabaciones (excluido de Git)
└── docs/             Documentación técnica y arquitectura AWS (pendiente)
```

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
existentes. La migración `001` no se modifica; los cambios de esquema se agregan en
archivos nuevos como `002_create_recordings.sql`.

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

Abrir el navegador en <http://127.0.0.1:5173/>. La pantalla inicial es el dashboard y
muestra el estado real del backend, de PostgreSQL, el total de cámaras y el total de
grabaciones.

Para detener cada servidor, presionar `Ctrl + C` en su terminal.

## Rutas de la interfaz

| Ruta             | Vista                          | Estado                                   |
| ---------------- | ------------------------------ | ---------------------------------------- |
| `/`              | Dashboard                      | Operativo (cámaras y grabaciones reales) |
| `/monitor`       | Monitor de 4 canales           | Operativo con grabaciones locales        |
| `/camaras`       | Gestión de cámaras             | Operativo (CRUD)                         |
| `/grabaciones`   | Grabaciones                    | Operativo (importar, listar, reproducir) |
| `/eventos`       | Registro de eventos            | En desarrollo                            |
| `/usuarios`      | Administración de usuarios     | En desarrollo                            |
| `/configuracion` | Configuración del sistema      | Operativo (backend, PostgreSQL y multimedia) |
| cualquiera otra  | Página no encontrada (404)     | Dentro del layout                        |

Todas las rutas se definen en `frontend/src/config/navigation.js`, que es la única
fuente de verdad para el menú y el árbol de rutas. El estado del backend se consulta
una sola vez mediante `useBackendHealth` dentro de `BackendStatusProvider`, y el de
PostgreSQL mediante `useDatabaseStatus` en el mismo contexto, de modo que navegar
entre vistas no genera solicitudes adicionales a `/api/health` ni a
`/api/health/database`.

Las vistas de módulos pendientes no muestran datos ficticios: los indicadores sin
fuente aparecen como `—` y los canales sin grabación lo indican explícitamente.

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

## Pruebas

Todas usan `node:test` y `node:assert` nativos, sin frameworks externos.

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

Las pruebas de integración requieren `TEST_DATABASE_URL` (por defecto la crea
`setup-local.ps1` en `backend/.env`) y **solo se ejecutan si el nombre de la base es
exactamente `vigila_test`**. Cada prueba limpia `recordings` y `cameras` de esa base
aislada y usa un directorio temporal propio para los archivos; nunca escriben en
`storage/` ni en la base de desarrollo. Si la variable no está definida, esas pruebas
se omiten.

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

## Endpoints

| Método | Ruta                          | Descripción                                        |
| ------ | ----------------------------- | -------------------------------------------------- |
| GET    | `/api/health`                 | Estado del servidor HTTP                           |
| GET    | `/api/health/database`        | Estado real de la conexión con PostgreSQL          |
| GET    | `/api/health/media`           | Estado de FFmpeg, FFprobe y almacenamiento local   |
| GET    | `/api/cameras`                | Listado con búsqueda, filtro y paginación          |
| GET    | `/api/cameras/:id`            | Detalle de una cámara                              |
| POST   | `/api/cameras`                | Registra una cámara                                |
| PUT    | `/api/cameras/:id`            | Actualiza una cámara completa                      |
| DELETE | `/api/cameras/:id`            | Elimina una cámara                                 |
| GET    | `/api/recordings`             | Listado con búsqueda, filtros y paginación         |
| POST   | `/api/recordings`             | Importa un video (multipart, responde 202)         |
| GET    | `/api/recordings/:id`         | Detalle de una grabación                           |
| PATCH  | `/api/recordings/:id`         | Edita título, cámara o fecha                       |
| DELETE | `/api/recordings/:id`         | Elimina la fila y sus archivos locales             |
| GET    | `/api/recordings/:id/video`   | Sirve el video con soporte HTTP Range              |
| GET    | `/api/recordings/:id/thumbnail` | Sirve la miniatura JPEG                          |

Respuesta de ejemplo de `GET /api/health`:

```json
{
  "status": "ok",
  "service": "vigila-backend",
  "version": "0.1.0",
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
| Nombre de cámara duplicado             | 409  | `CAMERA_NAME_CONFLICT`    |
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
- `storage/`, los videos, las miniaturas, los archivos temporales y `.env` están
  excluidos de Git.

Pendiente para una etapa posterior: cabeceras adicionales de seguridad
(`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
HSTS, entre otras, habitualmente mediante `helmet`), limitación de peticiones,
autenticación y permisos. Se posponen hasta que exista despliegue o endpoints con
sesiones, para no agregar dependencias innecesarias en esta primera versión.

## Limitaciones conocidas

- No hay transmisión en directo, RTSP ni conexión con cámaras físicas.
- No hay reconocimiento facial ni detección de personas con inteligencia artificial.
- No hay despliegue en AWS ni uso de Docker; la arquitectura cloud es una propuesta
  académica.
- No hay eventos, usuarios ni autenticación implementados.
- El procesamiento multimedia corre en el mismo proceso del backend. Si el servidor se
  reinicia durante el procesamiento, una grabación puede quedar en `processing` y
  requiere volver a importarla o corregir su estado manualmente.
- La asignación de canales del monitor se guarda solo en el navegador.
- Los videos se identifican siempre como grabaciones locales, no como señales en vivo.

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
- **El cambio de puerto del backend no se refleja**: actualiza `target` del proxy en
  `frontend/vite.config.js` y reinicia Vite.
