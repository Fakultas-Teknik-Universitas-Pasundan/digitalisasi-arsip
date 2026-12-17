# 📋 Panduan Testing API dengan Postman

## ✅ Status: UPDATED v5.0 (November 2026)

| UC           | Fitur                                      | Tests | Status        |
| ------------ | ------------------------------------------ | ----- | ------------- |
| UC-01        | User Management                            | 16/16 | ✅ PASSED     |
| UC-02        | View Documents                             | 3/3   | ✅ PASSED     |
| UC-03        | Audit Log & Activity Monitoring            | 5/5   | ✅ PASSED     |
| UC-04        | Document Upload                            | 7/7   | ✅ PASSED     |
| UC-05        | View Status & Filter                       | 1/1   | ✅ PASSED     |
| UC-06        | Document Update                            | 3/3   | ✅ PASSED     |
| UC-07        | Document Delete, Trash & Restore           | 6/6   | ✅ PASSED     |
| UC-08        | Document Verification                      | 5/5   | ✅ PASSED     |
| UC-09        | Search & Filter Documents                  | 4/4   | ✅ PASSED     |
| UC-10        | Document Download & Bulk ZIP               | 5/5   | ✅ PASSED     |
| UC-11        | Reports & Export                           | 3/3   | ✅ PASSED     |
| UC-12        | Unique Validation                          | 2/2   | ✅ PASSED     |
| UC-13        | System Notifications                       | 5/5   | ✅ PASSED     |
| UC-14        | System Settings                            | 2/2   | ✅ PASSED     |
| UC-15        | Master Data (Prodi & Tipe)                 | 3/3   | ✅ PASSED     |
| UC-16        | QC Performance & Activity                  | 1/1   | ✅ PASSED     |
| **Security** | Rate Limit, Account Lockout, Audit         | 8/8   | ✅ PASSED     |

**Total Tests:** 79 Test Cases (350+ Assertions) | **Security Level:** Production-Ready 🔒
**API Version:** v5.0  
**Authentication:** Sanctum **Session-Cookie** (SPA) — cookie session + CSRF (`X-XSRF-TOKEN`)  
**Storage:** Cloudflare R2 (`Storage::disk('r2')`)

---

## 🗂️ Ringkasan Fitur

| Kategori               | Deskripsi                                                                        |
| ---------------------- | -------------------------------------------------------------------------------- |
| **Auth**               | Session-Cookie Sanctum, CSRF protection, rate-limit & account lockout            |
| **Storage**            | Cloudflare R2 (upload, download, view inline, ZIP, delete)                       |
| **Documents**          | CRUD, verifikasi, revoke, trash, restore, force-delete, statistics               |
| **Notifications**      | Per-user notifikasi real-time, unread badge, mark read                           |
| **System Settings**    | Konfigurasi global (storage limit, dll), Manager only                            |
| **Master Data**        | Prodi & Document Types (enum-driven)                                             |
| **Reports**            | PDF/XLSX/CSV, dashboard stats, QC performance                                    |
| **Audit Logs**         | Semua aktivitas sistem, filter, export CSV, statistik                            |

---

## 🛠️ Setup Awal

### 1. Jalankan Server Laravel

```bash
cd apps/api
php artisan serve
```

### 2. Setup Database

```bash
php artisan migrate:fresh
php artisan db:seed
```

### 3. Akun Testing

| Email               | Password   | Role     |
| ------------------- | ---------- | -------- |
| `manager@test.com`  | `password` | Manager  |
| `uploader@test.com` | `password` | Uploader |
| `qc@test.com`       | `password` | QC       |
| `sbap@test.com`     | `password` | SBAP     |

### 4. Postman Configuration (PENTING!)

> **💡 API menggunakan Sanctum Session-Cookie.** Setelah login, cookie `laravel_session` & `XSRF-TOKEN` otomatis tersimpan di Postman (Cookie jar). Untuk request state-changing (POST/PUT/PATCH/DELETE) wajib sertakan header `X-XSRF-TOKEN` dari cookie `XSRF-TOKEN`.

#### A. Buat Environment Variable

1. Klik **"Environments"** di sidebar kiri → **"+"** → nama: `Digitalisasi Arsip API`
2. Tambahkan variable: `xsrf_token` (nilai diisi otomatis via Test script di langkah 0.0)
3. **Aktifkan environment** dengan dropdown di kanan atas

#### B. Script Otomatis (Di request `GET /sanctum/csrf-cookie`, tab Tests):

```javascript
pm.environment.set("xsrf_token", pm.cookies.get("XSRF-TOKEN"));
```

#### C. Header Wajib untuk Semua Request Mutasi (POST/PUT/PATCH/DELETE):

```
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

---

## 🔐 STEP 0: Autentikasi (Sanctum Session-Cookie)

> **🔒 PENTING:** API menggunakan **cookie session** untuk autentikasi. Tidak ada Bearer token di response — sesi dijaga oleh cookie `laravel_session` + CSRF protection.

### ✅ 0.0 Ambil CSRF Cookie (Wajib Pertama Kali & Setelah Logout)

```
GET http://localhost:8000/sanctum/csrf-cookie
```

- **Response:** `204 No Content` (tanpa body)
- Postman menyimpan `XSRF-TOKEN` & `laravel_session` ke Cookie jar otomatis.
- Jalankan Test script (lihat bagian B di Setup) agar `xsrf_token` env variable terisi.

---

### ✅ 0.1 Login

```
POST http://localhost:8000/api/auth/login

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "email": "manager@test.com",
  "password": "password"
}
```

**Expected Response:**

```json
{
    "message": "Login berhasil.",
    "data": {
        "user": {
            "id": 1,
            "name": "Manager User",
            "email": "manager@test.com",
            "role": "manager"
        }
    }
}
```

**Status:** `200 OK`

> Tidak ada token di response. Sesi dijaga oleh cookie `laravel_session`.

---

### ✅ 0.2 Verifikasi Sesi

```
GET http://localhost:8000/api/auth/me

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected Response:**

