# Historia de Usuario: GET /positions/:id/candidates

**Fecha:** 2026-05-18  
**Tipo:** Nueva funcionalidad — endpoint de consulta  
**Estado:** Lista para desarrollo

---

## Evaluación de la historia original

| Criterio | Estado | Observación |
|---|---|---|
| Descripción funcional | Parcial | Falta contexto de negocio y actor |
| Campos de respuesta | Parcial | Falta tipos, nombres exactos y casos nulos |
| Estructura del endpoint | Parcial | Falta código HTTP, manejo de errores, formato de respuesta |
| Archivos a modificar | Ausente | No se indica qué crear ni dónde |
| Definición de Terminado | Ausente | — |
| Pruebas | Ausente | — |
| Requisitos no funcionales | Ausente | — |

---

## Historia de Usuario Mejorada

**Como** reclutador,  
**quiero** consultar todos los candidatos en proceso para una posición concreta,  
**para** visualizar en qué fase se encuentra cada uno y cuál es su puntuación media, y así tomar decisiones informadas sobre el avance del proceso de selección.

---

## Descripción Técnica

### Endpoint

```
GET /positions/:id/candidates
```

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | Integer (path) | Sí | ID de la posición (`Position.id`) |

### Lógica de negocio

1. Validar que `id` sea un entero positivo; si no → `400`.
2. Verificar que exista una `Position` con ese `id`; si no → `404`.
3. Recuperar todas las `Application` donde `positionId = id`.
4. Para cada `Application`:
   - Obtener `Candidate.firstName` + `Candidate.lastName` → `fullName`.
   - Obtener el nombre del paso actual: `InterviewStep.name` a través de `Application.currentInterviewStep` (FK → `InterviewStep.id`) → `currentInterviewStep`.
   - Calcular la puntuación media de las `Interview` asociadas a esa `Application` cuyo `score` no sea `null` → `averageScore` (número decimal redondeado a 2 decimales, o `null` si no hay entrevistas con score).
5. Retornar el array (puede ser vacío si no hay aplicaciones).

### Respuesta exitosa — `200 OK`

```json
[
  {
    "candidateId": 12,
    "fullName": "Ana García",
    "currentInterviewStep": "Entrevista Técnica",
    "averageScore": 7.50
  },
  {
    "candidateId": 7,
    "fullName": "Carlos López",
    "currentInterviewStep": "Entrevista RRHH",
    "averageScore": null
  }
]
```

> `averageScore` es `null` cuando el candidato no tiene entrevistas con `score` registrado.

### Respuestas de error

| Código | Cuándo |
|---|---|
| `400 Bad Request` | `id` no es un entero válido |
| `404 Not Found` | No existe ninguna `Position` con ese `id` |
| `500 Internal Server Error` | Error inesperado en base de datos |

**Cuerpo de error (400/404):**
```json
{ "error": "Position not found" }
```

**Cuerpo de error (500):**
```json
{ "error": "Internal Server Error" }
```

---

## Consulta Prisma de Referencia

```typescript
const applications = await prisma.application.findMany({
  where: { positionId: id },
  include: {
    candidate: {
      select: { id: true, firstName: true, lastName: true }
    },
    interviewStep: {
      select: { name: true }
    },
    interviews: {
      select: { score: true }
    }
  }
});
```

Cálculo de `averageScore`:
```typescript
const scores = app.interviews
  .map(i => i.score)
  .filter((s): s is number => s !== null);

const averageScore = scores.length > 0
  ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
  : null;
```

---

## Archivos a Crear / Modificar

### Crear (nuevos)

| Archivo | Descripción |
|---|---|
| `backend/src/routes/positionRoutes.ts` | Define `GET /:id/candidates` y lo conecta al controlador |
| `backend/src/presentation/controllers/positionController.ts` | Maneja Request/Response, valida el param `id`, delega al servicio |
| `backend/src/application/services/positionService.ts` | Contiene la lógica de negocio: consulta Prisma y mapeo de resultado |

### Modificar (existentes)

| Archivo | Cambio |
|---|---|
| `backend/src/index.ts` | Importar y registrar `positionRoutes` bajo el prefijo `/positions` |

### No tocar

- `backend/src/domain/models/` — no se añaden métodos a los modelos de dominio; la consulta agrupada se realiza directamente desde el servicio vía `req.prisma` (patrón existente en el proyecto).
- `backend/prisma/schema.prisma` — sin cambios de esquema.

---

## Implementación Paso a Paso

### 1. `positionRoutes.ts`

```typescript
import { Router } from 'express';
import { getCandidatesByPosition } from '../presentation/controllers/positionController';

const router = Router();

router.get('/:id/candidates', getCandidatesByPosition);

export default router;
```

