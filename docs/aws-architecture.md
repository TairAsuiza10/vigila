# Propuesta de arquitectura AWS

> **Propuesta conceptual académica.** VIGILA 1.0.0 se ejecuta únicamente de forma local.
> No se desplegaron recursos AWS, no se contrataron servicios y no se midieron costos ni
> rendimiento reales.

## 1. Objetivos

- Escalabilidad horizontal para la API y el frontend.
- Alta disponibilidad de la capa web y de la base de datos.
- Procesamiento multimedia asíncrono y desacoplado.
- Almacenamiento durable y por capas para grabaciones y miniaturas.
- Seguridad, auditoría y monitoreo centralizados.
- Optimización de costos sin comprometer la disponibilidad.

## 2. Diagrama conceptual

```mermaid
flowchart TB
    U[Usuarios] --> R53[Route 53]
    R53 --> CF[CloudFront + WAF]
    CF --> S3W[S3 frontend estático]
    CF --> ALB[Application Load Balancer]

    subgraph VPC[VPC multi-AZ]
        subgraph PUB[Subredes públicas]
            ALB
            NAT[NAT Gateway]
        end
        subgraph APP[Subredes privadas de aplicación]
            ASG[Auto Scaling Group EC2]
            API1[API Express]
            API2[API Express]
        end
        subgraph WORK[Subredes privadas de procesamiento]
            ASGW[Auto Scaling de workers]
            SPOT[Instancias Spot opcionales]
        end
        subgraph DATA[Subredes privadas de datos]
            RDS[(RDS PostgreSQL Multi-AZ)]
            EBS[(EBS para temporales)]
        end
    end

    ALB --> ASG
    ASG --> API1
    ASG --> API2
    API1 --> RDS
    API2 --> RDS
    API1 --> S3[(S3 grabaciones)]
    API2 --> S3
    API1 --> SQS[SQS trabajos multimedia]
    SQS --> ASGW
    ASGW --> SPOT
    ASGW --> S3
    ASGW --> RDS
    EBS --> ASGW

    API1 --> CW[CloudWatch Logs/Metrics]
    API2 --> CW
    ASGW --> CW
    RDS --> CW
    API1 --> CT[CloudTrail]
    API2 --> CT
    ASG --> SSM[Systems Manager]
    ASGW --> SSM
    RDS --> KMS[KMS]
    S3 --> KMS
    GD[GuardDuty] --> CT
    IAM[IAM] --> ASG
    IAM --> ASGW
    IAM --> RDS
    IAM --> S3
```

## 3. Evaluación de servicios

| Servicio | Uso propuesto | Justificación |
| --- | --- | --- |
| **VPC** | Red aislada con subredes públicas/privadas y multi-AZ | Segmenta web, aplicación, datos y workers |
| **EC2** | API Express y workers FFmpeg | Control total del runtime Node.js y FFmpeg |
| **Auto Scaling** | Réplicas de API y workers según CPU/cola | Escalabilidad horizontal y recuperación |
| **ALB** | Distribución HTTP/HTTPS y health checks | Punto de entrada estable y multi-AZ |
| **Spot** | Workers de transcodificación tolerantes a interrupciones | Reduce costo de cómputo no crítico |
| **RDS PostgreSQL** | Base administrada Multi-AZ | Copias, parches, failover y menor operación |
| **S3** | Grabaciones, miniaturas, frontend estático | Durabilidad, escalabilidad y ciclo de vida |
| **S3 Intelligent-Tiering** | Grabaciones de acceso irregular | Mueve objetos según patrón de acceso |
| **S3 Glacier** | Retención histórica | Archivo de bajo costo para largos periodos |
| **EBS** | Temporales de FFmpeg y caché local | Acceso rápido y efímero por worker |
| **SQS** | Cola de trabajos multimedia | Desacopla API y procesamiento, absorbe picos |
| **CloudWatch** | Logs, métricas, alarmas y dashboards | Observabilidad operativa |
| **CloudTrail** | Auditoría de API AWS | Trazabilidad de cambios y accesos |
| **IAM** | Roles y permisos mínimos | Evita credenciales estáticas |
| **KMS** | Cifrado de RDS, S3 y EBS | Gestión centralizada de claves |
| **Security Groups** | Firewall por capa | Solo tráfico necesario entre componentes |
| **Systems Manager** | Acceso y parches sin SSH público | Administración segura |
| **GuardDuty** | Detección de amenazas | Monitoreo continuo de cuentas y red |
| **CloudFront + WAF** | CDN y protección del frontend/API | TLS, caché y filtrado de tráfico |
| **Route 53** | DNS y health checks | Enrutamiento y recuperación |

## 4. Escalabilidad y alta disponibilidad

