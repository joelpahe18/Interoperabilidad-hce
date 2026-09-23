import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { RdaBaseService } from './rda-base.service';
import { RdaTrackingService } from './rda-tracking.service';
import { RdaPatientInput } from '../dto/input/rda-input.dto';

@Injectable()
export class RdaPatientService extends RdaBaseService {
  constructor(private readonly tracking: RdaTrackingService) {
    super();
  }

  async generate(input: RdaPatientInput): Promise<any> {
    const compositionId = uuidv4();
    const patientId = `${input.patient.identifier.type || 'CC'}-${input.patient.identifier.value}`;
    const practitionerId = `${input.author.identifier.type || 'CC'}-${input.author.identifier.value}`;
    const orgInput = input.custodian || input.organization || {};
    const repsFromInput =
      orgInput.reps ||
      (orgInput.id && orgInput.id.length >= 10 ? orgInput.id : null) ||
      (orgInput.reference ? orgInput.reference.replace('#', '') : null) ||
      '5400103422';
    const organizationId = repsFromInput.replace('#', '');

    const resources: any[] = [];

    const composition: any = {
      resourceType: 'Composition',
      id: compositionId,
      meta: {
        profile: [
          'https://fhir.minsalud.gov.co/rda/StructureDefinition/CompositionPatientStatementRDA',
        ],
      },
      identifier: {
        use: 'official',
        system: 'https://fhir.minsalud.gov.co/rda/NamingSystem/identifier-RDA',
        value: compositionId,
      },
      status: 'final',
      type: {
        coding: [
          {
            system: 'http://loinc.org',
            code: '102089-0',
            display: 'FHIR resource patient medical record',
          },
        ],
      },
      subject: { reference: `#${patientId}` },
      date: input.date,
      author: [{ reference: `#${practitionerId}` }],
      title:
        'Resumen Digital de Atención en Salud - RDA de antecedentes manifestados por el paciente',
      confidentiality: 'N',
      attester: [
        {
          mode: 'legal',
          party: { reference: `#${organizationId}` },
        },
      ],
      custodian: { reference: `#${organizationId}` },
      event: [
        {
          code: [
            {
              coding: [
                {
                  system:
                    'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianTechModality',
                  code: input.event.modality.code,
                  display:
                    input.event.modality.code === '01'
                      ? 'Intramural'
                      : input.event.modality.display,
                },
              ],
            },
            {
              coding: [
                {
                  system:
                    'https://fhir.minsalud.gov.co/rda/CodeSystem/GrupoServicios',
                  code: input.event.serviceGroup.code,
                  display:
                    input.event.serviceGroup.code === '01'
                      ? 'Consulta externa'
                      : input.event.serviceGroup.display,
                },
              ],
            },
          ],
          period: {
            start: input.event.startDate,
            end: input.event.endDate,
          },
        },
      ],
      section: [],
    };

    resources.push({ resource: composition });

    resources.push({
      resource: this.buildPatientResource(input.patient, patientId),
    });
    resources.push({
      resource: this.buildPractitionerResource(input.author, practitionerId),
    });
    resources.push({
      resource: this.buildOrganizationResource(orgInput),
    });

    const conditionEntries: { reference: string }[] = [];
    if (input.conditions?.length) {
      input.conditions.forEach((cond, i) => {
        const condId = `Condition-${i}`;
        resources.push({
          resource: {
            resourceType: 'Condition',
            id: condId,
            meta: {
              profile: [
                'https://fhir.minsalud.gov.co/rda/StructureDefinition/ConditionStatementRDA',
              ],
            },
            clinicalStatus: {
              coding: [
                {
                  code: cond.clinicalStatus || 'active',
                  system:
                    'http://terminology.hl7.org/CodeSystem/condition-clinical',
                  display:
                    cond.clinicalStatus === 'inactive' ? 'Inactive' : 'Active',
                },
              ],
            },
            verificationStatus: {
              coding: [
                {
                  code: cond.verificationStatus || 'confirmed',
                  system:
                    'http://terminology.hl7.org/CodeSystem/condition-ver-status',
                  display:
                    cond.verificationStatus === 'unconfirmed'
                      ? 'Unconfirmed'
                      : 'Confirmed',
                },
              ],
            },
            code: {
              coding: [this.buildCodingsFromInput(cond.code)],
              ...(cond.text || cond.code?.display
                ? { text: cond.text || cond.code.display }
                : {}),
            },
            subject: { reference: `#${patientId}` },
          },
        });
        conditionEntries.push({ reference: `#${condId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Historial de diagnósticos de problemas de salud',
        '11450-4',
        'Problem list - Reported',
        conditionEntries,
      ),
    );

    const allergyEntries: { reference: string }[] = [];
    if (input.allergies?.length) {
      input.allergies.forEach((allergy, i) => {
        const allergyId = `AllergyIntolerance-${i}`;
        const res: any = {
          resourceType: 'AllergyIntolerance',
          id: allergyId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/AllergyIntoleranceStatementRDA',
            ],
          },
          clinicalStatus: {
            coding: [
              {
                code: allergy.clinicalStatus || 'active',
                display:
                  allergy.clinicalStatus === 'inactive' ? 'Inactive' : 'Active',
              },
            ],
          },
          code: {
            coding: [this.buildCodingsFromInput(allergy.code)],
          },
          patient: { reference: `#${patientId}` },
        };
        if (allergy.text) {
          res.code.text = allergy.text;
        }
        resources.push({ resource: res });
        allergyEntries.push({ reference: `#${allergyId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Historial de alergias, intolerancias y reacciones adversas',
        '48765-2',
        'Allergies and adverse reactions Document',
        allergyEntries,
      ),
    );

    const medicationEntries: { reference: string }[] = [];
    if (input.medications?.length) {
      input.medications.forEach((med, i) => {
        const medId = `medication-${i}`;
        const res: any = {
          resourceType: 'MedicationStatement',
          id: medId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/MedicationStatementRDA',
            ],
          },
          status: med.status || 'active',
          medicationCodeableConcept: {
            coding: [this.buildCodingsFromInput(med.code)],
          },
          subject: { reference: `#${patientId}` },
        };
        resources.push({ resource: res });
        medicationEntries.push({ reference: `#${medId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Historial de medicamentos',
        '10160-0',
        'History of Medication use Narrative',
        medicationEntries,
      ),
    );

    const familyHistoryEntries: { reference: string }[] = [];
    if (input.familyHistory?.length) {
      input.familyHistory.forEach((fh, i) => {
        const fhId = `familyHistory-${i}`;
        const res: any = {
          resourceType: 'FamilyMemberHistory',
          id: fhId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/FamilyMemberHistoryRDA',
            ],
          },
          status: 'completed',
          patient: { reference: `#${patientId}` },
          relationship: {
            coding: [this.buildCodingsFromInput(fh.relationship)],
          },
          condition: fh.conditions.map((c) => ({
            code: { coding: [this.buildCodingsFromInput(c)] },
          })),
        };
        resources.push({ resource: res });
        familyHistoryEntries.push({ reference: `#${fhId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Historial de antecedentes familiares',
        '10157-6',
        'History of family member diseases Narrative',
        familyHistoryEntries,
      ),
    );

    const bundle = {
      resourceType: 'Bundle',
      language: 'es-CO',
      type: 'document',
      entry: resources,
    };

    let trackingRecord: any = null;
    if (input.tracking?.Id_Evento && input.tracking?.Id_Paciente) {
      trackingRecord = await this.tracking.crear({
        Id_Evento: input.tracking.Id_Evento,
        Id_Paciente: input.tracking.Id_Paciente,
        Id_Empresa: input.tracking.Id_Empresa,
        Tipo_RDA: 'patient-statement',
        Payload_Enviado: input as any,
        Bundle_Generado: bundle,
        Bundle_UUID: compositionId,
        Ambiente: input.tracking.Ambiente || 'dev',
      });
    }

    return {
      ...bundle,
      _trackingId: trackingRecord?.Id_Tracking,
    };
  }
}