### 2. `positionController.ts`

```typescript
import { Request, Response } from 'express';
import { findCandidatesByPosition } from '../../application/services/positionService';

export const getCandidatesByPosition = async (req: Request, res: Response) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid ID format' });
  }
  try {
    const candidates = await findCandidatesByPosition(id);
    res.json(candidates);
  } catch (error) {
    if (error instanceof Error && error.message === 'Position not found') {
      return res.status(404).json({ error: error.message });
    }
    res.status(500).json({ error: 'Internal Server Error' });
  }
};
```

### 3. `positionService.ts`

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const findCandidatesByPosition = async (positionId: number) => {
  const position = await prisma.position.findUnique({ where: { id: positionId } });
  if (!position) throw new Error('Position not found');

  const applications = await prisma.application.findMany({
    where: { positionId },
    include: {
      candidate: { select: { id: true, firstName: true, lastName: true } },
      interviewStep: { select: { name: true } },
      interviews: { select: { score: true } },
    },
  });

  return applications.map(app => {
    const scores = app.interviews
      .map(i => i.score)
      .filter((s): s is number => s !== null);
    const averageScore = scores.length > 0
      ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
      : null;

    return {
      candidateId: app.candidate.id,
      fullName: `${app.candidate.firstName} ${app.candidate.lastName}`,
      currentInterviewStep: app.interviewStep.name,
      averageScore,
    };
  });
};
```

### 4. `index.ts` — registrar la ruta

```typescript
import positionRoutes from './routes/positionRoutes';
// ...
app.use('/positions', positionRoutes);
```

---

## Pruebas

### Pruebas Unitarias (Jest — backend)

Archivo: `backend/src/tests/positionService.test.ts`

| Caso | Descripción |
|---|---|
| Retorna lista de candidatos con scores | `positionId` válido con aplicaciones e interviews con score |
| `averageScore` es `null` si no hay entrevistas | Aplicación sin interviews asociadas |
| `averageScore` ignora scores `null` | Interviews con `score = null` no cuentan en el promedio |
| Lista vacía si no hay aplicaciones | Posición existe pero sin candidatos aplicados |
| Lanza `'Position not found'` si no existe | `positionId` que no existe en DB |

### Pruebas de Integración (Jest + Supertest — backend)

Archivo: `backend/src/tests/positionRoutes.test.ts`

| Caso | Resultado esperado |
|---|---|
| `GET /positions/1/candidates` — posición con candidatos | `200` con array de objetos válidos |
| `GET /positions/999/candidates` — posición inexistente | `404` con `{ "error": "Position not found" }` |
| `GET /positions/abc/candidates` — ID no numérico | `400` con `{ "error": "Invalid ID format" }` |
| `GET /positions/1/candidates` — posición sin aplicaciones | `200` con `[]` |

---

## Definición de Terminado (DoD)

- [ ] `GET /positions/:id/candidates` responde correctamente con datos reales del seed.
- [ ] Devuelve `400` si el `id` no es numérico.
- [ ] Devuelve `404` si la posición no existe.
- [ ] Devuelve `200` con array vacío si la posición existe pero no tiene aplicaciones.
- [ ] `averageScore` es `null` cuando no hay entrevistas con puntuación.
- [ ] `averageScore` se calcula ignorando entrevistas con `score = null`.
- [ ] Pruebas unitarias del servicio: ≥ 5 casos cubiertos, todas en verde.
- [ ] Pruebas de integración de la ruta: ≥ 4 casos cubiertos, todas en verde.
- [ ] `npm run build` sin errores de TypeScript.
- [ ] Sin uso de `any` en los archivos nuevos (TypeScript estricto).
- [ ] Código revisado y mergeado en rama principal.

---

## Requisitos No Funcionales

| Requisito | Detalle |
|---|---|
| **Rendimiento** | La consulta Prisma usa un único `findMany` con `include` (no N+1 queries). |
| **Seguridad** | El parámetro `id` se convierte a entero antes de usarlo en la query (previene inyección). |
| **CORS** | El endpoint respeta la configuración CORS existente (`http://localhost:3000`). |
| **Tipado** | Sin `any` en código nuevo; tipos explícitos en retornos de funciones. |
| **Consistencia** | Sigue el patrón arquitectónico DDD del proyecto: Routes → Controller → Service → Prisma. |

---

## Relaciones del Esquema Involucradas

```
Position (id)
  └── Application[] (positionId → Position.id)
        ├── Candidate (candidateId → Candidate.id)
        │     └── firstName, lastName
        ├── InterviewStep (currentInterviewStep → InterviewStep.id)
        │     └── name
        └── Interview[] (applicationId → Application.id)
              └── score (Int?)
```
