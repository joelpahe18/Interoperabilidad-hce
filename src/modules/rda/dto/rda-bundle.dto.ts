import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { CompositionResource } from './composition.dto';
import { PatientResource } from './patient.dto';
import { OrganizationResource } from './organization.dto';
import { PractitionerResource } from './practitioner.dto';
import { ConditionResource } from './condition.dto';
import { AllergyIntoleranceResource } from './allergy.dto';
import { FamilyMemberHistoryResource } from './family-history.dto';
import { MedicationStatementResource } from './medication.dto';

export class BundleEntry {
  @ApiPropertyOptional({
    type: 'object',
    properties: {
      resourceType: { type: 'string' },
    },
    description: 'Resource can be any RDA resource type',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => Object)
  resource?:
    | CompositionResource
    | PatientResource
    | OrganizationResource
    | PractitionerResource
    | ConditionResource
    | AllergyIntoleranceResource
    | FamilyMemberHistoryResource
    | MedicationStatementResource;
}

export class RdaBundle {
  @ApiProperty({ example: 'Bundle' })
  @IsString()
  resourceType: string = 'Bundle';

  @ApiPropertyOptional({ example: 'es-CO' })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({ example: 'document' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ type: [BundleEntry] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => BundleEntry)
  entry?: BundleEntry[];
}
