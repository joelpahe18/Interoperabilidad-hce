import { Injectable } from '@nestjs/common';
import { MinsaludClientService } from './minsalud-client.service';

@Injectable()
export class RdaValidationService {
  constructor(private readonly minsalud: MinsaludClientService) {}

  async validarMedico(
    bundle: Record<string, any>,
  ): Promise<{ valido: boolean; documento?: string; error?: string }> {
    const entries = bundle?.entry ?? [];
    let documento = '';
    let tipoDocumento = '';

    for (const item of entries) {
      const resource = item?.resource;
      if (resource?.resourceType === 'Practitioner') {
        const identifier = resource.identifier?.[0];
        if (!identifier) continue;

        const coding = identifier.type?.coding ?? [];
        tipoDocumento = coding[1]?.code || coding[0]?.code || 'CC';
        documento = identifier.value || '';
        break;
      }
    }

    if (!documento) {
      return { valido: false, error: 'No se encontró médico en el bundle' };
    }

    documento = documento.replace(/\*/g, '').trim();
    tipoDocumento = tipoDocumento.replace(/\*/g, '').trim();

    const payload = JSON.stringify({
      resourceType: 'Parameters',
      parameter: [
        {
          name: 'identifier',
          part: [
            { name: 'type', valueString: tipoDocumento },
            { name: 'value', valueString: documento },
          ],
        },
      ],
    });

    const respuesta = await this.minsalud.autenticacionPeticionRDA(
      payload,
      'Practitioner/$consultar-profesional-salud',
    );

    if (respuesta.status_code !== 200) {
      return {
        valido: false,
        documento,
        error: `Error validando médico ante RETHUS (${respuesta.status_code}): ${respuesta.response_body}`,
      };
    }

    const estado = this.validarEstadoRespuesta(respuesta.response_body);
    if (!estado.valido) {
      return {
        valido: false,
        documento,
        error: `Médico no válido ante RETHUS: ${estado.motivo}`,
      };
    }

    return { valido: true, documento };
  }

  async validarOrganizacion(
    bundle: Record<string, any>,
  ): Promise<{ valido: boolean; documento?: string; error?: string }> {
    const entries = bundle?.entry ?? [];
    let nit = '';
    let reps = '';

    for (const item of entries) {
      const resource = item?.resource;
      if (resource?.resourceType === 'Organization') {
        const identifiers = resource.identifier ?? [];
        for (const id of identifiers) {
          const coding = id.type?.coding ?? [];
          const isNit =
            id.id?.includes('Tax') ||
            coding.some((c: any) => c.code === 'NIT' || c.code === 'TAX');
          const isReps =
            id.id?.includes('Healthcare') ||
            coding.some(
              (c: any) => c.code === 'CodigoPrestador' || c.code === 'PRN',
            );

          if (isNit && id.value) nit = id.value;
          if (isReps && id.value) reps = id.value;
        }

        if (!nit && !reps && identifiers[0]?.value) {
          nit = identifiers[0].value;
        }
        break;
      }
    }

    if (!nit && !reps) {
      return {
        valido: false,
        error:
          'No se encontró NIT ni código REPS de la organización en el bundle',
      };
    }

    const parameter: any[] = [];
    if (nit) {
      parameter.push({ name: 'TaxIdentifier', valueString: nit.trim() });
    } else {
      parameter.push({
        name: 'HealthcareProviderIdentifier',
        valueString: reps.trim(),
      });
    }

    const payload = JSON.stringify({
      resourceType: 'Parameters',
      parameter,
    });

    const respuesta = await this.minsalud.autenticacionPeticionRDA(
      payload,
      'Organization/$consultar-organizacion',
    );

    if (respuesta.status_code !== 200) {
      return {
        valido: false,
        documento: nit || reps,
        error: `Error validando organización ante REPS (${respuesta.status_code}): ${respuesta.response_body}`,
      };
    }

    const estado = this.validarEstadoRespuesta(respuesta.response_body);
    if (!estado.valido) {
      return {
        valido: false,
        documento: nit || reps,
        error: `Organización no válida ante REPS: ${estado.motivo}`,
      };
    }

    return { valido: true, documento: nit || reps };
  }

