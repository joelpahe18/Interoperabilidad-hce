import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, Identifier } from './fhir-types.dto';

export class OrganizationResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'Organization';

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
}
