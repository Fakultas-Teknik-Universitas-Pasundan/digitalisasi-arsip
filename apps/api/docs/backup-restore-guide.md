# Panduan Backup, Restore, dan Verifikasi Scheduler

Dokumen ini menjelaskan isi backup, prosedur restore langkah demi langkah, dan cara
memastikan backup harian benar-benar berjalan di server.

---

## 1. Apa saja isi backup

| Komponen | Lokasi di bucket backup | Keterangan |
|---|---|---|
| Dump database | `backups/db/YYYY/MM/backup-<timestamp>.sql.gz` | Semua tabel kecuali `cache`, `cache_locks`, `sessions`. Format SQL + gzip, berisi `DROP TABLE IF EXISTS` dan `INSERT`. |
| Konfigurasi | `backups/config/backup-<timestamp>-env.enc` | Isi `.env` terenkripsi AES-256-GCM. Hanya dibuat bila `BACKUP_ARCHIVE_PASSWORD` diisi. |
| File dokumen | path yang sama dengan bucket utama (`archives/...`) | Hanya disalin bila bucket backup **berbeda** dari bucket dokumen (mode dedicated). |

Ringkasan mode penyimpanan:

- **Dedicated bucket** — `R2_BACKUP_BUCKET` berbeda dari `R2_BUCKET`. File dokumen baru
  ikut disalin (incremental), backup relatif aman dari penghapusan bucket utama.
- **Fallback** — `R2_BACKUP_*` kosong sehingga memakai bucket utama + prefix `backups/`.
  Dashboard menampilkan peringatan kuning. File dokumen **tidak** disalin karena sudah
  berada di bucket yang sama.

Retensi: dump & konfigurasi lebih tua dari `BACKUP_RETENTION_DAYS` (default 14 hari)
dihapus otomatis oleh `backup:prune`. File dokumen hasil salinan tidak pernah dihapus.

---

## 2. Persiapan sebelum insiden (wajib)

Lakukan sekarang, jangan saat data sudah hilang:

1. Simpan `BACKUP_ARCHIVE_PASSWORD` di password manager. Tanpa password ini, file
   `.enc` tidak bisa dibuka sama sekali.
2. Catat nama bucket backup, endpoint R2, dan kredensial yang punya izin **baca**
   (simpan terpisah dari server aplikasi).
3. Pastikan ada akses SSH ke server dan client MySQL (`mysql`, `mysqldump`).
4. Uji restore ke database staging minimal sekali per bulan (lihat bagian 9).

> Backup yang belum pernah diuji restore belum bisa disebut backup.

---

## 3. Menemukan dan mengambil file backup

### 3.1 Lihat riwayat

Lewat dashboard: **Pengaturan Sistem → Sistem & Backup → Riwayat Backup**.
Atau lewat database:

```sql
SELECT id, status, path, config_path, size_bytes, checksum, finished_at, triggered_by
FROM backups
ORDER BY id DESC
LIMIT 10;
```

`triggered_by` bernilai `NULL` berarti dijalankan oleh scheduler, bukan manual.

### 3.2 Unduh

- Dashboard: tombol **Unduh** pada baris backup (hanya untuk status `completed`).
- CLI dengan AWS CLI (kompatibel R2):

```bash
export AWS_ACCESS_KEY_ID="<key>"
export AWS_SECRET_ACCESS_KEY="<secret>"
export R2_ENDPOINT="https://<ACCOUNT_ID>.r2.cloudflarestorage.com"

aws s3 cp \
  "s3://<BUCKET_BACKUP>/backups/db/2026/11/backup-2026-11-25-020000.sql.gz" \
  ./backup.sql.gz \
  --endpoint-url "$R2_ENDPOINT"
```

Alternatif: `rclone copy r2:<BUCKET_BACKUP>/backups/db/... ./`.

### 3.3 Verifikasi integritas (jangan dilewati)

