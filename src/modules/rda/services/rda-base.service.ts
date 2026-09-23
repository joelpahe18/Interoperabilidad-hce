import {
  InputPatient,
  InputPractitioner,
  InputOrganization,
  InputHumanName,
  InputCoding,
  InputAddress,
} from '../dto/input/rda-input.dto';

export abstract class RdaBaseService {
  protected buildPatientResource(input: InputPatient, patientId: string): any {
    const resource: any = {
      resourceType: 'Patient',
      id: patientId,
      meta: {
        profile: [
          'https://fhir.minsalud.gov.co/rda/StructureDefinition/PatientRDA',
        ],
      },
      extension: [],
      identifier: [
        {
          type: {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/v2-0203',
                code: 'PN',
                display: 'Person number',
              },
              {
                system:
                  'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianPersonIdentifier',
                code: input.identifier.type || 'CC',
                display: this.getIdTypeDisplay(input.identifier.type),
              },
            ],
          },
          id: 'NationalPersonIdentifier-0',
          use: 'official',
          system: 'https://fhir.minsalud.gov.co/rda/NamingSystem/RNEC',
          value: input.identifier.value,
        },
      ],
      name: [this.buildHumanName(input.name, 'official')],
      active: true,
      gender: input.gender,
      birthDate: input.birthDate,
      deceasedBoolean: false,
    };

    if (input.address) {
      resource.address = [this.buildAddress(input.address)];
    }

    if (input.nationalityCode) {
      resource.extension.push({
        url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionPatientNationality',
        valueCoding: {
          system: 'https://fhir.minsalud.gov.co/rda/CodeSystem/ISO31661',
          code: input.nationalityCode,
          display: input.nationalityCode === '170' ? 'Colombia' : undefined,
        },
      });
    }

    const ethnicityCode = input.ethnicityCode || '6';
    const ethnicityDisplay =
      input.ethnicityDisplay ||
      (ethnicityCode === '6'
        ? 'Otras etnias'
        : ethnicityCode === '99'
          ? 'Ninguna de las anteriores'
          : undefined);

    resource.extension.push({
      url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionPatientEthnicity',
      valueCoding: {
        system:
          'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianEthnicGroup',
        code: String(ethnicityCode),
        display: ethnicityDisplay,
      },
    });

    const disabilityCode = input.disabilityCode || '08';
    const disabilityDisplay =
      input.disabilityDisplay ||
      (disabilityCode === '08' ? 'Sin discapacidad' : undefined);

    resource.extension.push({
      url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionPatientDisability',
      valueCoding: {
        system:
          'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianDisabilityClassification',
        code: String(disabilityCode),
        display: disabilityDisplay,
      },
    });

    if (input.genderIdentityCode) {
      resource.extension.push({
        url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionPatientGenderIdentity',
        valueCoding: {
          system:
            'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianGenderIdentity',
          code: input.genderIdentityCode,
        },
      });
    }

    if (input.gender) {
      resource._gender = {
        extension: [
          {
            url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionBiologicalGender',
            valueCoding: {
              system:
                'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianGenderGroup',
              code:
                input.gender === 'male'
                  ? '01'
                  : input.gender === 'female'
                    ? '02'
                    : '03',
              display:
                input.gender === 'male'
                  ? 'Hombre'
                  : input.gender === 'female'
                    ? 'Mujer'
                    : 'Otro',
            },
          },
        ],
      };
    }

    return resource;
  }

  protected buildPractitionerResource(
    input: InputPractitioner,
    practitionerId: string,
  ): any {
    return {
      resourceType: 'Practitioner',
      id: practitionerId,
      meta: {
        profile: [
          'https://fhir.minsalud.gov.co/rda/StructureDefinition/PractitionerRDA',
        ],
      },
      identifier: [
        {
          id: 'NationalPersonIdentifier-0',
          use: 'official',
          type: {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/v2-0203',
                code: 'PN',
                display: 'Person number',
              },
              {
                system:
                  'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianPersonIdentifier',
                code: input.identifier.type || 'CC',
                display: this.getIdTypeDisplay(input.identifier.type),
              },
            ],
          },
          value: input.identifier.value,
        },
      ],
      name: [this.buildHumanName(input.name, 'official')],
    };
  }

  protected buildOrganizationResource(input: InputOrganization): any {
    const repsCode = (
      input.reps ||
      (input.id && input.id.length >= 10 ? input.id : null) ||
      (input.reference ? input.reference.replace('#', '') : null) ||
      '5400103422'
    ).replace('#', '');
    const resource: any = {
      resourceType: 'Organization',
      id: repsCode,
      meta: {
        profile: [
          'https://fhir.minsalud.gov.co/rda/StructureDefinition/CareDeliveryOrganizationRDA',
        ],
      },
      identifier: [
        {
          id: 'TaxIdentifier-0',
          use: 'official',
          type: {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/v2-0203',
                code: 'TAX',
                display: 'Tax ID number',
              },
              {
                system:
                  'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianOrganizationIdentifiers',
                code: 'NIT',
                display: 'Número de Identificación Tributaria',
              },
            ],
          },
          value: input.nit || 'Desconocido',
        },
        {
          id: 'HealthcareProviderIdentifier-0',
          use: 'official',
          type: {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/v2-0203',
                code: 'PRN',
                display: 'Provider number',
              },
              {
                system:
                  'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianOrganizationIdentifiers',
                code: 'CodigoPrestador',
                display:
                  'Código de habilitación de prestador de servicios de salud',
              },
            ],
          },
          system: 'https://fhir.minsalud.gov.co/rda/NamingSystem/REPS',
          value: repsCode,
        },
      ],
    };

    if (input.name) {
      resource.name = input.name;
    }

    return resource;
  }

  protected buildHumanName(name: InputHumanName, use: string): any {
    const given = [name.given];
    if (name.secondGiven) {
      given.push(name.secondGiven);
    }

    const hn: any = {
      use,
      family: `${name.firstFamily}${name.secondFamily ? ` ${name.secondFamily}` : ''}`,
      given,
      _family: {
        extension: [
          {
            url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionFathersFamilyName',
            valueString: name.firstFamily,
          },
          {
            url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionMothersFamilyName',
            valueString: name.secondFamily || '',
          },
        ],
      },
    };

    return hn;
  }

  protected buildAddress(address: InputAddress): any {
    const addr: any = {
      id: 'HomeAddress-0',
      use: 'home',
      type: 'physical',
      city: address.city || address.divipolaCode,
      _city: {
        extension: [
          {
            url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionDivipolaMunicipality',
            valueCoding: {
              code: address.divipolaCode,
              system: 'https://fhir.minsalud.gov.co/rda/CodeSystem/DIVIPOLA',
            },
          },
        ],
      },
      country: address.country,
      _country: {
        extension: [
          {
            url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionCountryCode',
            valueCoding: {
              system: 'https://fhir.minsalud.gov.co/rda/CodeSystem/ISO31661',
              code: '170',
            },
          },
        ],
      },
    };

    if (address.residenceZone) {
      addr.extension = [
        {
          url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionResidenceZone',
          valueCoding: {
            system:
              'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianResidenceZone',
            code: address.residenceZone,
            display:
              address.residenceZone === '01'
                ? 'Urbana'
                : address.residenceZone === '02'
                  ? 'Rural'
                  : undefined,
          },
        },
      ];
    }

    return addr;
  }

  protected buildSectionEntry(
    title: string,
    loincCode: string,
    loincDisplay: string,
    entryRefs: { reference: string }[],
    emptyText: string = 'No existen elementos conocidos para esta lista y/o el paciente no declara información',
  ): any {
    const section: any = {
      title,
      code: {
        coding: [
          {
            system: 'http://loinc.org',
            code: loincCode,
            display: loincDisplay,
          },
        ],
      },
    };

    if (entryRefs.length > 0) {
      section.entry = entryRefs;
    } else {
      section.text = {
        status: 'empty',
        div: `<div xmlns="http://www.w3.org/1999/xhtml">${emptyText}</div>`,
      };
      section.emptyReason = {
        coding: [
          {
            code: 'nilknown',
            system: 'http://terminology.hl7.org/CodeSystem/list-empty-reason',
            display: 'Nil Known',
          },
        ],
      };
    }

    return section;
  }

  protected buildCoding(system: string, code: string, display?: string): any {
    const c: any = { system, code };
    if (display) c.display = display;
    return c;
  }

  protected buildCodeableConcept(codingArr: any[], text?: string): any {
    const cc: any = { coding: codingArr };
    if (text) cc.text = text;
    return cc;
  }

  protected buildReference(reference: string): any {
    return { reference };
  }

  protected buildCodingsFromInput(code: InputCoding): any {
    return { system: code.system, code: code.code, display: code.display };
  }

  private getIdTypeDisplay(type?: string): string | undefined {
    const map: Record<string, string> = {
      CC: 'Cédula ciudadanía',
      CE: 'Cédula extranjería',
      TI: 'Tarjeta identidad',
      PA: 'Pasaporte',
      RC: 'Registro civil',
      NIT: 'NIT',
    };
    return type ? map[type] || type : undefined;
  }
}
