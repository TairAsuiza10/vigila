# Limitaciones reales de VIGILA 1.0.0

## Alcance académico

- Prototipo local para SENATI; no es un sistema de producción.
- No se desplegó AWS, no se contrataron servicios y no se usó Docker.
- La arquitectura AWS es una propuesta conceptual.

## Funcionalidad

- No hay cámaras físicas, RTSP ni transmisión en directo.
- No hay detección automática, IA ni reconocimiento facial.
- Los eventos se registran manualmente.
- Las grabaciones son archivos locales importados; no se capturan en vivo.
- El monitor solo reproduce grabaciones almacenadas.
- No hay aplicación móvil ni notificaciones push.
- No hay exportación de reportes ni integración con correo.
- No hay autenticación multifactor ni recuperación de contraseña por correo.
- No hay multiempresa ni múltiples organizaciones.

## Infraestructura y operación

- Un solo proceso de backend y una sola base local.
- La cola multimedia es en memoria y no se comparte entre instancias.
- La recuperación de `processing` depende de `PROCESSING_STALE_MINUTES`; un trabajo
  interrumpido puede tardar ese umbral en reencolarse.
- El cierre espera un máximo de 5 segundos; FFmpeg puede requerir más y quedar para
  recuperación.
- No hay backups automáticos, alta disponibilidad ni recuperación ante desastres.
- No hay monitoreo externo, alertas ni dashboards de producción.
- No se realizaron pruebas de carga, estrés o concurrencia masiva.

## Seguridad

- HTTPS no está desplegado; `COOKIE_SECURE` está preparado para un futuro despliegue.
- El rate limit es local y en memoria; no es distribuido.
- No hay WAF, SIEM, GuardDuty ni CloudTrail porque no hay AWS desplegado.
- No hay cifrado en reposo para archivos locales.
- No hay gestión centralizada de secretos; se usa `backend/.env` fuera de Git.
- No hay MFA.
- La auditoría cubre acciones de la aplicación, no eventos del sistema operativo.

## Multimedia

- Límite por defecto: 250 MB por video.
- Formatos: MP4, M4V, MOV, WebM, MKV y AVI.
- La transcodificación usa CPU; no hay aceleración por GPU.
- La concurrencia FFmpeg está limitada a 1–4.
- Los videos muy grandes o de alta resolución pueden agotar el tiempo máximo.
- No hay streaming adaptativo HLS/DASH.

## Pruebas

- Las 165 pruebas cubren API, validadores, permisos, procesos y utilidades.
- No se ejecutaron pruebas visuales automatizadas en navegador.
- No se ejecutaron pruebas de accesibilidad con herramientas dedicadas.
- No se ejecutaron pruebas de penetración.
- No se validó en otros sistemas operativos además de Windows 11.

## Datos y privacidad

- La base y los archivos son locales; no hay políticas de retención automáticas.
- El operador debe eliminar grabaciones manualmente.
- La auditoría puede contener correos y títulos; no incluye secretos.
- No hay cumplimiento normativo certificado.
