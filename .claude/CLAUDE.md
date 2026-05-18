# CLAUDE.md — LTI: Sistema de Seguimiento de Talento

Archivo de contexto para Claude Code. Describe la arquitectura, convenciones y flujos de trabajo de este proyecto.

---

## Descripción General

**LTI (Lateral Talent Intelligence)** es una aplicación full-stack para la gestión y seguimiento de candidatos en procesos de selección. Permite registrar candidatos, gestionar sus educaciones y experiencias laborales, subir CVs, y vincularlos a posiciones y flujos de entrevistas.

- **Backend**: Express + TypeScript corriendo en `http://localhost:3010`
- **Frontend**: React 18 corriendo en `http://localhost:3000`
- **Base de datos**: PostgreSQL (vía Docker) con Prisma como ORM

---

## Stack Tecnológico

### Backend
| Tecnología | Versión | Uso |
|---|---|---|
| Node.js + Express | ^4.19.2 | Servidor HTTP |
| TypeScript | ^4.9.5 | Tipado estático |
| Prisma ORM | ^5.13.0 | Acceso a base de datos |
| PostgreSQL | latest | Base de datos relacional |
| Multer | ^1.4.5 | Upload de archivos (CV) |
| dotenv | ^16.4.5 | Variables de entorno |
| CORS | ^2.8.5 | Control de acceso cross-origin |
| Jest | ^29.7.0 | Testing |
| ESLint + Prettier | — | Calidad de código |

### Frontend
| Tecnología | Versión | Uso |
|---|---|---|
| React | ^18.3.1 | UI |
| TypeScript | ^4.9.5 | Tipado |
| React Router DOM | ^6.23.1 | Navegación |
| React Bootstrap | ^2.10.2 | Componentes UI |
| Bootstrap | ^5.3.3 | Estilos |
| react-datepicker | ^6.9.0 | Selector de fechas |

---

## Estructura del Proyecto

```
/
├── backend/
│   ├── src/
│   │   ├── index.ts                    # Entry point: Express app, Prisma, middleware
│   │   ├── routes/
│   │   │   └── candidateRoutes.ts      # Definición de rutas /candidates
│   │   ├── application/
│   │   │   ├── services/
│   │   │   │   ├── candidateService.ts # Lógica de negocio: addCandidate, findById
│   │   │   │   └── fileUploadService.ts# Multer: upload de PDF/DOCX (máx 10MB)
│   │   │   └── validator.ts            # Validaciones con regex y longitudes del schema
│   │   ├── domain/
│   │   │   └── models/                 # Modelos de dominio con métodos save() / findOne()
│   │   │       ├── Candidate.ts
│   │   │       ├── Education.ts
│   │   │       ├── WorkExperience.ts
│   │   │       ├── Resume.ts
│   │   │       ├── Application.ts
│   │   │       ├── Company.ts
│   │   │       ├── Employee.ts
│   │   │       ├── Interview.ts
│   │   │       ├── InterviewFlow.ts
│   │   │       ├── InterviewStep.ts
│   │   │       ├── InterviewType.ts
│   │   │       └── Position.ts
│   │   ├── presentation/
│   │   │   └── controllers/
│   │   │       └── candidateController.ts  # Controladores HTTP
│   │   └── infrastructure/             # Capa de infraestructura (pendiente de implementar)
│   ├── prisma/
│   │   ├── schema.prisma               # Esquema completo de la base de datos
│   │   └── seed.ts                     # Datos de ejemplo
│   ├── package.json
│   ├── tsconfig.json
│   ├── jest.config.js
│   ├── .eslintrc.js
│   └── .prettierrc
├── frontend/
│   ├── src/
│   │   ├── App.js                      # Router principal (usa BrowserRouter)
│   │   ├── components/
│   │   │   ├── RecruiterDashboard.js   # Dashboard principal del reclutador
│   │   │   ├── AddCandidateForm.js     # Formulario completo de candidato
│   │   │   └── FileUploader.js         # Componente reutilizable de upload
│   │   └── services/
│   │       └── candidateService.js     # uploadCV(), sendCandidateData()
│   └── package.json
├── .env                                # Variables de entorno (no commitear)
├── docker-compose.yml                  # PostgreSQL en Docker
└── README.md
```

---

## Arquitectura Backend (DDD)

El backend sigue una arquitectura **Domain-Driven Design** con capas bien delimitadas:

```
Request → Routes → Controller (presentation) → Service (application) → Model (domain) → Prisma → DB
```

1. **Routes** (`/routes`): Define los endpoints HTTP y los conecta a controladores.
2. **Presentation** (`/presentation/controllers`): Maneja Request/Response HTTP, delega a servicios.
3. **Application** (`/application/services`): Contiene la lógica de negocio y validaciones.
4. **Domain** (`/domain/models`): Modelos con métodos `save()` y `findOne()` que interactúan con Prisma.
5. **Infrastructure** (`/infrastructure`): Capa preparada, aún sin implementar.

> **Nota**: La instancia de `PrismaClient` se inyecta en cada `Request` vía middleware en `index.ts`, accesible como `req.prisma`.

---

## Modelos de Dominio (Prisma Schema)

### Candidato y sus relaciones directas
```
Candidate
  ├── Education[]          (institución, título, fechas)
  ├── WorkExperience[]     (empresa, posición, descripción, fechas)
  ├── Resume[]             (filePath, fileType, uploadDate)
  └── Application[]        → vincula al candidato con posiciones
```

