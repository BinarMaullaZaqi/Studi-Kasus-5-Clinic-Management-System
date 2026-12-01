import { IsInt, Min } from 'class-validator';

export class RestockMedicineDto {
  @IsInt()
  @Min(1)
  quantity: number;
}
