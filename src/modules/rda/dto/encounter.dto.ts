import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import {
  Meta,
  Identifier,
  CodeableConcept,
  Reference,
  Period,
  Extension,
  Coding,
} from './fhir-types.dto';

export class EncounterParticipant {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  type?: CodeableConcept[];

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  individual?: Reference;
}

export class EncounterDiagnosis {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  condition?: Reference;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  use?: CodeableConcept;

  @ApiPropertyOptional()
  @IsOptional()
  rank?: number;
}

export class EncounterLocation {
  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  location?: Reference;
}

export class EncounterResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'Encounter';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ type: Meta })
  @IsOptional()
  @ValidateNested()
  @Type(() => Meta)
  meta?: Meta;

  @ApiPropertyOptional({ type: [Identifier] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Identifier)
  identifier?: Identifier[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ type: Coding })
  @IsOptional()
  @ValidateNested()
  @Type(() => Coding)
  class?: Coding;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  type?: CodeableConcept[];

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  serviceType?: CodeableConcept;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  subject?: Reference;

  @ApiPropertyOptional({ type: [EncounterParticipant] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => EncounterParticipant)
  participant?: EncounterParticipant[];

  @ApiPropertyOptional({ type: Period })
  @IsOptional()
  @ValidateNested()
  @Type(() => Period)
  period?: Period;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  reasonCode?: CodeableConcept[];

  @ApiPropertyOptional({ type: [EncounterDiagnosis] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => EncounterDiagnosis)
  diagnosis?: EncounterDiagnosis[];

  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  serviceProvider?: Reference;
}
