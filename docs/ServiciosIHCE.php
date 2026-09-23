<?php

namespace App\Http\Services;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Database\QueryException;
use Exception;

use App\Models\IHCE\ConsultaRDAS;
use App\Models\IHCE\ConfiguracionRDAS;
use App\Models\IHCE\EstructuraRDAS;
use App\Models\IHCE\OrigenHistoriaPaciente;
use App\Models\IHCE\PacientesAltaIHCE;
use App\Models\IHCE\FormulariosHCE;

use App\Http\Services\ServiciosPeticionesIHCE;

use App\Jobs\JobEnviarRDAS;
use App\Jobs\JobEnviarNotificacion;
use App\Models\root\LogsIHCE;

use Illuminate\Support\Carbon;
use stdClass;

class ServiciosIHCE
{
    protected $serviciosPeticionesIHCE;
    protected $maxRetries = 0;
    protected $relacionEndpointMinsaludRDA;
    protected $currentRetry;

    public function __construct($currentRetry = 0)
    {
        $this->serviciosPeticionesIHCE = new ServiciosPeticionesIHCE();
        $this->currentRetry = $currentRetry;
    }

    public function obtenerListadoPacientesAmbulatorios(): Collection
    {
        $hce = consultarAliasPorAplicacion(env('WEMP_PMLA'), 'hce');
        $movhos = consultarAliasPorAplicacion(env('WEMP_PMLA'), 'movhos');
        $cliame = consultarAliasPorAplicacion(env('WEMP_PMLA'), 'cliame');
        $estructura = consultarAliasPorAplicacion(env('WEMP_PMLA'), 'formulariosDisparadorRDAAmb');
        $formularios = json_decode($estructura, true)['formularios'] ?? [];
        $formularios = explode(',', $formularios);
        $modelo = (new FormulariosHCE([], $hce));
        $tablaHce = $modelo->getTable();
        $tiempo=(consultarAliasPorAplicacion(env('WEMP_PMLA'), 'tiempoCancelarAltaDefintivayMuerte'))*3600;
        $tablaMovhos18 = "{$movhos}_000018";
        $tablaCliame106 = "{$cliame}_000106";
        $tablaHce47 = "{$hce}_000047";

        $query = $modelo
            ->select(
                "{$tablaHce}.Fecha_data as Fecha_data",
                "{$tablaHce}.Hora_data as Hora_data",
                'movhos.Ubisac as Disseg',
                'movhos11.Ccorda',
                "{$tablaHce}.id as id",
                'Firhis',
                'Firing',
                'Firfir'
            )
            ->join("{$tablaMovhos18} as movhos", function ($join) {
                $join->on('Firhis', '=', 'movhos.Ubihis')
                    ->on('Firing', '=', 'movhos.Ubiing');
            })
            ->join("{$tablaCliame106} as cliame106", function ($join) {
                $join->on('cliame106.Tcarhis', '=', 'movhos.Ubihis')
                    ->on('cliame106.Tcaring', '=', 'movhos.Ubiing')
                    ->where('cliame106.Tcarconcod', '=', '0026')
                    ->where('cliame106.Tcarfac', '=', 'S')
                    ->where('cliame106.Tcarest', '=', 'on');
            })
            ->join("{$tablaHce47} as hce47", function ($join) {
                $join->on('hce47.Codigo', '=', 'cliame106.Tcarprocod')
                    ->where('hce47.Estado', '=', 'on');
            })
            ->join("root_000012 as root12", function ($join) {
                $join->on('root12.Codigo', '=', 'hce47.Codcups')
                    ->where('root12.Cupecm', '=', "on")
                    ->where('root12.Estado', '=', "on");
            })
            ->join("{$movhos}_000011 as movhos11", function ($join) {
                $join->on("movhos.Ubisac", '=', 'movhos11.Ccocod')
                    ->where('movhos11.Ccoayu', '=', 'on')
                    ->where('movhos11.Ccoest', '=', 'on')
                    ->whereNotNull('movhos11.Ccorda');
            })
            ->whereIn('Firpro', $formularios)
            ->where("$tablaHce.Fecha_data", '=', (String) date('Y-m-d'))
            ->whereRaw("TIMESTAMPDIFF(SECOND, CONCAT({$tablaHce}.Fecha_data, ' ', {$tablaHce}.Hora_data), NOW()) >= ".$tiempo)
            ->whereNotExists(function ($query) use ($tablaHce) {
                $query->select(DB::raw(1))
                    ->from('root_000203')
                    ->whereRaw("root_000203.Dishis = {$tablaHce}.Firhis")
                    ->whereRaw("root_000203.Dising = {$tablaHce}.Firing");
            })
            ->where('Firfir', 'on');
        $pacientes = $query->get();

        $pacientesAmbulatorios = new Collection();
        if ($pacientes->isEmpty()) {
            Log::info('No se encontraron pacientes a procesar.');
            return new Collection();
        }else{
            $rdas=explode(',', $pacientes[0]->Ccorda);
            foreach ($pacientes as $paciente) {
                if ( is_array($rdas) )
                {
                    foreach ($rdas as $rda) {
                        $paciente2= new stdClass();
                        $paciente2->Disseg = $paciente->Disseg;
                        $paciente2->Disemp = env('WEMP_PMLA');
                        $paciente2->Dishis = $paciente->Firhis;
                        $paciente2->Dising = $paciente->Firing;
                        $paciente2->id = $paciente->id;
                        $paciente2->Disrda = $rda;
                        $paciente2->Fecha_data = $paciente->Fecha_data;
                        $paciente2->Hora_data = $paciente->Hora_data;
                        $pacientesAmbulatorios->push($paciente2);
                        
                        PacientesAltaIHCE::registrarRDA(
                            "root",
                            env('WEMP_PMLA'),
                            $paciente->Firhis,
                            $paciente->Firing,
                            $paciente->Disseg,
                            $rda
                        );
                    }
                }
            }
        }

       
        return $pacientesAmbulatorios;
    }

