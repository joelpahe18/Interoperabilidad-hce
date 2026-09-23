import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ValidateNested,
  IsOptional,
  IsString,
  IsArray,
  IsDateString,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export class InputIdentifier {
  @ApiPropertyOptional({ example: 'CC' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiProperty({ example: '1103220136' })
  @IsString()
  value: string;
}

export class InputHumanName {
  @ApiProperty({ example: 'JUAN' })
  @IsString()
  given: string;

  @ApiPropertyOptional({ example: 'CAMILO' })
  @IsOptional()
  @IsString()
  secondGiven?: string;

  @ApiProperty({ example: 'PEREZ' })
  @IsString()
  firstFamily: string;

  @ApiPropertyOptional({ example: 'GOMEZ' })
  @IsOptional()
  @IsString()
  secondFamily?: string;
}

export class InputAddress {
  @ApiProperty({ example: '11001' })
  @IsString()
  divipolaCode: string;

  @ApiProperty({ example: 'Bogotá D.C.' })
  @IsString()
  city: string;

  @ApiProperty({ example: 'Colombia' })
  @IsString()
  country: string;

  @ApiPropertyOptional({ example: '01' })
  @IsOptional()
  @IsString()
  residenceZone?: string;
}

export class InputPatient {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputIdentifier)
  identifier: InputIdentifier;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputHumanName)
  name: InputHumanName;

  @ApiProperty({ example: '1996-06-28' })
  @IsDateString()
  birthDate: string;

  @ApiProperty({ example: 'male' })
  @IsIn(['male', 'female', 'other', 'unknown'])
  gender: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputAddress)
  address?: InputAddress;

  @ApiPropertyOptional({ example: '170' })
  @IsOptional()
  @IsString()
  nationalityCode?: string;

  @ApiPropertyOptional({ example: '01' })
  @IsOptional()
  @IsString()
  ethnicityCode?: string;

  @ApiPropertyOptional({ example: 'Ninguna de las anteriores' })
  @IsOptional()
  @IsString()
  ethnicityDisplay?: string;

  @ApiPropertyOptional({ example: '08' })
  @IsOptional()
  @IsString()
  disabilityCode?: string;

  @ApiPropertyOptional({ example: 'Sin discapacidad' })
  @IsOptional()
  @IsString()
  disabilityDisplay?: string;

  @ApiPropertyOptional({ example: '01' })
  @IsOptional()
  @IsString()
  genderIdentityCode?: string;
}

export class InputPractitioner {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputIdentifier)
  identifier: InputIdentifier;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputHumanName)
  name: InputHumanName;
}

export class InputOrganization {
  @ApiPropertyOptional({ example: '0500102126' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ example: '0500102126' })
  @IsOptional()
  @IsString()
  reps?: string;

