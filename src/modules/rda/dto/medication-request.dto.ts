import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ValidateNested,
  IsOptional,
  IsString,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, CodeableConcept, Reference } from './fhir-types.dto';

export class DosageRepeat {
  @ApiPropertyOptional()
  @IsOptional()
  duration?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  durationUnit?: string;
}

export class DosageTiming {
  @ApiPropertyOptional({ type: DosageRepeat })
  @IsOptional()
  @ValidateNested()
  @Type(() => DosageRepeat)
  repeat?: DosageRepeat;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  code?: CodeableConcept;
}

export class DoseQuantity {
  @ApiPropertyOptional()
  @IsOptional()
  value?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  system?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;
}

export class DoseAndRate {
  @ApiPropertyOptional({ type: DoseQuantity })
  @IsOptional()
  @ValidateNested()
  @Type(() => DoseQuantity)
  doseQuantity?: DoseQuantity;

  @ApiPropertyOptional({ type: DoseQuantity })
  @IsOptional()
  @ValidateNested()
  @Type(() => DoseQuantity)
  rateQuantity?: DoseQuantity;
}

export class DosageInstruction {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional({ type: DosageTiming })
  @IsOptional()
  @ValidateNested()
  @Type(() => DosageTiming)
  timing?: DosageTiming;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  route?: CodeableConcept;

  @ApiPropertyOptional({ type: [DoseAndRate] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => DoseAndRate)
  doseAndRate?: DoseAndRate[];
}

export class MedicationRequestResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'MedicationRequest';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ type: Meta })
  @IsOptional()
  @ValidateNested()
  @Type(() => Meta)
  meta?: Meta;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  intent?: string;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  category?: CodeableConcept[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  reportedBoolean?: boolean;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  medicationCodeableConcept?: CodeableConcept;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  subject?: Reference;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  encounter?: Reference;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  authoredOn?: string;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  requester?: Reference;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  reasonCode?: CodeableConcept[];

  @ApiPropertyOptional({ type: [DosageInstruction] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => DosageInstruction)
  dosageInstruction?: DosageInstruction[];
}