    public function obtenerListadoPacientes(): Collection
    {
        $pacientes = PacientesAltaIHCE::select('Fecha_data', 'Hora_data', 'Disemp', 'Dishis', 'Dising', 'Disseg', 'Disrda', 'id')
            ->where('Disdad', 'off')
            ->where('Disenv', 'off')
            ->where('Disrdc', 'off')
            ->get();

        if ($pacientes->isEmpty()) {
            Log::info('No se encontraron pacientes a procesar.');
            return new Collection();
        }

        return $pacientes;
    }

    public function obtenerConfiguracionRDAS($listaConfiguraciones): Collection
    {
        $configuracionesRDA = array_map('trim', explode(',', $listaConfiguraciones));

        return ConfiguracionRDAS::whereIn('Conide', $configuracionesRDA)
            ->where('Conest', 'on')
            ->orderBy('Consub', 'desc')
            ->orderBy('id', 'desc')
            ->get();
    }

    public function obtenerEstructuraRDAS($listaRDAS)
    {
        $estructuras = new Collection();
        $identificadoresRDA = [];
        foreach (explode(',', $listaRDAS) as $listaRDA) {
            $identificadoresRDA[] = trim($listaRDA);
        }

        $estructuras = EstructuraRDAS::select('Estrda', 'Estide', 'Esttit', 'Estjso', 'id')
            ->whereIn('Estide', $identificadoresRDA)
            ->where('Estest', 'on')
            ->get();

        if ($estructuras->isEmpty()) {
            Log::info('No se encontraron estructuras RDA.');
            return new Collection();
        }

        return $estructuras;
    }

    public function obtenerEstructuraEmptyReason()
    {
        $estructura = new Collection();

        $estructura = EstructuraRDAS::select('Estjso')
            ->where('Estide', 'BFC8B9')
            ->where('Estest', 'on')
            ->first();

        if (!$estructura) {
            Log::info('No se encontraron estructuras RDA.');
            return null;
        }

        return $estructura;
    }

    public function servicoEsAyuda($listaRDAS)
    {
        $estructuras = new Collection();
        $identificadoresRDA = [];
        foreach (explode(',', $listaRDAS) as $listaRDA) {
            $identificadoresRDA[] = trim($listaRDA);
        }

        $estructuras = EstructuraRDAS::select('Estrda', 'Estide', 'Esttit', 'Estjso', 'id')
            ->whereIn('Estide', $identificadoresRDA)
            ->where('Estest', 'on')
            ->get();

        if ($estructuras->isEmpty()) {
            Log::info('No se encontraron estructuras RDA.');
            return new Collection();
        }

        return $estructuras;
    }

    public function construirConsultasRDAS($listaRDAS, $paciente): array
    {
        $data = [];
        $estructuras = $this->obtenerEstructuraRDAS($listaRDAS);
        if ($estructuras->isEmpty()) {
            Log::info('No se encontraron estructuras RDA.');
            return $data;
        }

        $root_37 = (new OrigenHistoriaPaciente())->getTable();
        foreach ($estructuras as $estructura) {
            $consultas = $this->obtenerConfiguracionRDAS($estructura->Estrda);

            foreach ($consultas as $consulta) {
                $query = DB::table($root_37)
                    ->selectRaw($consulta->Concam);

                // Tablas secundaria
                $query->join($consulta->Contab, function ($join) use ($consulta, $root_37) {
                    $join->on($consulta->Conhis, '=', $root_37 . '.Orihis');

                    if ($consulta->Coning != null) {
                        $join->on($consulta->Coning, '=', DB::raw("{$root_37}.Oriing"));
                    }
                });

                $relaciones = is_string($consulta->Conrel) ? json_decode($consulta->Conrel) : $consulta->Conrel;

                if (is_array($relaciones) || is_object($relaciones)) {
                    foreach ($relaciones as $relacion) {
                        if (empty($relacion)) continue;
                        $relacionObj = (object) $relacion;

                        if (isset($relacionObj->tabla) && !empty($relacionObj->tabla)) {
                            $query->leftjoin($relacionObj->tabla, function ($join) use ($relacionObj) {
                                $campos = isset($relacionObj->campos) ? (array) $relacionObj->campos : [];
                                foreach ($campos as $campo) {
                                    $campoObj = (object) $campo;
                                    if (isset($campoObj->base) && isset($campoObj->join)) {
                                        $join->on($campoObj->base, '=', $campoObj->join);
                                    }
                                }
                            });
                        }
                    }
                }

                $query->where($root_37 . '.Orihis', $paciente->Dishis);
                $query->where($root_37 . '.Oriing', $paciente->Dising);
                $query->where($root_37 . '.Oriori', $paciente->Disemp);

                if ($consulta->Concon != null && $consulta->Concon != "") {
                    $query->whereraw($consulta->Concon);
                }

                try {
                    $resultado = $query->get();

                    if ($consulta->Conide === 'FQOSKP') {
                        Log::info("LOG DEBUG FQOSKP (Dispositivos) - SQL: " . $query->toSql(), [
                            'bindings' => $query->getBindings(),
                            'paciente_his' => $paciente->Dishis ?? null,
                            'paciente_ing' => $paciente->Dising ?? null,
                            'paciente_emp' => $paciente->Disemp ?? null,
                            'resultado_count' => is_object($resultado) && method_exists($resultado, 'count') ? $resultado->count() : count($resultado),
                            'resultado_data' => is_object($resultado) && method_exists($resultado, 'toArray') ? $resultado->toArray() : $resultado
                        ]);
                    }
                } catch (\Throwable $th) {
                    $resultado = [];
                    
                    // Registrar el error específico de la consulta
                    Log::error("Error en consulta RDA - Query: " . $query->toSql() . " - Error: " . $th->getMessage());
                    
                    // Registrar en logs IHCE para seguimiento
                    LogsIHCE::registrarLog(
                        "root",
                        $paciente->Disemp ?? 'SIN_EMPRESA',
                        "COLA LARAVEL",
                        $paciente->Dishis ?? 'SIN_HISTORIA',
                        $paciente->Dising ?? 'SON_INGRESO',
                        "ERROR CONSULTA RDA",
                        500,
                        "Error en consulta: " . $th->getMessage() . " - Query: " . $query->toSql(),
                        $listaRDAS
                    );
                }

                $data[] = ["identificador_query" => $consulta["Conide"], "subestructura" => $consulta["Consub"], "isEmptyReason" => $consulta["Conemt"], "configuracion" => $consulta["Contit"], "campos" => $consulta->Concam, "resultado" => $resultado, "identificadorRda" => $listaRDAS];
            }
            $data["estructura"] = $estructura->Estjso;
        }

        return $data;
    }

