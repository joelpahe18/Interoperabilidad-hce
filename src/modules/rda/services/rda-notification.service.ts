import { Injectable, Logger } from '@nestjs/common';

export interface NotificacionData {
  asunto: string;
  mensaje: string;
  altbody: string;
  destinatarios: string[];
  rutaArchivo?: string | null;
  nombreAdjunto?: string | null;
}

@Injectable()
export class RdaNotificationService {
  private readonly logger = new Logger(RdaNotificationService.name);

  enviarNotificacion(data: NotificacionData): Promise<void> {
    this.logger.warn(
      `[NOTIFICACIÓN] Asunto: ${data.asunto} | Para: ${data.destinatarios.join(', ')}`,
    );

    for (const dest of data.destinatarios) {
      this.logger.log(`  → Email a ${dest}: ${data.mensaje}`);
    }

    return Promise.resolve();
  }
}
