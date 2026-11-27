# VIGILA

Sistema de Gestion y Videovigilancia con Arquitectura Escalable en la Nube.

## Proyecto academico - SENATI

## Tecnologias

- React 19
- Vite 8
- React Router 8 (navegacion del frontend)
- Lucide React (iconografia)
- Node.js 24
- Express 5
- PostgreSQL 18 (conectado mediante `pg`)
- FFmpeg / FFprobe (aun no integrados)
- AWS (arquitectura propuesta)

## Estado del proyecto

En desarrollo.

Etapas completadas:

1. Frontend (React + Vite) y backend (Express) inicializados, comunicados mediante un
   proxy de desarrollo y un endpoint de verificacion `GET /api/health`.
2. Dashboard e interfaz de gestion: layout con menu lateral, siete rutas navegables,
   vista 404 y estado real del backend compartido mediante un contexto de React.
3. Persistencia en PostgreSQL y gestion de camaras: migraciones versionadas, API REST
   con CRUD completo, vista `/camaras` funcional y estado real de la base de datos en
   el dashboard y en Configuracion.

Autenticacion, grabaciones, eventos y usuarios aun no estan implementados: sus vistas
existen y explican el alcance previsto. Las camaras son registros administrativos
simulados: no hay conexiones fisicas, RTSP ni streaming.

## Estructura

```
VIGILA/
├── backend/          API REST (Node.js + Express)
│   ├── src/
│   │   ├── config/       Lectura y validacion de variables de entorno
│   │   ├── controllers/  Manejo HTTP de cada recurso
│   │   ├── db/           Pool de PostgreSQL y ejecutor de migraciones
│   │   ├── errors/       Errores de aplicacion seguros
│   │   ├── repositories/ Consultas SQL parametrizadas
│   │   ├── routes/       Definicion de rutas de la API
│   │   ├── validators/   Validacion de datos de entrada
│   │   ├── app.js        Configuracion de Express
│   │   └── server.js     Arranque del servidor HTTP
│   └── test/         Pruebas automatizadas con node:test
├── frontend/         Interfaz de usuario (React + Vite)
│   ├── src/
│   │   ├── app/         Router y definicion declarativa de rutas
│   │   ├── components/  Componentes reutilizables (ui/, dashboard/, cameras/, system/)
│   │   ├── config/      Fuente unica de navegacion y rutas
│   │   ├── context/     Estado compartido del backend y de PostgreSQL
│   │   ├── hooks/       Hooks personalizados
│   │   ├── layouts/     Shell: menu lateral y barra superior
│   │   ├── pages/       Una vista por ruta
│   │   ├── services/    Comunicacion con la API
│   │   ├── styles/      CSS propio por capas (tokens, base, layout, componentes, paginas)
│   │   └── utils/       Formateadores y validaciones puras
│   └── test/         Pruebas automatizadas con node:test
├── database/         Scripts SQL, migraciones y configuracion local de PostgreSQL
│   ├── bootstrap.sql     Creacion del rol de aplicacion y de las bases
│   ├── setup-local.ps1   Configuracion asistida y generacion de backend/.env
│   └── migrations/       Migraciones versionadas (001_create_cameras.sql, ...)
├── storage/          Almacenamiento local de grabaciones (pendiente)
└── docs/             Documentacion tecnica y arquitectura AWS (pendiente)
```

## Requisitos

| Herramienta | Version usada |
| ----------- | ------------- |
| Node.js     | 24.22.1       |
| npm         | 11.19.1       |
| PostgreSQL  | 18.3 (puerto 5433) |
| FFmpeg      | 9.1 (aun no integrado) |

## Instalacion

Ejecutar una sola vez, desde PowerShell en la raiz del proyecto:

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

Cada directorio genera su propio `package-lock.json` con las versiones exactas.

## Base de datos local

La aplicacion usa una base exclusiva llamada `vigila` y el rol limitado `vigila_app`.
El script de configuracion crea ambas cosas, crea tambien la base aislada
`vigila_test` para las pruebas de integracion y escribe `backend/.env` con una
contrasena aleatoria. La contrasena administrativa de PostgreSQL se solicita de forma
interactiva y nunca se guarda en el proyecto.

```powershell
cd C:\Users\USUARIO\Proyectos\VIGILA
.\database\setup-local.ps1
```

