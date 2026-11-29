
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MedicalRecord } from './entities/medical-record.entity.js';
import { Appointment } from '../appointments/entities/appointment.entity.js';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto.js';

@Injectable()
export class MedicalRecordsService {
  constructor(
    @InjectRepository(MedicalRecord)
    private readonly medicalRecordRepository: Repository<MedicalRecord>,

    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
  ) {}

  async create(dto: CreateMedicalRecordDto) {
    const appointment = await this.appointmentRepository.findOne({
      where: { id: dto.appointment_id },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment tidak ditemukan');
    }

    const existingRecord = await this.medicalRecordRepository.findOne({
      where: {
        appointment: { id: dto.appointment_id },
      },
    });

    if (existingRecord) {
      throw new ConflictException(
        'Appointment ini sudah memiliki medical record',
      );
    }

    const medicalRecord = this.medicalRecordRepository.create({
      appointment,
      notes: dto.notes,
      diagnosis: dto.diagnosis,
      visit_date: dto.visit_date
        ? new Date(dto.visit_date)
        : new Date(),
    });

    return this.medicalRecordRepository.save(medicalRecord);
  }

  async findAll() {
    return this.medicalRecordRepository.find({
      relations: {
        appointment: {
          patient: true,
          doctor: {
            department: true,
          },
        },
      },
      order: {
        visit_date: 'DESC',
      },
    });
  }

  async findOne(id: string) {
    const record = await this.medicalRecordRepository.findOne({
      where: { id },
      relations: {
        appointment: {
          patient: true,
          doctor: {
            department: true,
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Medical record tidak ditemukan');
    }

    return record;
  }
}