```json
{
    "message": "Data pengguna berhasil diambil.",
    "data": {
        "id": 1,
        "name": "Manager User",
        "email": "manager@test.com",
        "role": "manager"
    }
}
```

**Status:** `200 OK`

---

### 🚪 0.3 Logout

```
POST http://localhost:8000/api/auth/logout

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Expected Response:**

```json
{
    "message": "Logout berhasil."
}
```

**Status:** `200 OK`

> Sesi diakhiri (cookie session di-invalidate) dan CSRF token di-regenerate. Jalankan `0.0` lagi sebelum login berikutnya.

---

## 👥 UC-01: User Management (Login: Manager)

### ✅ 1.1 List Semua User

```
GET http://localhost:8000/api/users
```

**Expected Response:**

```json
{
    "message": "Daftar pengguna berhasil diambil.",
    "data": [
        {
            "id": 1,
            "name": "Manager User",
            "email": "manager@test.com",
            "nip": "1234567890",
            "role": "manager",
            "created_at": "2026-02-03T07:12:44.000000Z",
            "updated_at": "2026-02-03T07:12:44.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 1,
        "per_page": 15,
        "total": 4
    }
}
```

**Status:** `200 OK`

---

### ✅ 1.2 Buat User Baru

```
POST http://localhost:8000/api/users

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "name": "Uploader Baru",
  "email": "uploader_baru@test.com",
  "password": "password123",
  "nip": "9999999999",
  "role": "uploader"
}
```

**Expected Response:**

```json
{
    "message": "Pengguna berhasil dibuat.",
    "data": {
        "id": 5,
        "name": "Uploader Baru",
        "email": "uploader_baru@test.com",
        "nip": "9999999999",
        "role": "uploader",
        "created_at": "2026-11-11T00:00:00.000000Z",
        "updated_at": "2026-11-11T00:00:00.000000Z"
    }
}
```

**Status:** `201 Created`

---

### ✅ 1.3 Update User (Partial — PATCH)

```
PATCH http://localhost:8000/api/users/{id}

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "name": "Uploader Baru Updated",
  "role": "qc"
}
```

**Expected Response:**

```json
{
    "message": "Pengguna berhasil diperbarui.",
    "data": {
        "id": 5,
        "name": "Uploader Baru Updated",
        "email": "uploader_baru@test.com",
        "nip": "9999999999",
        "role": "qc"
    }
}
```

**Status:** `200 OK`

---

### ✅ 1.4 Hapus User

```
DELETE http://localhost:8000/api/users/{id}

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Expected Response:**

```json
{
    "message": "Pengguna berhasil dihapus."
}
```

**Status:** `200 OK`

---

### ✅ 1.5 Bulk Delete User

```
POST http://localhost:8000/api/users/delete-multiple

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "ids": [5, 6, 7]
}
```

**Expected Response:**

```json
{
    "message": "3 pengguna berhasil dihapus.",
    "deleted_count": 3
}
```

**Status:** `200 OK`

---

### ✅ 1.6 User Statistics

```
GET http://localhost:8000/api/users/statistics

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected Response:**

```json
{
    "message": "Statistik pengguna berhasil diambil.",
    "data": {
        "total_users": 4,
        "active_users": 3,
        "new_users": 1
    }
}
```

**Status:** `200 OK`

> `active_users` = user dengan aktivitas 30 hari terakhir. `new_users` = user dibuat 30 hari terakhir.

---

### ✅ 1.7 Test Authorization (Login: Uploader)

```
GET http://localhost:8000/api/users
```

**Expected:**

```json
{
    "message": "This action is unauthorized."
}
```

**Status:** `403 Forbidden`

---

## 📄 UC-02: Melihat Arsip Digital (Login: Any Role)

### ✅ 2.1 List Semua Dokumen

```
GET http://localhost:8000/api/documents

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected Response:**

```json
{
    "message": "Daftar dokumen berhasil diambil.",
    "data": [
        {
            "id": 1,
            "document_type": "nilai",
            "file_name": "nilai_pemweb_2024.pdf",
            "file_size": 1234567,
            "file_size_formatted": "1.18 MB",
            "prodi": "Teknik Informatika",
            "tahun_ajaran": "2024/2025",
            "mata_kuliah": "Pemrograman Web",
            "kelas": "A",
            "tahun_lulus": null,
            "npm": null,
            "status": "Terverifikasi",
            "verification_note": null,
            "uploaded_by_name": "Uploader User",
            "verified_by_name": "QC User",
            "verified_at": "2026-01-22T10:30:00.000000Z",
            "created_at": "2026-01-22T09:00:00.000000Z",
            "updated_at": "2026-01-22T10:30:00.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 5,
        "per_page": 15,
        "total": 75
    }
}
```