    function construirLlaves($identificadorQuery, $str)
    {
        $campos = [];
        $current = "";
        $parens = 0;
        $chars = str_split($str);

        foreach ($chars as $char) {
            if ($char === "," && $parens === 0) {
                $campos[] = "$" . $identificadorQuery . "-" . $this->getAliasOrName(trim($current));
                $current = "";
            } else {
                $current .= $char;
                if ($char === "(") $parens++;
                if ($char === ")") $parens--;
            }
        }

        if (trim($current)) {
            $campos[] = "$" . $identificadorQuery . "-" . $this->getAliasOrName(trim($current));
        }

        return $campos;
    }

    function getAliasOrName($part)
    {
        // 1. Limpiamos espacios en los extremos
        $part = trim($part);

        // 2. Buscamos el ÚLTIMO " AS " (case-insensitive) para evitar los "as" internos de las subconsultas
        $asIndex = strripos($part, " AS ");

        if ($asIndex !== false) {
            // Extraemos lo que está después del último " AS "
            $alias = substr($part, $asIndex + 4);
            $alias = trim($alias);
            // Eliminamos caracteres residuales que puedan quedar al final como espacios o paréntesis
            $alias = preg_split('/[\s,;)]/', $alias)[0];
            return trim($alias);
        }

        // 3. Si no tiene la palabra "AS", asumimos que es el nombre directo del campo o la última palabra
        // Eliminamos paréntesis de cierre al final por si la subconsulta terminó en ) y no tenía AS
        $part = rtrim($part, ')');
        $words = preg_split('/\s+/', trim($part));
        return end($words);
    }

