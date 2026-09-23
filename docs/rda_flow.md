# Flujo Post-Atención — Generación y Envío de RDA

```mermaid
sequenceDiagram
    autonumber
    actor Med as Médico
    participant HCE as EvolveHC<br/>(Historia Clínica)
    participant NHS as NestJS API<br/>(InteroperabilidadHCE)
    participant DB as MySQL<br/>(interop_ihce_rda_tracking)
    participant V as RdaValidationService
    participant MS as MinsaludClientService
    participant RETHUS as API MinSalud<br/>RETHUS (médicos)
    participant REPS as API MinSalud<br/>REPS (organizaciones)
    participant AZ as Azure AD<br/>(OAuth2)
    participant MINS as API MinSalud<br/>(Composition)

    Note over Med,MINS: Post-Atención Médica

    Med->>HCE: Atiende paciente en<br/>consulta externa / urgencias
    HCE->>HCE: Captura datos clínicos

    alt Disparo automático
        HCE->>NHS: Callback al marcar alta<br/>o formulario ambulatorio
    else Disparo manual
        NHS->>NHS: POST /rda/ambulatory o<br/>POST /rda/patient-statement
    end

    NHS->>NHS: RdaPatientService / RdaAmbulatoryService<br/>construye Bundle FHIR
    NHS->>DB: Guarda bundle en<br/>interop_ihce_rda_tracking

    NHS->>V: validarMedico(bundle)
    V->>AZ: autenticar()
    AZ-->>V: access_token
    V->>RETHUS: GET /profesionales/{documento}
    RETHUS-->>V: Médico válido / no válido

    NHS->>V: validarOrganizacion(bundle)
    V->>AZ: autenticar()
    V->>REPS: GET /organizaciones/{nit}
    REPS-->>V: Org válida / no válida

    NHS->>V: validarEstructuraRda(bundle)
    V-->>NHS: Estructura FHIR válida / inválida

    alt Validaciones OK
        NHS->>MS: enviarRDA(bundle, endpoint)
        MS->>AZ: autenticar()
        AZ-->>MS: access_token
        MS->>MINS: POST /Composition/{tipoRDA}<br/>Authorization: Bearer token<br/>Ocp-Apim-Subscription-Key: xxx
        MINS-->>MS: 200/201 → RDA ID<br/>o 4xx/5xx → error
        MS-->>NHS: Resultado envío
        NHS->>DB: Actualiza tracking<br/>22 = enviado / 29 = fallido
    else Validación fallida
        NHS->>DB: Actualiza tracking<br/>25 = rechazado
        NHS->>Med: Notificación de error
    end

    alt Consulta de estado
        Med->>NHS: GET /rda/tracking/{id}
        NHS->>DB: SELECT estado, intentos, respuesta
        DB-->>NHS: Datos de tracking
        NHS-->>Med: Estado actual del RDA
    end
```

## Estados de Tracking

| Código | Significado    |
|--------|----------------|
| 21     | Sin enviar     |
| 22     | Enviado        |
| 25     | Rechazado      |
| 29     | Fallido        |
| 1      | Activo IHCE    |

## Endpoints MinSalud (Composition)

El sufijo del endpoint se define por tipo de RDA y se obtiene de la tabla `relacionEndpointMinsaludRDA` en la BD clínica.

| Tipo RDA          | Ejemplo endpoint       |
|-------------------|------------------------|
| patient-statement | `patient-statement`    |
| ambulatory        | `ambulatory`           |