### Flujo de Selección
```
Position (vacante)
  ├── Company              (empresa que publica)
  └── InterviewFlow        (flujo de entrevistas asignado)
        └── InterviewStep[] (pasos ordenados por orderIndex)
              └── InterviewType (tipo: técnica, HR, etc.)

Application (postulación)
  ├── Candidate
  ├── Position
  ├── currentInterviewStep → InterviewStep actual
  └── Interview[]          (instancias de entrevistas realizadas)
        └── Employee        (entrevistador)
```

### Restricciones de longitud (VarChar en schema)
| Campo | Límite |
|---|---|
| firstName, lastName | 100 chars |
| email | 255 chars |
| phone | 15 chars |
| address | 100 chars |
| institution | 100 chars |
| title (educación) | 250 chars |
| company, position | 100 chars |
| description (work) | 200 chars |
| filePath | 500 chars |
| fileType | 50 chars |

---

## API Endpoints

### Candidatos
| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/candidates` | Crear candidato con educaciones, experiencias y CV |
| `GET` | `/candidates/:id` | Obtener candidato por ID (incluye relaciones) |

### Archivos
| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/upload` | Subir archivo CV (PDF o DOCX, máx 10MB) |

### Ejemplo: POST /candidates
```json
{
  "firstName": "Ana",
  "lastName": "García",
  "email": "ana.garcia@email.com",
  "phone": "612345678",
  "address": "Calle Mayor 10, Madrid",
  "educations": [
    {
      "institution": "Universidad Complutense",
      "title": "Ingeniería Informática",
      "startDate": "2015-09-01",
      "endDate": "2019-06-30"
    }
  ],
  "workExperiences": [
    {
      "company": "TechCorp",
      "position": "Backend Developer",
      "description": "Desarrollo de APIs REST",
      "startDate": "2019-09-01",
      "endDate": "2023-12-31"
    }
  ],
  "cv": {
    "filePath": "uploads/1715760936750-cv.pdf",
    "fileType": "application/pdf"
  }
}
```

---

## Base de Datos

### Conexión
```
Host: localhost
Port: 5432
User: LTIdbUser
Password: (ver .env → DB_PASSWORD)
Database: LTIdb
```

La `DATABASE_URL` se construye automáticamente en `.env`:
```
DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@localhost:${DB_PORT}/${DB_NAME}"
```

### Comandos Prisma
```bash
# Desde /backend
npx prisma generate          # Genera el cliente Prisma
npx prisma migrate dev       # Aplica migraciones en desarrollo
npx prisma migrate deploy    # Aplica migraciones en producción
npx prisma studio            # Interfaz visual para explorar datos
ts-node prisma/seed.ts       # Poblar con datos de ejemplo
```

---

## Comandos de Desarrollo

### Levantar el entorno completo

```bash
# 1. Iniciar base de datos (desde raíz del proyecto)
docker-compose up -d

# 2. Backend (modo desarrollo con hot-reload)
cd backend
npm run dev

# 3. Frontend (en otra terminal)
cd frontend
npm start
```

### Scripts del backend
```bash
npm run dev          # ts-node-dev con hot-reload
npm run build        # Compila TypeScript → dist/
npm start            # Ejecuta dist/index.js (producción)
npm test             # Ejecuta tests con Jest
```

### Scripts del frontend
```bash
npm start            # Inicia en desarrollo (puerto 3000)
npm run build        # Build de producción
npm test             # Tests
```

### Docker
```bash
docker-compose up -d     # Inicia PostgreSQL en background
docker-compose down      # Detiene y elimina contenedores
docker-compose logs db   # Ver logs de la base de datos
```

---

## Flujo de Rutas del Frontend

```
/                   → RecruiterDashboard   (dashboard principal)
/add-candidate      → AddCandidateForm     (formulario de candidato)
```

El frontend se comunica con el backend mediante:
- `POST http://localhost:3010/upload` — para subir el CV primero
- `POST http://localhost:3010/candidates` — para guardar los datos del candidato

---

## Validaciones (backend/src/application/validator.ts)

El validador verifica antes de guardar:
- **Nombre/Apellido**: Solo letras y espacios, max 100 chars
- **Email**: Formato válido, max 255 chars, único en DB
- **Teléfono**: Solo dígitos, max 15 chars (opcional)
- **Dirección**: Max 100 chars (opcional)
- **Educación**: institución max 100, título max 250, fechas válidas
- **Experiencia**: empresa max 100, posición max 100, descripción max 200
- **CV**: filePath max 500, fileType max 50

---

## Convenciones de Código

- **Idioma**: Código en inglés, comentarios y documentación en español o inglés
- **Tipado**: Siempre usar TypeScript estricto, evitar `any`
- **Modelos de dominio**: Cada modelo tiene `save()` y `findOne()` como interfaz principal
- **Controladores**: Solo manejan HTTP (Request/Response), delegan lógica a servicios
- **Servicios**: Contienen lógica de negocio, validan antes de persistir
- **Errores**: Respuestas con status codes apropiados y mensajes descriptivos
- **Uploads**: Archivos guardados en `backend/uploads/`, solo PDF y DOCX

---

## Puntos de Extensión Pendientes

- `backend/src/infrastructure/`: Capa preparada pero sin implementar (repositorios, adaptadores externos)
- Endpoints para `Position`, `Application`, `InterviewFlow`, `Employee` (modelos en dominio, sin rutas aún)
- Tests en `backend/src/tests/` (estructura lista, sin casos de prueba)
- Autenticación/autorización (actualmente sin implementar)
- Paginación en listados

---

## Variables de Entorno Requeridas

Archivo `.env` en la raíz del proyecto (nunca commitear):

```env
DB_PASSWORD=...
DB_USER=LTIdbUser
DB_NAME=LTIdb
DB_PORT=5432
DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@localhost:${DB_PORT}/${DB_NAME}"
```
