# Base de datos de VIGILA

Este directorio contiene la configuracion local de PostgreSQL y las migraciones
versionadas del proyecto. No se guardan credenciales en ningun archivo versionado.

## Configuracion local

```powershell
# Desde la raiz del proyecto
.\database\setup-local.ps1
```

El script:

1. Busca `psql.exe` en el PATH o en `C:\Program Files\PostgreSQL`.
2. Solicita la contrasena del superusuario `postgres` con entrada oculta.
3. Crea el rol `vigila_app` con permisos limitados (sin superusuario, sin crear bases
   ni roles, con limite de conexiones).
4. Crea las bases `vigila` (desarrollo) y `vigila_test` (pruebas de integracion),
   propiedad de `vigila_app`, y revoca la conexion a `PUBLIC`.
5. Genera una contrasena aleatoria para `vigila_app` y escribe `backend/.env`
   (excluido por Git).

Opciones: `-Force` reemplaza un `backend/.env` existente. Los parametros
`-DatabaseHost`, `-DatabasePort`, `-AdminUser`, `-AppUser`, `-DatabaseName` y
`-TestDatabaseName` permiten ajustar los valores por defecto.

El script deja un registro sin credenciales en `database/setup-local.log` (ignorado
por Git). Si falla, ese archivo indica el paso y el mensaje de error.

Alternativa manual: `database/bootstrap.sql` acepta la variable `app_password` de
psql. No editar el archivo para incluir contrasenas.

## Migraciones

```powershell
cd backend
npm run db:migrate
```

- Las migraciones son archivos `.sql` en `database/migrations`, ordenados por nombre.
- Cada archivo se aplica dentro de una transaccion; si falla, se revierte completo.
- La tabla `schema_migrations` guarda nombre, suma SHA-256 y fecha de aplicacion.
- Una migracion ya aplicada no se vuelve a ejecutar. Si su contenido cambia, el
  ejecutor se detiene y exige crear una migracion nueva.
- Un bloqueo de asesoria (`pg_advisory_lock`) evita ejecuciones simultaneas.

Convencion: `NNN_descripcion.sql` (por ejemplo `001_create_cameras.sql`). Para cambiar
el esquema se agrega un archivo nuevo; nunca se edita uno ya aplicado.

Migraciones disponibles:

| Archivo                     | Contenido                                      |
| --------------------------- | ---------------------------------------------- |
| `001_create_cameras.sql`    | Tabla `cameras` e indices de busqueda          |
| `002_create_recordings.sql` | Tabla `recordings`, restricciones e indices    |
| `003_create_auth.sql`       | Roles, usuarios, sesiones y auditoria          |
| `004_create_events.sql`     | Eventos manuales e indices de consulta         |

`003_create_auth.sql` y `004_create_events.sql` usan `CREATE ... IF NOT EXISTS`,
insertan los roles con `ON CONFLICT DO NOTHING` y pueden volver a ejecutarse sin
errores ni perdida de datos. No modifican `001` ni `002`.

## Esquema implementado

### `cameras`

Registro administrativo de camaras simuladas. No representa conectividad ni
transmision.

| Columna       | Tipo           | Restricciones                                  |
| ------------- | -------------- | ---------------------------------------------- |
| `id`          | `uuid`         | PK, `gen_random_uuid()`                        |
| `name`        | `varchar(120)` | NOT NULL, no vacio, unico sin distinguir mayusculas ni espacios extremos |
| `location`    | `varchar(160)` | NOT NULL, no vacio                             |
| `description` | `text`         | opcional, maximo 500 caracteres                |
| `status`      | `varchar(16)`  | NOT NULL, `enabled` o `disabled`               |
| `created_at`  | `timestamptz`  | NOT NULL, `now()`                              |
| `updated_at`  | `timestamptz`  | NOT NULL, `now()`, actualizado por la API      |

Indices: unico sobre `lower(btrim(name))`, y secundarios sobre `status` y
`created_at DESC`. `schema_migrations` la crea el ejecutor de migraciones.