  validarEstructuraRda(jsonContent: string): {
    valido: boolean;
    error?: string;
  } {
    try {
      const data = JSON.parse(jsonContent) as Record<string, any>;

      if (data.resourceType !== 'Bundle') {
        return { valido: false, error: 'El RDA debe ser un Bundle' };
      }

      if (data.type !== 'document') {
        return {
          valido: false,
          error: "El RDA debe ser un Bundle de tipo 'document'",
        };
      }

      if (!data.entry || !data.entry.length) {
        return { valido: false, error: 'El Bundle debe tener entradas' };
      }

      const firstResource = data.entry[0]?.resource;
      if (!firstResource || firstResource.resourceType !== 'Composition') {
        return {
          valido: false,
          error: 'La primera entrada del Bundle debe ser Composition',
        };
      }

      const camposFaltantes = this.validarCamposObligatorios(data);
      if (camposFaltantes.length) {
        return {
          valido: false,
          error: `Campos obligatorios faltantes: ${camposFaltantes.join(', ')}`,
        };
      }

      return { valido: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { valido: false, error: `JSON inválido: ${message}` };
    }
  }

  private validarEstadoRespuesta(jsonString: string): {
    valido: boolean;
    motivo?: string;
  } {
    try {
      const data = JSON.parse(jsonString);
      if (data.resourceType === 'OperationOutcome') {
        const text =
          data.issue?.[0]?.diagnostics ||
          data.issue?.[0]?.details?.text ||
          'No encontrado en MinSalud';
        return { valido: false, motivo: text };
      }
      if (!data.entry || !data.entry.length) {
        return {
          valido: false,
          motivo: 'No se encontraron registros activos en MinSalud',
        };
      }
      const match =
        data.entry.find((e: any) => e.search?.mode === 'match' || !e.search) ||
        data.entry[0];
      const resource = match?.resource;
      if (resource?.active === false) {
        return {
          valido: false,
          motivo: 'El registro se encuentra inactivo en MinSalud',
        };
      }
      return { valido: true };
    } catch {
      return {
        valido: false,
        motivo: 'Error al interpretar la respuesta de MinSalud',
      };
    }
  }

  private validarCamposObligatorios(json: Record<string, any>): string[] {
    const faltantes: string[] = [];
    this.recorrerYValidar(json, '', faltantes);

    if (faltantes[0] === 'entry.1.resource.name' && json.entry) {
      delete json.entry[1];
      faltantes.shift();
      json.entry = Object.values(json.entry as Record<string, unknown>);
    }

    return [...new Set(faltantes)];
  }

  private recorrerYValidar(
    nodo: unknown,
    ruta: string,
    faltantes: string[],
  ): void {
    if (Array.isArray(nodo)) {
      nodo.forEach((valor: unknown, i: number) => {
        this.recorrerYValidar(valor, ruta ? `${ruta}.${i}` : `${i}`, faltantes);
      });
    } else if (typeof nodo === 'object' && nodo !== null) {
      for (const [llave, valor] of Object.entries(
        nodo as Record<string, unknown>,
      )) {
        const nuevaRuta = ruta ? `${ruta}.${llave}` : llave;
        this.recorrerYValidar(valor, nuevaRuta, faltantes);
      }
    } else if (typeof nodo === 'string' && this.esCampoInvalido(nodo)) {
      faltantes.push(ruta);
    }
  }

  private esCampoInvalido(valor: string): boolean {
    const trimmed = valor.trim();
    if (/^\*+$/.test(trimmed)) return true;
    const invalidos = [
      '0000-00-00T00:00:00-05:00*',
      '0000-00-00',
      '0000-00-00*',
      '0000-00-00T00:00:00-05:00',
    ];
    return invalidos.includes(trimmed);
  }
}