**Status:** `200 OK`

> **Catatan Role:**
> - **Uploader**: hanya melihat dokumen miliknya sendiri
> - **SBAP**: hanya melihat metadata dokumen berstatus `terverifikasi`

---

### ✅ 2.2 Lihat Detail Dokumen

```
GET http://localhost:8000/api/documents/{id}
```

**Expected:** Struktur sama seperti 2.1, single object di `data`  
**Status:** `200 OK`

---

### ✅ 2.3 Document Statistics (Login: Manager / QC / Uploader)

```
GET http://localhost:8000/api/documents/statistics
```

**Expected Response:**

```json
{
    "message": "Statistik dokumen berhasil diambil.",
    "data": {
        "total_documents": 150,
        "verified_documents": 80,
        "pending_documents": 50,
        "rejected_documents": 20
    }
}
```

**Status:** `200 OK`

> SBAP mendapat `403 Forbidden` untuk endpoint ini.

---

## 📊 UC-03: Memantau Aktivitas Sistem (Login: Manager)

### ✅ 3.1 Lihat Semua Audit Log

```
GET http://localhost:8000/api/audit-logs
```

**Expected Response:**

```json
{
    "message": "Log aktivitas berhasil diambil.",
    "data": [
        {
            "id": 9,
            "user": {
                "name": "Manager Arsip",
                "role": "manager"
            },
            "action": {
                "name": "login",
                "label": "Login Berhasil",
                "color": "secondary"
            },
            "document": {
                "id_formatted": "-",
                "name": "-"
            },
            "description": "User Manager Arsip berhasil login.",
            "ip_address": "127.0.0.1",
            "date": {
                "formatted": "11/11/2026",
                "time": "00.00",
                "timestamp": "2026-11-11T00:00:00.000000Z"
            },
            "metadata": {
                "role": "manager",
                "email": "manager@test.com",
                "user_id": 1,
                "ip_address": "127.0.0.1",
                "user_agent": "PostmanRuntime/7.51.1"
            }
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 1,
        "per_page": 20,
        "total": 9
    }
}
```

**Status:** `200 OK`

---

### ✅ 3.2 Filter Log by Action

```
GET http://localhost:8000/api/audit-logs?action=upload_document
```

**Expected:** Hanya log dengan action `upload_document`  
**Status:** `200 OK`

---

### ✅ 3.3 Filter Log by User

```
GET http://localhost:8000/api/audit-logs?user_id=2
```

**Expected:** Hanya log dari user ID 2  
**Status:** `200 OK`

---

### ✅ 3.4 Statistik Aktivitas

```
GET http://localhost:8000/api/audit-logs/statistics
```

**Expected Response:**

```json
{
    "message": "Statistik aktivitas berhasil diambil.",
    "data": {
        "total_activities": 45,
        "today_total": 12,
        "today_upload": 5,
        "today_verify": 3,
        "today_reject": 1,
        "by_action": {
            "Upload Dokumen": 15,
            "Verifikasi Dokumen": 10,
            "Tolak Dokumen": 5,
            "Update Dokumen": 8,
            "Hapus Dokumen": 3,
            "Download Dokumen": 4
        },
        "recent_activities": []
    },
    "period": {
        "start_date": "2026-10-11T00:00:00.000000Z",
        "end_date": "2026-11-11T23:59:59.000000Z"
    }
}
```

**Status:** `200 OK`

---

### ✅ 3.5 Test Authorization (Login: Uploader)

```
GET http://localhost:8000/api/audit-logs
```

**Expected:** `403 Forbidden`

---

## 📤 UC-04: Document Upload (Login: Uploader / Manager)

> **📝 Catatan Storage:** File PDF disimpan di Cloudflare R2 (`Storage::disk('r2')`).  
> **Validasi file:** PDF asli (magic number check), ukuran min 1 MB – max 7 MB.

### Tipe Dokumen & Field yang Diperlukan

| `document_type`       | Field Wajib                                      |
| --------------------- | ------------------------------------------------ |
| `nilai`               | `prodi`, `tahun_ajaran`, `mata_kuliah`, `kelas`  |
| `ijazah`              | `prodi`, `tahun_lulus`, `npm`                    |
| `transkrip`           | `prodi`, `tahun_lulus`, `npm`                    |
| `berita_acara_sidang` | `prodi`, `tahun_lulus`, `npm`                    |

### Enum Prodi yang Valid

`Teknik Informatika` | `Teknologi Pangan` | `Teknik Industri` | `Teknik Mesin` | `Teknik Lingkungan` | `Perencanaan Wilayah dan Kota`

---

### ✅ 4.1 Upload Dokumen Nilai

```
POST http://localhost:8000/api/documents

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (form-data):
- document_type: nilai
- prodi: Teknik Informatika
- tahun_ajaran: 2024/2025
- mata_kuliah: Pemrograman Web
- kelas: A
- file: (pilih file PDF, min 1 MB – max 7 MB)
```

**Expected Response:**

