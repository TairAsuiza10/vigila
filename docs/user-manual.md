# Manual de usuario — VIGILA 1.0.0

VIGILA es un prototipo académico de gestión y videovigilancia. Las cámaras son
simuladas, las grabaciones son archivos locales y no existe transmisión en directo.

## 1. Actores y casos de uso

```mermaid
flowchart LR
    A[Administrador] --> U[Gestionar usuarios]
    A --> R[Gestionar roles]
    A --> AUD[Consultar auditoría]
    O[Operador] --> C[Gestionar cámaras]
    O --> G[Gestionar grabaciones]
    O --> E[Registrar eventos]
    V[Observador] --> L[Consultar dashboard, monitor, cámaras, grabaciones y eventos]
    U --> S[Iniciar y cerrar sesión]
    R --> S
    C --> S
    G --> S
    E --> S
    L --> S
```

## 2. Inicio y cierre de sesión

1. Abrir <http://127.0.0.1:5173/>.
2. Introducir correo y contraseña.
3. Pulsar **Iniciar sesión**.
4. El nombre y rol aparecen en la barra superior.
5. Para salir, pulsar **Cerrar sesión**.

Mensajes frecuentes:

- **Sesión expirada**: volver a iniciar sesión.
- **Cuenta desactivada**: contactar a un administrador.
- **Acceso denegado**: el rol no permite esa sección.
- **Demasiados intentos**: esperar 15 minutos.

## 3. Dashboard

Muestra:

- Cámaras registradas y habilitadas.
- Eventos abiertos (pendientes + en revisión).
- Total de grabaciones y espacio ocupado.
- Cuatro canales de reproducción local.
- Eventos recientes.
- Estado de backend, PostgreSQL, FFmpeg/FFprobe, almacenamiento, sesión y auditoría.

## 4. Monitor

- Cuatro canales independientes en 16:9.
- Elegir cámara y grabación lista.
- Reproducir, pausar, silenciar, ajustar volumen y pantalla completa.
- La asignación se guarda en el navegador.
- No representa una señal en vivo.

## 5. Cámaras

- **Nueva cámara** (admin/operador): nombre, ubicación, descripción y estado.
- Buscar por nombre, ubicación o descripción.
- Filtrar por habilitada/deshabilitada.
- Editar o eliminar.
- Una cámara con grabaciones o eventos no puede eliminarse hasta gestionarlos.

## 6. Grabaciones

- **Importar video** (admin/operador): archivo, cámara, título opcional y fecha.
- Formatos: MP4, M4V, MOV, WebM, MKV y AVI; límite local 250 MB por defecto.
- El estado cambia de **Procesando** a **Disponible** o **Con error**.
- Reproducir en modal, editar metadatos o eliminar.
- Buscar, filtrar por cámara/fecha y paginar.
- Los videos y miniaturas requieren sesión.

## 7. Eventos

- **Registrar evento** (admin/operador):
  - Cámara obligatoria.
  - Grabación opcional.
  - Título, descripción, tipo, severidad, estado y fecha.
- Tipos: intrusión, movimiento, fallo técnico, mantenimiento, otro.
- Severidades: baja, media, alta, crítica.
- Estados: pendiente, en revisión, resuelto.
- Buscar, filtrar, paginar, editar y eliminar.
- El observador solo puede consultar.

## 8. Usuarios (solo administrador)

- Crear cuentas con contraseña temporal y rol.
- Editar nombre, correo, rol y estado.
- Activar o desactivar; al desactivar se revocan las sesiones.
- Restablecer contraseña; se revocan las sesiones del usuario.
- Buscar, filtrar y paginar.
- No se puede desactivar ni degradar al último administrador activo.

Contraseñas: mínimo 12 caracteres y máximo 72 bytes, con al menos una letra y un número.

## 9. Auditoría (solo administrador)

Registra fecha, usuario, rol, acción, recurso y detalle de:

- Inicio/cierre de sesión e intentos fallidos.
- Gestión de usuarios, cámaras, grabaciones y eventos.

No muestra contraseñas ni tokens.

## 10. Configuración

Disponible para administrador y operador. Muestra:

- Estado del backend y PostgreSQL.
- FFmpeg/FFprobe y almacenamiento.
- Autenticación, CSRF y auditoría.
- Variables de entorno relevantes y permisos por rol.

## 11. Recomendaciones

- Cerrar sesión al terminar.
- No compartir contraseñas.
- Revisar eventos pendientes y críticos.
- Eliminar grabaciones solo cuando no sean necesarias.
- Recordar que el prototipo es local y no sustituye un sistema de producción.
