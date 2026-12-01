import {
  IsUUID,
  IsOptional,
  IsArray,
  ValidateNested,
  ArrayMinSize,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateOrderItemDto {
  @IsUUID('4', { message: 'medicine_id harus berupa UUID v4 yang valid' })
  medicine_id: string;

  @IsInt({ message: 'quantity harus berupa bilangan bulat' })
  @Min(1, { message: 'quantity minimal 1' })
  quantity: number;
}

export class CreateOrderDto {
  @IsUUID('4', { message: 'patient_id harus berupa UUID v4 yang valid' })
  @IsOptional()
  patient_id?: string;

  @IsArray({ message: 'items harus berupa array item pesanan' })
  @ArrayMinSize(1, { message: 'Pesanan minimal harus memiliki 1 item obat' })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