    public function construirRDA($data, $paciente)
    {
        $estructuraLimpia = "";
        $jsonRDA = $data["estructura"];
        unset($data["estructura"]);

        $emptyReasonModel = $this->obtenerEstructuraEmptyReason();
        $emptyReason = $emptyReasonModel ? substr($emptyReasonModel["Estjso"], 1, -1) : "";

        $estructuraLimpia = preg_replace('/[\r\n\t]+/', '', $jsonRDA);
        $estructuraIncompleta = false;
        $recursosContador = [];
        $referenciasAcumuladasPorEntry = [];
        $seccionesEmptyReason = [];

        foreach ($data as $index => $RDA) {
            $llaves = [];
            $soloValores = [];
            $queryId = $RDA["identificador_query"];

            if (($RDA["resultado"]->isEmpty() && $RDA["isEmptyReason"] == 'on' && is_null($RDA["subestructura"])) || ($RDA["resultado"]->isEmpty() && $RDA["isEmptyReason"] == 'off' && !is_null($RDA["subestructura"]))) {
                LogsIHCE::registrarLog(
                    "root",
                    $paciente->Disemp,
                    "COLA LARAVEL",
                    $paciente->Dishis,
                    $paciente->Dising,
                    "CONSTRUCCION RDA",
                    404,
                    "No se pudo construir el RDA debido a que la configuración {$RDA['configuracion']} está mal.",
                    $paciente->Disrda
                );

                $estructuraIncompleta = true;

                break;
            } else if ($RDA["resultado"]->isEmpty() && $RDA["isEmptyReason"] == 'on' && !is_null($RDA["subestructura"])) {
                $seccionesEmptyReason[$queryId] = true;
                $estructuraLimpia = preg_replace('/,?\s*"\{?' . $queryId . '\}?"\s*,?/', '', $estructuraLimpia);
                $estructuraLimpia = preg_replace('/,?\s*"' . $queryId . '"\s*,?/', '', $estructuraLimpia);
            } else if ($RDA["resultado"]->isEmpty() && $RDA["isEmptyReason"] == 'off') {
                LogsIHCE::registrarLog(
                    "root",
                    $paciente->Disemp,
                    "COLA LARAVEL",
                    $paciente->Dishis,
                    $paciente->Dising,
                    "CONSTRUCCION RDA",
                    404,
                    "No se pudo construir el RDA debido a que no se encontraron información para {$RDA['configuracion']}.",
                    $paciente->Disrda
                );

                $estructuraIncompleta = true;

                break;
            } else if (!is_null($RDA["subestructura"])) {
                $jsonArray = [];

                foreach ($RDA["resultado"] as $key => $value) {
                    $id = '';
                    $subEstructuras = '';
                    $jsonSubEstructura = '';
                    $llavesSubEstructura = '';
                    $soloValoresSubEstructura = [];

                    $estideSubestructura = isset($value->rda_subestructura) ? $value->rda_subestructura : (isset($value->Consub) ? $value->Consub : $RDA["subestructura"]);
                    $subEstructuras = $this->obtenerEstructuraRDAS($estideSubestructura)->first();

                    if (!$subEstructuras) {
                        continue;
                    }

                    $jsonSubEstructura = $subEstructuras["Estjso"];
                    $SubEstructura = json_decode($jsonSubEstructura, true);
                    $resourceType = $SubEstructura["resource"]["resourceType"] ?? 'Resource';

                    if (!isset($recursosContador[$resourceType])) {
                        $recursosContador[$resourceType] = 0;
                    }

                    $idIndex = $recursosContador[$resourceType]++;
                    $id = "{$resourceType}-{$idIndex}";

                    $llavesSubEstructura = $this->construirLlaves($queryId, $RDA["campos"]);
                    $soloValoresSubEstructura = array_values((array) $value);
                    $jsonSubEstructura = \str_replace('_id', $id, $jsonSubEstructura);
                    // 1. Reemplazar llaves exactas con el Conide del query ($FQOSKP-Detcod)
                    $jsonSubEstructura = \str_replace($llavesSubEstructura, $soloValoresSubEstructura, $jsonSubEstructura);

                    // 2. Salvaguarda dinamica: Reemplazar cualquier variable $XXXXXX-campo con el valor del campo
                    foreach ((array) $value as $campoNombre => $campoValor) {
                        if (!is_null($campoValor) && is_scalar($campoValor)) {
                            $jsonSubEstructura = preg_replace('/\$[A-Z0-9_]+-' . preg_quote($campoNombre, '/') . '\b/i', (string) $campoValor, $jsonSubEstructura);
                        }
                    }

                    $entryGroup = isset($value->rda_entry_group) ? $value->rda_entry_group : $queryId;
                    $referenciasAcumuladasPorEntry[$entryGroup][] = '{"reference": "#' . $id . '"}';
                    $jsonArray[] = $jsonSubEstructura;
                }

                $json = implode(',', $jsonArray);
                $estructuraLimpia = \str_replace("\"{$queryId}\"", $json, $estructuraLimpia);
                $estructuraLimpia = \str_replace("\"{{$queryId}}\"", $json, $estructuraLimpia);
            }

            if (!$RDA["resultado"]->isEmpty()) {
                $llaves = $this->construirLlaves($queryId, $RDA["campos"]);
                $soloValores = array_values((array) $RDA["resultado"]->first());
                $estructuraLimpia = \str_replace($llaves, $soloValores, $estructuraLimpia);
            }

            $estructuraLimpia = preg_replace('/_date/', Carbon::now('America/Bogota')->format('Y-m-d\TH:i:sP'), $estructuraLimpia);
        }

        // 1. Inyectar referencias acumuladas para marcadores _entry de consultas que SÍ produjeron datos
        foreach ($referenciasAcumuladasPorEntry as $groupKey => $refs) {
            if (!empty($refs)) {
                $referenciaComposition = '"entry": [' . implode(',', $refs) . ']';
                $patronEntry = '/"_entry' . preg_quote($groupKey, '/') . '":\s*"[^"]*"/i';
                $estructuraLimpia = preg_replace($patronEntry, $referenciaComposition, $estructuraLimpia);
            }
        }

        // 2. Sustituir cualquier marcador _entry remanente que no haya producido datos por el bloque emptyReason (cumple restricción cmp-1)
        $estructuraLimpia = preg_replace('/"_entry[A-Z0-9_]+":\s*"[^"]*"/i', $emptyReason, $estructuraLimpia);

        // 3. Limpieza de seguridad: si una sección ya tiene "entry": [...], eliminar propiedades residuales emptyReason y text de esa sección (cumple restricción cmp-2)
        $estructuraLimpia = preg_replace('/("entry"\s*:\s*\[[^\]]+\])\s*,\s*"emptyReason"\s*:\s*\{.*?\}(\s*,\s*"text"\s*:\s*\{.*?\}|\s*)/s', '$1', $estructuraLimpia);

        // Limpieza de seguridad: eliminar marcadores de query sueltos en el arreglo entry del Bundle cuando no tienen datos
        $estructuraLimpia = preg_replace('/,?\s*"[A-Z0-9]{6}"\s*,?/', '', $estructuraLimpia);
        $estructuraLimpia = preg_replace('/,?\s*"\{[A-Z0-9]{6}\}"\s*,?/', '', $estructuraLimpia);
        $estructuraLimpia = str_replace(',,', ',', $estructuraLimpia);
        $estructuraLimpia = str_replace('[,', '[', $estructuraLimpia);
        $estructuraLimpia = str_replace(',]', ']', $estructuraLimpia);

        if( str_contains($estructuraLimpia, '_base64pdf') )
        {
            try {
                $base64Epicrisis = $this->serviciosPeticionesIHCE->obtenerPDFEpicrisis($paciente->Dishis, $paciente->Dising, $paciente->Disemp);
                Log::info($base64Epicrisis);
                $estructuraLimpia = \str_replace('_base64pdf', $base64Epicrisis, $estructuraLimpia);

                LogsIHCE::registrarLog(
                    "root",
                    $paciente->Disemp,
                    "COLA LARAVEL",
                    $paciente->Dishis,
                    $paciente->Dising,
                    "CONSTRUCCION RDA - GENERACION DOCUMENTO",
                    200,
                    "Se genero documento correctamente.",
                    $paciente->Disrda
                );
            } catch (\Throwable $th) {
                LogsIHCE::registrarLog(
                    "root",
                    $paciente->Disemp,
                    "COLA LARAVEL",
                    $paciente->Dishis,
                    $paciente->Dising,
                    "CONSTRUCCION RDA - GENERACION DOCUMENTO",
                    404,
                    "No se pudo generar el documento para el paciente historia:{$paciente->Dishis}-ingreso:{$paciente->Dising}.",
                    $paciente->Disrda
                );
                
                $estructuraIncompleta = true;
            }
        }

        $dataRDA = [
            'medico'        => "root",
            'fecha_data'    => date('Y-m-d'),
            'hora_data'     => date('H:i:s'),
            'rdaemp'        => $paciente->Disemp,
            'rdahis'        => $paciente->Dishis,
            'rdaing'        => $paciente->Dising,
            'rdacrd'        => $paciente->Disrda,
            'rdarda'        => $estructuraLimpia,
            'rdaest'        => "on",
            'seguridad'     => "C-root"
        ];

        $this->guardarJsonRDAS($dataRDA);
        $this->actualizarEstadoRDAConstruido($paciente->Disemp, $paciente->Dishis, $paciente->Dising, $paciente->Disrda);

        if ($estructuraIncompleta) {
            return ["creado" => false];
        } else {
            return ["creado" => true];
        }
    }

