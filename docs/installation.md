# Instalación y ejecución local — VIGILA 1.0.0

## 1. Requisitos

| Herramienta | Versión de referencia |
| --- | --- |
| Windows | 11 Pro |
| Node.js | 24.x (probado con 24.22.1) |
| npm | 11.x (probado con 11.19.1) |
| PostgreSQL | 18.x (puerto 5433) |
| FFmpeg / FFprobe | 9.1 en el `PATH` |
| Git | Cualquier versión reciente |

No se requiere Docker, AWS ni servicios de pago.

## 2. Obtener el proyecto

```powershell
git clone https://github.com/TairAsuiza10/vigila.git
cd vigila
git checkout develop
```

Para desarrollo, crear una rama `feature/*`; no trabajar directamente en `main` ni
`develop`.

## 3. Instalar dependencias

```powershell
cd backend
npm ci

cd ..\frontend
npm ci
```

## 4. Configurar PostgreSQL

La forma recomendada:

```powershell
cd C:\ruta\a\VIGILA
.\database\setup-local.ps1
```

El script:

1. Crea el rol limitado `vigila_app`.
2. Crea las bases `vigila` y `vigila_test`.
3. Genera una contraseña aleatoria y escribe `backend/.env`.
4. No imprime credenciales.

Si PowerShell bloquea scripts:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\setup-local.ps1
```

También se puede copiar `backend/.env.example` como `backend/.env` y completar
`DB_PASSWORD` manualmente.

## 5. Aplicar migraciones

```powershell
cd backend
npm run db:migrate
```

Deben quedar aplicadas las migraciones `001` a `004`. El ejecutor verifica checksums y
no vuelve a aplicar migraciones ya registradas.

## 6. Crear el primer administrador

No existen credenciales predeterminadas.

```powershell
cd backend
npm run create-admin
```

Se solicitan correo, nombre y contraseña oculta. La contraseña debe tener entre 12 y 72
bytes, con al menos una letra y un número. El proceso se niega si ya existe un
administrador activo.

Alternativa con correo y nombre por argumento:

```powershell
npm run create-admin -- --email admin@ejemplo.com --name "Administrador VIGILA"
```

La contraseña se escribe siempre de forma interactiva y no se guarda en el proyecto.

## 7. Ejecutar en desarrollo

Dos terminales:

**Backend**

```powershell
cd backend
npm run dev
```

Debe mostrar:

```text
[VIGILA] Backend escuchando en http://127.0.0.1:3000
[VIGILA] Health check: http://127.0.0.1:3000/api/health
[VIGILA] Cola multimedia: concurrencia máxima 2.
[VIGILA] PostgreSQL conectado (versión 18.x).
```

**Frontend**

```powershell
cd frontend
npm run dev
```

Abrir <http://127.0.0.1:5173/> e iniciar sesión.

## 8. Compilar y probar

```powershell
cd frontend
npm run build
npm run preview

cd ..\backend
npm test

cd ..\frontend
npm test
```

Las pruebas de integración requieren `TEST_DATABASE_URL` apuntando exactamente a
`vigila_test` y FFmpeg/FFprobe disponibles. Usan almacenamiento temporal.

## 9. Variables de entorno principales

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | Servidor HTTP |
| `DB_*` | PostgreSQL local 5433 | Conexión de desarrollo |
| `TEST_DATABASE_URL` | no definida | Pruebas de integración |
| `STORAGE_ROOT` | `<raíz>/storage` | Archivos locales |
| `RECORDINGS_MAX_BYTES` | `262144000` | Límite por video |
| `FFMPEG_PATH` / `FFPROBE_PATH` | `ffmpeg` / `ffprobe` | Herramientas multimedia |
| `FFMPEG_CONCURRENCY` | `2` | Trabajos simultáneos (1–4) |
| `PROCESSING_STALE_MINUTES` | `15` | Recuperación de `processing` |
| `SESSION_TTL_HOURS` | `8` | Duración de sesión |
| `BCRYPT_ROUNDS` | `12` | Coste bcrypt (10–14) |
| `COOKIE_SECURE` | `false` | Cookies Secure en HTTPS |

## 10. Solución de problemas

- **Puerto ocupado**: `netstat -ano | findstr :3000` y cerrar el proceso.
- **PostgreSQL sin conexión**: revisar el servicio, el puerto 5433 y `backend/.env`.
- **FFmpeg ausente**: instalar FFmpeg y comprobar `ffmpeg -version` y
  `ffprobe -version`; o definir sus rutas en `.env`.
- **Pruebas omitidas**: definir `TEST_DATABASE_URL=.../vigila_test`.
- **Migración modificada**: no editar migraciones aplicadas; crear una nueva.
- **Sesión expirada**: volver a iniciar sesión; la cuenta pudo desactivarse.
- **403 CSRF**: recargar la página para renovar el token.
- **429 en login**: esperar 15 minutos o reiniciar el backend local.

## 11. Integración continua

El workflow `.github/workflows/ci.yml` ejecuta en Ubuntu:

1. PostgreSQL 18 como servicio.
2. Instalación de FFmpeg/FFprobe.
3. `npm ci` en backend y frontend.
4. Pruebas backend contra `vigila_test`.
5. Pruebas frontend.
6. `npm run build`.

Si `CI=true` y faltan la base o las herramientas multimedia, las pruebas fallan
explícitamente en lugar de omitirse.
