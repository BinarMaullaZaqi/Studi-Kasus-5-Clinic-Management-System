# Clinic Management System API (Studi Kasus 5)

Backend aplikasi administrasi klinik yang mencakup pengelolaan departemen, dokter, pasien fiktif, janji temu (appointments), dan rekam catatan kunjungan (medical records) menggunakan **NestJS**, **TypeScript (ESM)**, **TypeORM**, dan **PostgreSQL (Docker)**.

---

## Teknologi

* **Framework**: NestJS (TypeScript, native ECMAScript Modules / ESM)
* **ORM**: TypeORM
* **Database**: PostgreSQL 16 (via Docker Compose)
* **Validasi**: `class-validator` & `class-transformer`
* **Autentikasi**: JWT (`@nestjs/jwt`) & Hashing password (`bcryptjs`)
* **Linter & Test**: Oxlint & Vitest

---

## Prasyarat

Sebelum menjalankan aplikasi, pastikan komputer Anda telah terinstal:
1. **Node.js** (rekomendasi LTS v20 atau lebih baru)
2. **Docker Desktop** (untuk menjalankan container PostgreSQL)
3. **Postman** (untuk pengujian API)

---

## Instalasi dan Menjalankan

1. **Masuk ke direktori proyek**:
   ```bash
   cd Studi-Kasus-5-Clinic-Management-System
   ```

2. **Install dependency**:
   ```bash
   npm install
   ```

3. **Buat file konfigurasi `.env`**:
   Salin dari template `.env.example`:
   ```bash
   cp .env.example .env
   ```
   *(Pada Windows PowerShell: `Copy-Item .env.example .env`)*

4. **Jalankan database PostgreSQL dengan Docker**:
   ```bash
   docker compose up -d
   ```
   Container PostgreSQL akan berjalan di port `5433` (memetakan ke port internal container `5432`).

5. **Jalankan aplikasi (Development mode)**:
   ```bash
   npm run start:dev
   ```

Aplikasi backend akan aktif di `http://localhost:3000`. Tabel database dan relasinya akan otomatis dibuat oleh TypeORM (`synchronize: true`).

---

## Konfigurasi Environment

Pengaturan pada file `.env`:
```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5433
DB_USERNAME=postgres
DB_PASSWORD=password123
DB_DATABASE=clinic_management_db

JWT_SECRET=super_secret_clinic_jwt_key_2026_xyz!
JWT_EXPIRES_IN=86400
```
> [!NOTE]
> Nilai `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, dan `DB_DATABASE` harus selaras dengan konfigurasi environment pada file `docker-compose.yml`.

---

## Struktur Direktori Project

```
src/
├── auth/             # Registrasi, Login staf admin, JWT Auth Guard & @Public decorator
├── departments/      # Modul pengelolaan departemen / poli klinik
├── doctors/          # Modul data dokter dan relasi ke departemen
├── patients/         # Modul data pasien fiktif
├── appointments/     # Modul jadwal janji temu & perubahan status
└── medical-records/  # Modul rekam catatan hasil kunjungan pasien
```

Setiap modul diorganisir secara rapi dan modular:
* `entities/` : Definisi tabel TypeORM dan pemetaan relasi antar entitas
* `dto/` : Validasi payload request body menggunakan `class-validator`
* `*.service.ts` : Logika bisnis, validasi aturan medis/administrasi, dan penanganan exception
* `*.controller.ts` : Endpoint REST API HTTP (`GET`, `POST`, `PATCH`, `DELETE`)
* `*.module.ts` : Pendaftaran modul dan injeksi repository TypeORM

---

## Dokumentasi API Lengkap

Spesifikasi lengkap setiap endpoint, payload request, respon JSON, aturan bisnis, dan penanganan error terdokumentasi rapi di:
👉 [docs/API_SPECIFICATION.md](docs/API_SPECIFICATION.md)

---

## Pengujian dengan Postman

Telah disediakan Postman Collection siap pakai di dalam folder `docs/`:

1. Buka aplikasi **Postman**.
2. Klik tombol **Import** dan pilih file:
   `docs/UTS_Clinic_Management_System.postman_collection.json`
3. Variabel `baseUrl` default telah disetel ke `http://localhost:3000`.
4. Jalankan request secara berurutan mulai dari folder:
   * `0. Auth` (Jalankan Register lalu Login - script otomatis menyimpan Bearer Token ke variabel koleksi)
   * `1. Departments` (Membuat Poli Umum, Poli Gigi, dll)
   * `2. Doctors` (Mendaftarkan dokter ke poli)
   * `3. Patients` (Mendaftarkan pasien fiktif)
   * `4. Appointments` (Membuat janji temu dan mengubah status)
   * `5. Medical Records` (Mencatat rekam kunjungan)
5. Anda juga dapat menggunakan fitur **Postman Collection Runner** untuk menjalankan seluruh alur pengujian secara otomatis sekaligus!

---

## Fitur Utama & Relasi Bisnis Sesuai Soal Studi Kasus 5

1. **Pengelolaan Departemen / Layanan Klinik**:
   * CRUD poli klinik (nama poli unik).
   * Relasi *One-to-Many*: Satu departemen dapat memiliki banyak dokter.
   * Penghapusan departemen dibatasi jika masih terdapat dokter terdaftar di dalamnya (`RESTRICT`).

2. **Pengelolaan Pasien & Dokter**:
   * CRUD data dokter terhubung langsung ke departemen masing-masing.
   * CRUD data pasien fiktif (nama, tanggal lahir, jenis kelamin, alamat, no. telepon).

3. **Pengelolaan Janji Temu (Appointments)**:
   * Relasi *Many-to-One* ke Pasien dan Dokter:
     * Satu pasien dapat memiliki banyak janji temu.
     * Satu dokter dapat menangani banyak janji temu.
   * Penjadwalan tanggal dan waktu janji temu.
   * Validasi keberadaan pasien dan dokter yang aktif.

4. **Ubah dan Tampilkan Status Janji Temu**:
   * Status janji temu: `'menunggu'` (default), `'dikonfirmasi'`, `'selesai'`, `'dibatalkan'`.
   * Endpoint khusus `PATCH /appointments/:id/status`.
   * Aturan transisi status: Janji temu yang telah `selesai` tidak dapat dibatalkan, dan janji temu yang `dibatalkan` tidak dapat diselesaikan.

5. **Catatan Kunjungan Terkait Janji Temu (Medical Records)**:
   * Relasi *One-to-One* antara janji temu dan catatan kunjungan.
   * Satu janji temu maksimal hanya memiliki satu rekam kunjungan.
   * Menyimpan catatan keluhan/tindakan (`notes`) dan tanggal kunjungan (`visit_date`).
   * Otomatis mengupdate status janji temu menjadi `'selesai'` saat catatan kunjungan dibuat.
   * Sesuai ketentuan, sistem tidak diwajibkan menerapkan resep obat atau integrasi medis eksternal.
