# Contexto Arquitectónico y Proceso de Construcción de RDA (Registro de Datos de Atención)

Este documento describe el flujo completo de construcción de RDAs en la plataforma **Matrix v2**, detallando la arquitectura de datos, comandos console de inicio, procesamiento asíncrono vía colas RabbitMQ, motor de plantillas/consultas dinámicas y almacenamiento.

---

## 1. Mapeo de Tablas e Infraestructura de Datos

| Tabla DB | Modelo Laravel / Entidad | Propósito / Rol en el Proceso |
| :--- | :--- | :--- |
| `root_000198` | `App\Models\IHCE\ConfiguracionRDAS` | **Configuración de Consultas SQL Dinámicas**: Almacena las consultas (`Concam`), tablas secundarias (`Contab`), Joins (`Conrel`), condiciones (`Concon`), subestructura (`Consub`), razón de vacío (`Conemt`) e identificadores de sustitución (`Conide`). |
| `root_000199` | `App\Models\IHCE\EstructuraRDAS` | **Plantilla / Estructura JSON FHIR/RDA**: Contiene la plantilla JSON (`Estjso`) con marcadores de posición (`$queryId-campo`, `_id`, `_date`, `_base64pdf`). Relaciona configuraciones (`Estrda`). |
| `root_000200` | `App\Models\IHCE\PacientesAltaIHCE` | **Cola/Listado de Pacientes Pendientes**: Contiene pacientes pendientes por procesar con banderas de control (`Disdad`, `Disenv`, `Disrdc`). |
| `root_000204` | `App\Models\IHCE\ConsultaRDAS` | **Almacenamiento de RDA Generado**: Guarda el resultado final (`Rdarda`) en formato JSON asociado a la historia (`Rdahis`), ingreso (`Rdaing`) y empresa (`Rdaemp`). |
| `root_000201` | `App\Models\root\LogsIHCE` | **Logs del Sistema IHCE**: Registro de eventos, advertencias y fallos durante la construcción/envío. |
| `root_000037` | `App\Models\IHCE\OrigenHistoriaPaciente` | **Tabla Base Historia/Ingreso**: Punto de partida (`Orihis`, `Oriing`, `Oriori`) para unir con la tabla principal de datos del paciente (`Contab`). |

---

## 2. Diagrama de Flujo del Proceso

```mermaid
sequenceDiagram
    autonumber
    participant Cron as Command Artisan<br/>(ListarPacientes...)
    participant DB_Init as DB (root_000200 / Vista)
    participant RMQ as RabbitMQ<br/>(RDA_QUEUE)
    participant Job as JobCrearRDAS
    participant Service as ServiciosIHCE
    participant DB_Config as DB (root_000198 / root_000199)
    participant DB_Clin as Tablas Clínicas (root_000037 + Contab)
    participant DB_Out as DB (root_000204)
    participant RMQ_Out as RabbitMQ<br/>(GUARDADO_QUEUE)

    Cron->>Service: obtenerListadoPacientesAmbulatorios() / obtenerListadoPacientes()
    Service->>DB_Init: Consultar pacientes pendientes
    DB_Init-->>Cron: Lista de pacientes
    loop Para cada paciente
        Cron->>RMQ: Dispatch JobCrearRDAS
    end

    RMQ->>Job: Ejecutar handle()
    Job->>Service: construirConsultasRDAS(Disrda, paciente)
    Service->>DB_Config: Consultar Estructura (root_000199) y Configuración (root_000198)
    DB_Config-->>Service: Plantillas JSON + Definiciones de Query SQL
    
    loop Por cada consulta configurada (root_000198)
        Service->>DB_Clin: Ejecutar Query Dinámico (SELECT Concam FROM root_000037 JOIN Contab...)
        DB_Clin-->>Service: Dataset del paciente
    end

    Job->>Service: construirRDA(dataPaciente, paciente)
    Note over Service: Reemplazo de Tokens ($CONIDE-CAMPO)<br/>Sustitución de Subestructuras<br/>Generación PDF (si aplica)<br/>Formateo de Fechas
    Service->>DB_Out: Insertar RDA generado en root_000204 (ConsultaRDAS)
    
    alt Construcción exitosa
        Job->>RMQ_Out: Dispatch JobEnviarRDAS (GUARDADO_QUEUE)
    else Error / Datos Incompletos
        Job->>DB_Config: Log de Error en root_000201 (LogsIHCE) + JobEnviarNotificacion
    end
```

---

## 3. Descripción Detallada de Componentes

### 3.1. Entradas y Comandos Artisan
1. **`listar:pacientes-ambulatorios`** (`ListarPacientesAmbulatorios.php`):
   - Invoca `ServiciosIHCE::obtenerListadoPacientesAmbulatorios()`.
   - Recupera alias de base de datos multitenant/multiservicio (`cliame`, `movhos`, `hce`, `relacionEndpointMinsaludRDA`).
   - Envía cada paciente a la cola RabbitMQ configurada en `env('RDA_QUEUE')`.
