# HU: Actualizar Etapa del Candidato en el Proceso de Entrevista

**ID**: LTI-004  
**Fecha**: 2026-05-18  
**Endpoint**: `PUT /candidates/:id/stage`  
**Estado**: Refinada y lista para desarrollo

---

## Historia de Usuario

**Como** reclutador que gestiona un proceso de selección,  
**quiero** poder mover a un candidato de una etapa a otra dentro del flujo de entrevistas,  
**para que** el estado de su proceso quede actualizado en tiempo real y refleje el progreso real de la selección.

---

## Contexto de Negocio

En un tablero Kanban de reclutamiento, el reclutador arrastra la tarjeta de un candidato de una columna (etapa) a otra. Cada columna representa un `InterviewStep` dentro del `InterviewFlow` asignado a una `Position`. Esta acción debe persistir el cambio en el campo `currentInterviewStep` del modelo `Application`.

> **Nota de diseño importante**: Un candidato puede postularse a múltiples posiciones (múltiples `Application`). Por ello, el cuerpo de la petición debe incluir `applicationId` para identificar unívocamente qué postulación se está actualizando, evitando ambigüedad.

---

## Especificación Técnica del Endpoint

### Request

```
PUT /candidates/:id/stage
```

| Parámetro | Ubicación | Tipo   | Requerido | Descripción                          |
|-----------|-----------|--------|-----------|--------------------------------------|
| `id`      | path      | number | Sí        | ID del candidato (`Candidate.id`)    |

**Body (JSON)**:

```json
{
  "applicationId": 5,
  "currentInterviewStep": 3
}
```

| Campo                 | Tipo   | Requerido | Descripción                                                          |
|-----------------------|--------|-----------|----------------------------------------------------------------------|
| `applicationId`       | number | Sí        | ID de la postulación (`Application.id`) que se desea actualizar     |
| `currentInterviewStep`| number | Sí        | ID del nuevo `InterviewStep` al que se mueve el candidato           |

### Responses

| Status | Descripción                                        | Body de ejemplo |
|--------|----------------------------------------------------|-----------------|
| `200`  | Etapa actualizada correctamente                   | `{ "message": "Candidate stage updated successfully", "data": { "id": 5, "candidateId": 1, "positionId": 2, "currentInterviewStep": 3 } }` |
| `400`  | Datos inválidos o reglas de negocio violadas       | `{ "message": "Invalid interview step for this position's flow" }` |
| `404`  | Candidato o postulación no encontrada             | `{ "message": "Candidate not found" }` |
| `500`  | Error interno del servidor                        | `{ "message": "Internal Server Error" }` |

---

## Reglas de Negocio y Validaciones

1. **Candidato existe**: `Candidate.id === :id` debe existir en la base de datos.
2. **Postulación pertenece al candidato**: `Application.candidateId === :id` debe ser verdadero.
3. **Paso válido en el flujo**: El `InterviewStep` destino debe pertenecer al mismo `InterviewFlow` que la `Position` de la postulación.
   - Ruta de validación: `Application → Position → interviewFlowId` debe contener el `InterviewStep` indicado en `InterviewStep.interviewFlowId`.
4. **IDs numéricos**: Tanto `id` (path) como `applicationId` y `currentInterviewStep` (body) deben ser enteros positivos.

---

## Flujo de Ejecución (Arquitectura DDD)

```
PUT /candidates/:id/stage
  └── candidateRoutes.ts          (Routes)
        └── updateCandidateStageController  (Presentation/Controllers)
              └── updateCandidateStage      (Application/Services)
                    ├── Candidate.findOne(id)             → valida que el candidato existe
                    ├── Application.findOne(applicationId) → valida que la aplicación existe
                    ├── Validación: application.candidateId === id
                    ├── Validación: interviewStep pertenece al interviewFlow de la posición
                    └── application.currentInterviewStep = newStep → application.save()
```

---

## Archivos a Modificar / Crear

| Archivo | Acción | Cambio |
|---------|--------|--------|
| `backend/src/routes/candidateRoutes.ts` | Modificar | Agregar ruta `router.put('/:id/stage', updateCandidateStageController)` |
| `backend/src/presentation/controllers/candidateController.ts` | Modificar | Agregar `updateCandidateStageController` |
| `backend/src/application/services/candidateService.ts` | Modificar | Agregar función `updateCandidateStage` con lógica de validación y persistencia |
| `backend/src/domain/models/Application.ts` | Modificar | Agregar método estático `findByIdWithPosition` para cargar relaciones necesarias en la validación del flujo |

> **Sin cambios** en el schema de Prisma ni en el modelo de dominio base: el campo `currentInterviewStep` ya existe en `Application`.

---

## Ejemplo de Implementación (Referencia)

### `candidateService.ts` — función `updateCandidateStage`