```json
{
    "message": "Dokumen berhasil diunggah.",
    "data": {
        "id": 10,
        "document_type": "nilai",
        "file_name": "nilai_pemweb_2024.pdf",
        "file_size": 1048576,
        "file_size_formatted": "1.00 MB",
        "prodi": "Teknik Informatika",
        "tahun_ajaran": "2024/2025",
        "mata_kuliah": "Pemrograman Web",
        "kelas": "A",
        "status": "Menunggu Verifikasi",
        "uploaded_by_name": "Uploader User",
        "verified_by_name": null,
        "verified_at": null,
        "created_at": "2026-11-11T00:00:00.000000Z",
        "updated_at": "2026-11-11T00:00:00.000000Z"
    }
}
```

**Status:** `201 Created`

---

### ✅ 4.2 Upload Dokumen Ijazah

```
POST http://localhost:8000/api/documents

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (form-data):
- document_type: ijazah
- prodi: Teknik Informatika
- tahun_lulus: 2024
- npm: 1234567890
- file: (pilih file PDF)
```

**Status:** `201 Created`

---

### ✅ 4.3 Upload Berita Acara Sidang

```
POST http://localhost:8000/api/documents

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (form-data):
- document_type: berita_acara_sidang
- prodi: Teknik Mesin
- tahun_lulus: 2024
- npm: 9876543210
- file: (pilih file PDF)
```

**Status:** `201 Created`

---

### ✅ 4.4 Test Duplicate Detection

Upload dengan data persis sama seperti 4.1.

**Expected Response:**

```json
{
    "message": "Dokumen duplikat terdeteksi.",
    "errors": {
        "duplicate": [
            "Dokumen nilai dengan kombinasi tahun ajaran, prodi, mata kuliah, dan kelas yang sama sudah ada."
        ]
    }
}
```

**Status:** `409 Conflict`

---

### ✅ 4.5 Test Validation Error — Missing Fields

Upload tanpa field required.

**Status:** `422 Unprocessable Entity`

---

### ✅ 4.6 Test Validation Error — Invalid Prodi

```
Body (form-data):
- document_type: nilai
- prodi: InvalidProdi   ← ❌ Tidak ada di Enum
- ...
```

**Expected Response:**

```json
{
    "message": "The prodi field is invalid.",
    "errors": {
        "prodi": ["The selected prodi is invalid."]
    }
}
```

**Status:** `422 Unprocessable Entity`

---

### ✅ 4.7 Test PDF Magic Number Validation 🔒

1. Buat file `.txt` dengan isi sembarang
2. Rename jadi `fake.pdf`
3. Upload file tersebut

**Expected Response:**

```json
{
    "message": "The file field must be a valid file.",
    "errors": {
        "file": [
            "File bukan PDF yang valid. File mungkin rusak atau berbahaya."
        ]
    }
}
```

**Status:** `422 Unprocessable Entity`

---

## 📋 UC-05: Melihat Status Dokumen (Login: Any Role)

### ✅ 5.1 Filter Dokumen by Status

```
GET http://localhost:8000/api/documents?status=menunggu verifikasi
GET http://localhost:8000/api/documents?status=terverifikasi
GET http://localhost:8000/api/documents?status=tidak terverifikasi
```

> **Gunakan nilai enum persis** (huruf kecil, ada spasi). Field `status` di response mengembalikan Title Case.

**Expected:** Daftar dokumen dengan status yang dipilih  
**Status:** `200 OK`

---

## 📝 UC-06: Document Update (Login: Uploader / Manager)

> **Aturan:** Hanya dokumen berstatus `tidak terverifikasi` yang bisa diupdate. Setelah update, status direset ke `menunggu verifikasi`.

### ✅ 6.1 Update Metadata Dokumen (JSON)

```
PUT http://localhost:8000/api/documents/{id}

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "prodi": "Teknologi Pangan",
  "tahun_lulus": "2025"
}
```

**Expected Response:**

```json
{
    "message": "Dokumen berhasil diperbarui. Status direset ke menunggu verifikasi.",
    "data": {
        "id": 1,
        "status": "Menunggu Verifikasi",
        "prodi": "Teknologi Pangan",
        "tahun_lulus": "2025",
        "uploaded_by_name": "Uploader User",
        "verified_by_name": null,
        "updated_at": "2026-11-11T00:00:00.000000Z"
    }
}
```

**Status:** `200 OK`

---

### ✅ 6.2 Update dengan File Baru (Form-Data + Method Spoofing)

```
POST http://localhost:8000/api/documents/{id}

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (form-data):
- _method: PUT
- prodi: Teknik Industri
- file: (pilih file PDF baru)
```

**Expected:** `200 OK`

---

### ✅ 6.3 Test Update Dokumen Terverifikasi

```
PUT http://localhost:8000/api/documents/{id_terverifikasi}

Body (raw JSON):
{
  "prodi": "Teknik Mesin"
}
```

**Expected Response:**

```json
{
    "message": "Dokumen yang sudah terverifikasi tidak dapat diperbarui.",
    "errors": {
        "document": ["Dokumen yang sudah terverifikasi tidak dapat diperbarui."]
    }
}
```

**Status:** `422 Unprocessable Entity`

---

## 🗑️ UC-07: Document Delete, Trash & Restore (Login: Uploader / Manager)

> **Aturan:** Hanya dokumen berstatus `tidak terverifikasi` yang bisa di-soft-delete. Uploader hanya bisa hapus dokumen miliknya.

### ✅ 7.1 Hapus Dokumen Rejected (Soft Delete)