Si PowerShell bloquea la ejecucion de scripts:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\setup-local.ps1
```

El script imprime solamente el resultado; no muestra contrasenas. Si `backend/.env`
ya existe, se niega a reemplazarlo salvo que se indique `-Force`.

Despues de configurar las credenciales, aplicar las migraciones:

```powershell
cd backend
npm run db:migrate
```

Las migraciones viven en `database/migrations` y se aplican en orden alfabetico dentro
de una transaccion por archivo. La tabla `schema_migrations` guarda el nombre y la
suma SHA-256 de cada migracion aplicada: si un archivo ya aplicado se modifica, el
ejecutor se detiene y pide crear una migracion nueva. Las migraciones son idempotentes
para las tablas (`CREATE TABLE IF NOT EXISTS`) y no eliminan datos existentes.

Si se prefiere una conexion unica, se puede definir `DATABASE_URL` en `backend/.env`;
tiene prioridad sobre `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`.

## Ejecucion en desarrollo (Windows)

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

Si PostgreSQL no esta configurado o no responde, el backend sigue funcionando y lo
informa en la consola. Las rutas de camaras responden HTTP 503 con el codigo
`DATABASE_UNAVAILABLE` mientras la base no este disponible.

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
muestra el estado real del backend, de PostgreSQL y el total de camaras registradas.

Para detener cada servidor, presionar `Ctrl + C` en su terminal.

## Rutas de la interfaz

| Ruta             | Vista                          | Estado                          |
| ---------------- | ------------------------------ | ------------------------------- |
| `/`              | Dashboard                      | Operativo (backend y PostgreSQL) |
| `/monitor`       | Monitor de camaras             | En desarrollo                   |
| `/camaras`       | Gestion de camaras             | Operativo (CRUD)                |
| `/grabaciones`   | Grabaciones                    | En desarrollo                   |
| `/eventos`       | Registro de eventos            | En desarrollo                   |
| `/usuarios`      | Administracion de usuarios     | En desarrollo                   |
| `/configuracion` | Configuracion del sistema      | Operativo (backend y PostgreSQL) |
| cualquiera otra  | Pagina no encontrada (404)     | Dentro del layout               |

Todas las rutas se definen en `frontend/src/config/navigation.js`, que es la unica
fuente de verdad para el menu y el arbol de rutas. El estado del backend se consulta
una sola vez mediante `useBackendHealth` dentro de `BackendStatusProvider`, y el de
PostgreSQL mediante `useDatabaseStatus` en el mismo contexto, de modo que navegar
entre vistas no genera solicitudes adicionales a `/api/health` ni a
`/api/health/database`.

Las vistas de modulos pendientes no muestran datos ficticios: los indicadores sin
fuente aparecen como `—` y los canales de video indican "Sin fuente de video
configurada". Las camaras habilitadas se muestran como estado administrativo, nunca
como transmisiones activas.

## Gestion de camaras

La vista `/camaras` permite:

- Consultar el inventario en una tabla con nombre, ubicacion, descripcion, estado
  administrativo y fecha de actualizacion.
- Buscar por nombre, ubicacion o descripcion, y filtrar por estado.
- Registrar y editar camaras mediante un formulario validado.
- Eliminar una camara con confirmacion explicita.
- Ver estados de carga, error, lista vacia y notificaciones de exito.

El nombre es unico sin distinguir mayusculas ni espacios al final. Los estados
admitidos son `enabled` (habilitada) y `disabled` (deshabilitada); una camara nueva se
crea deshabilitada si no se indica el estado.

## Compilacion del frontend

```powershell
cd frontend
npm run build      # genera dist/
npm run preview    # sirve la version compilada en http://127.0.0.1:4173/
```

El resultado de la compilacion queda en `frontend/dist/` (ignorado por Git).

Tanto el servidor de desarrollo como `vite preview` devuelven `index.html` para rutas
profundas, por lo que `/configuracion` funciona al recargar. Si en el futuro se publica
en un hosting estatico, habra que configurar la reescritura de todas las rutas hacia
`index.html`.

## Pruebas

Todas usan `node:test` y `node:assert` nativos, sin frameworks externos.

**Backend:**

```powershell
cd backend
npm test
```

Comprueba:

- `GET /api/health` responde HTTP 200 con JSON valido.
- El encabezado `X-Powered-By` no se envia.
- Las rutas inexistentes responden HTTP 404 en JSON.
- Un JSON malformado responde HTTP 400 (`INVALID_JSON`).
- Un cuerpo mayor a 100 KB responde HTTP 413 (`PAYLOAD_TOO_LARGE`).
- Las respuestas de error no exponen detalles internos ni trazas.
- `PORT` y `DB_PORT` se validan correctamente.
- La validacion de camaras: campos obligatorios, limites, estado, UUID y filtros.
- El CRUD completo, la busqueda, el filtro y los totales de camaras.
- El nombre duplicado responde HTTP 409 y el identificador invalido HTTP 400.
- `GET /api/health/database` confirma la conexion sin exponer credenciales.

Las pruebas de integracion requieren `TEST_DATABASE_URL` (por defecto la crea
`setup-local.ps1` en `backend/.env`) y solo se ejecutan si el nombre de la base
contiene `test`, para no tocar nunca la base de desarrollo. Cada prueba limpia la tabla
`cameras` de esa base aislada. Si la variable no esta definida, esas pruebas se omiten.

**Frontend:**

```powershell
cd frontend
npm test
```

Comprueba:

- El servicio de health: respuesta exitosa con latencia, backend apagado, timeout,
  respuesta HTTP con error, respuesta no JSON y estado distinto de `ok`.
- El servicio de PostgreSQL: conexion activa, HTTP 503 como base no disponible,
  backend sin respuesta y respuesta no JSON.
- El servicio de camaras: construccion de filtros, listado, resumen, alta, edicion,
  baja y traduccion de errores del backend.
- La validacion del formulario: campos obligatorios, longitudes, normalizacion y
  estado administrativo.
- La navegacion declarativa, la definicion de rutas y los formateadores.

## Endpoints

| Metodo | Ruta                   | Descripcion                                   |
| ------ | ---------------------- | --------------------------------------------- |
| GET    | `/api/health`          | Estado del servidor HTTP                      |
| GET    | `/api/health/database` | Estado real de la conexion con PostgreSQL     |
| GET    | `/api/cameras`         | Listado con busqueda, filtro y paginacion     |
| GET    | `/api/cameras/:id`     | Detalle de una camara                         |
| POST   | `/api/cameras`         | Registra una camara                           |
| PUT    | `/api/cameras/:id`     | Actualiza una camara completa                 |
| DELETE | `/api/cameras/:id`     | Elimina una camara                            |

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

Respuesta de ejemplo de `GET /api/health/database`:

```json
{
  "status": "ok",
  "database": {
    "connected": true,
    "latencyMs": 3,
    "serverVersion": "18.3",
    "checkedAt": "2026-11-26T16:53:26.646Z"
  }
}
```

Respuesta de ejemplo de `GET /api/cameras`:

```json
{
  "data": [
    {
      "id": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      "name": "Entrada principal",
      "location": "Puerta 1",
      "description": "Camara simulada de prueba",
      "status": "enabled",
      "createdAt": "2026-11-26T16:40:00.000Z",
      "updatedAt": "2026-11-26T16:40:00.000Z"
    }
  ],
  "meta": {
    "total": 1,
    "enabled": 1,
    "disabled": 0,
    "filtered": 1,
    "limit": 50,
    "offset": 0
  }
}
```

Filtros de `GET /api/cameras`: `search` (texto), `status` (`enabled` o `disabled`),
`limit` (1-100, por defecto 50) y `offset` (por defecto 0). Todas las consultas usan
parametros enlazados, nunca concatenacion de valores.

Codigos de error (siempre en JSON, sin detalles internos):

| Situacion                        | HTTP | `code`                 |
| -------------------------------- | ---- | ---------------------- |
| Datos de camara invalidos        | 400  | `VALIDATION_ERROR`     |
| Identificador no UUID            | 400  | `INVALID_CAMERA_ID`    |
| Camara inexistente               | 404  | `CAMERA_NOT_FOUND`     |
| Nombre de camara duplicado       | 409  | `CAMERA_NAME_CONFLICT` |
| JSON malformado                  | 400  | `INVALID_JSON`         |
| Cuerpo mayor a 100 KB            | 413  | `PAYLOAD_TOO_LARGE`    |
| Base de datos no disponible      | 503  | `DATABASE_UNAVAILABLE` |
| Ruta inexistente                 | 404  | `NOT_FOUND`            |
| Error interno inesperado         | 500  | `INTERNAL_ERROR`       |

## Puertos

| Servicio   | Puerto | URL                          |
| ---------- | ------ | ---------------------------- |
| Frontend   | 5173   | http://127.0.0.1:5173/       |
| Backend    | 3000   | http://127.0.0.1:3000/       |
| PostgreSQL | 5433   | 127.0.0.1:5433 (base `vigila`) |

El frontend usa un proxy de Vite: toda solicitud a `/api/...` se reenvia a
`http://127.0.0.1:3000`, por lo que no se necesita CORS en desarrollo.