```bash
sha256sum backup.sql.gz          # bandingkan dengan kolom `checksum` di tabel backups
gunzip -t backup.sql.gz && echo "gzip OK"
gunzip -c backup.sql.gz | head -20   # harus berisi "-- Backup Digitalisasi Arsip"
```

Jika checksum berbeda atau gzip rusak, **jangan dipakai** — ambil backup lain.

---

## 4. Restore database

### 4.1 Amankan kondisi saat ini lebih dulu

```bash
mysqldump -h <HOST> -u <USER> -p \
  --single-transaction --routines --triggers <DB_NAME> \
  > before-restore-$(date +%F-%H%M).sql
```

### 4.2 Hentikan penulisan

```bash
php artisan down            # maintenance mode
# hentikan queue worker / supervisor sementara
```

### 4.3 Restore

```bash
gunzip -c backup.sql.gz | mysql -h <HOST> -u <USER> -p <DB_NAME>
```

Catatan penting:

- Dump memakai `DROP TABLE IF EXISTS` + `INSERT`, jadi **menimpa** tabel yang ada.
- `SET FOREIGN_KEY_CHECKS=0` sudah disertakan di dalam dump, jadi urutan tabel tidak masalah.
- Tabel `backups` ikut ter-restore ke kondisi saat dump dibuat. Riwayat backup setelah
  titik itu hilang dari database (objeknya tetap ada di bucket), sehingga **catat path
  backup terbaru sebelum restore**.

### 4.4 Periksa hasil

```sql
SELECT COUNT(*) FROM documents;
SELECT COUNT(*) FROM users;
SELECT id, status, finished_at FROM backups ORDER BY id DESC LIMIT 5;
SELECT COUNT(*) FROM documents WHERE deleted_at IS NULL;
```

Bandingkan dengan angka sebelum insiden.

---

## 5. Restore file dokumen

### 5.1 Mode dedicated bucket

Salin balik dari bucket backup ke bucket dokumen, **tanpa** `--delete`:

```bash
aws s3 sync \
  "s3://<BUCKET_BACKUP>/" \
  "s3://<BUCKET_DOKUMEN>/" \
  --exclude "backups/*" \
  --endpoint-url "$R2_ENDPOINT"
```

`--exclude "backups/*"` mencegah dump database ikut tersalin ke bucket dokumen.

### 5.2 Mode fallback (bucket sama)

File dokumen sudah berada di bucket yang sama, tidak ada langkah tambahan. Yang perlu
diambil hanya dump database dari prefix `backups/`.

### 5.3 Verifikasi file vs database

```bash
php artisan tinker --execute='
$missing = 0;
foreach (App\Models\Document::withTrashed()->cursor() as $doc) {
    if (! $doc->file_path || ! Storage::disk("r2")->exists($doc->file_path)) {
        $missing++;
        echo $doc->id . " " . ($doc->file_path ?? "-") . PHP_EOL;
    }
}
echo "missing=" . $missing . PHP_EOL;
'
```

Jika ada yang `missing`, salin objek dengan path yang sama dari bucket backup.

---

## 6. Restore konfigurasi `.env`

Nama file konfigurasi mengikuti nama dump **tanpa** akhiran `.sql.gz`, lalu ditambah
`-env.enc`, dan berada di prefix `backups/config/`. Contoh untuk dump
`backup-2026-11-25-020000.sql.gz`:

```text
backups/config/backup-2026-11-25-020000-env.enc
```

Dekripsi:

```bash
php -r '
$payload = json_decode(file_get_contents($argv[1]), true);
echo openssl_decrypt(
    base64_decode($payload["data"]),
    "aes-256-gcm",
    hash("sha256", $argv[2], true),
    OPENSSL_RAW_DATA,
    base64_decode($payload["iv"]),
    base64_decode($payload["tag"])
);
' backup-2026-11-25-020000-env.enc "PASSWORD_BACKUP"
```

