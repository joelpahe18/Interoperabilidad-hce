import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ValidateNested,
  IsOptional,
  IsString,
  IsArray,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class Coding {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  system?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  display?: string;
}

export class CodeableConcept {
  @ApiPropertyOptional({ type: [Coding] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Coding)
  coding?: Coding[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  text?: string;
}

export class Reference {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference?: string;
}

export class Period {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  start?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  end?: string;
}

export class Meta {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  profile?: string[];
}

export class Identifier {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  use?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  system?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  value?: string;

  @ApiPropertyOptional({ type: CodeableConcept })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodeableConcept)
  type?: CodeableConcept;
}

export class Extension {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  url?: string;

  @ApiPropertyOptional({ type: Coding })
  @IsOptional()
  @ValidateNested()
  @Type(() => Coding)
  valueCoding?: Coding;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  valueString?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  valueTime?: string;
}

export class HumanName {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  use?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  family?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  given?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => HumanNameFamilyExtension)
  _family?: HumanNameFamilyExtension;
}

export class HumanNameFamilyExtension {
  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];
}

export class Address {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  use?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressExtension)
  _city?: AddressExtension;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressExtension)
  _country?: AddressExtension;

  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];
}

export class AddressExtension {
  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];
}

export class GenderExtension {
  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];
}

export class BirthDateExtension {
  @ApiPropertyOptional({ type: [Extension] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Extension)
  extension?: Extension[];
}

export class Quantity {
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
