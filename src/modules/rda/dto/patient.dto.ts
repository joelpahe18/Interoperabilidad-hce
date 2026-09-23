import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ValidateNested,
  IsOptional,
  IsString,
  IsBoolean,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  Meta,
  Identifier,
  HumanName,
  Address,
  Extension,
  GenderExtension,
  BirthDateExtension,
} from './fhir-types.dto';

export class PatientResource {
  @ApiProperty()
  @IsString()
  resourceType: string = 'Patient';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ type: Meta })
  @IsOptional()
  @ValidateNested()
  @Type(() => Meta)
  meta?: Meta;

  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];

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

  @ApiPropertyOptional({ type: [Address] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Address)
  address?: Address[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional({ type: GenderExtension })
  @IsOptional()
  @ValidateNested()
  @Type(() => GenderExtension)
  _gender?: GenderExtension;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({ type: BirthDateExtension })
  @IsOptional()
  @ValidateNested()
  @Type(() => BirthDateExtension)
  _birthDate?: BirthDateExtension;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  deceasedBoolean?: boolean;
}
