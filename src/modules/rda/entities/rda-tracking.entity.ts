import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('interop_ihce_rda_tracking')
export class RdaTracking {
  @PrimaryGeneratedColumn()
  Id_Tracking: number;

  @Index('idx_evento')
  @Column()
  Id_Evento: number;

  @Index('idx_paciente')
  @Column()
  Id_Paciente: number;

  @Column({ nullable: true })
  Id_Empresa: number;

  @Column({ length: 50, default: 'ambulatory' })
  Tipo_RDA: string;

  @Column({ type: 'json', nullable: true })
  Payload_Enviado: Record<string, any>;

  @Column({ type: 'json', nullable: true })
  Bundle_Generado: Record<string, any>;

  @Column({ length: 255, nullable: true })
  @Index('idx_bundle_uuid')
  Bundle_UUID: string;

  @Column({ nullable: true })
  Codigo_Respuesta: number;

  @Column({ type: 'text', nullable: true })
  Mensaje_Respuesta: string;

  @Column({ default: 22 })
  @Index('idx_estado')
  Id_Estado: number;

  @Column({ default: 1 })
  @Index('idx_estado_ihce')
  Id_Estado_IHCE: number;

  @Column({ length: 10, default: 'dev' })
  Ambiente: string;

  @CreateDateColumn()
  Fecha_Creacion: Date;

  @UpdateDateColumn()
  Fecha_Modificacion: Date;

  @Column({ type: 'datetime', nullable: true })
  Fecha_Envio_MinSalud: Date;

  @Column({ nullable: true })
  Codigo_Respuesta_MinSalud: number;

  @Column({ type: 'text', nullable: true })
  Mensaje_Respuesta_MinSalud: string;

  @Column({ length: 255, nullable: true })
  Id_Transaccion_MinSalud: string;

  @Column({ default: 0 })
  Numero_Intentos: number;

  @Column({ type: 'text', nullable: true })
  Ultimo_Error: string;
}
