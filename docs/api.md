# API REST de VIGILA

Base local: `http://127.0.0.1:3000/api`. El frontend accede mediante el proxy de Vite en
`http://127.0.0.1:5173/api`. Todas las respuestas son JSON, salvo video y miniaturas.

## 1. Autenticación y CSRF

1. `GET /api/auth/csrf` emite la cookie `vigila_csrf` y devuelve el token.
2. Las operaciones `POST`, `PATCH`, `PUT` y `DELETE` requieren el encabezado
   `X-CSRF-Token` con el mismo valor de la cookie.
3. `POST /api/auth/login` crea una sesión en cookie `vigila_session` (`HttpOnly`,
   `SameSite=Lax`) y rota el CSRF.
4. El frontend envía cookies con `credentials: same-origin`.
5. `POST /api/auth/logout` revoca la sesión.

No se usan tokens en `localStorage`.

## 2. Permisos

| Recurso | Administrador | Operador | Observador |
| --- | --- | --- | --- |
| Dashboard / monitor | Lectura | Lectura | Lectura |
| Cámaras | CRUD | CRUD | Lectura |
| Grabaciones y multimedia | CRUD | CRUD | Lectura |
| Eventos | CRUD | CRUD | Lectura |
| Usuarios | CRUD | Sin acceso | Sin acceso |
| Auditoría | Lectura | Sin acceso | Sin acceso |
| Configuración | Lectura | Lectura | Sin acceso |

Sin sesión, todos los recursos salvo `health`, `auth/csrf` y `auth/login` responden 401.

## 3. Endpoints

### Salud y autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/health` | Estado del backend |
| GET | `/api/health/database` | Estado de PostgreSQL |
| GET | `/api/health/media` | FFmpeg, FFprobe y almacenamiento |
| GET | `/api/auth/csrf` | Token CSRF |
| POST | `/api/auth/login` | Inicio de sesión |
| GET | `/api/auth/me` | Usuario y rol de la sesión |
| POST | `/api/auth/logout` | Cierre y revocación |

### Usuarios (solo administrador)

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/users` | Listado con búsqueda, rol, estado y paginación |
| GET | `/api/users/:id` | Detalle |
| POST | `/api/users` | Crear cuenta |
| PATCH | `/api/users/:id` | Editar nombre, correo, rol o estado |
| PATCH | `/api/users/:id/password` | Restablecer contraseña y revocar sesiones |

Filtros: `search`, `role`, `active=true|false`, `limit` (1–100), `offset`.

### Cámaras

| Método | Ruta | Rol |
| --- | --- | --- |
| GET | `/api/cameras` | Todos los autenticados |
| GET | `/api/cameras/:id` | Todos los autenticados |
| POST | `/api/cameras` | Admin / operador |
| PUT | `/api/cameras/:id` | Admin / operador |
| DELETE | `/api/cameras/:id` | Admin / operador |

Filtros: `search`, `status=enabled|disabled`, `limit`, `offset`.

### Grabaciones

| Método | Ruta | Rol |
| --- | --- | --- |
| GET | `/api/recordings` | Todos los autenticados |
| POST | `/api/recordings` | Admin / operador (multipart, 202) |
| GET | `/api/recordings/:id` | Todos los autenticados |
| PATCH | `/api/recordings/:id` | Admin / operador |
| DELETE | `/api/recordings/:id` | Admin / operador |
| GET | `/api/recordings/:id/video` | Todos los autenticados; HTTP Range |
| GET | `/api/recordings/:id/thumbnail` | Todos los autenticados |

Filtros: `search`, `cameraId`, `from`, `to`, `status`, `limit`, `offset`.

### Eventos

| Método | Ruta | Rol |
| --- | --- | --- |
| GET | `/api/events` | Todos los autenticados |
| GET | `/api/events/:id` | Todos los autenticados |
| POST | `/api/events` | Admin / operador |
| PATCH | `/api/events/:id` | Admin / operador |
| DELETE | `/api/events/:id` | Admin / operador |

Filtros: `search`, `cameraId`, `recordingId`, `type`, `severity`, `status`, `from`, `to`,
`limit`, `offset`.

### Auditoría (solo administrador)

`GET /api/audit` con filtros `search`, `action`, `userId`, `from`, `to`, `limit`,
`offset`.

## 4. Ejemplos

### Login

```http
POST /api/auth/login
Content-Type: application/json
Cookie: vigila_csrf=<token>
X-CSRF-Token: <token>

{"email":"admin@ejemplo.com","password":"<contraseña>"}
```

```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "admin@ejemplo.com",
      "name": "Administrador",
      "role": "admin",
      "roleLabel": "Administrador",
      "active": true
    },
    "csrfToken": "<nuevo-token>"
  }
}
```

### Crear evento

```http
POST /api/events
Content-Type: application/json
Cookie: vigila_session=...; vigila_csrf=...
X-CSRF-Token: ...

{
  "cameraId": "uuid",
  "recordingId": null,
  "title": "Movimiento en el patio",
  "description": "Registro manual",
  "type": "motion",
  "severity": "high",
  "status": "pending",
  "occurredAt": "2026-11-27T10:00:00.000Z"
}
```

### Rango de video

```http
GET /api/recordings/<uuid>/video
Range: bytes=0-99
Cookie: vigila_session=...
```

Respuesta `206 Partial Content`, `Accept-Ranges: bytes`,
`Content-Range: bytes 0-99/<total>`.

## 5. Errores

Formato:

```json
{
  "status": "error",
  "code": "CODIGO",
  "message": "Mensaje seguro",
  "details": [{ "field": "campo", "message": "Detalle" }]
}
```

| HTTP | Códigos representativos |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_*_ID`, `RECORDING_CAMERA_MISMATCH` |
| 401 | `UNAUTHENTICATED`, `SESSION_EXPIRED`, `INVALID_CREDENTIALS`, `ACCOUNT_DISABLED` |
| 403 | `FORBIDDEN`, `CSRF_INVALID` |
| 404 | `*_NOT_FOUND`, `NOT_FOUND` |
| 409 | `CAMERA_HAS_RECORDINGS`, `CAMERA_HAS_EVENTS`, `LAST_ADMIN`, `USER_EMAIL_CONFLICT` |
| 413 | `VIDEO_TOO_LARGE`, `PAYLOAD_TOO_LARGE` |
| 416 | `INVALID_RANGE` |
| 429 | `TOO_MANY_ATTEMPTS` |
| 500 | `INTERNAL_ERROR` |
| 503 | `DATABASE_UNAVAILABLE` |

Los mensajes no incluyen SQL, rutas internas, credenciales ni trazas.