Aturan aman:

- **Jangan langsung menimpa** `.env` produksi. Simpan hasilnya sebagai `.env.restored`,
  lalu bandingkan dengan `.env` sekarang (`diff -u .env .env.restored`).
- `APP_KEY` harus sama dengan yang dipakai saat data dibuat. Jika `APP_KEY` berubah,
  session/token lama dan data yang dienkripsi tidak bisa dibaca.
- Setelah mengubah `.env`: `php artisan config:clear`.

---

## 7. Checklist pasca-restore

```bash
php artisan migrate --force        # pastikan skema sesuai versi kode
php artisan config:clear
php artisan cache:clear
php artisan queue:restart
php artisan storage:link
php artisan up
```

Uji fungsional minimum:

- [ ] Login sebagai manager berhasil
- [ ] Daftar dokumen tampil dengan jumlah yang benar
- [ ] Unduh satu dokumen berhasil (file ada di R2)
- [ ] Upload satu dokumen baru berhasil
- [ ] Tab Sistem & Backup menampilkan riwayat
- [ ] Jalankan `php artisan backup:run` sekali untuk memastikan backup baru tercatat

---

## 8. Memastikan scheduler backup harian berjalan

Backup harian **tidak** berjalan sendiri tanpa cron. Laravel hanya menyediakan jadwal;
tugas cron yang memicunya.

### 8.1 Cron entry (wajib)

```cron
* * * * * cd /path/ke/apps/api && php artisan schedule:run >> /dev/null 2>&1
```

- Gunakan **path absolut** dan user yang sama dengan pemilik `storage/`.
- Satu baris cron saja untuk semua jadwal Laravel.

Lokal/Windows tanpa cron: `php artisan schedule:work` (proses harus tetap berjalan).

### 8.2 Verifikasi konfigurasi jadwal

```bash
php artisan schedule:list
```

Harus muncul:

```text
0 2 * * *  php artisan backup:run
0 3 * * *  php artisan backup:prune
```

**Zona waktu:** jadwal mengikuti `config('app.timezone')`. Proyek ini memakai `UTC`,
jadi `02:00` = **09:00 WIB**. Agar berjalan 02:00 WIB, pilih salah satu:

- set `BACKUP_SCHEDULE_AT=19:00` (19:00 UTC = 02:00 WIB), atau
- ubah `config/app.php` → `'timezone' => 'Asia/Jakarta'` lalu `php artisan config:clear`.

### 8.3 Verifikasi cron aktif

```bash
crontab -l | grep "schedule:run"     # harus ada 1 baris
systemctl status cron               # atau: service cron status
```

### 8.4 Verifikasi hasil eksekusi

Riwayat dari scheduler (bukan manual) harus bertambah setiap hari:

```sql
SELECT DATE(finished_at) AS tanggal, COUNT(*) AS jumlah
FROM backups
WHERE triggered_by IS NULL AND status = 'completed'
GROUP BY tanggal
ORDER BY tanggal DESC
LIMIT 7;
```

Atau lewat dashboard (baris tanpa keterangan "oleh ...").

Cek juga log aplikasi:

```bash
tail -n 100 storage/logs/laravel.log
```

### 8.5 Uji manual (tanpa menunggu jadwal)

```bash
php artisan backup:run && php artisan backup:prune
```

Jika muncul 409/`Backup lain sedang berjalan`, artinya lock masih dipegang proses lain
(atau sisa proses yang mati; lock kedaluwarsa maksimal 60 menit).

Selama backup berjalan, proses mengirim heartbeat (`backup:run:heartbeat`) yang
disegarkan setiap beberapa tabel/file dan TTL-nya 60 menit. Jadi backup besar yang
melewati 60 menit tetap dianggap hidup: run lain akan menolak (409), bukan menandai
baris `running` itu sebagai gagal. Baris `running` hanya dianggap sisa proses mati
bila lock bebas **dan** heartbeat sudah tidak ada.

