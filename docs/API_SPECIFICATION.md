# API Specification - Clinic Management System (Studi Kasus 5)

Backend untuk aplikasi administrasi klinik yang mencakup pengelolaan departemen, dokter, pasien, janji temu (appointments), dan rekam catatan kunjungan (medical records). Dibangun menggunakan NestJS, TypeScript (ESM), TypeORM, dan PostgreSQL via Docker.

---

## Daftar Isi

1. [Informasi Umum](#1-informasi-umum)
2. [Model Data dan Relasi](#2-model-data-dan-relasi)
3. [Autentikasi](#3-autentikasi)
4. [Departemen (Departments)](#4-departemen-departments)
5. [Dokter (Doctors)](#5-dokter-doctors)
6. [Pasien (Patients)](#6-pasien-patients)
7. [Janji Temu (Appointments)](#7-janji-temu-appointments)
8. [Rekam Kunjungan (Medical Records)](#8-rekam-kunjungan-medical-records)
9. [Pengguna & Assign Role (Users)](#9-pengguna--assign-role-users)
10. [Peran & Assign Permission (Roles)](#10-peran--assign-permission-roles)
11. [Hak Akses (Permissions)](#11-hak-akses-permissions)
12. [Ringkasan Seluruh Endpoint](#12-ringkasan-seluruh-endpoint)
13. [Panduan Data Uji (Data Pasien Fiktif)](#13-panduan-data-uji-data-pasien-fiktif)

---

## 1. Informasi Umum

| Parameter | Keterangan |
| :--- | :--- |
| **Base URL** | `http://localhost:3000` |
| **Format Data** | JSON (`Content-Type: application/json`) |
| **Autentikasi** | JWT Bearer Token (`Authorization: Bearer <token>`) |
| **Primary Key** | UUID versi 4 |

### Konvensi
* Semua `id` bertipe string UUIDv4 (contoh: `3fa85f64-5717-4562-b3fc-2c963f66afa6`).
* Format tanggal/waktu menggunakan standar ISO 8601 UTC (contoh: `2026-11-20T09:00:00.000Z`).
* Format tanggal lahir pasien menggunakan format `YYYY-MM-DD` (contoh: `1995-08-17`).
* Validasi input otomatis menggunakan `class-validator` dan `whitelist` aktif (field tidak terdaftar akan ditolak dengan `400 Bad Request`).

### Header
| Header | Nilai | Wajib? | Keterangan |
| :--- | :--- | :--- | :--- |
| `Content-Type` | `application/json` | Ya | Untuk request dengan payload body (`POST`, `PATCH`, `PUT`) |
| `Authorization` | `Bearer <token>` | Ya (Kecuali Auth) | Token didapatkan dari `/auth/login` |

### Format Respon Error Standar
```json
{
  "message": "Pesan deskripsi kesalahan",
  "error": "Not Found / Bad Request / Conflict / Unauthorized",
  "statusCode": 404
}
```

Jika terjadi kesalahan validasi input:
```json
{
  "message": [
    "email must be an email",
    "department_id harus berupa UUID versi 4 yang valid"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

---

## 2. Model Data dan Relasi

### Tabel & Struktur Data

| Tabel | Kolom Utama | Keterangan |
| :--- | :--- | :--- |
| `users` | `id`, `name`, `email` (unik), `password` (hash argon2), `isActive`, `created_at`, `updated_at` | Akun pengguna / staf klinik |
| `roles` | `id`, `name` (unik), `description`, `isActive` | Peran pengguna untuk RBAC (contoh: `admin`, `doctor`, `staff`, `user`) |
| `permissions` | `id`, `action`, `subject`, `conditions` (jsonb), `inverted`, `description` | Hak akses CASL (`action` + `subject`) |
| `user_roles` | `id`, `userId` (FK), `roleId` (FK) | Relasi Many-to-Many antara `users` dan `roles` |
| `role_permissions` | `id`, `roleId` (FK), `permissionId` (FK) | Relasi Many-to-Many antara `roles` dan `permissions` |
| `departments` | `id`, `name` (unik), `description`, `created_at`, `updated_at` | Bagian atau poli layanan klinik (Poli Umum, Poli Gigi, dll) |
| `doctors` | `id`, `name`, `email` (unik), `phone`, `department_id` (FK), `created_at`, `updated_at` | Data dokter yang bertugas di departemen |
| `patients` | `id`, `name`, `birth_date`, `gender`, `address`, `phone`, `created_at`, `updated_at` | Data pasien fiktif klinik |
| `appointments` | `id`, `patient_id` (FK), `doctor_id` (FK), `appointment_date`, `status`, `created_at`, `updated_at` | Jadwal janji temu pasien dengan dokter |
| `medical_records` | `id`, `appointment_id` (FK 1:1, unik), `notes`, `visit_date`, `created_at`, `updated_at` | Rekam catatan pemeriksaan kunjungan janji temu |

### Aturan Bisnis & Relasi
1. **Satu departemen dapat memiliki banyak dokter (1:N)**. Penghapusan departemen dilarang jika masih ada dokter yang terdaftar di dalamnya (`onDelete: RESTRICT`).
2. **Satu pasien dapat memiliki banyak janji temu (1:N)**.
3. **Satu dokter dapat menangani banyak janji temu (1:N)**.
4. **Janji temu memiliki status**: `'menunggu'` (default), `'dikonfirmasi'`, `'selesai'`, `'dibatalkan'`.
   * Janji temu yang berstatus `'selesai'` tidak dapat dibatalkan.
   * Janji temu yang berstatus `'dibatalkan'` tidak dapat diselesaikan atau dibuatkan rekam kunjungan.
5. **Relasi 1:1 Janji Temu dengan Catatan Kunjungan**:
   * Setiap janji temu hanya dapat memiliki maksimal 1 catatan kunjungan (`medical_record`).
   * Saat catatan kunjungan dibuat untuk suatu janji temu, sistem otomatis memperbarui status janji temu menjadi `'selesai'`.

---

## 3. Autentikasi

### 3.1 Register Staf / Admin
* **Method**: `POST`
* **Endpoint**: `/auth/register`
* **Akses**: Public (Tanpa Token)
* **Request Body**:
```json
{
  "name": "Admin Klinik",
  "email": "admin@klinik.com",
  "password": "password123"
}
```
* **Response (201 Created)**:
```json
{
  "id": "e2c34bb9-7e4a-4712-b5e8-5b4d3f5728a1",
  "name": "Admin Klinik",
  "email": "admin@klinik.com",
  "created_at": "2026-11-17T05:00:00.000Z"
}
```

### 3.2 Login
* **Method**: `POST`
* **Endpoint**: `/auth/login`
* **Akses**: Public (Tanpa Token)
* **Request Body**:
```json
{
  "email": "admin@klinik.com",
  "password": "password123"
}
```
* **Response (200 OK)**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "e2c34bb9-7e4a-4712-b5e8-5b4d3f5728a1",
    "name": "Admin Klinik",
    "email": "admin@klinik.com"
  }
}
```

### 3.3 Get Profile
* **Method**: `GET`
* **Endpoint**: `/auth/profile`
* **Header**: `Authorization: Bearer <token>`
* **Response (200 OK)**:
```json
{
  "id": "e2c34bb9-7e4a-4712-b5e8-5b4d3f5728a1",
  "name": "Admin Klinik",
  "email": "admin@klinik.com",
  "created_at": "2026-11-17T05:00:00.000Z",
  "updated_at": "2026-11-17T05:00:00.000Z"
}
```

---

## 4. Departemen (Departments)

### 4.1 Tambah Departemen
* **Method**: `POST`
* **Endpoint**: `/departments`
* **Header**: `Authorization: Bearer <token>`
* **Request Body**:
```json
{
  "name": "Poli Gigi & Mulut",
  "description": "Layanan perawatan dan kesehatan gigi serta mulut"
}
```
* **Response (201 Created)**:
```json
{
  "id": "c1a93863-7182-4f05-89f4-cf3589b91e92",
  "name": "Poli Gigi & Mulut",
  "description": "Layanan perawatan dan kesehatan gigi serta mulut",
  "created_at": "2026-11-17T05:01:00.000Z",
  "updated_at": "2026-11-17T05:01:00.000Z"
}
```

### 4.2 Tampilkan Semua Departemen
* **Method**: `GET`
* **Endpoint**: `/departments`
* **Response (200 OK)**: Mengembalikan daftar seluruh departemen beserta relasi daftar dokter.

### 4.3 Detail Departemen
* **Method**: `GET`
* **Endpoint**: `/departments/:id`
* **Response (200 OK)**: Mengembalikan data detail departemen beserta daftar dokter yang ada di poli tersebut.

### 4.4 Update Departemen
* **Method**: `PATCH`
* **Endpoint**: `/departments/:id`
* **Request Body**:
```json
{
  "name": "Poli Gigi dan Bedah Mulut",
  "description": "Layanan spesialis gigi dan bedah mulut"
}
```

### 4.5 Hapus Departemen
* **Method**: `DELETE`
* **Endpoint**: `/departments/:id`
* **Catatan**: Jika departemen masih memiliki dokter terdaftar, sistem mengembalikan status `409 Conflict`.

---

## 5. Dokter (Doctors)

### 5.1 Tambah Dokter
* **Method**: `POST`
* **Endpoint**: `/doctors`
* **Header**: `Authorization: Bearer <token>`
* **Request Body**:
```json
{
  "name": "drg. Maya Kartika, Sp.KG",
  "email": "maya.kartika@klinik.com",
  "phone": "081234567890",
  "department_id": "c1a93863-7182-4f05-89f4-cf3589b91e92"
}
```
* **Response (201 Created)**:
```json
{
  "id": "52cb4e6a-73c3-4d4b-9b48-8df0db33c39c",
  "name": "drg. Maya Kartika, Sp.KG",
  "email": "maya.kartika@klinik.com",
  "phone": "081234567890",
  "department_id": "c1a93863-7182-4f05-89f4-cf3589b91e92",
  "created_at": "2026-11-17T05:02:00.000Z",
  "updated_at": "2026-11-17T05:02:00.000Z"
}
```

### 5.2 Tampilkan Semua Dokter
* **Method**: `GET`
* **Endpoint**: `/doctors`
* **Query Params (Opsional)**:
  * `department_id`: Memfilter dokter pada departemen tertentu, contoh: `/doctors?department_id=c1a93863-7182-4f05-89f4-cf3589b91e92`
* **Response (200 OK)**: Daftar dokter beserta informasi relasi `department`.

### 5.3 Detail Dokter
* **Method**: `GET`
* **Endpoint**: `/doctors/:id`
* **Response (200 OK)**: Data dokter lengkap dengan departemen dan histori janji temu (`appointments`).

### 5.4 Update Dokter
* **Method**: `PATCH`
* **Endpoint**: `/doctors/:id`
* **Request Body**:
```json
{
  "phone": "081299998888"
}
```

### 5.5 Hapus Dokter
* **Method**: `DELETE`
* **Endpoint**: `/doctors/:id`
* **Catatan**: Jika dokter sudah memiliki riwayat janji temu dengan pasien, sistem mengembalikan status `409 Conflict`.

---

## 6. Pasien (Patients)

### 6.1 Tambah Pasien (Data Pasien Fiktif)
* **Method**: `POST`
* **Endpoint**: `/patients`
* **Header**: `Authorization: Bearer <token>`
* **Request Body**:
```json
{
  "name": "Budi Santoso",
  "birth_date": "1994-06-15",
  "gender": "Laki-laki",
  "address": "Jl. Merdeka No. 45, Jakarta",
  "phone": "085612345678"
}
```
* **Response (201 Created)**:
```json
{
  "id": "7a35629f-3cb9-4c12-8418-d75e003184ea",
  "name": "Budi Santoso",
  "birth_date": "1994-06-15",
  "gender": "Laki-laki",
  "address": "Jl. Merdeka No. 45, Jakarta",
  "phone": "085612345678",
  "created_at": "2026-11-17T05:03:00.000Z",
  "updated_at": "2026-11-17T05:03:00.000Z"
}
```

### 6.2 Tampilkan Semua Pasien
* **Method**: `GET`
* **Endpoint**: `/patients`
* **Query Params (Opsional)**:
  * `search`: Pencarian nama atau nomor telepon, contoh: `/patients?search=Budi`
* **Response (200 OK)**: Daftar pasien terurut berdasarkan waktu pendaftaran terbaru.

### 6.3 Detail Pasien
* **Method**: `GET`
* **Endpoint**: `/patients/:id`
* **Response (200 OK)**: Detail pasien beserta histori riwayat janji temu dan catatan rekam medis.

### 6.4 Update Pasien
* **Method**: `PATCH`
* **Endpoint**: `/patients/:id`
* **Request Body**:
```json
{
  "address": "Jl. Sudirman No. 100, Jakarta"
}
```

### 6.5 Hapus Pasien
* **Method**: `DELETE`
* **Endpoint**: `/patients/:id`
* **Catatan**: Pasien yang memiliki riwayat janji temu tidak dapat dihapus (`409 Conflict`).

---

## 7. Janji Temu (Appointments)

### 7.1 Buat Janji Temu
* **Method**: `POST`
* **Endpoint**: `/appointments`
* **Header**: `Authorization: Bearer <token>`
* **Request Body**:
```json
{
  "patient_id": "7a35629f-3cb9-4c12-8418-d75e003184ea",
  "doctor_id": "52cb4e6a-73c3-4d4b-9b48-8df0db33c39c",
  "appointment_date": "2026-11-20T10:00:00.000Z"
}
```
* **Response (201 Created)**:
```json
{
  "id": "e4f7a142-9988-4e4b-95da-78b1dca50a91",
  "patient_id": "7a35629f-3cb9-4c12-8418-d75e003184ea",
  "doctor_id": "52cb4e6a-73c3-4d4b-9b48-8df0db33c39c",
  "appointment_date": "2026-11-20T10:00:00.000Z",
  "status": "menunggu",
  "created_at": "2026-11-17T05:04:00.000Z",
  "updated_at": "2026-11-17T05:04:00.000Z"
}
```

### 7.2 Tampilkan Semua Janji Temu
* **Method**: `GET`
* **Endpoint**: `/appointments`
* **Query Params (Opsional)**:
  * `status`: Memfilter status (`menunggu`, `dikonfirmasi`, `selesai`, `dibatalkan`)
  * `doctor_id`: Memfilter dokter tertentu
  * `patient_id`: Memfilter pasien tertentu
* **Response (200 OK)**: Daftar janji temu lengkap dengan relasi `patient`, `doctor`, `doctor.department`, dan `medical_record`.

### 7.3 Detail Janji Temu
* **Method**: `GET`
* **Endpoint**: `/appointments/:id`
* **Response (200 OK)**: Detail lengkap 1 janji temu.

### 7.4 Jadwal Ulang / Update Janji Temu
* **Method**: `PATCH`
* **Endpoint**: `/appointments/:id`
* **Request Body**:
```json
{
  "appointment_date": "2026-11-21T14:30:00.000Z"
}
```

### 7.5 Mengubah Status Janji Temu
* **Method**: `PATCH`
* **Endpoint**: `/appointments/:id/status`
* **Header**: `Authorization: Bearer <token>`
* **Request Body**:
```json
{
  "status": "dikonfirmasi"
}
```
* Pilihan status valid: `"menunggu"`, `"dikonfirmasi"`, `"selesai"`, `"dibatalkan"`.

### 7.6 Hapus Janji Temu
* **Method**: `DELETE`
* **Endpoint**: `/appointments/:id`
* **Catatan**: Jika janji temu sudah memiliki catatan rekam kunjungan, penghapusan ditolak (`409 Conflict`).

---

## 8. Rekam Kunjungan (Medical Records)

### 8.1 Simpan Catatan Kunjungan
* **Method**: `POST`
* **Endpoint**: `/medical-records`
* **Header**: `Authorization: Bearer <token>`
* **Aturan Bisnis**:
  * 1 janji temu hanya boleh memiliki 1 catatan kunjungan.
  * Janji temu yang dibatalkan tidak dapat dibuatkan rekam kunjungan.
  * Status janji temu otomatis diubah menjadi `selesai`.
* **Request Body**:
```json
{
  "appointment_id": "e4f7a142-9988-4e4b-95da-78b1dca50a91",
  "notes": "Pasien mengeluhkan ngilu pada gigi geraham bawah kanan. Dilakukan pembersihan karang gigi dan penambalan sementara.",
  "visit_date": "2026-11-20T10:30:00.000Z"
}
```
* **Response (201 Created)**:
```json
{
  "id": "18f52093-9c88-4d55-896f-c0d12e845f1b",
  "appointment_id": "e4f7a142-9988-4e4b-95da-78b1dca50a91",
  "notes": "Pasien mengeluhkan ngilu pada gigi geraham bawah kanan. Dilakukan pembersihan karang gigi dan penambalan sementara.",
  "visit_date": "2026-11-20T10:30:00.000Z",
  "created_at": "2026-11-17T05:05:00.000Z",
  "updated_at": "2026-11-17T05:05:00.000Z",
  "appointment": {
    "id": "e4f7a142-9988-4e4b-95da-78b1dca50a91",
    "status": "selesai",
    "patient": {
      "id": "7a35629f-3cb9-4c12-8418-d75e003184ea",
      "name": "Budi Santoso"
    },
    "doctor": {
      "id": "52cb4e6a-73c3-4d4b-9b48-8df0db33c39c",
      "name": "drg. Maya Kartika, Sp.KG"
    }
  }
}
```

### 8.2 Tampilkan Semua Catatan Kunjungan
* **Method**: `GET`
* **Endpoint**: `/medical-records`
* **Query Params (Opsional)**:
  * `patient_id`: Menampilkan riwayat rekam kunjungan pasien tertentu, contoh: `/medical-records?patient_id=7a35629f-3cb9-4c12-8418-d75e003184ea`
* **Response (200 OK)**: Daftar rekam kunjungan lengkap dengan relasi janji temu, pasien, dan dokter.

### 8.3 Detail Catatan Kunjungan
* **Method**: `GET`
* **Endpoint**: `/medical-records/:id`

### 8.4 Update Catatan Kunjungan
* **Method**: `PATCH`
* **Endpoint**: `/medical-records/:id`
* **Request Body**:
```json
{
  "notes": "Pembersihan karang gigi selesai. Dijadwalkan kontrol 1 minggu ke depan untuk penambalan permanen."
}
```

### 8.5 Hapus Catatan Kunjungan
* **Method**: `DELETE`
* **Endpoint**: `/medical-records/:id`

---

## 9. Pengguna & Assign Role (Users)

Semua endpoint pada modul ini dilindungi oleh `JwtAuthGuard` dan `PermissionsGuard` dengan permission `manage` pada subject `User`.

### 9.1 Tambah Pengguna
* **Method**: `POST`
* **Endpoint**: `/users`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`
* **Request Body**:
```json
{
  "name": "Staf Pendaftaran",
  "email": "staf@klinik.com",
  "password": "password123"
}
```
* **Response (201 Created)**:
```json
{
  "id": "b1a2c3d4-1111-4222-8333-444455556666",
  "name": "Staf Pendaftaran",
  "email": "staf@klinik.com",
  "isActive": true,
  "created_at": "2026-11-17T05:06:00.000Z",
  "updated_at": "2026-11-17T05:06:00.000Z"
}
```

### 9.2 Tampilkan Semua Pengguna
* **Method**: `GET`
* **Endpoint**: `/users`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`
* **Response (200 OK)**: Mengembalikan daftar seluruh pengguna diurutkan berdasarkan `created_at` terbaru.

### 9.3 Detail Pengguna
* **Method**: `GET`
* **Endpoint**: `/users/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`

### 9.4 Update Pengguna
* **Method**: `PATCH`
* **Endpoint**: `/users/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`
* **Request Body**:
```json
{
  "name": "Staf Pendaftaran Senior",
  "email": "staf.senior@klinik.com",
  "isActive": true
}
```

### 9.5 Hapus Pengguna
* **Method**: `DELETE`
* **Endpoint**: `/users/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`

### 9.6 Assign Role ke Pengguna (Add)
* **Method**: `POST`
* **Endpoint**: `/users/:id/roles`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`
* **Request Body**:
```json
{
  "roleId": "a1b2c3d4-0000-4000-8000-000000000001"
}
```
* **Response (201 Created)**:
```json
{
  "id": "f1e2d3c4-1234-4567-89ab-cdef01234567",
  "userId": "b1a2c3d4-1111-4222-8333-444455556666",
  "roleId": "a1b2c3d4-0000-4000-8000-000000000001"
}
```

### 9.7 Cabut Role dari Pengguna (Delete)
* **Method**: `DELETE`
* **Endpoint**: `/users/:id/roles/:roleId`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:User`
* **Response (200 OK)**:
```json
{
  "message": "Role berhasil dicabut dari user"
}
```

---

## 10. Peran & Assign Permission (Roles)

Semua endpoint pada modul ini dilindungi oleh `JwtAuthGuard` dan `PermissionsGuard` dengan permission `manage` pada subject `Role`.

### 10.1 Tambah Role
* **Method**: `POST`
* **Endpoint**: `/roles`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Request Body**:
```json
{
  "name": "pharmacist",
  "description": "Apoteker Klinik"
}
```
* **Response (201 Created)**:
```json
{
  "id": "a1b2c3d4-0000-4000-8000-000000000002",
  "name": "pharmacist",
  "description": "Apoteker Klinik",
  "isActive": true
}
```

### 10.2 Tampilkan Semua Role
* **Method**: `GET`
* **Endpoint**: `/roles`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Response (200 OK)**: Mengembalikan daftar seluruh role beserta relasi `rolePermissions.permission`.

### 10.3 Detail Role
* **Method**: `GET`
* **Endpoint**: `/roles/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Response (200 OK)**: Mengembalikan detail role beserta daftar permission yang dimiliki.

### 10.4 Update Role
* **Method**: `PATCH`
* **Endpoint**: `/roles/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Request Body**:
```json
{
  "name": "senior_pharmacist",
  "description": "Apoteker Senior Klinik",
  "isActive": true
}
```

### 10.5 Hapus Role
* **Method**: `DELETE`
* **Endpoint**: `/roles/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Catatan**: Jika role masih digunakan oleh user, sistem mengembalikan `409 Conflict`.
* **Response (200 OK)**:
```json
{
  "message": "Role berhasil dihapus"
}
```

### 10.6 Assign Permission ke Role (Add)
* **Method**: `POST`
* **Endpoint**: `/roles/:id/permissions`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Request Body**:
```json
{
  "permissionId": "c1d2e3f4-0000-4000-8000-000000000003"
}
```
* **Response (201 Created)**:
```json
{
  "id": "d4c3b2a1-1234-4567-89ab-cdef01234567",
  "roleId": "a1b2c3d4-0000-4000-8000-000000000002",
  "permissionId": "c1d2e3f4-0000-4000-8000-000000000003"
}
```

### 10.7 Cabut Permission dari Role (Delete)
* **Method**: `DELETE`
* **Endpoint**: `/roles/:id/permissions/:permissionId`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Role`
* **Response (200 OK)**:
```json
{
  "message": "Permission berhasil dicabut dari role"
}
```

---

## 11. Hak Akses (Permissions)

Semua endpoint pada modul ini dilindungi oleh `JwtAuthGuard` dan `PermissionsGuard` dengan permission `manage` pada subject `Permission`.

### 11.1 Tambah Permission
* **Method**: `POST`
* **Endpoint**: `/permissions`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Permission`
* **Request Body**:
```json
{
  "action": "read",
  "subject": "Medicine",
  "conditions": null,
  "inverted": false,
  "description": "Melihat data obat"
}
```
* **Response (201 Created)**:
```json
{
  "id": "c1d2e3f4-0000-4000-8000-000000000003",
  "action": "read",
  "subject": "Medicine",
  "conditions": null,
  "inverted": false,
  "description": "Melihat data obat"
}
```

### 11.2 Tampilkan Semua Permission
* **Method**: `GET`
* **Endpoint**: `/permissions`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Permission`
* **Response (200 OK)**: Mengembalikan daftar seluruh permission diurutkan berdasarkan `subject` dan `action`.

### 11.3 Detail Permission
* **Method**: `GET`
* **Endpoint**: `/permissions/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Permission`

### 11.4 Update Permission
* **Method**: `PATCH`
* **Endpoint**: `/permissions/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Permission`
* **Request Body**:
```json
{
  "action": "manage",
  "subject": "Medicine",
  "description": "Mengelola data obat"
}
```

### 11.5 Hapus Permission
* **Method**: `DELETE`
* **Endpoint**: `/permissions/:id`
* **Header**: `Authorization: Bearer <token>`
* **Permission**: `manage:Permission`
* **Catatan**: Jika permission masih digunakan oleh role, sistem mengembalikan `409 Conflict`.
* **Response (200 OK)**:
```json
{
  "message": "Permission berhasil dihapus"
}
```

---

## 12. Ringkasan Seluruh Endpoint

| Modul | Method | Endpoint | Auth | Deskripsi |
| :--- | :---: | :--- | :---: | :--- |
| **Auth** | `POST` | `/auth/register` | Public | Registrasi akun staf/admin baru |
| **Auth** | `POST` | `/auth/login` | Public | Login dan mendapatkan JWT token |
| **Auth** | `GET` | `/auth/profile` | Bearer | Mendapatkan profil staf yang sedang login |
| **Departments** | `POST` | `/departments` | Bearer | Menambahkan departemen/poli baru |
| **Departments** | `GET` | `/departments` | Bearer | Mendapatkan seluruh departemen |
| **Departments** | `GET` | `/departments/:id` | Bearer | Mendapatkan detail departemen & dokter |
| **Departments** | `PATCH`| `/departments/:id` | Bearer | Mengubah data departemen |
| **Departments** | `DELETE`| `/departments/:id` | Bearer | Menghapus departemen |
| **Doctors** | `POST` | `/doctors` | Bearer | Mendaftarkan dokter baru |
| **Doctors** | `GET` | `/doctors` | Bearer | Daftar seluruh dokter (filter: `?department_id=`) |
| **Doctors** | `GET` | `/doctors/:id` | Bearer | Detail dokter & janji temu |
| **Doctors** | `PATCH`| `/doctors/:id` | Bearer | Mengubah data dokter |
| **Doctors** | `DELETE`| `/doctors/:id` | Bearer | Menghapus dokter |
| **Patients** | `POST` | `/patients` | Bearer | Mendaftarkan data pasien fiktif baru |
| **Patients** | `GET` | `/patients` | Bearer | Daftar seluruh pasien (filter: `?search=`) |
| **Patients** | `GET` | `/patients/:id` | Bearer | Detail pasien & riwayat kunjungannya |
| **Patients** | `PATCH`| `/patients/:id` | Bearer | Mengubah data pasien |
| **Patients** | `DELETE`| `/patients/:id` | Bearer | Menghapus data pasien |
| **Appointments** | `POST` | `/appointments` | Bearer | Membuat jadwal janji temu baru |
| **Appointments** | `GET` | `/appointments` | Bearer | Daftar janji temu (filter: `status`, `doctor_id`, `patient_id`) |
| **Appointments** | `GET` | `/appointments/:id` | Bearer | Detail janji temu & rekam medis |
| **Appointments** | `PATCH`| `/appointments/:id` | Bearer | Mengubah jadwal janji temu / dokter |
| **Appointments** | `PATCH`| `/appointments/:id/status` | Bearer | Mengubah status janji temu |
| **Appointments** | `DELETE`| `/appointments/:id` | Bearer | Membatalkan / menghapus janji temu |
| **Medical Records** | `POST` | `/medical-records` | Bearer | Menyimpan catatan hasil kunjungan pasien |
| **Medical Records** | `GET` | `/medical-records` | Bearer | Menampilkan seluruh catatan kunjungan (filter: `?patient_id=`) |
| **Medical Records** | `GET` | `/medical-records/:id` | Bearer | Menampilkan detail catatan kunjungan |
| **Medical Records** | `PATCH`| `/medical-records/:id` | Bearer | Mengubah catatan kunjungan |
| **Medical Records** | `DELETE`| `/medical-records/:id` | Bearer | Menghapus catatan kunjungan |
| **Users** | `POST` | `/users` | Bearer (`manage:User`) | Menambahkan pengguna baru |
| **Users** | `GET` | `/users` | Bearer (`manage:User`) | Daftar seluruh pengguna |
| **Users** | `GET` | `/users/:id` | Bearer (`manage:User`) | Detail pengguna |
| **Users** | `PATCH` | `/users/:id` | Bearer (`manage:User`) | Mengubah data pengguna |
| **Users** | `DELETE` | `/users/:id` | Bearer (`manage:User`) | Menghapus pengguna |
| **Users** | `POST` | `/users/:id/roles` | Bearer (`manage:User`) | Assign role ke pengguna |
| **Users** | `DELETE` | `/users/:id/roles/:roleId` | Bearer (`manage:User`) | Mencabut role dari pengguna |
| **Roles** | `POST` | `/roles` | Bearer (`manage:Role`) | Menambahkan role baru |
| **Roles** | `GET` | `/roles` | Bearer (`manage:Role`) | Daftar seluruh role & permission |
| **Roles** | `GET` | `/roles/:id` | Bearer (`manage:Role`) | Detail role & permission |
| **Roles** | `PATCH` | `/roles/:id` | Bearer (`manage:Role`) | Mengubah data role |
| **Roles** | `DELETE` | `/roles/:id` | Bearer (`manage:Role`) | Menghapus role |
| **Roles** | `POST` | `/roles/:id/permissions` | Bearer (`manage:Role`) | Assign permission ke role |
| **Roles** | `DELETE` | `/roles/:id/permissions/:permissionId` | Bearer (`manage:Role`) | Mencabut permission dari role |
| **Permissions** | `POST` | `/permissions` | Bearer (`manage:Permission`) | Menambahkan permission baru |
| **Permissions** | `GET` | `/permissions` | Bearer (`manage:Permission`) | Daftar seluruh permission |
| **Permissions** | `GET` | `/permissions/:id` | Bearer (`manage:Permission`) | Detail permission |
| **Permissions** | `PATCH` | `/permissions/:id` | Bearer (`manage:Permission`) | Mengubah data permission |
| **Permissions** | `DELETE` | `/permissions/:id` | Bearer (`manage:Permission`) | Menghapus permission |

---

## 13. Panduan Data Uji (Data Pasien Fiktif)

Sesuai instruksi soal, mahasiswa wajib menggunakan data fiktif. Berikut adalah contoh data uji yang telah disiapkan pada Postman Collection:

* **Departemen**:
  * Poli Umum (`Poli pemeriksaan kesehatan dasar dan konsultasi dokter umum`)
  * Poli Gigi & Mulut (`Poli perawatan, pencabutan, dan penambalan gigi`)
  * Poli Anak (`Poli konsultasi kesehatan anak dan tumbuh kembang balita`)
* **Dokter**:
  * dr. Andi Pratama (Poli Umum)
  * drg. Maya Kartika, Sp.KG (Poli Gigi & Mulut)
  * dr. Rina Wijaya, Sp.A (Poli Anak)
* **Pasien Fiktif**:
  * Budi Santoso (Laki-laki, 1994-06-15, Jl. Merdeka No. 45 Jakarta)
  * Siti Nurhaliza (Perempuan, 1998-11-20, Jl. Anggrek No. 12 Bandung)
  * Rizky Ramadhan (Laki-laki, 2018-03-10, Jl. Melati No. 8 Surabaya)
