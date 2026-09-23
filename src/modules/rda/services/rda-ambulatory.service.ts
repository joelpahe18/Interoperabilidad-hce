import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { RdaBaseService } from './rda-base.service';
import { RdaTrackingService } from './rda-tracking.service';
import { RdaAmbulatoryInput } from '../dto/input/rda-input.dto';

@Injectable()
export class RdaAmbulatoryService extends RdaBaseService {
  constructor(private readonly tracking: RdaTrackingService) {
    super();
  }

  async generate(input: RdaAmbulatoryInput): Promise<any> {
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
    const encounterId = 'Encounter-1';

    const resources: any[] = [];

    const composition: any = {
      resourceType: 'Composition',
      id: compositionId,
      meta: {
        profile: [
          'https://fhir.minsalud.gov.co/rda/StructureDefinition/CompositionAmbulatoryRDA',
        ],
      },
      status: 'final',
      type: {
        coding: [
          {
            system: 'http://loinc.org',
            code: '51845-6',
            display: 'Outpatient Consult note',
          },
        ],
      },
      subject: { reference: `#${patientId}` },
      encounter: { reference: `#${encounterId}` },
      date: input.date,
      author: [{ reference: `#${organizationId}` }],
      title: 'RDA Consulta',
      confidentiality: 'N',
      attester: [
        {
          mode: 'legal',
          party: { reference: `#${organizationId}` },
        },
      ],
      custodian: { reference: `#${organizationId}` },
      relatesTo: [
        {
          code: 'appends',
          targetReference: {
            reference: `Composition/${compositionId}`,
          },
        },
      ],
      event: [
        {
          period: {
            start: input.encounter.startDate,
            end: input.encounter.endDate,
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

    const encounter = this.buildEncounter(
      input,
      patientId,
      practitionerId,
      organizationId,
    );
    resources.push({ resource: encounter });

    const payerEntries: { reference: string }[] = [];
    if (input.payers?.length) {
      input.payers.forEach((payer) => {
        const isEAPB = payer.organizationId !== 'private';
        if (isEAPB) {
          resources.push({
            resource: {
              resourceType: 'Organization',
              id: payer.organizationId,
              meta: {
                profile: [
                  'https://fhir.minsalud.gov.co/rda/StructureDefinition/HealthBenefitPlanAdminOrganizationRDA',
                ],
              },
              name: payer.name || 'EAPB',
            },
          });
          payerEntries.push({ reference: `#${payer.organizationId}` });
        } else {
          payerEntries.push({ reference: `#${patientId}` });
        }
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Entidad(es) responsable(s) por el plan de beneficios en salud (consulta)',
        '48768-6',
        'Payment sources Document',
        payerEntries,
      ),
    );

    const occupationEntries: { reference: string }[] = [];
    if (input.occupation) {
      const obsId = 'ObservationOccupation-0';
      resources.push({
        resource: {
          resourceType: 'Observation',
          id: obsId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/PatientOccupationAtEncounterRDA',
            ],
          },
          status: 'final',
          code: {
            coding: [
              {
                system: 'http://snomed.info/sct',
                code: '184104002',
                display: 'ocupación del paciente',
              },
            ],
            text: 'Ocupación del paciente en el momento de la atención',
          },
          subject: { reference: `#${patientId}` },
          valueCodeableConcept: {
            coding: [this.buildCodingsFromInput(input.occupation.code)],
          },
        },
      });
      occupationEntries.push({ reference: `#${obsId}` });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Otros datos demográficos',
        '74208-0',
        'Demographic information + History of occupation Document',
        occupationEntries,
      ),
    );

    const disabilityEntries: { reference: string }[] = [];
    if (input.disabilityLicense) {
      const obsId = 'ObservationLicense-0';
      const obs: any = {
        resourceType: 'Observation',
        id: obsId,
        meta: {
          profile: [
            'https://fhir.minsalud.gov.co/rda/StructureDefinition/AttendanceAllowanceRDA',
          ],
        },
        status: 'final',
        code: {
          coding: [
            {
              system: 'http://snomed.info/sct',
              code: '160983005',
              display: 'permiso de concurrencia',
            },
          ],
          text: 'Datos incapacidad (SIPE – Sistema de Incapacidades y Prestaciones Economicas)',
        },
        subject: { reference: `#${patientId}` },
        encounter: { reference: `#${encounterId}` },
        component: [],
      };

      if (input.disabilityLicense.scope) {
        obs.component.push({
          id: 'LicenseScope',
          code: {
            coding: [
              {
                system: 'http://snomed.info/sct',
                code: '255590007',
                display: 'alcance',
              },
            ],
            text: 'Incapacidad - Alcance de la incapacidad',
          },
          valueCodeableConcept: {
            coding: [this.buildCodingsFromInput(input.disabilityLicense.scope)],
          },
        });
      }

      if (input.disabilityLicense.maternityDays !== undefined) {
        obs.component.push({
          id: 'MaternityLicenceTime',
          code: {
            coding: [
              {
                system: 'http://snomed.info/sct',
                code: '410670007',
                display: 'tiempo',
              },
            ],
            text: 'Días de licencia de maternidad',
          },
          valueQuantity: {
            value: input.disabilityLicense.maternityDays,
            unit: 'días',
            system: 'http://unitsofmeasure.org',
            code: 'd',
          },
        });
      }

      resources.push({ resource: obs });
      disabilityEntries.push({ reference: `#${obsId}` });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Datos incapacidad (SIPE – Sistema de Incapacidades y Prestaciones Economicas)',
        '105583-9',
        'Worker Sick leave form',
        disabilityEntries,
      ),
    );

    const conditionEntries: { reference: string }[] = [];
    if (input.conditions?.length) {
      input.conditions.forEach((cond, idx) => {
        const condId = `Condition-${String(idx)}`;
        const conditionRes: any = {
          resourceType: 'Condition',
          id: condId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/ConditionRDA',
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
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/condition-category',
                  code: cond.category || 'encounter-diagnosis',
                  display:
                    cond.category === 'problem-list-item'
                      ? 'Problem List Item'
                      : 'Encounter Diagnosis',
                },
              ],
            },
          ],
          code: {
            coding: [this.buildCodingsFromInput(cond.code)],
          },
          subject: { reference: `#${patientId}` },
        };
        if (cond.text || cond.code?.display) {
          conditionRes.code.text = cond.text || cond.code.display;
        }
        resources.push({ resource: conditionRes });
        conditionEntries.push({ reference: `#${condId}` });

        if (idx === 0 && composition.section.length > 0 && cond.diagnosisType) {
          const encounterIdx = resources.findIndex(
            (r) => r.resource?.resourceType === 'Encounter',
          );
          if (encounterIdx >= 0 && cond.diagnosisType) {
            const enc = resources[encounterIdx].resource;
            if (!enc.diagnosis) enc.diagnosis = [];
            enc.diagnosis.push({
              id: idx === 0 ? 'MainDiagnosis' : `Diagnosis-${String(idx)}`,
              extension: cond.diagnosisType
                ? [
                    {
                      url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionDiagnosisType',
                      valueCoding: this.buildCodingsFromInput(
                        cond.diagnosisType,
                      ),
                    },
                  ]
                : [],
              condition: { reference: `#${condId}` },
              use: cond.diagnosisRole
                ? {
                    coding: [this.buildCodingsFromInput(cond.diagnosisRole)],
                  }
                : {
                    coding: [
                      {
                        system:
                          'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianDiagnosisRole',
                        code: '8319008',
                        display: 'diagnóstico primario',
                      },
                    ],
                  },
              rank: cond.rank ?? 1,
            });
          }
        }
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
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/AllergyIntoleranceRDA',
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
        if (allergy.text) res.code.text = allergy.text;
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

    const riskFactorEntries: { reference: string }[] = [];
    if (input.riskFactors?.length) {
      input.riskFactors.forEach((rf, i) => {
        const rfId = `RiskAssessment-${i}`;
        const res: any = {
          resourceType: 'RiskAssessment',
          id: rfId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/RiskFactorRDA',
            ],
          },
          status: 'registered',
          code: {
            coding: [this.buildCodingsFromInput(rf.code)],
          },
          subject: { reference: `#${patientId}` },
          encounter: { reference: `#${encounterId}` },
        };
        if (rf.text) res.code.text = rf.text;
        resources.push({ resource: res });
        riskFactorEntries.push({ reference: `#${rfId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Factores de riesgo',
        '75492-9',
        'Risk assessment and screening note',
        riskFactorEntries,
      ),
    );

    const medRequestEntries: { reference: string }[] = [];
    if (input.medications?.length) {
      input.medications.forEach((med, i) => {
        const medId = `MedicationRequest-${i}`;
        const req: any = {
          resourceType: 'MedicationRequest',
          id: medId,
          meta: {
            profile: [
              'https://fhir.minsalud.gov.co/rda/StructureDefinition/MedicationRequestRDA',
            ],
          },
          status: med.status || 'active',
          intent: med.intent || 'order',
          category: med.category?.length
            ? med.category.map((c) => ({
                coding: [this.buildCodingsFromInput(c)],
              }))
            : [
                {
                  coding: [
                    {
                      system:
                        'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianHealthTechnologyCategory',
                      code: '02',
                      display: 'Medicamento con registro sanitario',
                    },
                  ],
                },
              ],
          reportedBoolean: true,
          medicationCodeableConcept: {
            coding: [this.buildCodingsFromInput(med.code)],
          },
          subject: { reference: `#${patientId}` },
          encounter: { reference: `#${encounterId}` },
          authoredOn: input.date,
          requester: { reference: `#${practitionerId}` },
          reasonCode: [
            {
              coding: [
                {
                  system:
                    'https://fhir.minsalud.gov.co/rda/CodeSystem/RIPSFinalidadConsultaVersion2',
                  code: '15',
                  display: 'DIAGNOSTICO',
                },
              ],
            },
          ],
          dosageInstruction: [],
        };

        if (med.route || med.doseQuantityValue || med.frequencyDuration) {
          const di: any = {
            text: '',
            timing: {},
            route: med.route
              ? {
                  coding: [this.buildCodingsFromInput(med.route)],
                }
              : undefined,
            doseAndRate: [],
          };

          if (med.frequencyDuration) {
            di.timing.repeat = {
              duration: med.frequencyDuration,
              durationUnit: med.frequencyDurationUnit || 'd',
            };
            di.timing.code = {
              coding: [
                {
                  system:
                    'https://fhir.minsalud.gov.co/rda/CodeSystem/MedicationTime',
                  code: '3',
                  display: 'Día',
                },
              ],
            };
          }

          if (med.doseQuantityValue) {
            const dose: any = {
              doseQuantity: {
                value: med.doseQuantityValue,
                unit: med.doseQuantityUnit || 'mg',
                system: 'https://fhir.minsalud.gov.co/rda/CodeSystem/UMM',
                code: med.doseQuantityCode || '168',
              },
            };
            di.doseAndRate.push(dose);
          }

          req.dosageInstruction.push(di);
        }

        resources.push({ resource: req });
        medRequestEntries.push({ reference: `#${medId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Historial de medicamentos',
        '10160-0',
        'History of Medication use Narrative',
        medRequestEntries,
      ),
    );

    const serviceRequestEntries: { reference: string }[] = [];
    if (input.serviceRequests?.length) {
      input.serviceRequests.forEach((sr, i) => {
        const srId = `ServiceRequest-${i}`;
        const categoryCode = sr.category.code;
        const profileUri =
          categoryCode === '06'
            ? 'https://fhir.minsalud.gov.co/rda/StructureDefinition/OtherTechnologyServiceRequestRDA'
            : 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ServiceRequestRDA';

        resources.push({
          resource: {
            resourceType: 'ServiceRequest',
            id: srId,
            meta: { profile: [profileUri] },
            status: 'active',
            intent: 'order',
            category: [{ coding: [this.buildCodingsFromInput(sr.category)] }],
            code: { coding: [this.buildCodingsFromInput(sr.code)] },
            subject: { reference: `#${patientId}` },
            encounter: { reference: `#${encounterId}` },
            authoredOn: sr.authoredOn || input.date,
            requester: { reference: `#${practitionerId}` },
            reasonCode: [
              {
                coding: [
                  {
                    system:
                      'https://fhir.minsalud.gov.co/rda/CodeSystem/RIPSFinalidadConsultaVersion2',
                    code: '15',
                    display: 'DIAGNOSTICO',
                  },
                ],
              },
            ],
          },
        });
        serviceRequestEntries.push({ reference: `#${srId}` });
      });
    }
    composition.section.push(
      this.buildSectionEntry(
        'Órdenes, prescripciones o solicitudes de servicio',
        '61146-1',
        'Orders for services Document',
        serviceRequestEntries,
      ),
    );

    const documentEntries: { reference: string }[] = [];
    if (input.documentReferences?.length) {
      input.documentReferences.forEach((doc, i) => {
        const docId = `DocumentReference-${i}`;
        resources.push({
          resource: {
            resourceType: 'DocumentReference',
            id: docId,
            meta: {
              profile: [
                'https://fhir.minsalud.gov.co/rda/StructureDefinition/DocumentReferenceEPIRDA',
              ],
            },
            text: {
              status: 'generated',
              div: '<div xmlns="http://www.w3.org/1999/xhtml"><p>Document Reference</p></div>',
            },
            status: 'current',
            type: doc.type
              ? { coding: [this.buildCodingsFromInput(doc.type)] }
              : {
                  coding: [
                    {
                      system: 'http://loinc.org',
                      code: '18842-5',
                      display: 'Discharge summary',
                    },
                    {
                      system:
                        'https://fhir.minsalud.gov.co/rda/CodeSystem/ColombianDocumentTypes',
                      code: 'EPI',
                      display: 'Epicrisis',
                    },
                  ],
                },
            category: [
              {
                coding: [
                  {
                    system: 'http://loinc.org',
                    code: '55108-5',
                    display: 'Clinical presentation Document',
                  },
                ],
              },
            ],
            subject: { reference: `#${patientId}` },
            date: input.date,
            author: [{ reference: `#${organizationId}` }],
            custodian: { reference: `Organization/${organizationId}` },
            description:
              'Documento de soporte del encuentro de atención en salud - RDA',
            securityLabel: [
              {
                coding: [
                  {
                    system:
                      'http://terminology.hl7.org/CodeSystem/v3-Confidentiality',
                    code: 'R',
                    display: 'restricted',
                  },
                ],
              },
            ],
            content: [
              {
                attachment: {
                  contentType: doc.format,
                  data: doc.data,
                },
                format: {
                  system: 'urn:ietf:bcp:13',
                  code: doc.format,
                  display:
                    doc.format === 'application/pdf' ? 'PDF' : 'Documento',
                },
              },
            ],
            context: {
              encounter: [{ reference: `#${encounterId}` }],
            },
          },
        });
        documentEntries.push({ reference: `#${docId}` });
      });
    }
    if (documentEntries.length > 0) {
      composition.section.push(
        this.buildSectionEntry(
          'Documentos de soporte',
          '55107-7',
          'Addendum Document',
          documentEntries,
        ),
      );
    }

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
        Tipo_RDA: 'ambulatory',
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

  private buildEncounter(
    input: RdaAmbulatoryInput,
    patientId: string,
    practitionerId: string,
    organizationId: string,
  ): any {
    const encounter: any = {
      resourceType: 'Encounter',
      id: 'Encounter-1',
      meta: {
        profile: [
          'https://fhir.minsalud.gov.co/rda/StructureDefinition/EncounterAmbulatoryRDA',
        ],
      },
      identifier: [
        {
          id: 'EncounterIdentifier',
          use: 'usual',
          system: 'https://fhir.minsalud.gov.co/rda/NamingSystem/Encounters',
          value: `ENC-${Date.now()}`,
        },
      ],
      status: 'finished',
      class: {
        system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
        code: 'AMB',
        display: 'ambulatory',
      },
      type: input.encounter.type.map((t) => ({
        coding: [this.buildCodingsFromInput(t)],
      })),
      serviceType: {
        coding: [this.buildCodingsFromInput(input.encounter.serviceType)],
      },
      subject: { reference: `#${patientId}` },
      participant: [
        {
          id: 'AttenderPhysician',
          type: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/v3-ParticipationType',
                  code: 'ATND',
                  display: 'attender',
                },
              ],
            },
          ],
          individual: { reference: `#${practitionerId}` },
        },
      ],
      period: {
        start: input.encounter.startDate,
        end: input.encounter.endDate,
      },
      serviceProvider: { reference: `#${organizationId}` },
    };

    if (input.encounter.reasonCode) {
      encounter.reasonCode = [
        {
          coding: [this.buildCodingsFromInput(input.encounter.reasonCode)],
        },
      ];
    }

    if (input.encounter.dischargeDisposition) {
      encounter.extension = [
        {
          url: 'https://fhir.minsalud.gov.co/rda/StructureDefinition/ExtensionDischargeDisposition',
          extension: [
            {
              url: 'DispositionCode',
              valueCoding: this.buildCodingsFromInput(
                input.encounter.dischargeDisposition,
              ),
            },
          ],
        },
      ];
    }

    return encounter;
  }
}
