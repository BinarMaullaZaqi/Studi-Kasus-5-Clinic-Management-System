import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateMedicalRecordDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'notes / catatan kunjungan tidak boleh kosong jika diisi' })
  notes?: string;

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
