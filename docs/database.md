# Base de datos de VIGILA

## 1. Motor y migraciones

- PostgreSQL 18, puerto local 5433.
- Base de desarrollo: `vigila`.
- Base aislada de pruebas: `vigila_test`.
- Rol de aplicación: `vigila_app`.
- Migraciones en `database/migrations`, aplicadas por `backend/src/db/migrate.js`.
- Tabla de control: `schema_migrations` (nombre, checksum SHA-256, fecha).

| Migración | Contenido |
| --- | --- |
| `001_create_cameras.sql` | Cámaras simuladas |
| `002_create_recordings.sql` | Grabaciones locales |
| `003_create_auth.sql` | Roles, usuarios, sesiones y auditoría |
| `004_create_events.sql` | Eventos manuales |

Las migraciones son idempotentes y no eliminan datos. No deben modificarse una vez
aplicadas; cualquier cambio de esquema requiere un archivo nuevo.

## 2. Modelo entidad-relación

```mermaid
erDiagram
    ROLES ||--o{ USERS : asigna
    USERS ||--o{ SESSIONS : abre
    USERS ||--o{ AUDIT_LOG : genera
    USERS ||--o{ EVENTS : registra
    CAMERAS ||--o{ RECORDINGS : contiene
    CAMERAS ||--o{ EVENTS : origina
    RECORDINGS ||--o{ EVENTS : referencia

    ROLES {
        varchar name PK
        varchar label
        text description
        timestamptz created_at
    }
    USERS {
        uuid id PK
        varchar email UK
        varchar name
        text password_hash
        varchar role FK
        boolean active
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        char token_hash UK
        char csrf_hash
        timestamptz expires_at
        timestamptz revoked_at
        varchar user_agent
        timestamptz created_at
        timestamptz last_seen_at
    }
    AUDIT_LOG {
        bigserial id PK
        uuid user_id FK
        varchar actor_email
        varchar actor_role
        varchar action
        varchar resource_type
        varchar resource_id
        text details
        timestamptz created_at
    }
    CAMERAS {
        uuid id PK
        varchar name UK
        varchar location
        text description
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }
    RECORDINGS {
        uuid id PK
        uuid camera_id FK
        varchar title
        varchar original_name
        varchar storage_path UK
        varchar thumbnail_path UK
        varchar format
        varchar mime_type
        bigint size_bytes
        numeric duration_seconds
        integer width
        integer height
        varchar status
        text error_message
        timestamptz recorded_at
        timestamptz created_at
        timestamptz updated_at
    }
    EVENTS {
        uuid id PK
        uuid camera_id FK
        uuid recording_id FK
        varchar title
        text description
        varchar event_type
        varchar severity
        varchar status
        timestamptz occurred_at
        uuid created_by FK
        uuid updated_by FK
        timestamptz created_at
        timestamptz updated_at
    }
```

## 3. Diccionario de datos

### 3.1 `roles`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `name` | varchar(32) | No | PK; `admin`, `operator`, `observer` |
| `label` | varchar(64) | No | Nombre legible |
| `description` | text | Sí | Alcance del rol |
| `created_at` | timestamptz | No | `now()` |

Roles insertados por la migración: Administrador, Operador y Observador.

### 3.2 `users`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `id` | uuid | No | PK, `gen_random_uuid()` |
| `email` | varchar(254) | No | Único por `lower(btrim(email))`; formato básico |
| `name` | varchar(120) | No | No vacío |
| `password_hash` | text | No | bcrypt; nunca se expone |
| `role` | varchar(32) | No | FK a `roles(name)` |
| `active` | boolean | No | Por defecto `true` |
| `last_login_at` | timestamptz | Sí | Actualizado al iniciar sesión |
| `created_at` | timestamptz | No | `now()` |
| `updated_at` | timestamptz | No | Actualizado por la API |

Índices: `users_email_unique`, `users_role_active_idx`, `users_created_at_idx`.

### 3.3 `sessions`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `id` | uuid | No | PK |
| `user_id` | uuid | No | FK a `users(id)`, `ON DELETE CASCADE` |
| `token_hash` | char(64) | No | Único, SHA-256 hexadecimal |
| `csrf_hash` | char(64) | No | SHA-256 del token CSRF de la sesión |
| `expires_at` | timestamptz | No | Expiración |
| `revoked_at` | timestamptz | Sí | Revocación explícita |
| `user_agent` | varchar(255) | Sí | Agente del navegador |
| `created_at` | timestamptz | No | `now()` |
| `last_seen_at` | timestamptz | No | `now()` |

