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

## Modelo relacional previsto

Las etapas siguientes agregaran las demas tablas. El diseno considera:

- `roles`: catalogo de roles (por ejemplo administrador, operador, consulta).
- `users`: cuentas con correo unico, hash de contrasena, estado y timestamps.
- `user_roles`: relacion muchos a muchos entre usuarios y roles.
- `cameras`: inventario actual; en el futuro admitira referencia al canal asignado.
- `recordings`: archivos de video asociados a una camara, con ruta relativa,
  duracion, tamano, formato, inicio, fin y estado del procesamiento.
- `events`: incidencias asociadas a una camara (y opcionalmente a una grabacion),
  con tipo, severidad, descripcion y fecha de ocurrencia.

Relaciones previstas:

```
roles 1---N user_roles N---1 users
cameras 1---N recordings
cameras 1---N events
recordings 1---N events (opcional)
```

Reglas de diseno:

- Claves primarias `uuid` generadas por la base.
- Claves foraneas con `ON DELETE RESTRICT` para no perder historial; las bajas de
  camaras podrian ser logicas cuando existan grabaciones asociadas.
- Estados y tipos validados con restricciones `CHECK`.
- Indices por camara y por fecha para las consultas del dashboard.
- Timestamps en `timestamptz`, con `updated_at` mantenido por la aplicacion o por
  trigger en las tablas que lo requieran.

Autenticacion, grabaciones y eventos aun no estan implementados.