  @ApiPropertyOptional({ example: '#0500102126' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional({ example: 'Desconocido' })
  @IsOptional()
  @IsString()
  nit?: string;

  @ApiPropertyOptional({ example: 'IPS Prestadora de Salud' })
  @IsOptional()
  @IsString()
  name?: string;
}

export class InputCoding {
  @ApiProperty()
  @IsString()
  system: string;

  @ApiProperty()
  @IsString()
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  display?: string;
}

export class InputCondition {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  code: InputCoding;

  @ApiPropertyOptional({ example: 'HIPERTENSION ARTERIAL' })
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional({ example: 'active' })
  @IsOptional()
  @IsString()
  clinicalStatus?: string;

  @ApiPropertyOptional({ example: 'confirmed' })
  @IsOptional()
  @IsString()
  verificationStatus?: string;

  @ApiPropertyOptional({ example: 'encounter-diagnosis' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  diagnosisType?: InputCoding;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  rank?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  diagnosisRole?: InputCoding;
}

export class InputAllergy {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  code: InputCoding;

  @ApiPropertyOptional({ example: 'Alergia a penicilina' })
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional({ example: 'active' })
  @IsOptional()
  @IsString()
  clinicalStatus?: string;
}

export class InputMedication {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  code: InputCoding;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => InputCoding)
  category?: InputCoding[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  intent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  route?: InputCoding;

  @ApiPropertyOptional()
  @IsOptional()
  doseQuantityValue?: number;

  @ApiPropertyOptional({ example: 'mg' })
  @IsOptional()
  @IsString()
  doseQuantityUnit?: string;

  @ApiPropertyOptional({ example: '168' })
  @IsOptional()
  @IsString()
  doseQuantityCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  frequencyDuration?: number;

  @ApiPropertyOptional({ example: 'd' })
  @IsOptional()
  @IsString()
  frequencyDurationUnit?: string;
}

export class InputFamilyHistory {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  relationship: InputCoding;

  @ApiProperty()
  @ValidateNested({ each: true })
  @Type(() => InputCoding)
  conditions: InputCoding[];
}

export class InputRiskFactor {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  code: InputCoding;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  text?: string;
}

export class InputOccupation {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  code: InputCoding;
}

export class InputDisabilityLicense {
  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  scope?: InputCoding;

  @ApiPropertyOptional()
  @IsOptional()
  maternityDays?: number;
}

export class InputServiceRequest {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  category: InputCoding;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  code: InputCoding;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  authoredOn?: string;
}

export class InputDocumentReference {
  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  format: string;

  @ApiProperty()
  @IsString()
  data: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  type?: InputCoding;
}

export class InputPayer {
  @ApiProperty()
  @IsString()
  organizationId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;
}

export class InputEncounter {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  serviceType: InputCoding;

  @ApiProperty()
  @ValidateNested({ each: true })
  @Type(() => InputCoding)
  type: InputCoding[];

  @ApiProperty()
  @IsDateString()
  startDate: string;

  @ApiProperty()
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  reasonCode?: InputCoding;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputCoding)
  dischargeDisposition?: InputCoding;
}

export class InputEventInfo {
  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  modality: InputCoding;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputCoding)
  serviceGroup: InputCoding;

  @ApiProperty()
  @IsDateString()
  startDate: string;

  @ApiProperty()
  @IsDateString()
  endDate: string;
}

export class RdaTrackingMetadata {
  @ApiProperty({ example: 486635 })
  @IsOptional()
  Id_Evento?: number;

  @ApiProperty({ example: 953307 })
  @IsOptional()
  Id_Paciente?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  Id_Empresa?: number;

  @ApiPropertyOptional({ example: 'dev' })
  @IsOptional()
  @IsString()
  Ambiente?: string;
}

export class RdaPatientInput {
  @ApiProperty({ example: 'patient-statement' })
  @IsIn(['patient-statement'])
  documentType: string;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputPatient)
  patient: InputPatient;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputPractitioner)
  author: InputPractitioner;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputOrganization)
  organization?: InputOrganization;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputOrganization)
  custodian?: InputOrganization;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputEventInfo)
  event: InputEventInfo;

  @ApiPropertyOptional({ type: [InputCondition] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputCondition)
  conditions?: InputCondition[];

  @ApiPropertyOptional({ type: [InputAllergy] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputAllergy)
  allergies?: InputAllergy[];

  @ApiPropertyOptional({ type: [InputMedication] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputMedication)
  medications?: InputMedication[];

  @ApiPropertyOptional({ type: [InputFamilyHistory] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputFamilyHistory)
  familyHistory?: InputFamilyHistory[];

  @ApiPropertyOptional({ type: RdaTrackingMetadata })
  @IsOptional()
  @ValidateNested()
  @Type(() => RdaTrackingMetadata)
  tracking?: RdaTrackingMetadata;
}

export class RdaAmbulatoryInput {
  @ApiProperty({ example: 'ambulatory' })
  @IsIn(['ambulatory'])
  documentType: string;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputPatient)
  patient: InputPatient;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputPractitioner)
  author: InputPractitioner;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputOrganization)
  organization?: InputOrganization;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputOrganization)
  custodian?: InputOrganization;

  @ApiProperty()
  @ValidateNested()
  @Type(() => InputEncounter)
  encounter: InputEncounter;

  @ApiPropertyOptional({ type: [InputPayer] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputPayer)
  payers?: InputPayer[];

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputOccupation)
  occupation?: InputOccupation;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InputDisabilityLicense)
  disabilityLicense?: InputDisabilityLicense;

  @ApiPropertyOptional({ type: [InputCondition] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputCondition)
  conditions?: InputCondition[];

  @ApiPropertyOptional({ type: [InputAllergy] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputAllergy)
  allergies?: InputAllergy[];

  @ApiPropertyOptional({ type: [InputRiskFactor] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputRiskFactor)
  riskFactors?: InputRiskFactor[];

  @ApiPropertyOptional({ type: [InputMedication] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputMedication)
  medications?: InputMedication[];

  @ApiPropertyOptional({ type: [InputServiceRequest] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputServiceRequest)
  serviceRequests?: InputServiceRequest[];

  @ApiPropertyOptional({ type: [InputDocumentReference] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InputDocumentReference)
  documentReferences?: InputDocumentReference[];

  @ApiPropertyOptional({ type: RdaTrackingMetadata })
  @IsOptional()
  @ValidateNested()
  @Type(() => RdaTrackingMetadata)
  tracking?: RdaTrackingMetadata;
}
