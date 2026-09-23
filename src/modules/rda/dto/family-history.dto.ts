import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, CodeableConcept, Reference } from './fhir-types.dto';

export class FamilyMemberHistoryCondition {
  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  code?: CodeableConcept;
}

export class FamilyMemberHistoryResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'FamilyMemberHistory';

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

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  patient?: Reference;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  relationship?: CodeableConcept;

  @ApiPropertyOptional({ type: [FamilyMemberHistoryCondition] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => FamilyMemberHistoryCondition)
  condition?: FamilyMemberHistoryCondition[];
}
