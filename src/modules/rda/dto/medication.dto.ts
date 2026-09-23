import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, CodeableConcept, Reference } from './fhir-types.dto';

export class MedicationStatementResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'MedicationStatement';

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
}
