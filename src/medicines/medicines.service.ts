import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Medicine } from './entities/medicine.entity.js';
import { CreateMedicineDto } from './dto/create-medicine.dto.js';
import { UpdateMedicineDto } from './dto/update-medicine.dto.js';
import { RestockMedicineDto } from './dto/restock-medicine.dto.js';

@Injectable()
export class MedicinesService {
  constructor(
    @InjectRepository(Medicine)
    private readonly medicineRepository: Repository<Medicine>,
  ) {}

  create(dto: CreateMedicineDto) {
    const medicine = this.medicineRepository.create({
      ...dto,
      stock: dto.stock ?? 0,
      unit: dto.unit ?? 'tablet',
    });
    return this.medicineRepository.save(medicine);
  }

  findAll() {
    return this.medicineRepository.find({
      order: { name: 'ASC' },
    });
  }

  async findOne(id: string) {
    const medicine = await this.medicineRepository.findOne({
      where: { id },
    });
    if (!medicine) {
      throw new NotFoundException(`Obat dengan ID ${id} tidak ditemukan`);
    }
    return medicine;
  }

  async update(id: string, dto: UpdateMedicineDto) {
    const medicine = await this.findOne(id);
    Object.assign(medicine, dto);
    return this.medicineRepository.save(medicine);
  }

  async restock(id: string, dto: RestockMedicineDto) {
    const medicine = await this.findOne(id);
    medicine.stock += dto.quantity;
    return this.medicineRepository.save(medicine);
  }

  async remove(id: string) {
    const medicine = await this.findOne(id);
    await this.medicineRepository.remove(medicine);
    return { message: 'Obat berhasil dihapus', deletedId: id };
  }
}