```
DELETE http://localhost:8000/api/documents/{id_rejected}

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Expected Response:**

```json
{
    "message": "Dokumen berhasil dihapus."
}
```

**Status:** `200 OK`

---

### ✅ 7.2 Test Hapus Dokumen Terverifikasi

```
DELETE http://localhost:8000/api/documents/{id_terverifikasi}
```

**Expected:** `403 Forbidden`

---

### ✅ 7.3 Bulk Delete Dokumen

```
POST http://localhost:8000/api/documents/delete-multiple

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "ids": [10, 11, 12]
}
```

**Expected Response:**

```json
{
    "message": "3 dokumen berhasil dihapus.",
    "deleted_count": 3
}
```

**Status:** `200 OK`

---

### ✅ 7.4 Daftar Dokumen Terhapus / Trash (Login: Manager)

```
GET http://localhost:8000/api/documents/trashed

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected:** Daftar dokumen soft-deleted dengan pagination  
**Status:** `200 OK`

---

### ✅ 7.5 Restore Dokumen dari Trash (Login: Manager)

```
POST http://localhost:8000/api/documents/{id_soft_deleted}/restore

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Expected Response:**

```json
{
    "message": "Dokumen berhasil dipulihkan.",
    "data": {
        "id": 10,
        "file_name": "nilai_pemweb_2024.pdf"
    }
}
```

**Status:** `200 OK`

---

### ✅ 7.6 Force Delete (Hapus Permanen — Login: Manager)

> **⚠️ Catatan:** Force delete hanya berlaku untuk dokumen yang sudah di-soft-delete. Dokumen aktif akan mengembalikan `404 Not Found`.

```
DELETE http://localhost:8000/api/documents/{id_soft_deleted}/force-delete

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Expected Response:**

```json
{
    "message": "Dokumen berhasil dihapus permanen."
}
```

**Status:** `200 OK`

> File fisik di Cloudflare R2 juga dihapus (`Storage::disk('r2')->delete()`).

---

## ✔️ UC-08: Document Verification (Login: QC / Manager)

### ✅ 8.1 Lihat Dokumen Pending

```
GET http://localhost:8000/api/documents/pending
```

**Expected:** `200 OK` dengan list dokumen berstatus `menunggu verifikasi`

---

### ✅ 8.2 Verifikasi (Approve) Dokumen

```
PATCH http://localhost:8000/api/documents/{id}/verify

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "status": "terverifikasi"
}
```

**Expected Response:**

```json
{
    "message": "Dokumen berhasil diverifikasi.",
    "data": {
        "id": 1,
        "document_type": "nilai",
        "status": "Terverifikasi",
        "verification_note": null,
        "verified_by_name": "QC User",
        "verified_at": "2026-11-11T00:00:00.000000Z",
        "uploaded_by_name": "Uploader User"
    }
}
```

**Status:** `200 OK`

---

### ✅ 8.3 Tolak (Reject) Dokumen

```
PATCH http://localhost:8000/api/documents/{id}/verify

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "status": "tidak terverifikasi",
  "verification_note": "Format dokumen tidak sesuai standar."
}
```

**Expected Response:**

```json
{
    "message": "Dokumen ditolak.",
    "data": {
        "id": 1,
        "status": "Tidak Terverifikasi",
        "verification_note": "Format dokumen tidak sesuai standar.",
        "verified_by_name": "QC User",
        "verified_at": "2026-11-11T00:00:00.000000Z"
    }
}
```

**Status:** `200 OK`

---

### ✅ 8.4 Test Verifikasi Ulang Dokumen yang Sudah Terverifikasi

Coba verifikasi dokumen yang sudah berstatus `terverifikasi`.

**Expected Response:**

```json
{
    "message": "Dokumen sudah diverifikasi sebelumnya dan tidak dapat diverifikasi ulang.",
    "errors": {
        "document": [
            "Dokumen sudah diverifikasi sebelumnya dan tidak dapat diverifikasi ulang."
        ]
    }
}
```

**Status:** `422 Unprocessable Entity`

---

### ✅ 8.5 Revoke Verification (Batalkan Verifikasi — Login: Manager)

Membatalkan verifikasi dokumen berstatus `terverifikasi`. Status kembali ke `menunggu verifikasi`, metadata verifikasi dibersihkan.

```
POST http://localhost:8000/api/documents/{id_terverifikasi}/revoke-verification

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON — opsional):
{
  "reason": "Dokumen yang diverifikasi tidak sesuai."
}
```

> `reason` opsional, maks 500 karakter, dicatat di audit log.

**Expected Response:**

```json
{
    "message": "Verifikasi dokumen berhasil dibatalkan. Status dikembalikan ke menunggu verifikasi.",
    "data": {
        "id": 1,
        "status": "Menunggu Verifikasi",
        "verification_note": null,
        "verified_by_name": null,
        "verified_at": null,
        "uploaded_by_name": "Uploader User"
    }
}
```

**Status:** `200 OK`

**Negative Tests:**

| Skenario                                | Login                      | Expected                    |
| --------------------------------------- | -------------------------- | --------------------------- |
| Revoke oleh Uploader / QC / SBAP        | uploader / qc / sbap       | `403 Forbidden`             |
| Revoke dokumen `menunggu verifikasi`    | manager                    | `422 Unprocessable Entity`  |
| Revoke dokumen `tidak terverifikasi`    | manager                    | `422 Unprocessable Entity`  |
| Revoke dokumen tidak ditemukan          | manager                    | `404 Not Found`             |