    public function validarMedico($rda, $empresa, $historia, $ingreso, $rdaCrd, $descripcionRda): bool
    {
        $tipoDocumento = '';
        $documento = '';

        // Si $rda es un string JSON, lo decodificamos
        $data = is_array($rda) ? $rda : json_decode($rda, true);

        foreach ($data['entry'] as $item) {
            if (isset($item['resource']['resourceType']) && $item['resource']['resourceType'] === 'Practitioner') {
                $resource = $item['resource'];

                // Según tu JSON: identifier es un array, tomamos el primero
                $identifier = $resource['identifier'][0];

                // El código del tipo (CC, etc) está en: identifier -> type -> coding -> code
                $tipoDocumento = $identifier['type']['coding'][1]['code'] ?? $identifier['type']['coding'][0]['code'];

                // El valor es el número de documento directo
                $documento = $identifier['value'];

                break;
            }
        }

        if (empty($documento)) return false;

        $documento = trim(str_replace('*', '', $documento));
        $tipoDocumento = trim(str_replace('*', '', $tipoDocumento));

        $jsonParams = ["resourceType" => "Parameters", "parameter" => [["name" => "identifier", "part" => [["name" => "type", "valueString" => $tipoDocumento], ["name" => "value", "valueString" => $documento]]]]];

        $respondeRDA = $this->serviciosPeticionesIHCE->autenticacionPeticionRDA(json_encode($jsonParams), 'Practitioner/$consultar-profesional-salud', $empresa);

        if (isset($respondeRDA['status_code']) && $respondeRDA['status_code'] !== 200) {
            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "AUTENTICACIÓN - RDA {$descripcionRda}",
                $respondeRDA['status_code'],
                $respondeRDA['response_body'],
                $rdaCrd
            );

            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "ENVIO RDA {$descripcionRda}",
                $respondeRDA['status_code'],
                $respondeRDA['response_body'],
                $rdaCrd
            );