### 8.6 Peringatan otomatis & health check

Dua peringatan otomatis dikirim ke **semua user ber-role `manager`** melalui lonceng
notifikasi (tautan ke `/system-settings?tab=system` sehingga manager langsung
berada di tab **Sistem & Backup**):

1. **Backup Gagal** (`type: danger`) — dibuat begitu satu proses backup gagal, berisi
   nama file dan pesan error-nya.
2. **Backup Harian Terlewat** (`type: warning`) — dibuat oleh `backup:health` bila tidak
   ada backup sukses dalam `BACKUP_MAX_AGE_HOURS` (default 24 jam). Dibatasi
   `BACKUP_ALERT_COOLDOWN_HOURS` (default 12 jam) agar tidak spam; cooldown direset
   otomatis setelah ada backup sukses.

Health check (`exit 0` = sehat, `exit 1` = tidak sehat):

```bash
php artisan backup:health                 # teks, sekaligus kirim notifikasi bila tidak sehat
php artisan backup:health --json          # JSON untuk monitoring
php artisan backup:health --max-age=48    # ubah batas umur backup (jam)
php artisan backup:health --no-notify     # probe tanpa mengirim notifikasi
```

Contoh keluaran:

```text
Status: TIDAK SEHAT
Backup sukses terakhir: belum ada
Batas umur backup: 24 jam
Backup sedang berjalan: 0
Disk backup terkonfigurasi: ya
Backup tidak sehat. Periksa riwayat backup dan scheduler.
```

`backup:health` dijalankan otomatis **setiap jam** oleh scheduler (`routes/console.php`),
selama cron `schedule:run` aktif. Untuk monitoring eksternal (UptimeRobot, Zabbix,
Nagios, healthcheck script), panggil langsung dan pakai exit code-nya:

```cron
0 * * * * cd /path/ke/apps/api && php artisan backup:health --no-notify > /dev/null || /usr/local/bin/kirim-alert
```

Variabel yang mengatur perilaku ini: `BACKUP_MAX_AGE_HOURS` dan
`BACKUP_ALERT_COOLDOWN_HOURS`.

### 8.7 Verifikasi restore otomatis (`backup:verify`)

Backup yang belum pernah dipulihkan belum terbukti bisa dipakai. Command ini
mengunduh backup sukses terbaru, memeriksa checksum SHA-256, memulihkan dump ke
**database sementara** (dibuat lalu dihapus otomatis), lalu membandingkan jumlah
baris tabel inti dengan database aktif:

```bash
php artisan backup:verify                 # backup sukses terbaru
php artisan backup:verify --backup=12     # baris backup tertentu (ID)
php artisan backup:verify --json          # keluaran JSON untuk monitoring
php artisan backup:verify --no-notify     # tanpa notifikasi ke manager
php artisan backup:verify --keep-temp     # simpan database sementara untuk inspeksi
```

Contoh keluaran:

```text
Verifikasi backup berhasil: backup-2026-11-25-180831
Path: backups/db/2026/11/backup-2026-11-25-180831.sql.gz
Checksum: cocok (sha256 3a3385266aed...)
Statement direstore: 153
  - users: 24 baris
  - documents: 41 baris
  - notifications: 2 baris
  - audit_logs: 12 baris
Durasi: 2.91 detik
```

`exit 0` berarti backup utuh, restore berhasil, dan jumlah baris cocok; `exit 1`
berarti verifikasi gagal. Saat gagal, semua manager menerima notifikasi
**Verifikasi Backup Gagal** (`type: danger`) yang menautkan ke tab
**Sistem & Backup**, dengan `--no-notify` untuk mematikannya.

Catatan teknis:

- Tabel yang dibandingkan diatur `backup.verify_tables` (default `users`,
  `documents`, `notifications`, `audit_logs`). Tambahkan bila ada tabel inti lain.