## Variables de entorno del backend

El backend funciona sin archivo `.env` para las rutas de health. Las funciones de base
de datos requieren configurarlo. La forma recomendada es ejecutar
`database/setup-local.ps1`, que genera el archivo con una contrasena aleatoria.

| Variable            | Valor por defecto | Descripcion                              |
| ------------------- | ----------------- | ---------------------------------------- |
| `PORT`              | `3000`            | Puerto HTTP (entero de 1 a 65535)        |
| `HOST`              | `127.0.0.1`       | Interfaz de red donde escucha            |
| `NODE_ENV`          | `development`     | Entorno publicado en `GET /api/health`   |
| `DB_HOST`           | `127.0.0.1`       | Host de PostgreSQL                       |
| `DB_PORT`           | `5433`            | Puerto de PostgreSQL                     |
| `DB_NAME`           | `vigila`          | Base de datos de desarrollo              |
| `DB_USER`           | `vigila_app`      | Rol de aplicacion con permisos limitados |
| `DB_PASSWORD`       | vacio             | Contrasena del rol (solo en `.env`)      |
| `DATABASE_URL`      | no definida       | Cadena completa; tiene prioridad         |
| `TEST_DATABASE_URL` | no definida       | Base aislada para pruebas de integracion |

El archivo `.env` esta excluido de Git. `.env.example` no contiene credenciales.

