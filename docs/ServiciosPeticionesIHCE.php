<?php

namespace App\Http\Services;

use Illuminate\Support\Facades\Log;

class ServiciosPeticionesIHCE
{
    public function autenticacionIHCE($suffix) : array
    {
        try{
            $timeout = consultarAliasPorAplicacion($suffix, 'timeoutHce');

            $headers = [
                'Content-Type' => 'application/x-www-form-urlencoded',
            ];

            $url = config('services.ihce.' . $suffix . '.url_auth');

            $data = 'grant_type=client_credentials&client_id=' . config('services.ihce.' . $suffix . '.client_id') . '&client_secret=' . config('services.ihce.' . $suffix . '.client_secret') . '&scope=' . config('services.ihce.' . $suffix . '.scope');

            $response = (array) peticionGuzzle($headers, $url, 'POST', $data, $timeout);

            if(isset($response['error']) && $response['error']){
                return ["status_code" => $response['status_code'] ?? 500, "response_body" => $response['message'] ?? "Error de comunicación con el servicio externo del ministerio de salud"];
            }

            if(!$response){
                return ["status_code" => 500, "response_body" => "Error al obtener el token"];
            }

            if ( $response["status_code"] != 200 ) {
                return ["status_code" => 401, "response_body" => "No autorizado"];
            }

            return $response;
        }catch(\Exception $e){
            return ['error' => $e->getMessage()];
        }
    }

    public function enviarRDA($data,$endpoint,$suffix) : array
    {
        try{
            $timeout = consultarAliasPorAplicacion($suffix, 'timeoutHce');

            $headers = [
                'Content-Type' => 'application/json',
                'Ocp-Apim-Subscription-Key' => config('services.ihce.' . $suffix . '.subscription_key'),
            ];

            $url = config('services.ihce.' . $suffix . '.url_base_services_ihce') . '/Composition/'.$endpoint;
            $token = $this->autenticacionIHCE($suffix);

            if( isset($token['status_code']) && $token['status_code'] != 200 )
            {
                return $token;
            }

            $headers['Authorization'] = 'Bearer ' . json_decode($token['response_body'], true)['access_token'];
            $response = peticionGuzzle($headers, $url, 'POST', $data, $timeout);

            if(isset($response['error']) && $response['error']){
                return ["status_code" => $response['status_code'] ?? 500, "response_body" => $response['message'] ?? "Error de comunicación con el servicio externo del ministerio de salud"];
            }

            return $response;
        }catch(\Exception $e){
            return ['error' => $e->getMessage()];
        }
    }

    public function autenticacionPeticionRDA($payload, $endpoint,$suffix) : array
    {
        try{
            $timeout = consultarAliasPorAplicacion($suffix, 'timeoutHce');

            $headers = [
                'Content-Type' => 'application/json',
                'Ocp-Apim-Subscription-Key' => config('services.ihce.' . $suffix . '.subscription_key'),
            ];

            $url = config('services.ihce.' . $suffix . '.url_base_services_ihce') .'/'. $endpoint;
            $token = (array) $this->autenticacionIHCE($suffix);
            if( isset($token['status_code']) && $token['status_code'] != 200 )
            {
                return $token;
            }

            $headers['Authorization'] = "Bearer " . json_decode($token['response_body'], true)['access_token'];

            $response = peticionGuzzle($headers, $url, 'POST', $payload, $timeout);

            if(isset($response['error']) && $response['error']){
                return ["status_code" => $response['status_code'] ?? 500, "response_body" => $response['message'] ?? "Error de comunicación con el servicio externo del ministerio de salud"];
            }

            return $response;
        }catch(\Exception $e){
            return ['error' => $e->getMessage()];
        }
    }

    public function obtenerPDFEpicrisis($historia, $ingreso, $suffix)
    {
        $url = env('URL_MATRIX').'/matrix/hce/procesos/solimp.php';
        $postData = 'wemp_pmla='.trim($suffix).'&historia='.trim($historia).'&ingreso='.trim($ingreso).'&action=generarSoporteIHCE&consultaAjax=&username=matrixextendido&password='.config('services.ihce.' . $suffix . '.pass_get_clinical_summary');

        $headers = [
            'Content-Type: application/x-www-form-urlencoded'
        ];

        $response = peticionCURL($headers, $url, 'POST', $postData, 30);

        // 2. Descargar el contenido del PDF
        $contenidoPdf = file_get_contents(env('PROTOCOLO').$response);

        if ($contenidoPdf !== false)
        {
            $base64Encoded = base64_encode($contenidoPdf);
        }
        else
        {
            $base64Encoded = null;
        }

        return $base64Encoded;
    }
}