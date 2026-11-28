# Seguridad de VIGILA

> Prototipo local. No se ha desplegado HTTPS ni infraestructura AWS.

## 1. Modelo de amenazas considerado

- Acceso no autenticado a API, videos o miniaturas.
- Escalada de privilegios entre observador, operador y administrador.
- Robo de sesión o fijación de sesión.
- CSRF en operaciones de escritura.
- Fuerza bruta contra el login.
- Path traversal en archivos.
- Inyección SQL.
- Ejecución insegura de FFmpeg.
- Exposición de credenciales, rutas internas o datos sensibles.
- Desactivación accidental del último administrador.
- Auditoría insuficiente.

## 2. Autenticación y sesiones

- Contraseñas con bcrypt (`bcryptjs`, coste 10–14; 12 por defecto).
- Longitud máxima de **72 bytes** para evitar el truncamiento silencioso de bcrypt.
- Tokens de sesión opacos de 32 bytes; en PostgreSQL solo se guarda SHA-256.
- Cookie `vigila_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, expiración.
- `Secure` cuando `COOKIE_SECURE=true` o `NODE_ENV=production`.
- Rotación de CSRF al iniciar sesión.
- Revocación en logout, desactivación de cuenta y restablecimiento de contraseña.
- Mensajes de login genéricos y comparación contra hash ficticio para reducir
  diferencias de tiempo entre correo existente e inexistente.

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as API
    participant DB as PostgreSQL
    C->>A: GET /auth/csrf
    A-->>C: cookie CSRF + token
    C->>A: POST /auth/login + X-CSRF-Token
    A->>DB: usuario + hash bcrypt
    A->>A: verify bcrypt
    A->>DB: sesión (hash token/CSRF)
    A-->>C: cookie HttpOnly + usuario
    C->>A: POST /auth/logout + CSRF
    A->>DB: revoked_at
    A-->>C: cookies eliminadas
```

## 3. Autorización

| Rol | Lectura | Escritura | Usuarios | Auditoría |
| --- | --- | --- | --- | --- |
| Administrador | Sí | Sí | Sí | Sí |
| Operador | Sí | Sí | No | No |
| Observador | Sí | No | No | No |

Controles aplicados:

- `requireAuth` en rutas protegidas.
- `requireRole` en escritura y administración.
- Validación en backend independiente de la interfaz.
- Protección de video y miniaturas.
- Último administrador activo protegido por transacción y bloqueo de filas.

## 4. CSRF

- Token de doble envío: cookie `vigila_csrf` + encabezado `X-CSRF-Token`.
- Verificación de igualdad en tiempo constante.
- Vinculación del token a la sesión mediante SHA-256.
- Obligatorio en login, logout y toda operación de escritura.
- El token no se guarda en `localStorage`.

## 5. Límite de intentos

- 5 fallos por combinación IP + correo en 15 minutos.
- Respuesta 429 con `Retry-After`.
- Implementado en memoria del proceso.

Limitaciones:

- No es distribuido entre instancias.
- Se reinicia al reiniciar el backend.
- Para producción se recomienda un almacén compartido (por ejemplo Redis) o un API
  Gateway/WAF con límites por IP.

## 6. Validación y archivos

- Extensión permitida + firma binaria real.
- Tamaño máximo configurable (250 MB por defecto).
- Nombre interno generado por el servidor; el nombre original solo es metadato.
- `resolveWithin` bloquea rutas absolutas, `..`, cadenas vacías y caracteres nulos.
- Temporales en `storage/tmp`; limpieza de subidas antiguas al arrancar.
- La cola limita FFmpeg simultáneos.
- FFmpeg/FFprobe se ejecutan con `spawn` y `shell: false`, argumentos en arreglo y
  tiempo máximo.
- Los archivos solo se sirven con sesión válida.
- HTTP Range se valida; rangos inválidos responden 416.

## 7. SQL y errores

- Consultas parametrizadas en todos los repositorios.
- Búsquedas `ILIKE` escapan `%`, `_` y `\`.
- Nombres de columnas usados en `UPDATE` son constantes del código, no datos de usuario.
- Errores JSON genéricos; sin trazas, SQL, rutas internas ni credenciales.
- Estados HTTP de `AppError` limitados a una lista segura.

## 8. Cabeceras

La API envía:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy`
- `Cross-Origin-Opener-Policy`
- `Cross-Origin-Resource-Policy`
- `Content-Security-Policy` restrictiva
- `Strict-Transport-Security` solo cuando las cookies son `Secure`

## 9. Auditoría

Se registran acciones relevantes con usuario, acción, recurso y fecha. No se guardan
contraseñas, hashes ni tokens. La vista `/auditoria` es exclusiva del administrador.

## 10. Dependencias

Resultado de `npm audit` al preparar la versión 1.0.0:

- Backend: **0 vulnerabilidades**.
- Frontend: **0 vulnerabilidades**.

No se aplicaron actualizaciones masivas ni `npm audit fix --force`.

## 11. Limitaciones de seguridad

- No hay HTTPS desplegado; `COOKIE_SECURE` está preparado pero no activo en local.
- No hay MFA ni recuperación de contraseña por correo.
- No hay rate limiting distribuido.
- No hay WAF, SIEM ni monitoreo externo.
- No hay cifrado en reposo para archivos locales.
- El prototipo no debe exponerse a Internet sin TLS, proxy inverso y controles
  adicionales.
