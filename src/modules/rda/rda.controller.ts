import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import {
  RdaPatientService,
  RdaAmbulatoryService,
  RdaTrackingService,
  RdaEnvioService,
  RdaValidationService,
  MinsaludClientService,
} from './services';
import { RdaPatientInput, RdaAmbulatoryInput } from './dto/input/rda-input.dto';
import { RdaBundle } from './dto/rda-bundle.dto';

@ApiTags('RDA')
@Controller('rda')
export class RdaController {
  constructor(
    private readonly rdaPatientService: RdaPatientService,
    private readonly rdaAmbulatoryService: RdaAmbulatoryService,
    private readonly tracking: RdaTrackingService,
    private readonly envio: RdaEnvioService,
    private readonly validation: RdaValidationService,
    private readonly minsalud: MinsaludClientService,
  ) {}

  @Post('validate')
  @ApiOperation({ summary: 'Validate an RDA patient bundle' })
  @ApiBody({ type: RdaBundle })
  validateBundle(@Body() bundle: RdaBundle) {
    return {
      message: 'Bundle received successfully',
      resourceCount: bundle.entry?.length ?? 0,
    };
  }

  @Public()
  @Post('patient-statement')
  @ApiOperation({
    summary: 'Generate and send RDA Patient Statement Bundle (antecedentes)',
  })
  @ApiBody({ type: RdaPatientInput })
  async generatePatientRda(@Body() input: RdaPatientInput) {
    const bundle = (await this.rdaPatientService.generate(input)) as Record<
      string,
      any
    >;

    if (bundle._trackingId) {
      const envioResult = await this.envio.enviar(
        bundle._trackingId as number,
        String(input.tracking?.Id_Empresa || '1'),
        String(input.tracking?.Id_Paciente || input.patient?.identifier?.value),
        String(input.tracking?.Id_Evento || '1'),
        '$enviar-rda-paciente',
        'Antecedentes Paciente',
      );

      return {
        ...bundle,
        _envioMinSalud: envioResult,
      };
    }

    return bundle;
  }

  @Public()
  @Post('ambulatory')
  @ApiOperation({
    summary: 'Generate and send RDA Ambulatory Bundle (consulta externa)',
  })
  @ApiBody({ type: RdaAmbulatoryInput })
  async generateAmbulatoryRda(@Body() input: RdaAmbulatoryInput) {
    const bundle = (await this.rdaAmbulatoryService.generate(input)) as Record<
      string,
      any
    >;

    if (bundle._trackingId) {
      const envioResult = await this.envio.enviar(
        bundle._trackingId as number,
        String(input.tracking?.Id_Empresa || '1'),
        String(input.tracking?.Id_Paciente || input.patient?.identifier?.value),
        String(input.tracking?.Id_Evento || '1'),
        '$enviar-rda-consulta',
        'Consulta Ambulatoria',
      );

      return {
        ...bundle,
        _envioMinSalud: envioResult,
      };
    }

    return bundle;
  }

  @Public()
  @Post('consultar-profesional-salud')
  @ApiOperation({
    summary: 'Consultar profesional de salud en MinSalud (RETHUS)',
  })
  async consultarProfesionalSalud(
    @Body('type') type: string = 'CC',
    @Body('value') value: string,
  ) {
    const payload = JSON.stringify({
      resourceType: 'Parameters',
      parameter: [
        {
          name: 'identifier',
          part: [
            { name: 'type', valueString: type },
            { name: 'value', valueString: value },
          ],
        },
      ],
    });

    const res = await this.minsalud.autenticacionPeticionRDA(
      payload,
      'Practitioner/$consultar-profesional-salud',
    );

    let data: any = res.response_body;
    try {
      data = JSON.parse(res.response_body);
    } catch {
      // keep text
    }

    return {
      statusCode: res.status_code,
      data,
    };
  }

  @Public()
  @Post('consultar-organizacion')
  @ApiOperation({
    summary: 'Consultar organización en MinSalud (REPS)',
  })
  async consultarOrganizacion(
    @Body('nit') nit?: string,
    @Body('reps') reps?: string,
  ) {
    const parameter: any[] = [];
    if (nit) {
      parameter.push({ name: 'TaxIdentifier', valueString: nit });
    } else if (reps) {
      parameter.push({
        name: 'HealthcareProviderIdentifier',
        valueString: reps,
      });
    }

    const payload = JSON.stringify({
      resourceType: 'Parameters',
      parameter,
    });

    const res = await this.minsalud.autenticacionPeticionRDA(
      payload,
      'Organization/$consultar-organizacion',
    );

    let data: any = res.response_body;
    try {
      data = JSON.parse(res.response_body);
    } catch {
      // keep text
    }

    return {
      statusCode: res.status_code,
      data,
    };
  }

  @Public()
  @Post('enviar/:trackingId')
  @ApiOperation({ summary: 'Enviar RDA a MinSalud' })
  @ApiParam({ name: 'trackingId', type: Number })
  async enviarRda(
    @Param('trackingId') trackingId: number,
    @Body('empresa') empresa?: string,
    @Body('historia') historia?: string,
    @Body('ingreso') ingreso?: string,
    @Body('endpoint') endpoint?: string,
    @Body('descripcion') descripcion?: string,
  ) {
    return this.envio.enviar(
      Number(trackingId),
      empresa,
      historia,
      ingreso,
      endpoint,
      descripcion,
    );
  }

  @Public()
  @Post('enviar-pendientes')
  @ApiOperation({ summary: 'Enviar lote de RDAs pendientes a MinSalud' })
  async enviarLotePendientes(
    @Body('maxLote') maxLote?: number,
    @Body('maxIntentos') maxIntentos?: number,
  ) {
    return this.envio.enviarLotePendientes(maxLote, maxIntentos);
  }

  @Public()
  @Post('consultar-rdas')
  @ApiOperation({ summary: 'Consultar RDAs de un paciente en MinSalud' })
  async consultarRdas(
    @Body('tipoDocumento') tipoDocumento: string,
    @Body('documento') documento: string,
  ) {
    const endpoint = `Composition?subject:Patient.identifier=${tipoDocumento}|${documento}`;
    const res = await this.minsalud.autenticacionPeticionRDA('', endpoint);
    let data: any = res.response_body;
    try {
      data = JSON.parse(res.response_body);
    } catch {
      // keep text
    }
    return {
      statusCode: res.status_code,
      data,
    };
  }

  @Public()
  @Post('consultar-mpi')
  @ApiOperation({ summary: 'Consultar paciente en MPI de MinSalud' })
  async consultarMpi(
    @Body('tipoDocumento') tipoDocumento: string,
    @Body('documento') documento: string,
  ) {
    const endpoint = `Patient?identifier=${tipoDocumento}|${documento}`;
    const res = await this.minsalud.autenticacionPeticionRDA('', endpoint);
    let data: any = res.response_body;
    try {
      data = JSON.parse(res.response_body);
    } catch {
      // keep text
    }
    return {
      statusCode: res.status_code,
      data,
    };
  }

  @Public()
  @Get('tracking/:trackingId')
  @ApiOperation({ summary: 'Consultar estado de un tracking RDA' })
  @ApiParam({ name: 'trackingId', type: Number })
  async getTracking(@Param('trackingId') trackingId: number) {
    const record = await this.tracking.obtenerPorId(trackingId);
    if (!record) {
      return { error: 'Tracking no encontrado' };
    }
    return record;
  }
}
