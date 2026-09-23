import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, CodeableConcept, Reference } from './fhir-types.dto';

export class ConditionResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'Condition';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ type: Meta })
  @IsOptional()
  @ValidateNested()
  @Type(() => Meta)
  meta?: Meta;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  clinicalStatus?: CodeableConcept;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  verificationStatus?: CodeableConcept;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  category?: CodeableConcept[];

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  code?: CodeableConcept;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  subject?: Reference;
}
