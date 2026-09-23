import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ValidateNested,
  IsOptional,
  IsString,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, CodeableConcept, Reference, Period } from './fhir-types.dto';

export class CompositionAttester {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mode?: string;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  party?: Reference;
}

export class CompositionEvent {
  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  code?: CodeableConcept[];

  @ApiPropertyOptional({ type: Period })
  @IsOptional()
  @ValidateNested()
  @Type(() => Period)
  period?: Period;
}

export class CompositionSectionEntry {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference?: string;
}

export class CompositionSection {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  code?: CodeableConcept;

  @ApiPropertyOptional({ type: [CompositionSectionEntry] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CompositionSectionEntry)
  entry?: CompositionSectionEntry[];
}

export class CompositionResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'Composition';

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
  type?: CodeableConcept;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  subject?: Reference;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ type: [Reference] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Reference)
  author?: Reference[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  confidentiality?: string;

  @ApiPropertyOptional({ type: [CompositionAttester] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CompositionAttester)
  attester?: CompositionAttester[];

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  custodian?: Reference;

  @ApiPropertyOptional({ type: [CompositionEvent] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CompositionEvent)
  event?: CompositionEvent[];

  @ApiPropertyOptional({ type: [CompositionSection] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CompositionSection)
  section?: CompositionSection[];
}
