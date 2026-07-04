import { IsString, IsArray, IsOptional, IsEnum, MinLength, MaxLength, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';

export class ImportJobRow {
  @IsString() @MinLength(1) @MaxLength(200)
  title: string;

  @IsString() @MinLength(10) @MaxLength(5000)
  description: string;

  @IsString() @IsOptional()
  requirements?: string;

  @IsString() @IsOptional()
  location?: string;

  @IsString() @IsOptional()
  type?: string;

  @IsString() @IsOptional()
  category?: string;

  @IsString() @IsOptional()
  salaryMin?: string;

  @IsString() @IsOptional()
  salaryMax?: string;

  @IsString() @IsOptional()
  currency?: string;

  @IsString() @IsOptional()
  deadline?: string;

  @IsString() @IsOptional()
  experienceLevel?: string;

  @IsString() @IsOptional()
  qualification?: string;

  @IsString() @IsOptional()
  vacancies?: string;

  @IsOptional()
  tags?: string[];
}

export class CreateBatchImportDto {
  @IsString()
  @IsOptional()
  source?: 'csv' | 'json';

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportJobRow)
  @ArrayMinSize(1)
  jobs: ImportJobRow[];
}