### `recordings`

Grabaciones locales de prueba asociadas a una camara simulada. No representan
transmision en directo ni captura de dispositivos fisicos.

| Columna            | Tipo            | Restricciones                                            |
| ------------------ | --------------- | -------------------------------------------------------- |
| `id`               | `uuid`          | PK, `gen_random_uuid()`                                  |
| `camera_id`        | `uuid`          | NOT NULL, FK a `cameras(id)` con `ON DELETE RESTRICT`    |
| `title`            | `varchar(180)`  | NOT NULL, no vacio, maximo 180 caracteres                |
| `original_name`    | `varchar(255)`  | NOT NULL, nombre saneado del archivo                     |
| `storage_path`     | `varchar(500)`  | NOT NULL, unico; ruta relativa dentro de `storage/`      |
| `thumbnail_path`   | `varchar(500)`  | opcional, unico cuando existe                            |
| `format`           | `varchar(16)`   | NOT NULL, minusculas y digitos                           |
| `mime_type`        | `varchar(64)`   | NOT NULL                                                 |
| `size_bytes`       | `bigint`        | NOT NULL, mayor que cero                                 |
| `duration_seconds` | `numeric(10,3)` | opcional, no negativo                                    |
| `width`/`height`   | `integer`       | ambos nulos o ambos positivos                            |
| `status`           | `varchar(16)`   | `processing`, `ready` o `failed`                         |
| `error_message`    | `text`          | opcional, maximo 1000 caracteres                         |
| `recorded_at`      | `timestamptz`   | NOT NULL; fecha declarada o de importacion               |
| `created_at`       | `timestamptz`   | NOT NULL, `now()`                                        |
| `updated_at`       | `timestamptz`   | NOT NULL, `now()`, actualizado por la API                |

Indices: unico sobre `storage_path`, unico parcial sobre `thumbnail_path`, y
secundarios por `camera_id` + `recorded_at DESC`, `recorded_at DESC`, `status` y
`created_at DESC`. La FK impide eliminar una camara mientras tenga grabaciones.

Las rutas de almacenamiento nunca se construyen con el nombre enviado por el usuario:
el backend genera un UUID interno y guarda el nombre original solo como metadato.

### `roles`

Catalogo de roles. La migracion inserta `admin` (Administrador), `operator`
(Operador) y `observer` (Observador). `users.role` referencia `roles.name` con
`ON DELETE RESTRICT`.

### `users`

| Columna         | Tipo           | Restricciones                                  |
| --------------- | -------------- | ---------------------------------------------- |
| `id`            | `uuid`         | PK, `gen_random_uuid()`                        |
| `email`         | `varchar(254)` | NOT NULL, unico sin distinguir mayusculas      |
| `name`          | `varchar(120)` | NOT NULL, no vacio                             |
| `password_hash` | `text`         | NOT NULL, hash bcrypt (nunca se expone)        |
| `role`          | `varchar(32)`  | NOT NULL, FK a `roles(name)`                   |
| `active`        | `boolean`      | NOT NULL, por defecto `true`                   |
| `last_login_at` | `timestamptz`  | opcional                                       |
| `created_at`    | `timestamptz`  | NOT NULL, `now()`                              |
| `updated_at`    | `timestamptz`  | NOT NULL, actualizado por la API               |

Indices: unico sobre `lower(btrim(email))`, y secundarios por `(role, active)` y
`created_at DESC`.

### `sessions`

Sesiones persistentes. Solo se guarda el SHA-256 del token de sesion y del token CSRF.

| Columna        | Tipo           | Restricciones                                  |
| -------------- | -------------- | ---------------------------------------------- |
| `id`           | `uuid`         | PK, `gen_random_uuid()`                        |
| `user_id`      | `uuid`         | NOT NULL, FK a `users(id)` con `ON DELETE CASCADE` |
| `token_hash`   | `char(64)`     | NOT NULL, unico, hexadecimal                   |
| `csrf_hash`    | `char(64)`     | NOT NULL, hexadecimal                          |
| `expires_at`   | `timestamptz`  | NOT NULL                                       |
| `revoked_at`   | `timestamptz`  | opcional                                       |
| `user_agent`   | `varchar(255)` | opcional                                       |
| `created_at`   | `timestamptz`  | NOT NULL, `now()`                              |
| `last_seen_at` | `timestamptz`  | NOT NULL, `now()`                              |

