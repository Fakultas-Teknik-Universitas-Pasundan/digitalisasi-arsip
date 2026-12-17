# 📜 API Contract Specification — Digitalisasi Arsip FT Unpas

> **Version:** 4.0.0 (Master Backend Revision)  
> **Base URL:** `http://localhost:8000` (Local) / `https://api-arsip.ft-unpas.ac.id` (Production)  
> **Interactive Swagger UI:** `http://localhost:8000/api/documentation`  
> **Security Level:** Production-Ready (Rate Limiting, Account Lockout, CSRF/Sanctum Auth, RBAC)

---

## 📑 Daftar Isi
1. [Standar Protokol & Autentikasi](#1-standar-protokol--autentikasi)
2. [Format Standar Respons JSON (Envelope)](#2-format-standar-respons-json-envelope)
3. [Daftar Enum & Master Constants](#3-daftar-enum--master-constants)
4. [Spesifikasi Endpoint API](#4-spesifikasi-endpoint-api)
   - [4.1 Autentikasi & Sesi](#41-autentikasi--sesi)
   - [4.2 Notifikasi Sistem (UC-13)](#42-notifikasi-sistem-uc-13)
   - [4.3 Pengaturan Sistem (UC-14)](#43-pengaturan-sistem-uc-14)
   - [4.4 Master Data Prodi & Tipe Dokumen (UC-15)](#44-master-data-prodi--tipe-dokumen-uc-15)
   - [4.5 Manajemen Pengguna (UC-01)](#45-manajemen-pengguna-uc-01)
   - [4.6 Manajemen & Verifikasi Dokumen (UC-04, 06, 07, 08, 10)](#46-manajemen--verifikasi-dokumen-uc-04-06-07-08-10)
   - [4.7 Log Aktivitas / Audit Log (UC-03)](#47-log-aktivitas--audit-log-uc-03)
   - [4.8 Laporan & Analitik Performa QC (UC-09, UC-16)](#48-laporan--analitik-performa-qc-uc-09-uc-16)
5. [Status Code & Penanganan Error](#5-status-code--penanganan-error)

---

## 1. Standar Protokol & Autentikasi

### A. Mekanisme Autentikasi Sesi (SPA / Next.js)
API ini menggunakan **Laravel Sanctum Stateful Session Authentication** dengan perlindungan CSRF.

**Header Wajib untuk Setiap Request:**
```http
Accept: application/json
Content-Type: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: <nilai-dari-cookie-XSRF-TOKEN>
```

**Alur Autentikasi SPA:**
1. **Inisialisasi CSRF:** `GET /sanctum/csrf-cookie` (Mendapatkan cookie `XSRF-TOKEN` dan `laravel_session`).
2. **Login:** `POST /api/auth/login` dengan `{ "email": "...", "password": "..." }`.
3. **Cek Sesi:** `GET /api/auth/me` untuk mendapatkan informasi profil user yang sedang aktif.
4. **Logout:** `POST /api/auth/logout` untuk menghapus sesi dan cookie.
5. **Ubah Password:** `POST /api/auth/change-password` dengan password lama dan password baru (butuh sesi aktif).

### B. Matriks Hak Akses (Role-Based Access Control)
| Role | Deskripsi & Hak Akses |
| :--- | :--- |
| **`manager`** | Full Access: Manajemen user, system settings, master data, seluruh dokumen (termasuk ubah metadata dokumen dengan status apa pun), laporan, analitik QC, dan audit log. |
| **`uploader`** | Upload dokumen baru, edit & hapus dokumen milik sendiri yang berstatus ditolak (*rejected*), melihat notifikasi sendiri. |
| **`qc`** | Melihat antrean verifikasi dokumen (*pending*), memverifikasi/menolak dokumen dengan catatan revisi, melihat notifikasi. |
| **`sbap`** | Mencari, melihat detail, dan mengunduh (*single/bulk ZIP*) dokumen yang telah berstatus terverifikasi (*verified*). |

---

## 2. Format Standar Respons JSON (Envelope)

### A. Respons Sukses Single Object / Resource
```json
{
  "message": "Operasi berhasil dilakukan.",
  "data": { ... }
}
```

### B. Respons Sukses List dengan Pagination
```json
{
  "message": "Daftar berhasil diambil.",
  "data": [
    { ... },
    { ... }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 5,
    "per_page": 15,
    "total": 72
  }
}
```

> [!NOTE]
> Bentuk **baku** respons sukses adalah `{ message, data }` (dan `meta` bila paginasi), **tanpa** field `status`.
> Hanya beberapa endpoint master-data (`GET/POST /api/prodis`, `GET /api/document-types`, `GET/PUT /api/system-settings`) yang **tambahan** menyertakan `"status": "success"`. Klien tidak boleh bergantung pada keberadaan field `status`. 

### C. Respons Validasi Gagal (HTTP 422 Unprocessable Entity)
```json
{
  "message": "The given data was invalid.",
  "errors": {
    "email": [
      "Email sudah terdaftar dalam sistem."
    ],
    "file": [
      "Ukuran file tidak boleh melebihi 5MB."
    ]
  }
}
```

### D. Respons Error Umum (HTTP 401, 403, 404, 429, 500)
```json
{
  "message": "This action is unauthorized."
}
```

---

## 3. Daftar Enum & Master Constants

### `UserRole`
* `manager` — Administrator / Kepala Bagian
* `uploader` — Staf Pengunggah Arsip Prodi
* `qc` — Staf Quality Control / Verifikator
* `sbap` — Staf Bagian Administrasi Akademik

### `DocumentType`
* `nilai` — Berkas Nilai Mata Kuliah
* `transkrip` — Transkrip Akademik
* `ijazah` — Salinan Ijazah
* `berita_acara_sidang` — Berita Acara Sidang Sarjana (BAS)

### `DocumentStatus`
* `menunggu verifikasi` — Baru diunggah / Menunggu tinjauan QC
* `terverifikasi` — Disetujui oleh QC / Manager
* `tidak terverifikasi` — Ditolak oleh QC / Memerlukan perbaikan

> [!NOTE]
> Nilai enum disimpan **dengan spasi** (contoh: `menunggu verifikasi`), bukan underscore. Gunakan nilai persis ini saat mengirim `status` (query filter maupun body verifikasi). Namun pada **respons** objek dokumen, field `status` ditampilkan sebagai **label** berhuruf kapital di awal (contoh: `"Tidak Terverifikasi"`), bukan nilai enum mentah.

---

## 4. Spesifikasi Endpoint API

---

### 4.1 Autentikasi & Sesi

#### `POST /api/auth/login`
* **Deskripsi:** Autentikasi pengguna ke dalam sistem (Proteksi rate limit 75 req/menit & account lockout 5x failed).
* **Akses:** Public
* **Request Body:**
```json
{
  "email": "manager@test.com",
  "password": "password123",
  "remember": true
}
```
* **Response 200 OK:**
```json
{
  "message": "Login berhasil.",
  "data": {
    "user": {
      "id": 1,
      "name": "Manager Akademik",
      "email": "manager@test.com",
      "nip": "198001012005011001",
      "role": "manager",
      "last_seen_at": "2026-08-21T01:00:00.000000Z",
      "created_at": "2026-01-14T04:00:00.000000Z",
      "updated_at": "2026-08-21T01:00:00.000000Z"
    }
  }
}
```

#### `POST /api/auth/check-email`
* **Deskripsi:** Memeriksa apakah email tersedia atau sudah digunakan.
* **Akses:** Public
* **Request Body:** `{ "email": "user@test.com" }`
* **Response 200 OK:**
```json
{
  "available": true,
  "message": "Email tersedia."
}
```

#### `GET /api/auth/me`
* **Deskripsi:** Mengambil informasi profil pengguna yang sedang login.
* **Akses:** Authenticated
* **Response 200 OK:**
```json
{
  "message": "Profil pengguna berhasil diambil.",
  "data": {
    "id": 1,
    "name": "Manager Akademik",
    "email": "manager@test.com",
    "nip": "198001012005011001",
    "role": "manager",
    "last_seen_at": "2026-08-21T01:00:00.000000Z"
  }
}
```

#### `POST /api/auth/logout`
* **Deskripsi:** Mengakhiri sesi pengguna aktif dan menginvaliasi session cookie.
* **Akses:** Authenticated
* **Response 200 OK:**
```json
{
  "message": "Logout berhasil."
}
```

#### `POST /api/auth/change-password`
* **Deskripsi:** Mengubah password pengguna yang sedang login. Password lama wajib benar. Sesi yang sedang aktif tetap berlaku setelah password diubah.
* **Akses:** Authenticated (semua role)
* **Request Body:**
```json
{
  "current_password": "password",
  "password": "PasswordBaru123",
  "password_confirmation": "PasswordBaru123"
}
```
* **Aturan Validasi:**
  * `current_password`: required, string, harus cocok dengan password saat ini (dicek di controller, bukan di FormRequest).
  * `password`: required, string, minimal 8 karakter, harus sama dengan `password_confirmation`, dan harus berbeda dari `current_password`.
* **Response 200 OK:**
```json
{
  "message": "Password berhasil diubah."
}
```
* **Response 422** (password lama salah):
```json
{
  "message": "Password lama tidak sesuai.",
  "errors": {
    "current_password": [
      "Password lama tidak sesuai."
    ]
  }
}
```
* **Response 422** (validasi field gagal):
```json
{
  "message": "Password baru minimal 8 karakter. (pesan mengikuti jenis kesalahan)",
  "errors": {
    "password": [
      "Password baru minimal 8 karakter."
    ]
  }
}
```
  * Pesan lain: `Password lama wajib diisi.`, `Password baru wajib diisi.`, `Konfirmasi password baru tidak cocok.`, `Password baru harus berbeda dari password lama.`
* **Response 401 Unauthenticated:** Sesi tidak aktif.
* **Catatan:** Perubahan dicatat di audit log dengan action `change_password` (`user_id`, `email`, `ip_address`).

---

### 4.2 Notifikasi Sistem (UC-13)

#### `GET /api/notifications`
* **Deskripsi:** Mengambil daftar notifikasi pengguna terautentikasi.
* **Akses:** Authenticated
* **Query Params:**
  * `unread_only` (optional, boolean): `true` untuk hanya menampilkan yang belum dibaca.
  * `per_page` (optional, integer): default `15`.
  * `page` (optional, integer): default `1`.
* **Response 200 OK:**
```json
{
  "message": "Daftar notifikasi berhasil diambil.",
  "data": [
    {
      "id": "d3b07384-d113-4a18-971c-99d821217e94",
      "user_id": 2,
      "title": "Dokumen Diverifikasi",
      "message": "Dokumen 'Nilai_Pemrograman_Web.pdf' telah diverifikasi dan disetujui.",
      "type": "document_verified",
      "action_url": "/documents/12",
      "read_at": null,
      "created_at": "2026-08-21T00:30:00.000000Z",
      "updated_at": "2026-08-21T00:30:00.000000Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 15,
    "total": 1,
    "unread_count": 1
  }
}
```

#### `GET /api/notifications/unread-count`
* **Deskripsi:** Mengambil jumlah total notifikasi yang belum dibaca untuk badge navbar.
* **Akses:** Authenticated
* **Response 200 OK:**
```json
{
  "message": "Jumlah notifikasi belum dibaca berhasil diambil.",
  "unread_count": 3
}
```

#### `PATCH /api/notifications/{id}/read`
* **Deskripsi:** Menandai 1 notifikasi spesifik sebagai sudah dibaca (`read_at` diisi timestamp).
* **Akses:** Authenticated (Hanya pemilik notifikasi)
* **Response 200 OK:**
```json
{
  "message": "Notifikasi berhasil ditandai sebagai sudah dibaca.",
  "data": {
    "id": "d3b07384-d113-4a18-971c-99d821217e94",
    "read_at": "2026-08-21T01:10:00.000000Z"
  }
}
```

#### `POST /api/notifications/mark-all-read`
* **Deskripsi:** Menandai seluruh notifikasi milik pengguna menjadi sudah dibaca.
* **Akses:** Authenticated
* **Response 200 OK:**
```json
{
  "message": "Semua notifikasi berhasil ditandai sebagai sudah dibaca."
}
```

#### `DELETE /api/notifications/{id}`
* **Deskripsi:** Menghapus satu notifikasi.
* **Akses:** Authenticated (Hanya pemilik notifikasi)
* **Response 200 OK:**
```json
{
  "message": "Notifikasi berhasil dihapus."
}
```

---

### 4.3 Pengaturan Sistem (UC-14)

#### `GET /api/system-settings`
* **Deskripsi:** Mengambil konfigurasi sistem dalam bentuk key-value map dan array detail.
* **Akses:** Authenticated
* **Query Params:** `group` (optional, string): Filter nama grup (contoh: `upload`, `app`).
* **Response 200 OK:**
```json
{
  "status": "success",
  "data": {
    "max_upload_size_mb": "10",
    "allowed_file_types": "pdf",
    "app_name": "Digitalisasi Arsip FT Unpas",
    "maintenance_mode": "false"
  },
  "details": [
    {
      "id": 1,
      "key": "max_upload_size_mb",
      "value": "10",
      "group_name": "upload",
      "description": "Maksimal ukuran upload berkas dalam MB",
      "updated_by": 1,
      "updated_at": "2026-08-21T00:00:00.000000Z"
    }
  ]
}
```

#### `PUT /api/system-settings`
* **Deskripsi:** Memperbarui kumpulan pengaturan sistem secara massal.
* **Akses:** Manager only (`role: manager`)
* **Request Body:**
```json
{
  "settings": [
    { "key": "max_upload_size_mb", "value": "15" },
    { "key": "maintenance_mode", "value": "false" }
  ]
}
```
* **Response 200 OK:**
```json
{
  "status": "success",
  "message": "Pengaturan sistem berhasil diperbarui.",
  "data": [
    {
      "id": 1,
      "key": "max_upload_size_mb",
      "value": "15",
      "group_name": "upload",
      "updated_by": 1,
      "updated_at": "2026-08-21T01:15:00.000000Z"
    }
  ]
}
```

---

### 4.4 Master Data Prodi & Tipe Dokumen (UC-15)

#### `GET /api/prodis`
* **Deskripsi:** Mengambil daftar program studi aktif di Fakultas Teknik.
* **Akses:** Authenticated
* **Response 200 OK:**
```json
{
  "status": "success",
  "data": [
    { "id": 1, "code": "IF", "name": "Teknik Informatika", "degree": "S1", "is_active": true },
    { "id": 2, "code": "TP", "name": "Teknologi Pangan", "degree": "S1", "is_active": true },
    { "id": 3, "code": "TI", "name": "Teknik Industri", "degree": "S1", "is_active": true },
    { "id": 4, "code": "TM", "name": "Teknik Mesin", "degree": "S1", "is_active": true },
    { "id": 5, "code": "TL", "name": "Teknik Lingkungan", "degree": "S1", "is_active": true },
    { "id": 6, "code": "PWK", "name": "Perencanaan Wilayah dan Kota", "degree": "S1", "is_active": true }
  ]
}
```

#### `POST /api/prodis`
* **Deskripsi:** Menambahkan program studi baru ke master data.
* **Akses:** Manager only
* **Request Body:**
```json
{
  "code": "TS",
  "name": "Teknik Sipil",
  "degree": "S1",
  "is_active": true
}
```
* **Response 201 Created:**
```json
{
  "status": "success",
  "message": "Program Studi berhasil ditambahkan.",
  "data": {
    "id": 7,
    "code": "TS",
    "name": "Teknik Sipil",
    "degree": "S1",
    "is_active": true,
    "created_at": "2026-08-21T01:20:00.000000Z",
    "updated_at": "2026-08-21T01:20:00.000000Z"
  }
}
```

#### `GET /api/document-types`
* **Deskripsi:** Mengambil daftar jenis dokumen yang didukung sistem.
* **Akses:** Authenticated
* **Response 200 OK:**
```json
{
  "status": "success",
  "data": [
    { "id": 1, "code": "nilai", "name": "Nilai", "requires_verification": true },
    { "id": 2, "code": "transkrip", "name": "Transkrip", "requires_verification": true },
    { "id": 3, "code": "ijazah", "name": "Ijazah", "requires_verification": true },
    { "id": 4, "code": "berita_acara_sidang", "name": "Berita Acara Sidang", "requires_verification": true }
  ]
}
```

---

### 4.5 Manajemen Pengguna (UC-01)

#### `GET /api/users`
* **Deskripsi:** Mengambil daftar seluruh staf pengguna sistem dengan filter dan paginasi.
* **Akses:** Manager only
* **Query Params:** `role`, `search`, `per_page`, `page`.
* **Response 200 OK:**
```json
{
  "message": "Daftar pengguna berhasil diambil.",
  "data": [
    {
      "id": 2,
      "name": "Staf Uploader IF",
      "email": "uploader_if@test.com",
      "nip": "198502022010011002",
      "role": "uploader",
      "last_seen_at": "2026-08-21T01:05:00.000000Z",
      "created_at": "2026-01-14T04:00:00.000000Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 2,
    "per_page": 15,
    "total": 18
  }
}
```

#### `GET /api/users/statistics`
* **Deskripsi:** Ringkasan statistik jumlah total, staf aktif (login dalam 30 hari), dan staf baru.
* **Akses:** Manager only
* **Response 200 OK:**
```json
{
  "message": "Statistik pengguna berhasil diambil.",
  "data": {
    "total_users": 18,
    "active_users": 14,
    "new_users": 2
  }
}
```

#### `POST /api/users`
* **Deskripsi:** Membuat akun staf baru.
* **Akses:** Manager only
* **Request Body:**
```json
{
  "name": "Staf QC Baru",
  "email": "qc_baru@test.com",
  "nip": "199003032015011003",
  "password": "Password123!",
  "role": "qc"
}
```
* **Response 201 Created**

#### `POST /api/users/delete-multiple`
* **Deskripsi:** Menghapus beberapa pengguna sekaligus (proteksi: manager tidak bisa menghapus akun sendiri). Atomik: jika salah satu user masih memiliki dokumen, seluruh penghapusan dibatalkan.
* **Akses:** Manager only
* **Request Body:** `{ "ids": [5, 6, 7] }`
* **Response 200 OK:**
```json
{
  "message": "3 pengguna berhasil dihapus."
}
```
* **Response 422** (salah satu user masih memiliki dokumen — arsip institusi tidak boleh ikut terhapus):
```json
{
  "message": "Pengguna masih memiliki 2 dokumen dan tidak dapat dihapus.",
  "errors": { "user_id": ["Pengguna masih memiliki 2 dokumen dan tidak dapat dihapus."] }
}
```

#### `GET /api/users/{id}`
* **Deskripsi:** Mengambil detail satu pengguna berdasarkan ID.
* **Akses:** Manager only
* **Response 200 OK:**
```json
{
  "message": "Detail pengguna berhasil diambil.",
  "data": {
    "id": 2,
    "name": "Staf Uploader IF",
    "email": "uploader_if@test.com",
    "nip": "198502022010011002",
    "role": "uploader",
    "last_seen_at": "2026-08-21T01:05:00.000000Z",
    "created_at": "2026-01-14T04:00:00.000000Z"
  }
}
```

#### `PUT /api/users/{id}`
* **Deskripsi:** Memperbarui data akun staf (nama, email, nip, role, dan opsional password).
* **Akses:** Manager only
* **Request Body:**
```json
{
  "name": "Staf QC Diperbarui",
  "email": "qc_baru@test.com",
  "nip": "199003032015011003",
  "role": "qc",
  "password": "PasswordBaru123!"
}
```
* **Response 200 OK:**
```json
{
  "message": "Pengguna berhasil diperbarui.",
  "data": {
    "id": 2,
    "name": "Staf QC Diperbarui",
    "email": "qc_baru@test.com",
    "nip": "199003032015011003",
    "role": "qc"
  }
}
```

#### `DELETE /api/users/{id}`
* **Deskripsi:** Menghapus satu akun pengguna (dengan proteksi: manager tidak dapat menghapus akun sendiri, akan mengembalikan 422). User yang masih memiliki dokumen arsip **tidak dapat dihapus** (422) — dokumen institusi tidak boleh terhapus bersama akun uploader-nya.
* **Akses:** Manager only
* **Response 200 OK:**
```json
{
  "message": "Pengguna berhasil dihapus."
}
```
* **Response 422** (user masih memiliki dokumen):
```json
{
  "message": "Pengguna masih memiliki 2 dokumen dan tidak dapat dihapus.",
  "errors": { "user_id": ["Pengguna masih memiliki 2 dokumen dan tidak dapat dihapus."] }
}
```

---

### 4.6 Manajemen & Verifikasi Dokumen (UC-04, 06, 07, 08, 10)

#### `GET /api/documents`
* **Deskripsi:** Mengambil daftar dokumen arsip dengan dukungan multi-kriteria filtering lengkap.
* **Akses:** Authenticated (Manager/QC melihat semua status, Uploader hanya melihat dokumen miliknya, **SBAP hanya melihat metadata dokumen berstatus `terverifikasi`** — filter `status` dari request diabaikan untuk SBAP).
* **Query Params:**
  * `document_type`: `nilai` | `transkrip` | `ijazah` | `berita_acara_sidang`
  * `prodi`: Nama prodi (contoh: `Teknik Informatika`)
  * `status`: `menunggu verifikasi` | `terverifikasi` | `tidak terverifikasi`
  * `tahun_ajaran`: (contoh: `2024/2025`)
  * `mata_kuliah`: (pencarian teks mata kuliah)
  * `tahun_lulus`: (contoh: `2024`)
  * `npm`: (NPM mahasiswa)
  * `date_from`, `date_to`: Rentang tanggal upload
  * `search`: Pencarian umum
  * `per_page`, `page`
* **Response 200 OK:** List dokumen + `meta` paginasi.

#### `GET /api/documents/pending`
* **Deskripsi:** Antrean dokumen yang sedang menunggu verifikasi QC (diurutkan secara FIFO / terlama dulu).
* **Akses:** QC & Manager
* **Response 200 OK:** List dokumen dengan status `menunggu verifikasi`.

#### `GET /api/documents/statistics`
* **Deskripsi:** Statistik dokumen total, terverifikasi, pending, ditolak, dan breakdown per tipe dokumen.
* **Akses:** Manager, QC & Uploader (SBAP mendapat **403** sampai ada keputusan bisnis berbeda).
* **Response 200 OK:**
```json
{
  "message": "Statistik dokumen berhasil diambil.",
  "data": {
    "total_documents": 240,
    "verified_documents": 190,
    "pending_documents": 35,
    "rejected_documents": 15,
    "by_document_type": {
      "nilai": 120,
      "transkrip": 50,
      "ijazah": 45,
      "berita_acara_sidang": 25
    }
  }
}
```

#### `POST /api/documents` (Upload Dokumen)
* **Deskripsi:** Mengunggah berkas arsip PDF baru beserta metadata wajibnya.
* **Akses:** Uploader & Manager
* **Content-Type:** `multipart/form-data`
* **Form Fields:**
  * `file` (File PDF, max 5MB, required)
  * `document_type` (`nilai` | `transkrip` | `ijazah` | `berita_acara_sidang`, required)
  * `prodi` (string, required)
  * *Metadata Dokumen Nilai:* `tahun_ajaran`, `mata_kuliah`, `kelas` (required jika tipe `nilai`)
  * *Metadata Ijazah/Transkrip/BAS:* `tahun_lulus`, `npm` (required jika tipe `ijazah`/`transkrip`/`berita_acara_sidang`)
* **Response 201 Created**

#### `GET /api/documents/{id}`
* **Deskripsi:** Mengambil detail satu dokumen beserta relasi uploader dan verifier.
* **Akses:** Authenticated (policy `view`: Uploader hanya dokumen miliknya; Manager/QC semua status; **SBAP hanya dokumen berstatus `terverifikasi`** — 403 untuk status lain).
* **Response 200 OK:**
```json
{
  "message": "Detail dokumen berhasil diambil.",
  "data": { "id": 12, "file_name": "Nilai_Struktur_Data.pdf", "status": "Menunggu Verifikasi" }
}
```

#### `PUT /api/documents/{id}`
* **Deskripsi:** Memperbarui metadata dokumen. File dan `document_type` tidak dapat diubah. Setelah update berhasil, status selalu direset ke `menunggu verifikasi` dan metadata verifikasi (`verified_by`, `verified_at`, `verification_note`) dikosongkan.
* **Akses:**
  * **Manager**: boleh mengubah dokumen dengan status apa pun (`menunggu verifikasi`, `terverifikasi`, `tidak terverifikasi`).
  * **Uploader**: hanya dokumen miliknya sendiri **dan** berstatus `tidak terverifikasi`. Dokumen miliknya yang berstatus `menunggu verifikasi` atau `terverifikasi` menghasilkan `422`. Dokumen milik user lain menghasilkan `403`.
  * **QC & SBAP**: `403 Forbidden`.
* **Field yang dapat diubah (semua opsional, minimal satu):**
  * Semua jenis dokumen: `prodi` (harus salah satu nilai enum `Prodi`).
  * `nilai`: `tahun_ajaran`, `mata_kuliah`, `kelas`.
  * `ijazah`, `transkrip`, `berita_acara_sidang`: `npm`, `tahun_lulus`.
  * `file` dan `document_type` ditolak dengan `422` bila dikirim.
* **Request Body (contoh dokumen `nilai`):**
```json
{
  "prodi": "Teknik Informatika",
  "tahun_ajaran": "2024/2025",
  "mata_kuliah": "Struktur Data",
  "kelas": "A"
}
```
* **Response 200 OK:**
```json
{
  "message": "Dokumen berhasil diperbarui. Status direset ke menunggu verifikasi.",
  "data": { "id": 12, "status": "Menunggu Verifikasi", "verified_at": null }
}
```
* **Response 422 Unprocessable Entity (contoh):**
```json
{
  "message": "Dokumen yang sedang menunggu verifikasi tidak dapat diperbarui.",
  "errors": { "document": ["Dokumen yang sedang menunggu verifikasi tidak dapat diperbarui."] }
}
```
  * Metadata yang bentrok dengan dokumen lain (kombinasi unik yang sama) menghasilkan `422` dengan `errors.duplicate`, misalnya "Dokumen nilai dengan kombinasi tahun ajaran, prodi, mata kuliah, dan kelas yang sama sudah ada."
  * `errors.prodi` terisi bila nilai `prodi` bukan enum yang valid.
* **Audit:** Action `update_document` dicatat di audit log berisi field yang diubah dan `status_reset: menunggu verifikasi`.
* **State transition:**
```text
menunggu verifikasi / terverifikasi / tidak terverifikasi
      ↓  (update metadata, Manager)
menunggu verifikasi

tidak terverifikasi
      ↓  (update metadata, Uploader pemilik)
menunggu verifikasi
```

#### `DELETE /api/documents/{id}`
* **Deskripsi:** Menghapus dokumen secara *soft-delete* (pindah ke tempat sampah). Hanya dokumen berstatus `tidak terverifikasi` yang dapat dihapus.
* **Akses:** Uploader (dokumen miliknya) & Manager
* **Response 200 OK:**
```json
{
  "message": "Dokumen berhasil dihapus."
}
```

#### `POST /api/documents/delete-multiple`
* **Deskripsi:** Menghapus beberapa dokumen sekaligus secara *soft-delete*. Hanya dokumen berstatus `tidak terverifikasi` yang dapat dihapus.
* **Akses:** Uploader (dokumen miliknya) & Manager
* **Request Body:** `{ "ids": [5, 6, 7] }`
* **Response 200 OK:**
```json
{
  "message": "3 dokumen berhasil dihapus.",
  "deleted_count": 3
}
```

#### `PATCH /api/documents/{id}/verify` (Verifikasi Dokumen - UC-08)
* **Deskripsi:** Melakukan verifikasi dokumen (menyetujui atau menolak dengan catatan perbaikan). Otomatis memicu pembuatan notifikasi untuk uploader terkait.
* **Akses:** QC & Manager
* **Request Body:**
```json
{
  "status": "tidak terverifikasi",
  "verification_note": "Stempel dekanat pada lembar kedua buram, mohon scan ulang berkas asli."
}
```
* **Response 200 OK:** (field `status` pada objek data berupa **label**, contoh `Tidak Terverifikasi`)
```json
{
  "message": "Dokumen ditolak.",
  "data": {
    "id": 12,
    "status": "Tidak Terverifikasi",
    "verification_note": "Stempel dekanat pada lembar kedua buram, mohon scan ulang berkas asli.",
    "verified_by_name": "QC Verifikator 1",
    "verified_at": "2026-08-21T01:25:00.000000Z"
  }
}
```
> `message` bernilai `"Dokumen berhasil diverifikasi."` bila `status` permintaan adalah `terverifikasi`, dan `"Dokumen ditolak."` bila `tidak terverifikasi`.

#### `POST /api/documents/{id}/revoke-verification` (Batalkan Verifikasi)
* **Deskripsi:** Membatalkan verifikasi dokumen yang sudah `terverifikasi` — untuk koreksi human error (QC salah verifikasi, uploader salah unggah, atau dokumen perlu diperbaiki setelah disetujui). Status dikembalikan ke `menunggu verifikasi` dan seluruh metadata verifikasi (`verified_by`, `verified_at`, `verification_note`) dibersihkan, sehingga uploader dapat merevisi dokumen dan QC/Manager dapat memverifikasi ulang. Dokumen tetap aktif dan file fisik tidak diubah.
* **Akses:** Manager only (role lain → `403 Forbidden`)
* **Request Body (opsional):**
```json
{
  "reason": "Dokumen yang diverifikasi tidak sesuai."
}
```
  * `reason`: *optional*, string, maksimal 500 karakter. Dicatat di audit log bila diisi.
* **State transition:**
```text
terverifikasi
      ↓  (revoke, Manager)
menunggu verifikasi
```
  * `verified_by = null`, `verified_at = null`, `verification_note = null`
* **Audit:** Action `revoke_verification` dicatat di audit log (user manager, `document_id`, `old_status: terverifikasi`, `new_status: menunggu verifikasi`, `reason` bila ada, waktu aksi).
* **Response 200 OK:**
```json
{
  "message": "Verifikasi dokumen berhasil dibatalkan. Status dikembalikan ke menunggu verifikasi.",
  "data": {
    "id": 12,
    "status": "Menunggu Verifikasi",
    "verified_by_name": null,
    "verified_at": null,
    "verification_note": null
  }
}
```
* **Response 403 Forbidden** (bukan Manager):
```json
{
  "message": "This action is unauthorized."
}
```
* **Response 404 Not Found:** Dokumen tidak ditemukan.
* **Response 422 Unprocessable Entity** (dokumen tidak berstatus `terverifikasi` — mis. masih `menunggu verifikasi` atau sudah `tidak terverifikasi`):
```json
{
  "message": "Hanya dokumen dengan status terverifikasi yang dapat dibatalkan verifikasinya.",
  "errors": {
    "document": [
      "Hanya dokumen dengan status terverifikasi yang dapat dibatalkan verifikasinya."
    ]
  }
}
```
* **Catatan:** Setelah revoke, workflow normal berlaku kembali — dokumen kembali masuk antrean `/api/documents/pending` dan dapat diverifikasi ulang via `PATCH /api/documents/{id}/verify`.

#### `GET /api/documents/{id}/view`
* **Deskripsi:** Menampilkan/streaming file PDF secara inline di browser (untuk preview/verifikasi modal).
* **Akses:** Sama dengan aturan download:
  - Dokumen `terverifikasi`: semua role.
  - Dokumen belum terverifikasi: Manager (semua), Uploader (hanya miliknya sendiri), QC (hanya `menunggu verifikasi`), SBAP (tidak bisa).
* **Response:** Stream `application/pdf` dengan header `Content-Disposition: inline`.

#### `GET /api/documents/{id}/download`
* **Deskripsi:** Mengunduh file dokumen asli.
* **Akses:** SBAP & Manager (hanya untuk dokumen berstatus `terverifikasi`), Uploader (hanya untuk dokumen miliknya).
* **Response:** Stream `application/pdf` dengan header `Content-Disposition: attachment; filename="..."`.

#### `POST /api/documents/download-multiple`
* **Deskripsi:** Mengunduh beberapa dokumen terverifikasi sekaligus dalam 1 file arsip ZIP.
* **Akses:** SBAP & Manager
* **Request Body:** `{ "ids": [1, 2, 3] }`
* **Response:** Stream `application/zip`.

#### `GET /api/documents/trashed`
* **Deskripsi:** Mengambil daftar dokumen yang berada di tempat sampah (*soft-deleted*).
* **Akses:** Manager only
* **Query Params:** `document_type`, `search`, `per_page`, `page`.
* **Response 200 OK:**
```json
{
  "message": "Daftar dokumen terhapus berhasil diambil.",
  "data": [
    {
      "id": 15,
      "file_name": "Nilai_Struktur_Data.pdf",
      "document_type": "nilai",
      "prodi": "Teknik Informatika",
      "deleted_at": "2026-08-21T02:00:00.000000Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 15,
    "total": 1
  }
}
```

#### `POST /api/documents/{id}/restore`
* **Deskripsi:** Memulihkan dokumen yang telah di-soft-delete kembali ke status aktif.
* **Akses:** Manager only
* **Response 200 OK:**
```json
{
  "message": "Dokumen berhasil dipulihkan.",
  "data": {
    "id": 15,
    "file_name": "Nilai_Struktur_Data.pdf",
    "status": "Tidak Terverifikasi"
  }
}
```

#### `DELETE /api/documents/{id}/force-delete`
* **Deskripsi:** Menghapus data dokumen dari database dan menghapus file fisik PDF dari storage secara permanen.
* **Akses:** Manager only
* **Target:** Hanya dokumen yang sudah di-*soft-delete* (berada di tempat sampah, lihat `GET /api/documents/trashed`). Dokumen **aktif** tidak dapat di-force-delete — termasuk dokumen `terverifikasi`; untuk koreksi dokumen terverifikasi gunakan `POST /api/documents/{id}/revoke-verification`.
* **Response 200 OK:**
```json
{
  "message": "Dokumen berhasil dihapus permanen."
}
```
* **Response 404 Not Found:** Dokumen tidak ditemukan **atau** dokumen masih aktif (belum di-soft-delete):
```json
{
  "message": "Not Found."
}
```

---

### 4.7 Log Aktivitas / Audit Log (UC-03)

#### `GET /api/audit-logs`
* **Deskripsi:** Mengambil riwayat log seluruh aktivitas sistem (upload, update, delete, verify, reject, download, login).
* **Akses:** Manager only
* **Query Params:** `action`, `user_id`, `model_type`, `date_from`, `date_to`, `per_page`, `page`.
* **Response 200 OK:** Daftar audit logs + meta pagination.

#### `GET /api/audit-logs/statistics`
* **Deskripsi:** Statistik aktivitas total, aktivitas hari ini, breakdown tindakan, dan recent activities.
* **Akses:** Manager only

#### `GET /api/audit-logs/export`
* **Deskripsi:** Mengekspor riwayat log audit ke file format CSV/Excel.
* **Akses:** Manager only

---

### 4.8 Laporan & Analitik Performa QC (UC-09, UC-16)

#### `GET /api/reports/dashboard`
* **Deskripsi:** Ringkasan statistik laporan dan aktivitas dokumen untuk widget dashboard manajerial.
* **Akses:** Manager only

#### `POST /api/reports/generate`
* **Deskripsi:** Menghasilkan dokumen laporan resmi dalam format PDF atau Excel (XLSX/CSV).
* **Akses:** Manager only
* **Request Body:**
```json
{
  "type": "monthly",
  "period_start": "2026-08-01",
  "period_end": "2026-08-31",
  "format": "pdf",
  "style": "detailed",
  "content": ["upload_stats", "qc_metrics", "doc_status", "user_activity"]
}
```
* **Response:** File stream PDF (`application/pdf`) atau Excel (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`).

#### `GET /api/reports/qc-performance` (UC-16)
* **Deskripsi:** Analitik performa individual staf verifikator QC, volume verifikasi/penolakan, tingkat akurasi verifikasi, serta status keaktifan online staf.
* **Akses:** Manager only
* **Query Params:** `start_date`, `end_date`, `per_page`, `page`.
* **Response 200 OK:**
```json
{
  "summary": {
    "total_qc_staff": 4,
    "active_online_qc": 2,
    "total_verified": 190,
    "total_rejected": 15,
    "average_accuracy_rate": 92.68
  },
  "verifiers": [
    {
      "id": 3,
      "name": "Staf QC 1",
      "email": "qc1@test.com",
      "is_online": true,
      "last_seen_at": "2026-08-21T01:20:00.000000Z",
      "total_processed": 110,
      "verified_count": 102,
      "rejected_count": 8,
      "accuracy_rate": 92.73
    }
  ],
  "pagination": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 10,
    "total": 4
  },
  "period": {
    "start_date": "2026-01-01",
    "end_date": "2026-08-21"
  }
}
```

---

## 5. Status Code & Penanganan Error

| HTTP Status Code | Makna & Penggunaan | Contoh Kasus |
| :--- | :--- | :--- |
| **`200 OK`** | Permintaan berhasil diproses. | Mengambil list data, update sukses, preview file. |
| **`201 Created`** | Resource baru berhasil dibuat. | Upload dokumen, buat user baru, tambah prodi baru. |
| **`400 Bad Request`** | Parameter request salah / tidak valid. | Permintaan tidak memenuhi logika prasyarat. |
| **`401 Unauthenticated`** | Sesi belum login atau cookie tidak valid. | Belum login atau session expired. |
| **`403 Forbidden`** | Pengguna login tetapi tidak punya hak akses. | Uploader mencoba akses halaman manajemen user manager. |
| **`404 Not Found`** | Data ID atau route tidak ditemukan. | ID Dokumen tidak ada di database. |
| **`422 Unprocessable Entity`** | Validasi form request gagal. | Format email salah, file bukan PDF, ukuran > 5MB. |
| **`429 Too Many Requests`** | Melebihi batas rate limit login. | 75 request/menit terlampaui / akun terkunci 5 menit. |
| **`500 Server Error`** | Terjadi kendala internal server / database. | Error eksepsi storage / koneksi DB terputus. |