- **MySQL**: perlu izin `CREATE DATABASE` karena verifikasi membuat
  `arsip_verify_<random>` lalu menghapusnya. **SQLite**: memakai file database
  sementara. Driver lain (mis. PostgreSQL) belum didukung dan akan gagal dengan
  pesan jelas.
- Verifikasi tidak mengubah database aktif maupun objek backup di bucket.

Untuk menjalankannya berkala, pilih jam di luar backup harian (mis. Senin 04:00)
dan pakai exit code-nya untuk alerting:

```cron
0 4 * * 1 cd /path/ke/apps/api && php artisan backup:verify --no-notify || /usr/local/bin/kirim-alert
```

---

## 9. Troubleshooting

| Gejala | Penyebab | Tindakan |
|---|---|---|
| `409` "Backup lain sedang berjalan" | Lock/heartbeat `backup:run` masih dipegang proses aktif, atau sisa proses mati yang belum kedaluwarsa (≤60 menit) | Tunggu hingga kedaluwarsa. `php artisan cache:clear` hanya jika yakin tidak ada proses berjalan. |
| "Disk backup belum dikonfigurasi" | `R2_BACKUP_*` / kredensial R2 kosong | Isi `.env`, lalu `php artisan config:clear` |
| Riwayat berstatus **Gagal**: "Proses backup berhenti sebelum selesai" | Proses mati di tengah jalan (timeout/OOM/restart) | Otomatis ditandai saat run berikutnya mengambil lock dan tidak menemukan heartbeat proses lain. Periksa `storage/logs/laravel.log`, lalu jalankan `php artisan backup:run` |
| Backup sukses tetapi objek tidak ada di bucket | Salah bucket/endpoint atau kredensial tanpa izin tulis | Cek `settings.backup_bucket` di dashboard, uji kredensial dengan `aws s3 ls` |
| Scheduler tidak pernah jalan | Cron belum dipasang / path salah / user beda | Pasang cron di 8.1, cek `crontab -l` dan `systemctl status cron` |
| `schedule:list` kosong | `routes/console.php` tidak termuat / config cache lama | `php artisan config:clear && php artisan schedule:list` |
| File `.enc` tidak bisa didekripsi | Password salah atau `APP_KEY` berbeda | Gunakan password asli saat backup dibuat; `openssl_decrypt` mengembalikan `false` bila tag tidak cocok |
| `backup:verify`: "Checksum tidak cocok" | Objek backup rusak atau terunggah sebagian | Jalankan `backup:run` untuk membuat backup baru dan periksa bucket; jangan andalkan salinan lama |
| `backup:verify`: "Jumlah baris tidak cocok" | Backup lebih lama dari perubahan data terakhir, atau restore tidak lengkap | Verifikasi backup terbaru; bila tetap beda, periksa log dan ulangi restore manual di bagian 4 |
| `backup:verify`: "Access denied ... CREATE DATABASE" | User database tidak punya izin membuat database sementara | Beri izin `CREATE`/`DROP` pada user tersebut, atau jalankan verifikasi di staging |
| `backup:verify`: driver tidak didukung | Koneksi bukan MySQL/SQLite | Gunakan MySQL atau SQLite untuk verifikasi otomatis |

---

## 10. Uji restore berkala (rekomendasi)

Untuk pemeriksaan cepat, `php artisan backup:verify` (bagian 8.7) sudah melakukan
restore ke database sementara dan membandingkan jumlah baris tabel inti. Latihan
manual berikut tetap dianjurkan minimal bulanan untuk melatih prosedur insiden.

1. Buat database staging kosong.
2. Restore dump terbaru ke staging (langkah 4).
3. Jalankan `php artisan migrate --force` bila versi kode lebih baru.
4. Jalankan pengecekan file pada langkah 5.3 terhadap bucket staging.
5. Catat hasil dan waktu uji; ulangi minimal bulanan.