            return false;
        }

        $validate = $this->validarEstadoRespuesta($respondeRDA['response_body'] ?? '');

        LogsIHCE::registrarLog(
            "root",
            $empresa,
            "COLA LARAVEL",
            $historia,
            $ingreso,
            "VERIFICACIÓN MÉDICO - RDA {$descripcionRda}",
            $validate ? 200 : 400,
            $validate ? "Médico validado exitosamente" : "Médico no válido, con documento {$documento}",
            $rdaCrd
        );

        return $validate;
    }

    public function validarOrganizacion($rda, $empresa, $historia, $ingreso, $rdaCrd, $descripcionRda): bool
    {
        $documento = '';

        // Si $rda es un string JSON, lo decodificamos
        $data = is_array($rda) ? $rda : json_decode($rda, true);

        foreach ($data['entry'] as $item) {
            if (isset($item['resource']['resourceType']) && $item['resource']['resourceType'] === 'Organization') {
                $resource = $item['resource'];

                if ( !isset($resource['identifier']) ) {
                    continue;
                }

                // Según tu JSON: identifier es un array, tomamos el primero
                $identifier = $resource['identifier'][0];

                // El valor es el número de documento directo
                $documento = $identifier['value'];

                break;
            }
        }

        if (empty($documento)) return false;

        $documento = trim(str_replace('*', '', $documento));

        $jsonParams = ["resourceType" => "Parameters", "parameter" => [["name" => "TaxIdentifier", "valueString" => $documento]]];

        $respondeRDA = $this->serviciosPeticionesIHCE->autenticacionPeticionRDA(json_encode($jsonParams), 'Organization/$consultar-organizacion', $empresa);

        if (isset($respondeRDA['status_code']) && $respondeRDA['status_code'] !== 200) {
            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "AUTENTICACIÓN - RDA {$descripcionRda}",
                $respondeRDA['status_code'],
                $respondeRDA['response_body'],
                $rdaCrd
            );

            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "ENVIO RDA {$descripcionRda}",
                $respondeRDA['status_code'],
                $respondeRDA['response_body'],
                $rdaCrd
            );

            return false;
        }

        $validate = $this->validarEstadoRespuesta($respondeRDA['response_body'] ?? '');

        LogsIHCE::registrarLog(
            "root",
            $empresa,
            "COLA LARAVEL",
            $historia,
            $ingreso,
            "VERIFICACION ORGANIZACION - RDA {$descripcionRda}",
            $validate ? 200 : 400,
            $validate ? 'Organización validado exitosamente' : 'Organización no válido',
            $rdaCrd
        );

        return $this->validarEstadoRespuesta($respondeRDA['response_body'] ?? '');
    }

    public function guardarJsonRDAS($data): void
    {
        ConsultaRDAS::insert($data);
    }

    public function actualizarJsonRDAS($data, $empresa, $historia, $ingreso, $identificadorRDA): void
    {
        ConsultaRDAS::where('Rdaemp', $empresa)
            ->where('Rdahis', $historia)
            ->where('Rdaing', $ingreso)
            ->where('Rdacrd', $identificadorRDA)
            ->update(['Rdarda' => $data]);
    }

    public function obtenerJsonRDAS($identificadorRDA, $empresa, $historia, $ingreso): Collection
    {
        $query = ConsultaRDAS::select('Rdarda', 'estructura.Esttit as descripcionRda', 'Rdacrd', "Rdahis", "Rdaing", "Rdaemp")
            ->where('Rdaest', 'on')
            ->where('Rdaemp', $empresa)
            ->where('Rdacrd', $identificadorRDA)
            ->where('Rdahis', $historia)
            ->where('Rdaing', $ingreso);

        $query->join((new EstructuraRDAS)->getTable() . ' as estructura', 'root_000204.Rdacrd', '=', 'estructura.Estide');

        $query->orderBy('root_000204.id', 'desc');
        $query->limit(1);

        return $query->get();
    }

    public function validarEstadoRespuesta($jsonString): bool
    {
        $data = json_decode($jsonString, true);

        // Verificar si json_decode falló
        if (json_last_error() !== JSON_ERROR_NONE) {
            return false;
        }

        if (!isset($data['entry']) || empty($data['entry'])) {
            return false;
        }

        $resource = $data['entry'][0]['resource'] ?? null;

        if ($resource) {
            if (isset($resource['active']) && $resource['active'] === true) {
                return true;
            }
        }

        return false;
    }

    public function validarEstructuraRda(string &$jsonContent, string $empresa, string $historia, string $ingreso, string $rdaCrd, $descripcionRda)
    {
        try {
            // Decodificar el JSON
            $data = json_decode($jsonContent, true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                throw new Exception("JSON inválido: " . json_last_error_msg());
            }

            // 1. Validar que sea un Bundle
            if (!isset($data['resourceType']) || $data['resourceType'] !== 'Bundle') {
                throw new Exception("El RDA debe ser un Bundle");
            }

            // 2. Validar que sea de tipo document
            if (!isset($data['type']) || $data['type'] !== 'document') {
                throw new Exception("El RDA debe ser un Bundle de tipo 'document'");
            }

            // 3. Validar que tenga entradas
            if (!isset($data['entry']) || empty($data['entry'])) {
                throw new Exception("El Bundle debe tener entradas");
            }

            // 4. Validar que la primera entrada sea Composition
            $firstEntry = $data['entry'][0]['resource'] ?? null;
            if (!$firstEntry || !isset($firstEntry['resourceType']) || $firstEntry['resourceType'] !== 'Composition') {
                throw new Exception("La primera entrada del Bundle debe ser Composition");
            }

            // 5. Validar campos obligatorios marcados con *
            $camposObligatoriosFaltantes = $this->validarCamposObligatorios($data);

            if (!empty($camposObligatoriosFaltantes)) {
                $mensajeError = "Campos obligatorios faltantes: " . implode(', ', $camposObligatoriosFaltantes);
                throw new Exception($mensajeError);
            }

            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "VERIFICACION ESTRUCTURA RDA",
                200,
                'Estructura RDA válida',
                $rdaCrd
            );

            $jsonContent = json_encode($data, true);
            return true;
        } catch (Exception $e) {
            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "VERIFICACION ESTRUCTURA RDA",
                500,
                $e->getMessage(),
                $rdaCrd
            );

            LogsIHCE::registrarLog(
                "root",
                $empresa,
                "COLA LARAVEL",
                $historia,
                $ingreso,
                "ENVIO RDA {$descripcionRda}",
                500,
                $e->getMessage(),
                $rdaCrd
            );
            return false;
        }
    }

    /**
     * Valida de forma recursiva si hay valores marcados con * que se consideran inválidos
     */
    private function validarCamposObligatorios(array &$json): array
    {
        $camposFaltantes = [];
        $this->recorrerYValidar($json, '', $camposFaltantes);
        if($camposFaltantes && $camposFaltantes[0] === "entry.1.resource.name"){
            unset($json['entry'][1]);
            unset($camposFaltantes[0]);
            $json['entry'] = array_values($json['entry']);
        }
        return array_unique($camposFaltantes);
    }

    /**
     * Función auxiliar recursiva para navegar por el array
     */
    private function recorrerYValidar($nodo, $rutaActual, &$camposFaltantes)
    {
        if (is_array($nodo)) {
            foreach ($nodo as $llave => $valor) {
                // Construimos una ruta para saber dónde falló (ej: Patient.name.0.given.1)
                $nuevaRuta = $rutaActual ? $rutaActual . "." . $llave : $llave;
                $this->recorrerYValidar($valor, $nuevaRuta, $camposFaltantes);
            }
        } else {
            // Si llegamos a un valor (string, int, etc.)
            if ($this->esCampoInvalido($nodo)) {
                $camposFaltantes[] = $rutaActual;
            }
        }
    }

    /**
     * Determina si un valor es inválido según tus reglas
     */
    private function esCampoInvalido($valor): bool
    {
        if (!is_string($valor)) return false;

        $valorTrim = trim($valor);

        if (preg_match('/^\*+$/', $valorTrim)) return true;

        $valoresInvalidos = [
            '0000-00-00T00:00:00-05:00*',
            '0000-00-00',
            '0000-00-00*',
            '0000-00-00T00:00:00-05:00'
        ];

        if (in_array($valorTrim, $valoresInvalidos)) return true;

        return false;
    }

    public function actualizarEstadoRDAConstruido($empresa, $historia, $ingreso, $codigoRDA)
    {
        PacientesAltaIHCE::where('Dishis', $historia)
            ->where('Dising', $ingreso)
            ->where('Disemp', $empresa)
            ->where('Disrda', $codigoRDA)
            ->where('Disdad', 'off')
            ->where('Disenv', 'off')
            ->where('Disrdc', 'off')
            ->update(['Disrdc' => 'on']);
    }

    public function actualizarEstadoEnvio($RDA, $respuesta, $currentRetry)
    {
        if ($respuesta['status_code'] === 200) {
            try {
           
                $filasAfectadas = PacientesAltaIHCE::where('Dishis', $RDA->Rdahis)
                    ->where('Dising', $RDA->Rdaing)
                    ->where('Disemp', $RDA->Rdaemp)
                    ->where('Disrda', $RDA->Rdacrd)
                    ->where('Disdad', 'off')
                    ->where('Disenv', 'off')
                    ->where('Disrdc', 'on')
                    ->update(['Disenv' => 'on']);
            } catch (QueryException $e) {
                
                $this->reencolarConLog(
                    $RDA, 
                    'Error de conexión o base de datos: ' . $e->getMessage(), 
                    $currentRetry
                );
            }
        }
    }

    public function actualizarEstadoParaReenvio($empresa, $historia, $ingreso, $identificadorRDA)
    {
        PacientesAltaIHCE::where('Dishis', $historia)
            ->where('Dising', $ingreso)
            ->where('Disemp', $empresa)
            ->where('Disrda', $identificadorRDA)
            ->where('Disdad', 'off')
            ->where('Disenv', 'off')
            ->where('Disrdc', 'on')
            ->update(['Disrdc' => 'off']);
    }

    public function reencolarConLog($itemRDA, $motivo, $currentRetry = 0)
    {
        $maxRetries = consultarAliasPorAplicacion($itemRDA->Rdaemp, 'maximoReintentosEnvioRDA');

        try {
            if ($currentRetry >= $maxRetries) {
                Log::error("RDA {$itemRDA->Rdacrd}-{$itemRDA->descripcionRda}  - Máximo de reintentos alcanzado. Motivo: {$motivo}");

                LogsIHCE::registrarLog(
                    "root",
                    $itemRDA->Rdaemp,
                    "COLA LARAVEL",
                    $itemRDA->Rdahis,
                    $itemRDA->Rdaing,
                    "ERROR RDA PACIENTE",
                    500,
                    "Máximo de reintentos alcanzado: {$motivo}",
                    $itemRDA->Rdacrd
                );

                return;
            }

            $delay = pow(2, $currentRetry) * 3;

            Log::info("RDA {$itemRDA->Rdacrd} - Reintentando en {$delay} segundos. Motivo: {$motivo}. Intento {$currentRetry}/{$maxRetries}");

            JobEnviarRDAS::dispatch(
                $itemRDA->Rdacrd,
                $itemRDA->Rdaemp,
                $itemRDA->Rdahis,
                $itemRDA->Rdaing,
                null,
                $this,
                $this->serviciosPeticionesIHCE,
                $currentRetry + 1
            )
                ->onConnection('rabbitmq')
                ->onQueue(env('RDA_QUEUE'))
                ->delay(now()->addSeconds($delay));
        } catch (\Exception $e) {
            Log::error("Error al reintentar RDA {$itemRDA->Rdacrd} - Error al reintentar. Motivo: {$motivo}. Intento {$currentRetry}/{$maxRetries}");
        }
    }

    public function enviarRDA($wemp_pmla, $identificadorRDA, $historia, $ingreso)
    {
        $relacionEndpointMinsaludRDA = json_decode(consultarAliasPorAplicacion($wemp_pmla, 'relacionEndpointMinsaludRDA'), true);
        $remitente = consultarAliasPorAplicacion($wemp_pmla, 'emailEnviosTI');
        $hashesCorreo = json_decode(consultarAliasPorAplicacion($wemp_pmla, 'relacionCorreosHash'), true);
        $destinatarios = explode(',', consultarAliasPorAplicacion($wemp_pmla, 'destinatariosIHCE'));
        $remitente = explode('--', $remitente);

        $wremitente = [
            "email" => $remitente[0],
            "userName" => $hashesCorreo[$remitente[0]][0],
            "password" => $remitente[1],
            "from" => $remitente[0]
        ];

        $rdaJson = $this->obtenerJsonRDAS($identificadorRDA, $wemp_pmla, $historia, $ingreso);

        if ($rdaJson->isEmpty()) {
            Log::info('No se obtuvieron rdas para el paciente con historia: ' . $historia . ' e ingreso: ' . $ingreso);

            return;
        }

        foreach ($rdaJson as $key => $itemRDA) {
            $jsonCrudo = $itemRDA->Rdarda;

            $jsonLimpio = preg_replace('/[\r\n\t]+/', '', $jsonCrudo);
            $jsonLimpio = preg_replace('/\s+/', ' ', $jsonLimpio);

            if (substr($jsonLimpio, 0, 2) === '""' && substr($jsonLimpio, -2) === '""') {
                $jsonLimpio = substr($jsonLimpio, 2, -2);
            }

            $datosArray = json_decode($jsonLimpio, true);

            if ($this->validarMedico($datosArray, $wemp_pmla, $historia, $ingreso, $itemRDA->Rdacrd, $itemRDA->descripcionRda)) {
                if ($this->validarOrganizacion($datosArray, $wemp_pmla, $historia, $ingreso, $itemRDA->Rdacrd, $itemRDA->descripcionRda)) {
                    if ($this->validarEstructuraRda($jsonLimpio, $wemp_pmla, $historia, $ingreso, $itemRDA->Rdacrd, $itemRDA->descripcionRda)) {
                        $jsonLimpio = str_replace('*', '', $jsonLimpio);

                        $this->actualizarJsonRDAS($jsonLimpio, $itemRDA->Rdaemp, $itemRDA->Rdahis, $itemRDA->Rdaing, $itemRDA->Rdacrd);

                        try {
                            $respondeRDA = $this->serviciosPeticionesIHCE->enviarRDA($jsonLimpio, $relacionEndpointMinsaludRDA[$itemRDA->Rdacrd],  $itemRDA->Rdaemp);

                            LogsIHCE::registrarLog(
                                "root",
                                $itemRDA->Rdaemp,
                                "COLA LARAVEL",
                                $itemRDA->Rdahis,
                                $itemRDA->Rdaing,
                                "ENVIO RDA {$itemRDA->descripcionRda}",
                                $respondeRDA['status_code'],
                                $respondeRDA['response_body'],
                                $itemRDA->Rdacrd
                            );

                            $this->actualizarEstadoEnvio($itemRDA, $respondeRDA, $this->currentRetry);
                        } catch (\Exception $e) {
                            LogsIHCE::registrarLog(
                                "root",
                                $itemRDA->Rdaemp,
                                "COLA LARAVEL",
                                $itemRDA->Rdahis,
                                $itemRDA->Rdaing,
                                "ENVIO RDA {$itemRDA->descripcionRda}",
                                500,
                                $e->getMessage(),
                                $itemRDA->Rdacrd
                            );

                            // Para errores generales, reencolar el job completo
                            Log::error("Error al enviar RDA - Error general: {$e->getMessage()}");

                            // // Si tenemos un itemRDA específico, también reencolar individualmente
                            if (isset($itemRDA)) {
                                $this->reencolarConLog($itemRDA, 'Error al enviar RDA: ' . $e->getMessage(), $this->currentRetry);
                            }
                        }
                    } else {
                        Log::info('Estructura no es válida.');

                        $data = [
                            "wasunto" => "Interoperabilidad IHCE - Notificación de Error",
                            "mensaje" => "Estructura del RDA no es válida. Datos del paciente historia: {$historia}, ingreso: {$ingreso}.",
                            "altbody" => "Estructura del RDA no es válida. Datos del paciente historia: {$historia}, ingreso: {$ingreso}.",
                            "wremitente" => $wremitente,
                            "wdestinatarios" => $destinatarios,
                            "ruta_archivo" => null,
                            "nombre_adjunto" => null
                        ];

                        JobEnviarNotificacion::dispatch($data, $wemp_pmla);
                    }
                } else {
                    Log::info('Estructura no es válida.');

                    $data = [
                        "wasunto" => "Interoperabilidad IHCE - Notificación de Error",
                        "mensaje" => "Estructura del RDA no es válida. Datos del paciente historia: {$historia}, ingreso: {$ingreso}.",
                        "altbody" => "Estructura del RDA no es válida. Datos del paciente historia: {$historia}, ingreso: {$ingreso}.",
                        "wremitente" => $wremitente,
                        "wdestinatarios" => $destinatarios,
                        "ruta_archivo" => null,
                        "nombre_adjunto" => null
                    ];

                    JobEnviarNotificacion::dispatch($data, $wemp_pmla);
                }
            } else {
                Log::info('Profesional de salud no es válido ente RETHUS.');

                $data = [
                    "wasunto" => "Interoperabilidad IHCE - Notificación de Error",
                    "mensaje" => "Profesional de salud no es válido ante RETHUS.",
                    "altbody" => "Profesional de salud no es válido ante RETHUS.",
                    "wremitente" => $wremitente,
                    "wdestinatarios" => $destinatarios,
                    "ruta_archivo" => null,
                    "nombre_adjunto" => null
                ];

                JobEnviarNotificacion::dispatch($data, $wemp_pmla);
            }
        }
    }

    public function validarCcoAyudas($servicio): bool
    {
        $movhos=consultarAliasPorAplicacion(env('WEMP_PMLA'), 'movhos');   
        $existeRDA = DB::table($movhos.'_000011')->select('Ccoayu as ayuda')
            ->where('Ccocod', $servicio)
            ->where('Ccoest', 'on');

        if($existeRDA->first() && $existeRDA->first()->ayuda == 'on'){
            return true;
        }

        return false;
    }
}