2. **`listar:pacientes-marcados-alta`** (`ListarPacientesMarcadosAlta.php`):
   - Invoca `ServiciosIHCE::obtenerListadoPacientes()`.
   - Encola pacientes dados de alta para procesamiento asíncrono.

---

### 3.2. Motor de Consultas Dinámicas (`construirConsultasRDAS`)
Ubicación: `App\Http\Services\ServiciosIHCE.php`

1. **Lectura de la Estructura Master**:
   - Consulta `root_000199` usando el identificador `Disrda` recibido del paciente para obtener el mapeo de configuraciones (`Estrda`) y la plantilla JSON base (`Estjso`).
2. **Obtención de Queries SQL Dinámicas**:
   - Consulta `root_000198` según los identificadores pasados en `Estrda`.
3. **Construcción y Ejecución SQL**:
   - Toma la tabla `root_000037` (`OrigenHistoriaPaciente`) como raíz.
   - Realiza un `JOIN` dinámico con `Contab` alineando Historia (`Conhis`) e Ingreso (`Coning`).
   - Aplica `LEFT JOIN` para cada relación secundaria definida en el arreglo JSON `Conrel`.
   - Agrega la cláusula de restricción por paciente: `Orihis = Dishis`, `Oriing = Dising`, `Oriori = Disemp`.
   - Adiciona condiciones arbitrarias en Raw SQL (`Concon`) si existen.

---

### 3.3. Resolución de Subestructuras Complejas (FHIR Resources 0..N)
Ubicación: `App\Http\Services\ServiciosIHCE.php` (`construirRDA`)

El estándar RDA / FHIR Bundle requiere que un paciente pueda tener múltiples ítems del mismo tipo (ejemplo: 3 diagnósticos, 5 medicamentos formulados o 2 procedimientos). El sistema resuelve esta cardinalidad **0..N** mediante el siguiente mecanismo:

```mermaid
graph TD
    A[Consulta SQL root_000198] -->|Retorna N filas| B(Iterar resultados $key => $value)
    B --> C[Obtener Plantilla de Subestructura root_000199 via Consub]
    C --> D["Generar ID dinámico de Recurso: {resourceType}-{key} (ej: Condition-0)"]
    D --> E[Reemplazar _id por el ID dinámico]
    E --> F["Reemplazar $CONIDE-campo por valor empírico de la BD"]
    F --> G[Acumular JSON de la Subestructura]
    F --> H["Acumular Referencia en Composition: {#Condition-0}"]
    G --> I["Sustituir marcadores en JSON Principal: {CONIDE} y _entry{CONIDE}"]
```

#### Reglas de Negocio en Subestructuras:

1. **Vinculación con `Consub`**:
   - Si `Consub` en `root_000198` no es nulo, contiene el `Estide` de la subestructura en `root_000199`.
2. **Identificadores Únicos e Interpolación**:
   - Se parsea el campo `resourceType` del recurso FHIR (ej: `Condition`, `MedicationRequest`).
   - Se crea un ID único interno: `{$resourceType}-{$key}` (ej. `Condition-0`, `Condition-1`).
   - Se reemplaza el marcador `_id` en el JSON de la subestructura.
   - Los campos devueltos por el `SELECT` se mapean usando `construirLlaves()` a tokens del tipo `$QUERYID-campo` (ej: `$DIAG01-cie10_codigo`).
3. **Referencias Cruzadas en la Composición (Composition Entries)**:
   - Para cada recurso instanciado, se construye un objeto de referencia: `{"reference": "#Condition-0"}`.
   - En la sección `Composition` del Bundle, se reemplaza `"_entry{identificador_query}"` por el arreglo de entradas:
     `"entry": [{"reference": "#Condition-0"}, {"reference": "#Condition-1"}]`.
4. **Manejo de Casos Vacíos / Inexistentes (`isEmptyReason`)**:
   - **`isEmptyReason = 'on'`**: Si el paciente no presenta registros (ej. sin alergias registradas), no falla la transacción. Se reemplaza `"_entry{identificador_query}"` por un bloque estandarizado `emptyReason` (plantilla `Estide = 'BFC8B9'`) para mantener el estándar FHIR sin datos inventados.
   - **`isEmptyReason = 'off'`**: Si la información es obligatoria y la consulta retorna 0 registros, se cancela la construcción, se registra el fallo en `LogsIHCE` (`root_000201`) y marca la estructura como incompleta.

---

### 3.4. Inclusión de Documentos (Epicrisis / Adjuntos PDF)
- Si la plantilla posee el token `_base64pdf`, se invoca `ServiciosPeticionesIHCE::obtenerPDFEpicrisis()` para codificar el documento e incrustarlo en base64.
- Persistencia final en `root_000204` (`ConsultaRDAS`) y despacho a `GUARDADO_QUEUE`.