Indices por `user_id` y `expires_at`.

### `audit_log`

Registro de acciones relevantes. `user_id` referencia `users(id)` con
`ON DELETE SET NULL` y se guarda una instantanea del correo y rol. Incluye accion,
tipo de recurso, id de recurso, detalle y fecha. No almacena contrasenas ni tokens.

### `events`

Incidencias registradas manualmente. No hay deteccion automatica.

| Columna        | Tipo           | Restricciones                                  |
| -------------- | -------------- | ---------------------------------------------- |
| `id`           | `uuid`         | PK, `gen_random_uuid()`                        |
| `camera_id`    | `uuid`         | NOT NULL, FK a `cameras(id)` con `ON DELETE RESTRICT` |
| `recording_id` | `uuid`         | opcional, FK a `recordings(id)` con `ON DELETE SET NULL` |
| `title`        | `varchar(180)` | NOT NULL, no vacio                             |
| `description`  | `text`         | opcional, maximo 2000 caracteres               |
| `event_type`   | `varchar(32)`  | `intrusion`, `motion`, `technical`, `maintenance`, `other` |
| `severity`     | `varchar(16)`  | `low`, `medium`, `high`, `critical`            |
| `status`       | `varchar(16)`  | `pending`, `in_review`, `resolved`             |
| `occurred_at`  | `timestamptz`  | NOT NULL                                       |
| `created_by`   | `uuid`         | opcional, FK a `users(id)` con `ON DELETE SET NULL` |
| `updated_by`   | `uuid`         | opcional, FK a `users(id)` con `ON DELETE SET NULL` |
| `created_at`   | `timestamptz`  | NOT NULL, `now()`                              |
| `updated_at`   | `timestamptz`  | NOT NULL, actualizado por la API               |

Indices por `occurred_at DESC`, `(camera_id, occurred_at DESC)`, `recording_id`,
`status`, `severity` y `created_at DESC`.

## Modelo relacional previsto

El modelo implementado cubre autenticación, auditoría, cámaras, grabaciones y eventos.
El diseño considera:

- `roles`: implementada; catalogo administrador, operador y observador.
- `users`: implementada; cuentas con correo unico, hash bcrypt, rol y estado.
- `sessions`: implementada; sesiones persistentes con expiracion y revocacion.
- `audit_log`: implementada; acciones relevantes sin credenciales.
- `cameras`: inventario actual; en el futuro admitira referencia al canal asignado.
- `recordings`: implementada; archivos de video asociados a una camara, con ruta
  relativa, duracion, tamano, formato, resolucion, fecha y estado del procesamiento.
- `events`: implementada; incidencias manuales asociadas a una camara y opcionalmente
  a una grabacion.

Relaciones previstas:

```
roles 1---N users
users 1---N sessions
users 1---N audit_log
cameras 1---N recordings
cameras 1---N events
recordings 1---N events (opcional)
users 1---N events (created_by/updated_by, opcional)
```

Reglas de diseno:

- Claves primarias `uuid` generadas por la base.
- Claves foraneas con `ON DELETE RESTRICT` para no perder historial; las bajas de
  camaras podrian ser logicas cuando existan grabaciones asociadas.
- Estados y tipos validados con restricciones `CHECK`.
- Indices por camara y por fecha para las consultas del dashboard.
- Timestamps en `timestamptz`, con `updated_at` mantenido por la aplicacion o por
  trigger en las tablas que lo requieran.

Autenticacion, usuarios, sesiones, auditoria y eventos estan implementados. No hay
camaras fisicas, RTSP ni streaming en directo; las grabaciones son archivos locales y
los eventos se registran manualmente.
