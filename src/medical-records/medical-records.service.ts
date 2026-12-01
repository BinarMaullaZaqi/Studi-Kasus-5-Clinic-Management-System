import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MedicalRecord } from './entities/medical-record.entity.js';
import {
  Appointment,
  AppointmentStatus,
} from '../appointments/entities/appointment.entity.js';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto.js';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto.js';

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
      relations: { medical_record: true },
    });

    if (!appointment) {
      throw new NotFoundException('Janji temu tidak ditemukan');
    }

    if (appointment.status === AppointmentStatus.DIBATALKAN) {
      throw new BadRequestException(
        'Tidak dapat membuat catatan kunjungan untuk janji temu yang dibatalkan',
      );
    }

    if (appointment.medical_record) {
      throw new ConflictException(
        'Janji temu ini sudah memiliki catatan kunjungan',
      );
    }

    const medicalRecord = this.medicalRecordRepository.create({
      appointment_id: dto.appointment_id,
      notes: dto.notes,
      visit_date: dto.visit_date ? new Date(dto.visit_date) : new Date(),
    });

    const savedRecord = await this.medicalRecordRepository.save(medicalRecord);

    // Otomatis tandai status janji temu menjadi 'selesai' jika belum
    if (appointment.status !== AppointmentStatus.SELESAI) {
      appointment.status = AppointmentStatus.SELESAI;
      await this.appointmentRepository.save(appointment);
    }

    return this.findOne(savedRecord.id);
  }

  findAll(patientId?: string) {
    const query = this.medicalRecordRepository
      .createQueryBuilder('record')
      .leftJoinAndSelect('record.appointment', 'appointment')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .leftJoinAndSelect('appointment.doctor', 'doctor')
      .leftJoinAndSelect('doctor.department', 'department')
      .orderBy('record.visit_date', 'DESC');

    if (patientId) {
      query.where('appointment.patient_id = :patientId', { patientId });
    }

    return query.getMany();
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
      throw new NotFoundException('Catatan kunjungan tidak ditemukan');
    }

    return record;
  }

  async update(id: string, dto: UpdateMedicalRecordDto) {
    const record = await this.findOne(id);

    if (dto.notes !== undefined) {
      record.notes = dto.notes;
    }

    if (dto.visit_date) {
      record.visit_date = new Date(dto.visit_date);
    }

    await this.medicalRecordRepository.save(record);
    return this.findOne(id);
  }

  async remove(id: string) {
    const record = await this.findOne(id);
    await this.medicalRecordRepository.remove(record);
    return { message: 'Catatan kunjungan berhasil dihapus', deletedId: id };
  }
}
