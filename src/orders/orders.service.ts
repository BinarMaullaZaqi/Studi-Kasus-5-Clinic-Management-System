import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus } from './entities/order.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Medicine } from '../medicines/entities/medicine.entity.js';
import { Patient } from '../patients/entities/patient.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  /**
   * Menambahkan Order baru dengan transaksi ACID terisolasi:
   * 1. Buka koneksi khusus ke connection pool (createQueryRunner)
   * 2. Hubungkan ke database (connect)
   * 3. Buka gerbang transaksi ACID (startTransaction)
   * 4. Validasi data & potong stok dengan lock (pessimistic_write)
   * 5. Commit jika berhasil, Rollback jika gagal
   * 6. Lepas koneksi kembali ke pool (release)
   */
  async create(dto: CreateOrderDto) {
    // 1. Membuka koneksi khusus ke connection pool
    const queryRunner = this.dataSource.createQueryRunner();

    // 2. Menghubungkan saluran komunikasi ke database
    await queryRunner.connect();

    // 3. Membuka gerbang transaksi ACID
    await queryRunner.startTransaction();

    try {
      // Validasi pasien jika patient_id disertakan
      if (dto.patient_id) {
        const patient = await queryRunner.manager.findOne(Patient, {
          where: { id: dto.patient_id },
        });
        if (!patient) {
          throw new NotFoundException(
            `Pasien dengan ID ${dto.patient_id} tidak ditemukan`,
          );
        }
      }

      let totalAmount = 0;
      const orderItemsToSave: {
        medicine_id: string;
        medicine_name: string;
        quantity: number;
        price: number;
        subtotal: number;
      }[] = [];

      // Proses setiap item obat yang dipesan
      for (const item of dto.items) {
        // Kunci baris data obat (pessimistic_write) agar tidak race condition dengan order lain
        const medicine = await queryRunner.manager.findOne(Medicine, {
          where: { id: item.medicine_id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!medicine) {
          throw new NotFoundException(
            `Obat dengan ID ${item.medicine_id} tidak ditemukan`,
          );
        }

        // Cek kecukupan stok di apotek
        if (medicine.stock < item.quantity) {
          throw new BadRequestException(
            `Stok untuk obat "${medicine.name}" tidak mencukupi! Tersedia: ${medicine.stock}, Diminta: ${item.quantity}`,
          );
        }

        // Potong stok obat
        medicine.stock -= item.quantity;
        await queryRunner.manager.save(Medicine, medicine);

        // Hitung subtotal
        const subtotal = medicine.price * item.quantity;
        totalAmount += subtotal;

        orderItemsToSave.push({
          medicine_id: medicine.id,
          medicine_name: medicine.name,
          quantity: item.quantity,
          price: medicine.price,
          subtotal: subtotal,
        });
      }

      // Simpan header Order
      const order = queryRunner.manager.create(Order, {
        patient_id: dto.patient_id ?? null,
        status: OrderStatus.PAID,
        total_amount: totalAmount,
      });
      const savedOrder = await queryRunner.manager.save(Order, order);

      // Simpan item-item pesanan
      for (const item of orderItemsToSave) {
        const orderItem = queryRunner.manager.create(OrderItem, {
          order_id: savedOrder.id,
          medicine_id: item.medicine_id,
          medicine_name: item.medicine_name,
          quantity: item.quantity,
          price: item.price,
          subtotal: item.subtotal,
        });
        await queryRunner.manager.save(OrderItem, orderItem);
      }

      // 4. JIKA SEMUA LANGKAH BERHASIL -> COMMIT TRANSAKSI (Simpan Permanen)
      await queryRunner.commitTransaction();

      // Return data order lengkap
      return this.findOne(savedOrder.id);
    } catch (error) {
      // 5. JIKA TERJADI KESALAHAN -> ROLLBACK TRANSAKSI (Batalkan Semua Perubahan)
      await queryRunner.rollbackTransaction();

      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new InternalServerErrorException(
        `Gagal memproses transaksi order: ${errorMessage}`,
      );
    } finally {
      // 6. SELALU LEPAS KONEKSI KEMBALI KE CONNECTION POOL
      await queryRunner.release();
    }
  }

  findAll(patientId?: string) {
    const where: any = {};
    if (patientId) {
      where.patient_id = patientId;
    }

    return this.orderRepository.find({
      where,
      relations: {
        patient: true,
        items: true,
      },
      order: { created_at: 'DESC' },
    });
  }

  async findOne(id: string) {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: {
        patient: true,
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order dengan ID ${id} tidak ditemukan`);
    }

    return order;
  }
}