> 📌 Setelah revoke, dokumen kembali muncul di `GET /api/documents/pending` dan dapat diverifikasi ulang.

---

## 🔍 UC-09: Search & Filter Documents (Login: Any Role)

### ✅ 9.1 Search by File Name

```
GET http://localhost:8000/api/documents?search=pemweb
```

**Expected:** Dokumen dengan nama file mengandung "pemweb"  
**Status:** `200 OK`

---

### ✅ 9.2 Filter by Document Type

```
GET http://localhost:8000/api/documents?document_type=nilai
```

**Expected:** Hanya dokumen tipe `nilai`  
**Status:** `200 OK`

---

### ✅ 9.3 Filter by Prodi

```
GET http://localhost:8000/api/documents?prodi=Teknik%20Informatika
```

**Expected:** Hanya dokumen dari prodi Teknik Informatika  
**Status:** `200 OK`

---

### ✅ 9.4 Sorting Dokumen

Kolom sorting yang didukung: `created_at`, `updated_at`, `tahun_lulus`, `status`, `document_type`, `prodi`, `file_name`

```
GET http://localhost:8000/api/documents?sort_by=tahun_lulus&sort_direction=asc
GET http://localhost:8000/api/documents?sort_by=status&sort_direction=desc
```

**Status:** `200 OK`

---

### ✅ 9.5 Combined Filters

```
GET http://localhost:8000/api/documents?document_type=nilai&status=terverifikasi&prodi=Teknik%20Informatika
```

**Expected:** Dokumen nilai terverifikasi dari prodi Teknik Informatika  
**Status:** `200 OK`

---

## 📥 UC-10: Document Download & Bulk ZIP (Login: SBAP / Manager / QC / Uploader)

> **Aturan Akses Download:**
> - Dokumen **terverifikasi**: semua role bisa download
> - Dokumen **belum terverifikasi**:
>   - Manager: bisa download semua
>   - Uploader: hanya dokumen miliknya
>   - QC: hanya dokumen pending
>   - SBAP: tidak bisa download dokumen yang belum terverifikasi

### ✅ 10.1 Download Dokumen

```
GET http://localhost:8000/api/documents/{id}/download
```

**Postman:** Klik **"Send and Download"** untuk menyimpan file.

**Expected:**
- Status: `200 OK`
- Content-Type: `application/pdf`
- File PDF ter-download (diambil langsung dari Cloudflare R2)

---

### ✅ 10.2 View Dokumen Inline (PDF Viewer)

```
GET http://localhost:8000/api/documents/{id}/view
```

**Expected:**
- Status: `200 OK`
- Content-Type: `application/pdf`
- Content-Disposition: `inline; filename="..."`
- PDF tampil di browser (bukan di-download)

> **Perbedaan:** `view` menampilkan PDF inline di browser, `download` mengunduh file ke komputer.

---

### ✅ 10.3 Bulk Download (ZIP)

```
POST http://localhost:8000/api/documents/download-multiple

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "ids": [1, 2, 3]
}
```

**Postman:** Klik **"Send and Download"**.  
**Expected:** File `.zip` berisi dokumen-dokumen yang dipilih.  
**Status:** `200 OK`

> File diambil dari R2 (`Storage::disk('r2')->get()`), dikemas ke ZIP lokal sementara, lalu ZIP dikirim ke client.

---

### ✅ 10.4 Test Download Dokumen Belum Terverifikasi (Login: SBAP)

```
GET http://localhost:8000/api/documents/{id_pending}/download
```

**Expected:** `403 Forbidden`

---

### ✅ 10.5 Test Download sebagai Uploader (Dokumen Milik Orang Lain)

```
GET http://localhost:8000/api/documents/{id_milik_user_lain}/download
```

**Expected:** `403 Forbidden`

---

## 📈 UC-11: Reports & Export (Login: Manager)

### ✅ 11.1 Generate Report

```
POST http://localhost:8000/api/reports/generate

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "period_start": "2026-01-01",
  "period_end": "2026-10-31",
  "format": "pdf",
  "type": "monthly",
  "style": "detailed",
  "content": ["upload_stats", "qc_metrics", "doc_status"]
}
```

**Expected:** File PDF/XLSX/CSV ter-download (sesuai `format`)  
**Status:** `200 OK`

> **Format:** `pdf` | `xlsx` | `csv`  
> **Type:** `monthly` | `annual` | `custom`  
> **Style:** `detailed` | `summary` | `executive`  
> **Content:** `upload_stats` | `qc_metrics` | `doc_status` | `user_activity` | `trend_analysis`

---

### ✅ 11.2 Dashboard Stats

```
GET http://localhost:8000/api/reports/dashboard
GET http://localhost:8000/api/reports/dashboard?start_date=2026-01-01&end_date=2026-10-31
```

**Expected Response:**

```json
{
    "message": "Statistik dashboard berhasil diambil.",
    "data": {
        "total_reports_generated": 5,
        "most_downloaded_type": "Bulanan",
        "last_generated": "2026-11-10 23:00"
    }
}
```

**Status:** `200 OK`

---

### ✅ 11.3 Export Audit Log ke CSV

```
GET http://localhost:8000/api/audit-logs/export?format=csv&start_date=2026-01-01&end_date=2026-12-31
```

**Postman:** Klik **"Send and Download"**.  
**Expected:** File `.csv` terunduh.  
**Status:** `200 OK`