- Frontend estático en S3 + CloudFront: escalado global y sin servidores.
- API sin estado en Auto Scaling detrás de ALB, en al menos dos AZ.
- Sesiones y datos en RDS, no en memoria de la instancia.
- Workers escalan según profundidad de SQS y CPU.
- RDS Multi-AZ con failover administrado.
- Health checks de ALB retiran instancias no sanas.
- Auto Scaling reemplaza instancias fallidas.

## 5. Procesamiento multimedia asíncrono

```mermaid
sequenceDiagram
    participant API as API EC2
    participant S3 as S3
    participant Q as SQS
    participant W as Worker FFmpeg
    participant DB as RDS

    API->>S3: Subir archivo temporal
    API->>DB: INSERT recording processing
    API->>Q: Enviar job
    Q->>W: Entregar mensaje
    W->>S3: Descargar original a EBS
    W->>W: FFprobe/FFmpeg
    W->>S3: Subir MP4 y miniatura
    W->>DB: UPDATE ready/failed
    W->>Q: Eliminar mensaje
```

- La API responde 202 sin esperar a FFmpeg.
- SQS absorbe picos y permite reintentos.
- Los workers pueden usar Spot.
- Una cola de mensajes fallidos (DLQ) permite revisar errores.
- La recuperación local basada en `processing` se sustituye por reintentos y DLQ.

## 6. Costos y almacenamiento

No se incluyen precios porque dependen de región, uso y fecha. Estrategias:

- CloudFront para evitar servir el frontend desde EC2.
- Spot para transcodificación.
- Auto Scaling con mínimos bajos fuera de horario.
- S3 Intelligent-Tiering para grabaciones de acceso irregular.
- Glacier para retención histórica.
- Lifecycle Policies para borrar temporales y objetos vencidos.
- EBS gp3 dimensionado y limpiado por trabajo.
- RDS con clase y almacenamiento ajustados al prototipo, no a producción masiva.

## 7. Seguridad y monitoreo

- IAM con roles mínimos por servicio; sin claves en código.
- KMS para cifrado en reposo.
- TLS en CloudFront/ALB; cookies `Secure`.
- Security Groups: ALB→API, API→RDS/SQS/S3, workers→RDS/S3/SQS.
- RDS sin acceso público.
- SSM Session Manager en lugar de SSH abierto.
- CloudTrail para auditoría de API AWS.
- GuardDuty para detección de amenazas.
- CloudWatch Alarmas para errores 5xx, latencia, CPU, cola y almacenamiento.
- Secrets Manager/SSM Parameter Store para credenciales (no incluidas en el prototipo).
- WAF para rate limiting y filtros gestionados.

## 8. Recuperación ante desastres

- RDS Multi-AZ y snapshots automatizados.
- S3 con versionado y replicación opcional entre regiones.
- Infraestructura reproducible con IaC (no implementada).
- Backups y pruebas de restauración documentadas.
- Objetivos RTO/RPO deben definirse con el negocio; no se inventan aquí.

## 9. Equivalencia local ↔ AWS

| Local | AWS propuesto |
| --- | --- |
| `npm run dev` / Vite | S3 + CloudFront |
| Express en `:3000` | EC2 + Auto Scaling + ALB |
| PostgreSQL 5433 | RDS PostgreSQL Multi-AZ |
| `storage/recordings` | S3 + lifecycle |
| `storage/tmp` | EBS efímero |
| Cola en memoria | SQS + DLQ |
| FFmpeg en el proceso | Workers EC2/Spot |
| Logs de consola | CloudWatch Logs |
| Auditoría en PostgreSQL | PostgreSQL + CloudTrail |
| `.env` local | Secrets Manager / SSM |
| Sesiones en PostgreSQL | RDS + cookies Secure |
| Rate limit en memoria | WAF / Redis / API Gateway |

## 10. Migración por etapas

1. **Contenerizar/empaquetar** la API y los workers (fuera del alcance actual).
2. **Mover frontend** a S3 + CloudFront.
3. **Migrar PostgreSQL** a RDS y validar copias.
4. **Mover archivos** a S3 y adaptar rutas.
5. **Sustituir la cola local** por SQS.
6. **Separar workers** de la API.
7. **Añadir ALB, Auto Scaling y multi-AZ**.
8. **Incorporar CloudWatch, CloudTrail, GuardDuty, WAF e IAM**.
9. **Definir lifecycle, backups y DR**.
10. **Ejecutar pruebas de carga y seguridad** (no realizadas en este proyecto).

## 11. Fuera de alcance

- No hay despliegue, costos reales, pruebas de carga ni métricas AWS.
- No se implementan contenedores, IaC ni pipelines de despliegue.
- La propuesta es académica y debe validarse antes de cualquier uso real.
