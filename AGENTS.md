# AGENTS.md — Instrucciones del proyecto VIGILA

Este archivo define las reglas de trabajo para cualquier agente de IA (OpenCode) que
participe en el proyecto. Es de cumplimiento obligatorio y debe leerse completo antes
de cualquier implementación.

---

## Identidad del proyecto

- **Nombre:** VIGILA — Sistema de Gestión y Videovigilancia con Arquitectura Escalable en la Nube.
- **Naturaleza:** Proyecto académico de SENATI, orientado a construir un prototipo
  funcional local y documentar una propuesta de infraestructura AWS.
- **Idioma de comunicación y documentación:** español.

El proyecto tiene una finalidad educativa. Las implementaciones deben explicarse de
forma comprensible para el estudiante.

---

## Entorno de desarrollo

| Componente        | Versión / Detalle            |
| ----------------- | ---------------------------- |
| Sistema operativo | Windows 11 Pro               |
| CPU               | Intel Core i5-1334U          |
| RAM               | 8 GB                         |
| Node.js           | 24.22.1                      |
| npm               | 11.19.1                      |
| PostgreSQL        | 18.3 (puerto 5433)           |
| FFmpeg / FFprobe  | 9.1                          |
| Herramientas      | Git, GitHub CLI y OpenCode   |

---

## Stack tecnológico

- **Frontend:** React, Vite, JavaScript y CSS.
- **Backend:** Node.js y Express.
- **Base de datos:** PostgreSQL.
- **Procesamiento multimedia:** FFmpeg y FFprobe.
- **Almacenamiento:** sistema de archivos local.
- **Comunicación:** API REST mediante HTTP y JSON.

---

## Puertos

| Servicio   | Puerto |
| ---------- | ------ |
| Frontend   | 5173   |
| Backend    | 3000   |
| PostgreSQL | 5433   |

---

## Estructura del proyecto

- `frontend/` — interfaz de usuario.
- `backend/` — API y lógica de negocio.
- `database/` — scripts SQL y migraciones.
- `storage/` — almacenamiento local de grabaciones.
- `docs/` — documentación técnica y arquitectura AWS.

---

## Módulos previstos

- Dashboard.
- Gestión de cámaras simuladas.
- Gestión de videos y grabaciones.
- Reproducción de videos de prueba.
- Registro de eventos.
- Administración de usuarios.
- Autenticación y permisos.

---

## Estrategia Git

- `main`: versiones estables.
- `develop`: integración y pruebas.
- `feature/*`: nuevas funcionalidades.
- `fix/*`: correcciones.
- `docs/*`: documentación.

- **Repositorio:** https://github.com/TairAsuiza10/vigila
- **Commits:** utilizar Conventional Commits en inglés (por ejemplo `feat:`, `fix:`,
  `docs:`, `chore:`, `refactor:`, `test:`).

### Reglas de Git

- No desarrollar directamente en `main` ni en `develop`.
- No ejecutar commits, push, merge, rebase, creación de Pull Requests ni cambios de
  rama sin autorización explícita del usuario.
- No utilizar `git push --force`.

---

## Buenas prácticas

- Mantener código modular, sencillo y mantenible.
- Evitar dependencias innecesarias.
- Utilizar variables de entorno para las credenciales.
- No almacenar contraseñas en el código.
- Validar los datos recibidos por el backend.
- Implementar manejo de errores.
- Mantener actualizada la documentación.
- Ejecutar pruebas antes de dar por finalizada una tarea.
- No modificar archivos fuera del alcance autorizado.
- No afirmar que una prueba fue exitosa si no se ejecutó.

---

## Restricciones

- No utilizar Docker inicialmente.
- No desplegar infraestructura en AWS.
- No contratar servicios de pago.
- No implementar reconocimiento facial.
- No implementar inteligencia artificial para detección de personas.
- No conectar cámaras físicas inicialmente.
- No implementar streaming en directo inicialmente.
- No publicar credenciales ni grabaciones en GitHub.

AWS se utilizará exclusivamente como propuesta de arquitectura académica durante esta
primera versión.

---

## Metodología

### Antes de cada implementación

1. Inspeccionar el estado del proyecto.
2. Verificar la rama actual.
3. Analizar los requisitos.
4. Presentar un plan.

### Después de cada implementación

1. Ejecutar pruebas.
2. Revisar errores.
3. Informar los archivos modificados.
4. Explicar las decisiones técnicas.
5. Presentar evidencias de funcionamiento.
6. Esperar autorización para realizar commits o avanzar a otra etapa.
