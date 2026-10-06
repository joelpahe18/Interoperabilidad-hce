import { Injectable } from '@nestjs/common';
import { RdaTrackingService } from './rda-tracking.service';
import { RdaValidationService } from './rda-validation.service';
import { MinsaludClientService, CredencialesEmpresa } from './minsalud-client.service';
import { RdaLoggerService } from './rda-logger.service';
import { RdaNotificationService } from './rda-notification.service';

export interface ResultadoEnvioRda {
  enviado: boolean;
  statusCode?: number;
  mensajesError?: string[];
  respuestaMinSalud?: any;
  error?: string;
}

@Injectable()
export class RdaEnvioService {
  private static readonly ESTADO_SIN_ENVIAR = 21;
  private static readonly ESTADO_ENVIADO = 22;
  private static readonly ESTADO_FALLIDO = 29;
  private static readonly ESTADO_RECHAZADO = 25;
  private static readonly ESTADO_IHCE_ACTIVO = 1;

  constructor(
    private readonly tracking: RdaTrackingService,
    private readonly validation: RdaValidationService,
    private readonly minsalud: MinsaludClientService,
    private readonly logger: RdaLoggerService,
    private readonly notification: RdaNotificationService,
  ) {}

  async enviar(
    trackingId: number,
    empresa?: string,
    historia?: string,
    ingreso?: string,
    endpoint?: string,
    descripcionRda?: string,
  ): Promise<ResultadoEnvioRda> {
    const record = await this.tracking.obtenerPorId(trackingId);
    if (!record) {
      this.logger.error(
        empresa || '1',
        'RDA_ENVIO',
        historia || '0',
        ingreso || '0',
        'ERROR',
        404,
        'Tracking record no encontrado',
      );
      return {
        enviado: false,
        statusCode: 404,
        error: 'Tracking record no encontrado',
      };
    }

    empresa = empresa || String(record.Id_Empresa || '1');
    historia = historia || String(record.Id_Paciente || '0');
    ingreso = ingreso || String(record.Id_Evento || '0');

    let bundle = record.Bundle_Generado;
    if (!bundle) {
      this.logger.error(
        empresa,
        'RDA_ENVIO',
        historia,
        ingreso,
        'ERROR',
        404,
        'Bundle no encontrado en tracking',
      );
      return {
        enviado: false,
        statusCode: 404,
        error: 'Bundle no encontrado en tracking',
      };
    }

    if (
      typeof bundle === 'object' &&
      bundle !== null &&
      'data' in bundle &&
      (bundle as any).data?.resourceType === 'Bundle'
    ) {
      bundle = (bundle as any).data;
    }

    const desc = descripcionRda || record.Tipo_RDA;
    const endpointFinal =
      endpoint ||
      (record.Tipo_RDA === 'patient-statement'
        ? '$enviar-rda-paciente'
        : '$enviar-rda-consulta');

    const validarRethus = process.env.MINSALUD_VALIDAR_RETHUS === 'true';
    if (validarRethus) {
      const medicoValido = await this.validation.validarMedico(bundle);
      if (!medicoValido.valido) {
        this.logger.error(
          empresa,
          'RDA_ENVIO',
          historia,
          ingreso,
          `VALIDACION MEDICO - ${desc}`,
          400,
          medicoValido.error || 'Médico no válido',
          record.Bundle_UUID,
        );
        await this.notificarError(
          empresa,
          historia,
          ingreso,
          'Profesional de salud no es válido ante RETHUS.',
        );
        return {
          enviado: false,
          statusCode: 400,
          error: medicoValido.error || 'Médico no válido ante RETHUS',
        };
      }
      this.logger.info(
        empresa,
        'RDA_ENVIO',
        historia,
        ingreso,
        `VALIDACION MEDICO - ${desc}`,
        'Médico validado exitosamente',
      );
    }

    const validarReps = process.env.MINSALUD_VALIDAR_REPS === 'true';
    if (validarReps) {
      const orgValida = await this.validation.validarOrganizacion(bundle);
      if (!orgValida.valido) {
        this.logger.error(
          empresa,
          'RDA_ENVIO',
          historia,
          ingreso,
          `VALIDACION ORGANIZACION - ${desc}`,
          400,
          orgValida.error || 'Organización no válida',
          record.Bundle_UUID,
        );
        await this.notificarError(
          empresa,
          historia,
          ingreso,
          'Organización no válida.',
        );
        return {
          enviado: false,
          statusCode: 400,
          error: orgValida.error || 'Organización no válida ante REPS',
        };
      }
      this.logger.info(
        empresa,
        'RDA_ENVIO',
        historia,
        ingreso,
        `VALIDACION ORGANIZACION - ${desc}`,
        'Organización validada exitosamente',
      );
    }

    let jsonLimpio = JSON.stringify(bundle);
    const estructuraValida = this.validation.validarEstructuraRda(jsonLimpio);
    if (!estructuraValida.valido) {
      this.logger.error(
        empresa,
        'RDA_ENVIO',
        historia,
        ingreso,
        `VALIDACION ESTRUCTURA - ${desc}`,
        500,
        estructuraValida.error || 'Estructura no válida',
        record.Bundle_UUID,
      );
      await this.notificarError(
        empresa,
        historia,
        ingreso,
        `Estructura del RDA no es válida. ${estructuraValida.error}`,
      );
      return {
        enviado: false,
        statusCode: 500,
        error: estructuraValida.error || 'Estructura no válida',
      };
    }
    this.logger.info(
      empresa,
      'RDA_ENVIO',
      historia,
      ingreso,
      `VALIDACION ESTRUCTURA - ${desc}`,
      'Estructura RDA válida',
    );

    jsonLimpio = jsonLimpio.replace(/\*/g, '');

    await this.tracking.actualizarBundle(
      trackingId,
      JSON.parse(jsonLimpio) as Record<string, any>,
      record.Bundle_UUID,
    );

    const idEmpresa = record.Id_Empresa ? Number(record.Id_Empresa) : undefined;
    const credenciales = (record.Payload_Enviado as { credenciales?: CredencialesEmpresa } | null)?.credenciales;

    try {
      const respuesta = await this.minsalud.enviarRDA(
        jsonLimpio,
        endpointFinal,
        idEmpresa,
        credenciales,
      );

      await this.tracking.registrarEnvioMinSalud(
        trackingId,
        respuesta.status_code,
        respuesta.response_body,
      );

      let parsedBody: any = respuesta.response_body;
      try {
        parsedBody = JSON.parse(respuesta.response_body);
      } catch {
        // text
      }

      if (respuesta.status_code === 200 || respuesta.status_code === 201) {
        await this.tracking.actualizarEstado(
          trackingId,
          RdaEnvioService.ESTADO_ENVIADO,
          2, // 2: Enviado / Exitoso en EvolveHC
        );

        this.logger.info(
          empresa,
          'RDA_ENVIO',
          historia,
          ingreso,
          `ENVIO RDA ${desc}`,
          `Enviado exitosamente: ${respuesta.response_body}`,
          record.Bundle_UUID,
        );

        return {
          enviado: true,
          statusCode: respuesta.status_code,
          respuestaMinSalud: parsedBody,
        };
      }

      await this.tracking.actualizarEstado(
        trackingId,
        RdaEnvioService.ESTADO_FALLIDO,
        3, // 3: Fallido en EvolveHC
      );
      await this.tracking.incrementarIntento(
        trackingId,
        `Error HTTP ${respuesta.status_code}: ${respuesta.response_body}`,
      );

      this.logger.error(
        empresa,
        'RDA_ENVIO',
        historia,
        ingreso,
        `ENVIO RDA ${desc}`,
        respuesta.status_code,
        respuesta.response_body,
        record.Bundle_UUID,
      );

      const mensajes = this.extraerMensajesError(parsedBody);

      return {
        enviado: false,
        statusCode: respuesta.status_code,
        mensajesError: mensajes,
        respuestaMinSalud: parsedBody,
        error: mensajes.join(' | '),
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      await this.tracking.actualizarEstado(
        trackingId,
        RdaEnvioService.ESTADO_FALLIDO,
        3, // 3: Fallido en EvolveHC
      );
      await this.tracking.incrementarIntento(trackingId, errorMsg);

      this.logger.error(
        empresa,
        'RDA_ENVIO',
        historia,
        ingreso,
        `ENVIO RDA ${desc}`,
        500,
        `Error al enviar: ${errorMsg}`,
        record.Bundle_UUID,
      );

      return {
        enviado: false,
        statusCode: 500,
        mensajesError: [errorMsg],
        error: `Error al enviar: ${errorMsg}`,
      };
    }
  }

  extraerMensajesError(body: any): string[] {
    if (!body) return ['Sin respuesta de MinSalud'];
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return [body];
      }
    }
    if (typeof body === 'object' && body !== null) {
      if (
        body.resourceType === 'OperationOutcome' &&
        Array.isArray(body.issue)
      ) {
        return body.issue.map((iss: any) => {
          if (typeof iss === 'string') return iss;
          const detail = iss.details?.text || iss.details?.coding?.[0]?.display;
          const diag = iss.diagnostics;
          const expr = iss.expression?.join(', ') || iss.location?.join(', ');
          const parts = [
            detail,
            diag,
            expr ? `(Ubicación: ${expr})` : '',
          ].filter(Boolean);
          return parts.join(' - ') || JSON.stringify(iss);
        });
      }
      if (body.message) {
        return [body.message];
      }
      if (body.error) {
        return [
          typeof body.error === 'string'
            ? body.error
            : JSON.stringify(body.error),
        ];
      }
    }
    return [JSON.stringify(body)];
  }

  async enviarLotePendientes(
    maxLote = 50,
    maxIntentos = 3,
  ): Promise<{
    procesados: number;
    exitosos: number;
    fallidos: number;
    resultados: Array<{
      trackingId: number;
      tipoRda: string;
      enviado: boolean;
      statusCode?: number;
      error?: string;
    }>;
  }> {
    const pendientes = await this.tracking.obtenerPendientes(
      maxLote,
      maxIntentos,
    );
    const resultados: Array<{
      trackingId: number;
      tipoRda: string;
      enviado: boolean;
      statusCode?: number;
      error?: string;
    }> = [];

    let exitosos = 0;
    let fallidos = 0;

    for (const item of pendientes) {
      const res = await this.enviar(
        item.Id_Tracking,
        String(item.Id_Empresa || '1'),
        String(item.Id_Paciente),
        String(item.Id_Evento),
        item.Tipo_RDA === 'patient-statement'
          ? '$enviar-rda-paciente'
          : '$enviar-rda-consulta',
      );

      if (res.enviado) {
        exitosos++;
      } else {
        fallidos++;
      }

      resultados.push({
        trackingId: item.Id_Tracking,
        tipoRda: item.Tipo_RDA,
        enviado: res.enviado,
        statusCode: res.statusCode,
        error: res.error,
      });
    }

    return {
      procesados: pendientes.length,
      exitosos,
      fallidos,
      resultados,
    };
  }

  private async notificarError(
    empresa: string,
    historia: string,
    ingreso: string,
    mensaje: string,
  ): Promise<void> {
    await this.notification.enviarNotificacion({
      asunto: 'Interoperabilidad IHCE - Notificación de Error',
      mensaje: `${mensaje} Datos del paciente historia: ${historia}, ingreso: ${ingreso}.`,
      altbody: `${mensaje} Datos del paciente historia: ${historia}, ingreso: ${ingreso}.`,
      destinatarios: [],
      rutaArchivo: null,
      nombreAdjunto: null,
    });
  }
}