## Seguridad

Medidas ya aplicadas en este prototipo local:

- El backend escucha unicamente en `127.0.0.1`.
- No se envia el encabezado `X-Powered-By`.
- El cuerpo de las solicitudes JSON esta limitado a 100 KB.
- Los errores responden en JSON con mensajes genericos (sin trazas ni detalles internos).
- Las credenciales se leen de variables de entorno y nunca se versionan.
- El rol `vigila_app` no es superusuario, no crea bases ni roles y tiene limite de
  conexiones; solo es propietario de `vigila` y `vigila_test`.
- Las bases no permiten conexiones de `PUBLIC`.
- Todas las consultas SQL usan parametros enlazados y la busqueda escapa comodines.
- La validacion de datos se aplica en el frontend y se repite en el backend.

Pendiente para una etapa posterior: las cabeceras adicionales de seguridad
(`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
HSTS, entre otras, habitualmente mediante `helmet`) y la limitacion de peticiones.
Se posponen hasta que exista despliegue o endpoints con autenticacion, para no
agregar dependencias en esta primera version.

## Solucion de problemas

- **"El puerto 3000 ya esta en uso"**: identifica y cierra el proceso que lo ocupa.
  ```powershell
  netstat -ano | findstr :3000
  taskkill /PID <PID> /F
  ```
- **"Port 5173 is already in use"**: Vite usa `strictPort: true` y falla en lugar de
  cambiar de puerto. Cierra el proceso anterior (misma tecnica con `:5173`).
- **La pantalla muestra "Backend sin conexion"**: el backend no esta en ejecucion. Inicia
  la Terminal 1 y pulsa "Reintentar" en Configuracion.
- **PostgreSQL aparece "Sin conexion"**: comprueba que el servicio este activo en el
  puerto 5433 (`pg_isready -h 127.0.0.1 -p 5433`), que `backend/.env` exista y que se
  hayan aplicado las migraciones con `npm run db:migrate`.
- **`npm run db:migrate` indica que una migracion cambio**: no edites archivos ya
  aplicados; crea una migracion nueva con otro numero.
- **Las pruebas de integracion se omiten**: falta `TEST_DATABASE_URL` en `backend/.env`
  o el nombre de la base no contiene `test`. Ejecuta `database/setup-local.ps1`.
- **El cambio de puerto del backend no se refleja**: actualiza `target` del proxy en
  `frontend/vite.config.js` y reinicia Vite.
