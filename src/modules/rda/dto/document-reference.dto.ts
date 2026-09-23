import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, CodeableConcept, Reference, Coding } from './fhir-types.dto';

export class DocumentReferenceAttachment {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contentType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  data?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;
}

export class DocumentReferenceContent {
  @ApiPropertyOptional({ type: DocumentReferenceAttachment })
  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentReferenceAttachment)
  attachment?: DocumentReferenceAttachment;

  @ApiPropertyOptional({ type: Coding })
  @IsOptional()
  @ValidateNested()
  @Type(() => Coding)
  format?: Coding;
}

export class DocumentReferenceContext {
  @ApiPropertyOptional({ type: [Reference] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Reference)
  encounter?: Reference[];
}

export class DocumentReferenceResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'DocumentReference';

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
  type?: CodeableConcept;

  @ApiPropertyOptional({ type: [CodeableConcept] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CodeableConcept)
  category?: CodeableConcept[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  subject?: Reference;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional({ type: [Reference] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Reference)
  author?: Reference[];

  @ApiPropertyOptional({ type: Reference })
  @IsOptional()
  @ValidateNested()
  @Type(() => Reference)
  custodian?: Reference;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ type: [Coding] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Coding)
  securityLabel?: Coding[];

  @ApiPropertyOptional({ type: [DocumentReferenceContent] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => DocumentReferenceContent)
  content?: DocumentReferenceContent[];

  @ApiPropertyOptional({ type: DocumentReferenceContext })
  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentReferenceContext)
  context?: DocumentReferenceContext;
}