---

## 🛡️ UC-12: User Uniqueness & Validation

### ✅ 12.1 Check Ketersediaan Email (Public)

```
POST http://localhost:8000/api/auth/check-email

Headers:
Content-Type: application/json

Body (raw JSON):
{
  "email": "new.user@example.com"
}
```

**Expected Response:**

```json
{
    "available": true,
    "message": "Email tersedia."
}
```

**Status:** `200 OK`

---

### ✅ 12.2 Test Unique NIP (Login: Manager)

Buat user baru dengan NIP yang sudah dipakai.

```
POST http://localhost:8000/api/users
Body: { "nip": "1234567890", ... }
```

**Expected Response:**

```json
{
    "message": "The nip has already been taken.",
    "errors": {
        "nip": ["The nip has already been taken."]
    }
}
```

**Status:** `422 Unprocessable Entity`

---

## 🔔 UC-13: System Notifications (Login: Any Role)

### ✅ 13.1 List Notifications

```
GET http://localhost:8000/api/notifications?per_page=15&unread_only=true

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected Response:**

```json
{
    "data": [
        {
            "id": "9b1deb4d-3b7d-4148-9f2d-0b89f816a1c8",
            "user_id": 2,
            "title": "Dokumen Diverifikasi",
            "message": "Dokumen KTI_2026.pdf telah diverifikasi dan disetujui.",
            "type": "success",
            "action_url": "/documents/1",
            "read_at": null,
            "created_at": "2026-11-11T00:00:00.000000Z"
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

**Status:** `200 OK`

---

### ✅ 13.2 Unread Count Badge

```
GET http://localhost:8000/api/notifications/unread-count
```

**Expected Response:**

```json
{
    "unread_count": 1
}
```

**Status:** `200 OK`

---

### ✅ 13.3 Mark Single Notification as Read

```
PATCH http://localhost:8000/api/notifications/{notification_id}/read

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Status:** `200 OK`

---

### ✅ 13.4 Mark All Notifications as Read

```
POST http://localhost:8000/api/notifications/mark-all-read

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Status:** `200 OK`

---

### ✅ 13.5 Delete Notification

```
DELETE http://localhost:8000/api/notifications/{notification_id}

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}
```

**Status:** `200 OK`

---

## ⚙️ UC-14: System Settings (Login: Manager)

### ✅ 14.1 List System Settings

```
GET http://localhost:8000/api/system-settings?group=storage

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected Response:**

```json
{
    "status": "success",
    "data": {
        "max_upload_size_mb": "7",
        "allowed_file_types": "pdf"
    }
}
```

**Status:** `200 OK`

---

### ✅ 14.2 Bulk Update Settings (Manager Only)

```
PUT http://localhost:8000/api/system-settings

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "settings": [
    {
      "key": "max_upload_size_mb",
      "value": "7"
    }
  ]
}
```

**Status:** `200 OK`

---

## 📚 UC-15: Master Data — Prodi & Document Types (Login: Any Role)

### ✅ 15.1 Get Active Prodis

```
GET http://localhost:8000/api/prodis

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Status:** `200 OK`

---

### ✅ 15.2 Tambah Prodi Baru (Manager Only)

```
POST http://localhost:8000/api/prodis

Headers:
Content-Type: application/json
Accept: application/json
X-Requested-With: XMLHttpRequest
X-XSRF-TOKEN: {{xsrf_token}}

Body (raw JSON):
{
  "code": "TKS",
  "name": "Teknik Kuantum",
  "degree": "S1"
}
```

**Status:** `201 Created`

---

### ✅ 15.3 Get Document Types

```
GET http://localhost:8000/api/document-types

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Status:** `200 OK`

---

## 📊 UC-16: QC Performance Report (Login: Manager)

### ✅ 16.1 Get QC Performance

```
GET http://localhost:8000/api/reports/qc-performance?page=1&per_page=10

Headers:
Accept: application/json
X-Requested-With: XMLHttpRequest
```

**Expected Response:**

```json
{
    "data": [
        {
            "id": 3,
            "staff": "Budi Santoso",
            "email": "budi.qc@test.com",
            "role": "Tim Quality Control",
            "terverifikasi": 65,
            "ditolak": 1,
            "false_rejections_count": 0,
            "avg_time": "1.2 Hari",
            "accuracy_rate": "98.5%",
            "is_online": true,
            "last_seen_at": "2026-11-11T00:00:00Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 1,
        "per_page": 10,
        "total": 1
    }
}
```

**Status:** `200 OK`

---

## 📊 Matrix Akses Role

| Fitur                        | Manager | Uploader   | QC         | SBAP         |
| ---------------------------- | ------- | ---------- | ---------- | ------------ |
| User CRUD                    | ✅      | ❌         | ❌         | ❌           |
| User Statistics              | ✅      | ❌         | ❌         | ❌           |
| View Documents               | ✅      | ✅ (milik) | ✅         | ✅ (verified)|
| View Inline (PDF Viewer)     | ✅      | ✅ (milik) | ✅ (milik) | ✅ (verified)|
| Upload Dokumen               | ✅      | ✅         | ❌         | ❌           |
| Update Dokumen               | ✅      | ✅ (milik) | ❌         | ❌           |
| Soft Delete Dokumen          | ✅      | ✅ (milik) | ❌         | ❌           |
| Bulk Delete Dokumen          | ✅      | ✅ (milik) | ❌         | ❌           |
| Trash / Restore / Force Del  | ✅      | ❌         | ❌         | ❌           |
| Verifikasi Dokumen           | ✅      | ❌         | ✅         | ❌           |
| Revoke Verification          | ✅      | ❌         | ❌         | ❌           |
| Download Dokumen             | ✅      | ✅ (milik) | ✅ (milik) | ✅ (verified)|
| Bulk Download (ZIP)          | ✅      | ✅ (milik) | ✅ (milik) | ✅ (verified)|
| Document Statistics          | ✅      | ✅         | ✅         | ❌           |
| View Audit Logs              | ✅      | ❌         | ❌         | ❌           |
| Export Audit Logs (CSV)      | ✅      | ❌         | ❌         | ❌           |
| Generate Reports             | ✅      | ❌         | ❌         | ❌           |
| Dashboard Stats              | ✅      | ❌         | ❌         | ❌           |
| Notifications                | ✅      | ✅         | ✅         | ✅           |
| System Settings              | ✅      | ❌         | ❌         | ❌           |
| Master Data (Prodi/DocType)  | ✅      | ✅         | ✅         | ✅           |
| QC Performance Report        | ✅      | ❌         | ❌         | ❌           |

---

## 📖 Swagger Documentation

API memiliki dokumentasi interaktif yang di-generate otomatis dari kode PHP (L5-Swagger).

```
GET http://localhost:8000/api/documentation
```

Buka URL di atas di browser untuk melihat semua endpoint secara interaktif.

---

## 🐛 Troubleshooting

### Error 401 Unauthenticated

**Penyebab:**
- Cookie session belum ada (belum login) atau sudah expired
- Cookie `laravel_session` tidak terkirim
- CSRF token salah atau tidak dikirim untuk request mutasi

**Solusi:**
1. Jalankan `GET /sanctum/csrf-cookie` → login ulang
2. Pastikan Postman **Cookie jar** aktif
3. Untuk POST/PUT/PATCH/DELETE, sertakan `X-XSRF-TOKEN: {{xsrf_token}}`

---

### Error 403 Forbidden

**Penyebab:**
- Role user tidak sesuai
- Dokumen milik user lain
- Status dokumen tidak memenuhi syarat akses

**Solusi:**
1. Check role user aktif: `GET /api/auth/me`
2. Check ownership & status dokumen

---

### Error 422 Unprocessable Entity

**Penyebab:**
- Validation error (field required, format salah, enum tidak valid)
- Business logic (dokumen terverifikasi tidak bisa diupdate/dihapus)

**Solusi:**
1. Baca pesan error di response body
2. Pastikan nilai enum sesuai (prodi, document_type, status)

---

### Update Berhasil tapi Data Tidak Berubah (200 OK)

**Penyebab:** Content-Type tidak di-set ke `application/json`

**Solusi:**
1. Di Postman, pilih body type **raw**
2. Ubah dropdown dari **Text** menjadi **JSON**

---

## ✅ Quick Testing Checklist

### Sebelum Testing:

- [ ] Server Laravel running (`php artisan serve`)
- [ ] Database migrated & seeded (`php artisan migrate:fresh && php artisan db:seed`)
- [ ] Postman environment `Digitalisasi Arsip API` aktif dengan variable `xsrf_token`

### Authentication Flow (Session-Cookie):

- [ ] `GET /sanctum/csrf-cookie` → `xsrf_token` env variable terisi
- [ ] `POST /api/auth/login` → cookie session aktif
- [ ] `GET /api/auth/me` → verifikasi sesi aktif
- [ ] `POST /api/auth/logout` → akhiri sesi

### Core Features:

- [ ] User Management (Manager only) — UC-01
- [ ] Document Upload ke R2 (Uploader) — UC-04
- [ ] Document Verification (QC) — UC-08
- [ ] Document Download dari R2 (Manager/SBAP) — UC-10
- [ ] Notifications (All Users) — UC-13
- [ ] System Settings (Manager) — UC-14
- [ ] Master Data Prodis & Document Types — UC-15
- [ ] QC Performance Report (Manager) — UC-16

---

## ✅ Testing Selesai!

**API Version:** v5.0  
**Last Updated:** 11 November 2026  
**Security Level:** Production-Ready 🔒  
**Storage:** Cloudflare R2 (arsip-digital bucket)  
**Auth:** Sanctum Session-Cookie + CSRF

### Key Features:

- ✅ **Cloudflare R2 Storage** — semua file PDF via `Storage::disk('r2')`
- ✅ **Notifications API** — per-user, unread badge, mark read/delete
- ✅ **System Settings API** — konfigurasi global via Manager
- ✅ **Master Data** — Prodi & Document Types (enum-driven)
- ✅ **QC Performance Report** — statistik verifikator + online status
- ✅ **Revoke Verification** — Manager dapat membatalkan verifikasi
- ✅ **Soft Delete + Trash + Force Delete** — siklus hidup dokumen lengkap
- ✅ **Bulk Operations** — delete multiple & download multiple (ZIP)
- ✅ **Dual-Layer Rate Limiting & Account Lockout**
- ✅ **PDF Magic Number Validation** — cegah file palsu

**Security Features:** Rate Limit | Account Lockout | PDF Validation | Sanctum Session-Cookie + CSRF | CORS | Audit Logs
