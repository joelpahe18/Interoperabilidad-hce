import { Injectable, Logger } from '@nestjs/common';

export interface RdaLogEntry {
  empresa: string;
  origen: string;
  historia: string;
  ingreso: string;
  tipo: string;
  codigo: number;
  mensaje: string;
  identificadorRda?: string;
}

@Injectable()
export class RdaLoggerService {
  private readonly logger = new Logger(RdaLoggerService.name);

  registrar(entry: RdaLogEntry): void {
    const msg = `[${entry.origen}] ${entry.tipo} (${entry.codigo}): ${entry.mensaje} | emp:${entry.empresa} his:${entry.historia} ing:${entry.ingreso}`;

    if (entry.codigo >= 500) {
      this.logger.error(msg);
    } else if (entry.codigo >= 400) {
      this.logger.warn(msg);
    } else {
      this.logger.log(msg);
    }
  }

  info(
    empresa: string,
    origen: string,
    historia: string,
    ingreso: string,
    tipo: string,
    mensaje: string,
    identificadorRda?: string,
  ): void {
    this.registrar({
      empresa,
      origen,
      historia,
      ingreso,
      tipo,
      codigo: 200,
      mensaje,
      identificadorRda,
    });
  }

  error(
    empresa: string,
    origen: string,
    historia: string,
    ingreso: string,
    tipo: string,
    codigo: number,
    mensaje: string,
    identificadorRda?: string,
  ): void {
    this.registrar({
      empresa,
      origen,
      historia,
      ingreso,
      tipo,
      codigo,
      mensaje,
      identificadorRda,
    });
  }
}
