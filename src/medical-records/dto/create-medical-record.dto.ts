import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateMedicalRecordDto {
  @IsUUID('4', { message: 'appointment_id harus berupa UUID versi 4 yang valid' })
  @IsNotEmpty()
  appointment_id: string;

  @IsString()
  @IsNotEmpty({ message: 'notes / catatan kunjungan tidak boleh kosong' })
  notes: string;

  @IsOptional()
  @IsDateString(
    {},
    {
      message:
        'visit_date harus berformat ISO 8601, contoh: 2026-11-20T10:30:00Z',
    },
  )
  visit_date?: string;
}
