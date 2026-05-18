# Prompts de Sesión — LTI: Sistema de Seguimiento de Talento

Registro de prompts utilizados y sus respuestas durante el desarrollo del proyecto.

---

## Sesión 1 — 2026-05-18

### Prompt inicial

> Eres un experto arquitecto de sistemas con experiencia en Talent Tracking System. Generá un archivo de contexto CLAUDE.md dentro de la carpeta .claude, tomando como referencia el codebase y el archivo README.md. Hazlo en español y en formato markdown. Generá el archivo de contexto CLAUDE.md.

---

### Resumen de la respuesta

Se generó el archivo `.claude/CLAUDE.md` con documentación completa del proyecto para ser usada como contexto por Claude Code en sesiones futuras. El archivo incluye:

- **Descripción general**: propósito del sistema LTI (Lateral Talent Intelligence) y URLs de backend/frontend.
- **Stack tecnológico**: tablas detalladas de librerías y versiones para backend (Express, TypeScript, Prisma, Multer, Jest) y frontend (React 18, React Router, React Bootstrap, react-datepicker).
- **Estructura del proyecto**: árbol de directorios comentado con la responsabilidad de cada archivo y carpeta relevante.
- **Arquitectura DDD**: descripción del flujo `Request → Routes → Controller → Service → Model → Prisma → DB` y el rol de cada capa.
- **Modelos de dominio**: relaciones entre `Candidate`, `Education`, `WorkExperience`, `Resume`, `Application`, `Position`, `InterviewFlow`, `InterviewStep`, `InterviewType`, `Employee`, `Interview`, `Company`; y tabla de restricciones de longitud VarChar del schema de Prisma.
- **API endpoints**: tabla de rutas disponibles (`POST /candidates`, `GET /candidates/:id`, `POST /upload`) con ejemplo de payload completo.
- **Base de datos**: datos de conexión, construcción de `DATABASE_URL` y comandos Prisma.
- **Comandos de desarrollo**: scripts para levantar entorno completo (Docker, backend, frontend), build y tests.
- **Flujo de rutas del frontend**: rutas `/` y `/add-candidate` y cómo se comunican con el backend.
- **Validaciones**: reglas del módulo `validator.ts` para cada campo.
- **Convenciones de código**: idioma, tipado estricto, responsabilidades por capa, manejo de errores.
- **Puntos pendientes**: capa de infraestructura sin implementar, endpoints faltantes (Position, Application, etc.), tests vacíos, autenticación ausente, paginación pendiente.
- **Variables de entorno**: lista de variables requeridas en `.env`.

---

## Sesión 2 — 2026-05-18

### Prompt 1

> `/enrich-us` GET /positions/:id/candidates  
> Este endpoint recogerá todos los candidatos en proceso para una determinada posición, es decir, todas las aplicaciones para un determinado positionID. Debe proporcionar la siguiente información básica:  
> Nombre completo del candidato (de la tabla candidate).  
> current_interview_step: en qué fase del proceso está el candidato (de la tabla application).  
> La puntuación media del candidato. Recuerda que cada entrevista (interview) realizada por el candidato tiene un score.

### Resumen de la respuesta

Se analizó la historia de usuario original y se detectaron 6 de 7 criterios incompletos. Se generó una versión mejorada y se creó el archivo `docs/20260518-get-candidates-by-position.md` con:

- **Historia de usuario** en formato estándar (Como / Quiero / Para).
- **Especificación técnica completa** del endpoint `GET /positions/:id/candidates`: parámetros, lógica de negocio paso a paso, estructura exacta de la respuesta JSON (incluyendo `candidateId`, `fullName`, `currentInterviewStep`, `averageScore`), y tabla de códigos HTTP de error (400, 404, 500).
- **Caso edge documentado**: `averageScore` es `null` cuando no hay entrevistas con `score` registrado; los scores `null` se excluyen del cálculo del promedio.
- **Consulta Prisma de referencia**: un único `findMany` con `include` para evitar queries N+1, con snippet de cálculo del promedio en TypeScript.
- **Archivos a crear/modificar**: `positionService.ts`, `positionController.ts`, `positionRoutes.ts` (nuevos) e `index.ts` (modificar).
- **Pruebas**: 5 casos unitarios y 4 casos de integración con Supertest.
- **Definición de Terminado (DoD)**: checklist de 10 ítems verificables.
- **Requisitos no funcionales**: sin N+1, prevención de inyección, tipado estricto, consistencia arquitectónica DDD.

---

### Prompt 2

> Implementá el nuevo endpoint a partir del detalle que generaste.

### Resumen de la respuesta

Se implementaron 3 archivos nuevos y se modificó `index.ts`, siguiendo el patrón DDD del proyecto:

- **`backend/src/application/services/positionService.ts`** (nuevo): consulta Prisma con un único `findMany` + `include` para candidato, paso de entrevista y entrevistas. Calcula `averageScore` filtrando scores `null` y redondeando a 2 decimales.
- **`backend/src/presentation/controllers/positionController.ts`** (nuevo): parsea y valida el parámetro `id` (→ 400 si no es entero), delega a `findCandidatesByPosition`, y mapea errores a 404 o 500.
- **`backend/src/routes/positionRoutes.ts`** (nuevo): registra `GET /:id/candidates` conectado al controlador.
- **`backend/src/index.ts`** (modificado): importa `positionRoutes` y lo monta bajo el prefijo `/positions`.

La verificación con `tsc --noEmit` pasó sin errores de TypeScript.

---

### Prompt 3

> Dame un CURL para probar el nuevo endpoint.

### Resumen de la respuesta

Se leyó `prisma/seed.ts` para identificar los IDs reales del seed y se proporcionaron 4 CURLs:

- `GET /positions/1/candidates` — posición "Software Engineer" con 3 candidatos (John Doe, Jane Smith, Carlos García).
- `GET /positions/2/candidates` — posición "Data Scientist" con 1 candidato.
- `GET /positions/999/candidates` — espera `404`.
- `GET /positions/abc/candidates` — espera `400`.

Se documentó la respuesta esperada para `id=1` con los valores exactos del seed, destacando que Carlos García devuelve `averageScore: null` al no tener entrevistas registradas.

---

## Sesión 3 — 2026-05-18

### Prompt 1

> `/enrich-us` PUT /candidates/:id/stage  
> Este endpoint actualizará la etapa del candidato movido. Permite modificar la fase actual del proceso de entrevista en la que se encuentra un candidato específico.

### Resumen de la respuesta

Se analizó la historia de usuario original y se detectó un problema de diseño clave: `PUT /candidates/:id/stage` es ambiguo porque un candidato puede tener múltiples postulaciones (`Application`). Se generó el archivo `docs/20260518-put-candidates-id-stage.md` con:

- **Historia de usuario** en formato estándar (Como / Quiero / Para) y contexto de negocio (tablero Kanban de reclutamiento).
- **Decisión de diseño documentada**: el body debe incluir `applicationId` para resolver la ambigüedad entre postulaciones del mismo candidato.
- **Especificación técnica completa**: parámetros de path y body con tipos, tabla de respuestas HTTP (200, 400, 404, 500) con ejemplos de payload.
- **4 reglas de negocio**: candidato existe, postulación pertenece al candidato, step pertenece al `interviewFlow` de la posición, IDs numéricos.
- **Flujo DDD**: cadena completa `Routes → Controller → Service → Model → Prisma`.
- **Archivos a tocar**: 4 archivos concretos con descripción del cambio en cada uno.
- **Ejemplo de implementación**: código de referencia para `updateCandidateStage` con las 3 queries y 4 validaciones.
- **DoD**: 9 criterios verificables.
- **Pruebas**: 6 casos unitarios y 6 de integración cubriendo todos los errores posibles.
- **Requisitos no funcionales**: rendimiento (máx. 3 queries, < 300ms), seguridad, atomicidad e idempotencia.

---

### Prompt 2

> Implementá el nuevo endpoint con la solución propuesta.

### Resumen de la respuesta

Se implementaron los cambios en 3 archivos existentes, siguiendo el patrón DDD del proyecto:

- **`backend/src/application/services/candidateService.ts`** (modificado): se añadió instancia de `PrismaClient` y la función `updateCandidateStage` que encadena 3 queries (candidate, application con position, interviewStep) y aplica las 4 validaciones de negocio antes del `update`.
- **`backend/src/presentation/controllers/candidateController.ts`** (modificado): se añadió `updateCandidateStageController` que valida `id` numérico del path, presencia y tipo entero de `applicationId` y `currentInterviewStep`, y mapea errores a `404` (not found) o `400` (reglas violadas).
- **`backend/src/routes/candidateRoutes.ts`** (modificado): se registró `PUT /:id/stage` apuntando al nuevo controlador.

La verificación con `./node_modules/.bin/tsc --noEmit` pasó con exit code 0 (sin errores de TypeScript).

---

### Prompt 3

> Dame un CURL para probar el nuevo endpoint.

### Resumen de la respuesta

Se leyó `prisma/seed.ts` para identificar los IDs reales del seed y se proporcionaron 5 CURLs:

- `PUT /candidates/1/stage` con `applicationId: 1, currentInterviewStep: 3` — caso feliz: mueve a John Doe al paso "Manager Interview" → espera `200`.
- `PUT /candidates/1/stage` con `applicationId: 2, currentInterviewStep: 3` — error de flujo: application 2 usa `interviewFlow2` pero el step 3 pertenece a `interviewFlow1` → espera `400`.
- `PUT /candidates/2/stage` con `applicationId: 1` — application no pertenece al candidato → espera `400`.
- `PUT /candidates/999/stage` — candidato inexistente → espera `404`.
- `PUT /candidates/1/stage` sin `currentInterviewStep` — body incompleto → espera `400`.
