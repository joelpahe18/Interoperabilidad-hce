import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RdaController } from './rda.controller';
import { RdaTracking } from './entities/rda-tracking.entity';
import {
  RdaPatientService,
  RdaAmbulatoryService,
  RdaTrackingService,
  MinsaludClientService,
  RdaValidationService,
  RdaLoggerService,
  RdaNotificationService,
  RdaEnvioService,
} from './services';

@Module({
  imports: [TypeOrmModule.forFeature([RdaTracking])],
  controllers: [RdaController],
  providers: [
    RdaPatientService,
    RdaAmbulatoryService,
    RdaTrackingService,
    MinsaludClientService,
    RdaValidationService,
    RdaLoggerService,
    RdaNotificationService,
    RdaEnvioService,
  ],
  exports: [RdaTrackingService, MinsaludClientService],
})
export class RdaModule {}
