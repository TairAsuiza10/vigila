# Changelog

Formato basado en Keep a Changelog. Versionado semántico.

## [1.0.0] - 2026-11-27

### Añadido

- Cola de procesamiento multimedia con concurrencia limitada (`FFMPEG_CONCURRENCY`).
- Recuperación de grabaciones que quedaron en `processing` tras un cierre inesperado.
- Limpieza de subidas temporales antiguas al arrancar.
- Cierre ordenado con drenaje breve de la cola y recuperación en el siguiente arranque.
- Workflow de GitHub Actions con PostgreSQL 18, FFmpeg/FFprobe, pruebas y compilación.
- Guardas de CI para impedir que las pruebas de integración se omitan silenciosamente.
- Límite de contraseña de 72 bytes para bcrypt en backend y frontend.
- Documentación completa en `docs/` con diagramas Mermaid.
- Manual de usuario, diccionario de datos, API, seguridad, pruebas, instalación,
  propuesta AWS y limitaciones.
- Versión 1.0.0 en backend, frontend, `/api/health` y barra lateral.

### Cambiado

- El dashboard reutiliza los metadatos de los listados de cámaras, grabaciones y eventos
  para evitar solicitudes redundantes.
- Eliminados hooks de resumen que duplicaban llamadas a la API.
- El panel de eventos recientes recibe los datos del dashboard.
- Las pruebas de integración fallan explícitamente en CI si faltan PostgreSQL o FFmpeg.
- README actualizado con documentación, CI, cola y recuperación.

### Corregido

- Procesamientos que quedaban bloqueados en `processing` tras reinicios.
- Riesgo de truncamiento silencioso de contraseñas largas con bcrypt.
- Archivos temporales huérfanos de subidas interrumpidas.
- Solicitudes redundantes del dashboard.

### Seguridad

- `npm audit` sin vulnerabilidades conocidas en backend ni frontend.
- Verificación de que no se versionan `.env`, videos, miniaturas ni temporales.
- Revisión de autenticación, sesiones, CSRF, roles, auditoría y protección multimedia.

### Pruebas

- Backend: 107 pruebas aprobadas.
- Frontend: 58 pruebas aprobadas.
- Total: 165 pruebas aprobadas.
- `npm run build` correcto.
- `git diff --check` sin errores.

### Limitaciones

- No hay despliegue AWS ni HTTPS.
- El rate limiting es local y en memoria.
- La cola no es distribuida.
- No hay cámaras físicas, RTSP, streaming en directo ni IA.
- No se ejecutaron pruebas visuales automatizadas, de carga ni de penetración.

## [0.1.0] - Versiones anteriores

- Inicialización de frontend React + Vite y backend Express.
- Dashboard, navegación y health checks.
- CRUD de cámaras y PostgreSQL con migraciones.
- Grabaciones locales, FFmpeg/FFprobe, miniaturas, HTTP Range y monitor de 4 canales.
- Autenticación con sesiones, roles, CSRF, rate limit, usuarios, eventos y auditoría.
