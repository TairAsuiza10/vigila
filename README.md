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
- PostgreSQL (aun no conectado)
- FFmpeg / FFprobe (aun no integrados)
- AWS (arquitectura propuesta)

## Estado del proyecto

En desarrollo.

Etapas completadas:

1. Frontend (React + Vite) y backend (Express) inicializados, comunicados mediante un
   proxy de desarrollo y un endpoint de verificacion `GET /api/health`.
2. Dashboard e interfaz de gestion: layout con menu lateral, siete rutas navegables,
   vista 404 y estado real del backend compartido mediante un contexto de React.

PostgreSQL, autenticacion, camaras, grabaciones, eventos y usuarios aun no estan
implementados: sus vistas existen y explican el alcance previsto.

## Estructura

```
VIGILA/
├── backend/          API REST (Node.js + Express)
│   ├── src/
│   │   ├── config/   Lectura y validacion de variables de entorno
│   │   ├── routes/   Definicion de rutas de la API
│   │   ├── app.js    Configuracion de Express
│   │   └── server.js Arranque del servidor HTTP
│   └── test/         Pruebas automatizadas con node:test
├── frontend/         Interfaz de usuario (React + Vite)
│   ├── src/
│   │   ├── app/         Router y definicion declarativa de rutas
│   │   ├── components/  Componentes reutilizables (ui/, dashboard/, system/)
│   │   ├── config/      Fuente unica de navegacion y rutas
│   │   ├── context/     Estado compartido del backend
│   │   ├── hooks/       Hooks personalizados
│   │   ├── layouts/     Shell: menu lateral y barra superior
│   │   ├── pages/       Una vista por ruta
│   │   ├── services/    Comunicacion con la API
│   │   ├── styles/      CSS propio por capas (tokens, base, layout, componentes, paginas)
│   │   └── utils/       Formateadores puros
│   └── test/         Pruebas automatizadas con node:test
├── database/         Scripts SQL y migraciones (pendiente)
├── storage/          Almacenamiento local de grabaciones (pendiente)
└── docs/             Documentacion tecnica y arquitectura AWS (pendiente)
```

## Requisitos

| Herramienta | Version usada |
| ----------- | ------------- |
| Node.js     | 24.22.1       |
| npm         | 11.19.1       |
| PostgreSQL  | 18.3 (aun no conectado al proyecto) |

## Instalacion

Ejecutar una sola vez, desde PowerShell en la raiz del proyecto:

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

Cada directorio genera su propio `package-lock.json` con las versiones exactas.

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
```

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
muestra el estado real de la conexion con el backend.

Para detener cada servidor, presionar `Ctrl + C` en su terminal.

## Rutas de la interfaz

| Ruta             | Vista                          | Estado                       |
| ---------------- | ------------------------------ | ---------------------------- |
| `/`              | Dashboard                      | Operativo (datos de health)  |
| `/monitor`       | Monitor de camaras             | En desarrollo                |
| `/camaras`       | Gestion de camaras             | En desarrollo                |
| `/grabaciones`   | Grabaciones                    | En desarrollo                |
| `/eventos`       | Registro de eventos            | En desarrollo                |
| `/usuarios`      | Administracion de usuarios     | En desarrollo                |
| `/configuracion` | Configuracion del sistema      | Operativo (datos de health)  |
| cualquiera otra  | Pagina no encontrada (404)     | Dentro del layout            |

Todas las rutas se definen en `frontend/src/config/navigation.js`, que es la unica
fuente de verdad para el menu y el arbol de rutas. El estado del backend se consulta
una sola vez mediante `useBackendHealth` dentro de `BackendStatusProvider`, de modo que
navegar entre vistas no genera solicitudes adicionales a `/api/health`.

Las vistas de modulos pendientes no muestran datos ficticios: los indicadores sin
fuente aparecen como `—` y los canales de video indican "Sin fuente de video
configurada". El estado de las integraciones se muestra como "Pendiente de
integracion".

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
- `PORT` se valida correctamente (valor por defecto, rango 1-65535, rechazo de texto).

**Frontend:**

```powershell
cd frontend
npm test
```

Comprueba:

- El servicio que consulta la API: respuesta exitosa con latencia, backend apagado,
  timeout, respuesta HTTP con error, respuesta no JSON y estado distinto de `ok`.
- La navegacion declarativa: agrupacion en Monitoreo y Administracion, rutas unicas y
  absolutas, dashboard como ruta inicial, iconos permitidos y `findNavItemByPath`.
- La definicion de rutas: una ruta por modulo, un unico comodigo 404, sin duplicados y
  dashboard como ruta indice del layout.
- Los formateadores: `formatUptime`, `formatTimestamp` y `formatLatency`, incluidos los
  valores invalidos que deben devolver `—`.

## Endpoints

| Metodo | Ruta          | Descripcion                          |
| ------ | ------------- | ------------------------------------ |
| GET    | `/api/health` | Estado del servidor y de la conexion |

Respuesta de ejemplo:

```json
{
  "status": "ok",
  "service": "vigila-backend",
  "version": "0.1.0",
  "environment": "development",
  "uptimeSeconds": 12.4,
  "timestamp": "2026-11-25T16:53:26.646Z"
}
```

Codigos de error (siempre en JSON, sin detalles internos):

| Situacion                  | HTTP | `code`              |
| -------------------------- | ---- | ------------------- |
| JSON malformado            | 400  | `INVALID_JSON`      |
| Cuerpo mayor a 100 KB      | 413  | `PAYLOAD_TOO_LARGE` |
| Ruta inexistente           | 404  | `NOT_FOUND`         |
| Error interno inesperado   | 500  | `INTERNAL_ERROR`    |

## Puertos

| Servicio   | Puerto | URL                          |
| ---------- | ------ | ---------------------------- |
| Frontend   | 5173   | http://127.0.0.1:5173/       |
| Backend    | 3000   | http://127.0.0.1:3000/       |
| PostgreSQL | 5433   | (reservado, aun no conectado)|

El frontend usa un proxy de Vite: toda solicitud a `/api/...` se reenvia a
`http://127.0.0.1:3000`, por lo que no se necesita CORS en desarrollo.

## Variables de entorno del backend

El backend funciona sin archivo `.env` usando valores por defecto. Para personalizarlo:

```powershell
cd backend
Copy-Item .env.example .env
```

| Variable | Valor por defecto | Descripcion                        |
| -------- | ----------------- | ---------------------------------- |
| `PORT`   | `3000`            | Puerto HTTP (entero de 1 a 65535)  |
| `HOST`   | `127.0.0.1`       | Interfaz de red donde escucha      |

El archivo `.env` esta excluido de Git. `.env.example` no contiene credenciales.

## Seguridad

Medidas ya aplicadas en este prototipo local:

- El backend escucha unicamente en `127.0.0.1`.
- No se envia el encabezado `X-Powered-By`.
- El cuerpo de las solicitudes JSON esta limitado a 100 KB.
- Los errores responden en JSON con mensajes genericos (sin trazas ni detalles internos).
- Las credenciales se leen de variables de entorno y nunca se versionan.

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
- **El cambio de puerto del backend no se refleja**: actualiza `target` del proxy en
  `frontend/vite.config.js` y reinicia Vite.
