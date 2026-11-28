# Arquitectura de VIGILA

> Versión 1.0.0 — prototipo académico local. La arquitectura AWS descrita en
> `docs/aws-architecture.md` es una propuesta conceptual no desplegada.

## 1. Vista general implementada

VIGILA es una aplicación monolítica modular: un frontend React servido por Vite y una
API REST Express que usa PostgreSQL, almacenamiento local y FFmpeg/FFprobe.

```mermaid
flowchart LR
    U[Usuario autenticado] -->|HTTPS/HTTP local| B[Navegador]
    B --> F[Frontend React 19 + Vite]
    F -->|/api con cookies HttpOnly + CSRF| A[API REST Express 5]
    A -->|SQL parametrizado| P[(PostgreSQL 18)]
    A -->|archivos| S[(storage/)]
    S --> R[recordings/]
    S --> T[thumbnails/]
    S --> X[tmp/]
    A --> Q[Cola multimedia en memoria]
    Q --> M[FFmpeg / FFprobe]
    A --> L[Auditoría]
    L --> P
```

### Componentes

| Componente | Responsabilidad |
| --- | --- |
| `frontend/` | Interfaz, guards de rutas, consumo de API, CSRF y estado de sesión |
| `backend/src/app.js` | Middlewares, cabeceras, rutas y manejo seguro de errores |
| `backend/src/auth/` | bcrypt, tokens, cookies, CSRF y rate limit |
| `backend/src/middleware/` | Autenticación, autorización, CSRF y cabeceras |
| `backend/src/repositories/` | Consultas SQL parametrizadas |
| `backend/src/services/` | Procesamiento multimedia, usuarios, auditoría y cola |
| `backend/src/storage/` | Rutas seguras, temporales y métricas |
| `backend/src/media/` | Validación de video y ejecución segura de FFmpeg |
| PostgreSQL | Datos de cámaras, grabaciones, usuarios, eventos y auditoría |
| `storage/` | Archivos locales de grabaciones, miniaturas y temporales |

## 2. Flujo de autenticación

```mermaid
sequenceDiagram
    participant N as Navegador
    participant F as Frontend
    participant A as API
    participant P as PostgreSQL

    N->>F: Abre la aplicación
    F->>A: GET /api/auth/csrf
    A-->>F: Cookie vigila_csrf + token
    F->>A: POST /api/auth/login (email, password, X-CSRF-Token)
    A->>P: Buscar usuario por correo
    A->>A: bcrypt.compare
    A->>P: Crear sesión (hash de token y CSRF)
    A-->>F: Set-Cookie vigila_session HttpOnly + usuario
    F->>A: GET /api/auth/me
    A-->>F: Usuario y rol
    F-->>N: Dashboard y navegación según rol
    F->>A: POST /api/auth/logout + CSRF
    A->>P: revoked_at = now()
    A-->>F: 204 y cookies eliminadas
```

- La sesión se guarda en PostgreSQL; la base solo conserva SHA-256 del token y del CSRF.
- La cookie de sesión es `HttpOnly` y `SameSite=Lax`; `Secure` se activa con
  `COOKIE_SECURE=true` o `NODE_ENV=production`.
- El frontend no guarda tokens en `localStorage`.

## 3. Procesamiento multimedia

```mermaid
sequenceDiagram
    participant F as Frontend
    participant A as API
    participant Q as Cola (FFMPEG_CONCURRENCY)
    participant P as PostgreSQL
    participant M as FFmpeg/FFprobe
    participant S as storage/

    F->>A: POST /api/recordings (multipart + CSRF)
    A->>A: Validar extensión, firma y tamaño
    A->>S: Mover a recordings/<uuid>.<ext>
    A->>P: INSERT status=processing
    A-->>F: 202 Accepted
    A->>Q: enqueue(id)
    Q->>M: ffprobe (metadatos)
    alt Formato/códec no compatible
        Q->>M: ffmpeg → MP4 H.264/AAC
    end
    Q->>M: ffmpeg → miniatura JPEG
    Q->>P: UPDATE status=ready/error
    F->>A: GET /api/recordings/:id (polling)
    A-->>F: Metadatos y URLs
    F->>A: GET /api/recordings/:id/video (Range)
    A-->>F: 200/206 con archivo autenticado
```

- La cola limita los FFmpeg simultáneos (`FFMPEG_CONCURRENCY`, 1–4).
- Al arrancar, las grabaciones que quedaron en `processing` más de
  `PROCESSING_STALE_MINUTES` se reencolan.
- Los temporales antiguos de `storage/tmp` se eliminan al iniciar.
- El apagado deja de aceptar trabajos, espera brevemente a los activos y permite que la
  recuperación del siguiente arranque retome los pendientes.

## 4. Capas del backend

```mermaid
flowchart TB
    R[Rutas Express] --> C[Controladores]
    C --> V[Validadores puros]
    C --> S[Servicios]
    C --> Rep[Repositorios]
    Rep --> DB[(PostgreSQL)]
    S --> Media[FFmpeg/FFprobe]
    S --> Storage[storage/]
    S --> Audit[auditoría]
    Audit --> DB
```

Reglas:

- Las rutas aplican autenticación y roles.
- Los controladores traducen HTTP y no construyen SQL.
- Los validadores son funciones puras reutilizadas por pruebas.
- Los repositorios usan exclusivamente parámetros enlazados.
- Los errores se responden en JSON sin trazas ni detalles internos.

## 5. Despliegue local

```mermaid
flowchart LR
    subgraph Windows 11
        V[Vite :5173]
        E[Express :3000]
        PG[(PostgreSQL :5433)]
        FS[(storage/)]
    end
    Navegador --> V
    V -->|proxy /api| E
    E --> PG
    E --> FS
```

- Backend en `127.0.0.1:3000`, frontend en `127.0.0.1:5173`.
- PostgreSQL en `127.0.0.1:5433`.
- Sin Docker, sin AWS y sin exposición a Internet.
- La propuesta de escalado se documenta aparte y no forma parte de la ejecución local.

## 6. Decisiones de diseño

- Monolito modular: adecuado para un prototipo académico y fácil de explicar.
- PostgreSQL como fuente de verdad; archivos en sistema de archivos local.
- Sesiones opacas en base de datos en lugar de JWT para permitir revocación inmediata.
- CSRF de doble envío y cookies HttpOnly.
- Cola en memoria: simple y suficiente para un único proceso; no distribuida.
- Recuperación basada en antigüedad para no interferir con trabajos activos.
- Auditoría desacoplada: un fallo al auditar no bloquea la operación principal.

## 7. Referencias

- Base de datos: `docs/database.md`
- API: `docs/api.md`
- Seguridad: `docs/security.md`
- Pruebas: `docs/testing.md`
- Propuesta AWS: `docs/aws-architecture.md`
- Limitaciones: `docs/limitations.md`
