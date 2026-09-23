import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { Meta, Identifier, HumanName } from './fhir-types.dto';

export class PractitionerResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'Practitioner';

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

  @ApiPropertyOptional({ type: [HumanName] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => HumanName)
  name?: HumanName[];
}
