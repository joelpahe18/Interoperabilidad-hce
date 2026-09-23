# AGENTS.md — InteroperabilidadHCE

## Objective
Construir un sistema NestJS que reemplace la funcionalidad del sistema Laravel/CodeIgniter para generar y enviar RDAs (Registros Digitales de Atención) al Ministerio de Salud.

## Proyecto
- NestJS + MySQL/TypeORM
- Puerto: 3003
- DB app: `interoperabilidad_hce` (localhost:3306)
- DB clínica: `evolvehc_hc` (localhost:2080) — contiene `interop_ihce_rda_tracking` con datos reales
- Swagger: `http://localhost:3003/api/docs`

## Autenticación MinSalud
- OAuth2 client_credentials vs Azure AD
- Tenant: `3d4b3d76-b910-426c-bd8f-bd964e3e1b53`
- Scope: `api://ca9a5155-3135-4e44-a644-b92175eb4d21/.default`
- Token cache en memoria (expira - 60s)
- `.env` ya completo con CLIENT_ID, CLIENT_SECRET, SUBSCRIPTION_KEY, etc.

## Convenciones
- Prettier: singleQuote, trailingComma all
- Commits: conventional (commitlint + husky + commitizen)
- Releases: standard-version

## Estado Actual
### Completado
- **Contenedorización & Process Management**:
  - `Dockerfile` multi-etapa optimizado en Alpine con `pm2-runtime`
  - `docker-compose.yml` configurado con `network_mode: host` (acceso transparente a MySQL local)
  - `ecosystem.config.js` con control de memoria y tracing/APM desactivado
- **Arquitectura Opción A (Centralizada en NestJS)**:
  - Generación de Bundles FHIR (`RdaPatientService`, `RdaAmbulatoryService`)
  - Registro de seguimiento y auditoría en `interop_ihce_rda_tracking`
  - Autenticación OAuth2 con Azure AD y cache inteligente de tokens
  - Filtro estricto de headers HTTP salientes para cumplir las directivas de seguridad de Azure APIM de MinSalud (removiendo headers externos como `traceparent`, `x-datadog-*`)
  - Envío automático a endpoints MinSalud (`$enviar-rda-paciente`, `$enviar-rda-consulta`)
  - Endpoints para gestión de envíos y reintentos:
    - `POST /api/v1/rda/patient-statement`
    - `POST /api/v1/rda/ambulatory`
    - `POST /api/v1/rda/enviar/:trackingId`
    - `POST /api/v1/rda/enviar-pendientes`
    - `POST /api/v1/rda/consultar-rdas`
    - `POST /api/v1/rda/consultar-mpi`
- **Integración con EvolveHC (PHP)**:
  - `M_Interop_IHCE_RDA.php`: payload enriquecido con bloque `tracking`
  - Evitada la duplicación de tracking delegando la persistencia y envío a NestJS
  - `Interop_IHCE_RDA.php`: `EnviarPendienteMinSalud` y `EnviarPendientesMinSalud` delegados 100% a la API NestJS
  - Verificado flujo end-to-end con respuestas reales de MinSalud Sandbox (OperationOutcome MPI-001)

### Pendiente
- Configurar y probar con pacientes reales habilitados en el MPI de MinSalud (cuando el Ministerio provea datos de prueba registrados en su sandbox MPI).
- Automatizar la ejecución periódica del cron `EnviarPendientesMinSalud` en el servidor de producción.

## Referencias
- `docs/ServiciosIHCE.php` — lógica Laravel original (construcción RDA)
- `docs/ServiciosPeticionesIHCE.php` — autenticación y envío original
- `docs/rda_construction_process.md` — documentación del proceso RDA