Índices por `user_id` y `expires_at`. Los tokens de sesión nunca se guardan en claro.

### 3.4 `audit_log`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `id` | bigserial | No | PK |
| `user_id` | uuid | Sí | FK a `users(id)`, `ON DELETE SET NULL` |
| `actor_email` | varchar(254) | Sí | Instantánea del correo |
| `actor_role` | varchar(32) | Sí | Instantánea del rol |
| `action` | varchar(80) | No | Acción estable, por ejemplo `event.create` |
| `resource_type` | varchar(40) | No | `session`, `user`, `camera`, `recording`, `event` |
| `resource_id` | varchar(120) | Sí | Identificador del recurso |
| `details` | text | Sí | Detalle breve sin secretos |
| `created_at` | timestamptz | No | `now()` |

Índices por fecha, usuario y acción. No almacena contraseñas, hashes ni tokens.

### 3.5 `cameras`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `id` | uuid | No | PK |
| `name` | varchar(120) | No | Único por `lower(btrim(name))` |
| `location` | varchar(160) | No | No vacío |
| `description` | text | Sí | Máximo 500 caracteres |
| `status` | varchar(16) | No | `enabled` o `disabled`; no indica conexión real |
| `created_at` | timestamptz | No | `now()` |
| `updated_at` | timestamptz | No | Actualizado por la API |

### 3.6 `recordings`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `id` | uuid | No | PK |
| `camera_id` | uuid | No | FK a `cameras(id)`, `ON DELETE RESTRICT` |
| `title` | varchar(180) | No | No vacío |
| `original_name` | varchar(255) | No | Nombre saneado; solo metadato |
| `storage_path` | varchar(500) | No | Único, ruta relativa a `storage/` |
| `thumbnail_path` | varchar(500) | Sí | Único cuando existe |
| `format` | varchar(16) | No | Minúsculas y dígitos |
| `mime_type` | varchar(64) | No | Tipo validado |
| `size_bytes` | bigint | No | Mayor que cero |
| `duration_seconds` | numeric(10,3) | Sí | No negativo |
| `width`, `height` | integer | Sí | Ambos nulos o ambos positivos |
| `status` | varchar(16) | No | `processing`, `ready`, `failed` |
| `error_message` | text | Sí | Máximo 1000 caracteres |
| `recorded_at` | timestamptz | No | Fecha declarada o de importación |
| `created_at`, `updated_at` | timestamptz | No | `now()` / API |

Índices por fecha, cámara, estado y ruta única.

### 3.7 `events`

| Columna | Tipo | Nulo | Restricción / descripción |
| --- | --- | --- | --- |
| `id` | uuid | No | PK |
| `camera_id` | uuid | No | FK a `cameras(id)`, `ON DELETE RESTRICT` |
| `recording_id` | uuid | Sí | FK a `recordings(id)`, `ON DELETE SET NULL` |
| `title` | varchar(180) | No | 3–180 caracteres |
| `description` | text | Sí | Máximo 2000 caracteres |
| `event_type` | varchar(32) | No | `intrusion`, `motion`, `technical`, `maintenance`, `other` |
| `severity` | varchar(16) | No | `low`, `medium`, `high`, `critical` |
| `status` | varchar(16) | No | `pending`, `in_review`, `resolved` |
| `occurred_at` | timestamptz | No | Fecha del evento |
| `created_by` | uuid | Sí | FK a `users(id)`, `ON DELETE SET NULL` |
| `updated_by` | uuid | Sí | FK a `users(id)`, `ON DELETE SET NULL` |
| `created_at`, `updated_at` | timestamptz | No | `now()` / API |

Índices por fecha, cámara+fecha, grabación, estado, severidad y creación.

## 4. Reglas de integridad

- Una cámara con grabaciones o eventos no puede eliminarse (`RESTRICT`).
- Al eliminar una grabación, sus eventos quedan sin grabación (`SET NULL`).
- Al eliminar un usuario, su auditoría permanece con `user_id = NULL`.
- El correo de usuario y el nombre de cámara son únicos sin distinguir mayúsculas.
- El estado de grabación solo admite tres valores.
- Los eventos solo admiten tipos, severidades y estados definidos.

## 5. Operación

- `npm run db:migrate` aplica migraciones pendientes y verifica checksums.
- Las pruebas de integración usan exclusivamente `vigila_test` y limpian sus tablas.
- No se modifican ni eliminan datos de la base `vigila` durante las pruebas.
- Copias de seguridad y retención son responsabilidad del operador local; no hay
  respaldo automático implementado.