```typescript
export const updateCandidateStage = async (
  candidateId: number,
  applicationId: number,
  newInterviewStepId: number
): Promise<Application> => {
  const candidate = await Candidate.findOne(candidateId);
  if (!candidate) throw new Error('Candidate not found');

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { position: true },
  });
  if (!application) throw new Error('Application not found');
  if (application.candidateId !== candidateId)
    throw new Error('Application does not belong to this candidate');

  const step = await prisma.interviewStep.findUnique({
    where: { id: newInterviewStepId },
  });
  if (!step || step.interviewFlowId !== application.position.interviewFlowId)
    throw new Error('Invalid interview step for this position\'s flow');

  const updated = await prisma.application.update({
    where: { id: applicationId },
    data: { currentInterviewStep: newInterviewStepId },
  });
  return new Application(updated);
};
```

---

## Definición de Terminado (DoD)

- [ ] Endpoint registrado en `candidateRoutes.ts` y accesible vía `PUT /candidates/:id/stage`
- [ ] Controlador delega correctamente al servicio, sin lógica de negocio propia
- [ ] Servicio valida las 4 reglas de negocio descritas y lanza errores con mensajes descriptivos
- [ ] Respuestas HTTP con status codes correctos (200, 400, 404, 500)
- [ ] No regresión en `GET /candidates/:id` ni `POST /candidates`
- [ ] Tests unitarios del servicio escritos y pasando
- [ ] Tests de integración del endpoint escritos y pasando
- [ ] TypeScript sin errores (`npm run build` exitoso)
- [ ] ESLint sin warnings (`npx eslint src/`)

---

## Pruebas Requeridas

### Unitarias (Jest — `backend/src/tests/`)

| Caso | Descripción | Resultado esperado |
|------|-------------|-------------------|
| UT-01 | `candidateId` válido, `applicationId` válido, `interviewStep` válido y en el flujo correcto | Retorna `Application` actualizada |
| UT-02 | `candidateId` no existe en DB | Lanza `Error('Candidate not found')` |
| UT-03 | `applicationId` no existe en DB | Lanza `Error('Application not found')` |
| UT-04 | `applicationId` existe pero pertenece a otro candidato | Lanza `Error('Application does not belong to this candidate')` |
| UT-05 | `interviewStep` no pertenece al `interviewFlow` de la posición | Lanza `Error('Invalid interview step for this position\'s flow')` |
| UT-06 | `id` (path) no es un número entero | Controlador responde `400` con mensaje de error |

### Integración (supertest sobre `app`)

| Caso | Request | Respuesta esperada |
|------|---------|-------------------|
| IT-01 | `PUT /candidates/1/stage` con datos válidos y DB sembrada | `200` + body con `data.currentInterviewStep` actualizado |
| IT-02 | `PUT /candidates/999/stage` (candidato inexistente) | `404` |
| IT-03 | `PUT /candidates/abc/stage` (id no numérico) | `400` |
| IT-04 | Body sin `applicationId` | `400` |
| IT-05 | Body sin `currentInterviewStep` | `400` |
| IT-06 | `currentInterviewStep` fuera del flujo de la posición | `400` |

---

## Requisitos No Funcionales

| Requisito | Detalle |
|-----------|---------|
| **Rendimiento** | La operación debe resolverse en < 300ms bajo carga normal (máx. 3 queries a DB: candidate, application con position, interviewStep + update) |
| **Seguridad** | Validar que `id` y `applicationId` son enteros positivos antes de consultar la DB para prevenir inyecciones o queries innecesarias |
| **Consistencia** | La actualización es atómica; no debe dejar la aplicación en estado inconsistente si el step es inválido |
| **Idempotencia** | Hacer `PUT` con el mismo `currentInterviewStep` ya asignado debe devolver `200` sin error (no es un cambio de estado, pero es aceptable) |
| **CORS** | Respeta la configuración existente (`http://localhost:3000`) — sin cambios necesarios |

---

## Modelo de Datos Involucrado

```
Application
  ├── id                   ← identificador de la postulación
  ├── candidateId          ← FK a Candidate (validar coincide con :id del path)
  ├── positionId           ← FK a Position
  ├── currentInterviewStep ← FK a InterviewStep ← CAMPO A ACTUALIZAR
  └── applicationDate, notes

Position
  └── interviewFlowId      ← usado para validar que el nuevo step pertenece al flujo

InterviewStep
  ├── id
  ├── interviewFlowId      ← debe coincidir con Position.interviewFlowId
  ├── name
  └── orderIndex
```

---

## Notas para el Desarrollador

- La instancia de `PrismaClient` se accede vía `req.prisma` en los controladores (inyectada por middleware en `index.ts`), pero los modelos de dominio instancian su propio `PrismaClient`. Para este endpoint, se recomienda usar `req.prisma` directamente en el servicio pasándolo como parámetro, o bien utilizar el patrón existente de los modelos de dominio con `new PrismaClient()`.
- El `seed.ts` ya incluye datos de ejemplo con `InterviewFlow`, `InterviewStep` y `Application` que pueden usarse para las pruebas de integración.
- Para probar manualmente: usar `ts-node prisma/seed.ts` para poblar la DB antes de ejecutar los tests de integración.
