
import {
  IsUUID,
  IsString,
  IsOptional,
  IsDateString,
  MinLength,
} from 'class-validator';

export class CreateMedicalRecordDto {
  @IsUUID()
  appointment_id: string;

  @IsString()
  @MinLength(3)
  notes: string;

  @IsOptional()
  @IsString()
  diagnosis?: string;

  @IsOptional()
  @IsDateString()
  visit_date?: string;
}
