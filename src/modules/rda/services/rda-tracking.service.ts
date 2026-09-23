import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RdaTracking } from '../entities/rda-tracking.entity';

@Injectable()
export class RdaTrackingService {
  constructor(
    @InjectRepository(RdaTracking)
    private readonly repo: Repository<RdaTracking>,
  ) {}

  async crear(data: {
    Id_Evento: number;
    Id_Paciente: number;
    Id_Empresa?: number;
    Tipo_RDA: string;
    Payload_Enviado?: Record<string, any>;
    Bundle_Generado?: Record<string, any>;
    Bundle_UUID?: string;
    Ambiente?: string;
  }): Promise<RdaTracking> {
    const record = this.repo.create(data);
    return this.repo.save(record);
  }

  async actualizarBundle(
    id: number,
    bundle: Record<string, any>,
    uuid: string,
  ): Promise<void> {
    await this.repo.update(id, {
      Bundle_Generado: bundle,
      Bundle_UUID: uuid,
    });
  }

  async registrarError(
    id: number,
    codigo: number,
    mensaje: string,
  ): Promise<void> {
    await this.repo.update(id, {
      Codigo_Respuesta: codigo,
      Mensaje_Respuesta: mensaje,
    });
  }

  async registrarEnvioMinSalud(
    id: number,
    codigo: number,
    mensaje: string,
    transaccion?: string,
  ): Promise<void> {
    await this.repo.update(id, {
      Fecha_Envio_MinSalud: new Date(),
      Codigo_Respuesta_MinSalud: codigo,
      Mensaje_Respuesta_MinSalud: mensaje,
      Id_Transaccion_MinSalud: transaccion,
    });
  }

  async incrementarIntento(id: number, error?: string): Promise<void> {
    await this.repo.increment({ Id_Tracking: id }, 'Numero_Intentos', 1);
    if (error) {
      await this.repo.update(id, { Ultimo_Error: error });
    }
  }

  async actualizarEstado(
    id: number,
    idEstado: number,
    idEstadoIHCE?: number,
  ): Promise<void> {
    const updateData: Partial<RdaTracking> = { Id_Estado: idEstado };
    if (idEstadoIHCE !== undefined) {
      updateData.Id_Estado_IHCE = idEstadoIHCE;
    }
    await this.repo.update(id, updateData);
  }

  async obtenerPorId(id: number): Promise<RdaTracking | null> {
    return this.repo.findOne({ where: { Id_Tracking: id } });
  }

  async obtenerPendientes(
    maxLote = 50,
    maxIntentos = 3,
  ): Promise<RdaTracking[]> {
    return this.repo
      .createQueryBuilder('t')
      .where('t.Id_Estado_IHCE = :estado', { estado: 1 })
      .andWhere('t.Numero_Intentos < :maxIntentos', { maxIntentos })
      .andWhere('t.Bundle_Generado IS NOT NULL')
      .orderBy('t.Id_Tracking', 'ASC')
      .take(maxLote)
      .getMany();
  }
}
