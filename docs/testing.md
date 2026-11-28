# Pruebas de VIGILA

## 1. Resumen

| Suite | Comando | Resultado de referencia 1.0.0 |
| --- | --- | --- |
| Backend | `cd backend && npm test` | **107 pruebas aprobadas** |
| Frontend | `cd frontend && npm test` | **58 pruebas aprobadas** |
| Total | — | **165 pruebas** |
| Compilación | `cd frontend && npm run build` | Correcta |
| Formato Git | `git diff --check` | Sin errores |

Todas usan `node:test` y `node:assert`; no hay frameworks externos.

## 2. Cobertura funcional

### Backend

- Health, errores JSON, límites de cuerpo y cabeceras.
- Variables de entorno, puertos, sesión, bcrypt, FFmpeg y recuperación.
- Cámaras: CRUD, búsqueda, filtros, duplicados y comodines.
- Grabaciones: importación real, FFprobe, miniaturas, conversión MKV→MP4,
  HTTP Range, edición, borrado y consistencia de archivos.
- Cola multimedia: concurrencia, deduplicación, cierre y descarte de pendientes.
- Recuperación de grabaciones interrumpidas y no interferencia con trabajos recientes.
- Limpieza de temporales.
- Autenticación: login, logout, sesión expirada, cookies, CSRF, rate limit.
- Permisos de administrador, operador y observador.
- Usuarios: CRUD, roles, último administrador, revocación de sesiones y contraseñas.
- Eventos: CRUD, cámara/grabación, filtros y permisos.
- Auditoría y primer administrador.
- Validadores de usuarios, eventos, auditoría, cámaras, grabaciones y video.

### Frontend

- Servicios de health, PostgreSQL y cámaras.
- Utilidades de grabaciones, eventos, usuarios y canales.
- Validaciones de formularios y contraseñas.
- Navegación declarativa, rutas y permisos por rol.
- Construcción de filtros de API.

## 3. Aislamiento

Las pruebas de integración:

- Solo se ejecutan si la base se llama exactamente `vigila_test`.
- Crean sus tablas con las migraciones reales.
- Limpian `audit_log`, `events`, `recordings` y `cameras` entre pruebas.
- Siembran usuarios de prueba con contraseñas conocidas solo en el código de test.
- Usan `os.tmpdir()` para almacenamiento.
- Nunca escriben en `storage/` del proyecto ni en la base `vigila`.

Comando:

```powershell
cd backend
$env:TEST_DATABASE_URL = "postgresql://vigila_app:<password>@127.0.0.1:5433/vigila_test"
npm test
```

No se debe usar la contraseña real en documentación ni en el repositorio.

## 4. CI

`.github/workflows/ci.yml`:

```mermaid
flowchart LR
    A[Checkout] --> B[Node 24]
    B --> C[PostgreSQL 18 servicio]
    C --> D[FFmpeg + FFprobe]
    D --> E[npm ci backend/frontend]
    E --> F[Pruebas backend]
    F --> G[Pruebas frontend]
    G --> H[Build frontend]
```

- `CI=true`.
- `TEST_DATABASE_URL` apunta a `vigila_test`.
- Si falta la base o FFmpeg, las pruebas lanzan un error explícito en CI en lugar de
  omitirse silenciosamente.

## 5. Pruebas manuales recomendadas

1. Iniciar sesión como administrador, operador y observador.
2. Crear/editar/eliminar una cámara y un evento.
3. Importar un video y esperar a **Disponible**.
4. Reproducir y buscar dentro del video (Range).
5. Abrir miniatura autenticada.
6. Verificar que el observador no ve botones de escritura y recibe 403 si intenta.
7. Desactivar una cuenta y comprobar que su sesión se revoca.
8. Intentar degradar al último administrador.
9. Revisar auditoría y dashboard.
10. Recargar una ruta profunda y comprobar el guard de sesión.

## 6. Pruebas no realizadas

- No se ejecutaron pruebas de carga, estrés o concurrencia masiva.
- No se ejecutaron pruebas visuales automatizadas en navegador.
- No se desplegó ni probó infraestructura AWS.
- No se probaron cámaras físicas, RTSP ni streaming.
