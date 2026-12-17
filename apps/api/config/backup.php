<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Backup Disk
    |--------------------------------------------------------------------------
    |
    | Disk (lihat config/filesystems.php) tempat hasil backup disimpan.
    | `r2_backup` memakai kredensial R2_BACKUP_* dan otomatis fallback ke
    | kredensial R2 utama bila variabel R2_BACKUP_* belum diisi.
    |
    */

    'disk' => env('BACKUP_DISK', 'r2_backup'),

    /*
    |--------------------------------------------------------------------------
    | Source Disk
    |--------------------------------------------------------------------------
    |
    | Disk sumber file dokumen arsip yang ikut disalin ke disk backup.
    |
    */

    'source_disk' => env('BACKUP_SOURCE_DISK', 'r2'),

    /*
    |--------------------------------------------------------------------------
    | Path Prefix
    |--------------------------------------------------------------------------
    |
    | Folder induk di dalam disk backup untuk dump database dan konfigurasi.
    |
    */

    'path_prefix' => trim((string) env('BACKUP_PATH_PREFIX', 'backups'), '/'),

    /*
    |--------------------------------------------------------------------------
    | Retention & Schedule
    |--------------------------------------------------------------------------
    |
    | Backup yang lebih tua dari `retention_days` dihapus otomatis. File
    | dokumen yang sudah tersalin TIDAK ikut dihapus karena bersifat akumulatif.
    |
    */

    'retention_days' => (int) env('BACKUP_RETENTION_DAYS', 14),

    'schedule_at' => env('BACKUP_SCHEDULE_AT', '02:00'),

    // Umur maksimal backup sukses sebelum health check menyatakan tidak sehat.
    'max_age_hours' => (int) env('BACKUP_MAX_AGE_HOURS', 24),

    // Jeda minimal antar peringatan "backup terlewat" agar tidak spam.
    'alert_cooldown_hours' => (int) env('BACKUP_ALERT_COOLDOWN_HOURS', 12),

    /*
    |--------------------------------------------------------------------------
    | Cakupan Backup
    |--------------------------------------------------------------------------
    |
    | include_files menyalin file dokumen yang belum ada di disk backup
    | (incremental). include_env menyimpan .env terenkripsi AES-256-GCM dan
    | membutuhkan BACKUP_ARCHIVE_PASSWORD.
    |
    */

    'include_files' => (bool) env('BACKUP_INCLUDE_FILES', true),

    'include_env' => (bool) env('BACKUP_INCLUDE_ENV', true),

    'archive_password' => env('BACKUP_ARCHIVE_PASSWORD'),

    // Lokasi file .env yang dienkripsi (dapat dioverride saat pengujian).
    'env_path' => env('BACKUP_ENV_PATH', base_path('.env')),

    /*
    |--------------------------------------------------------------------------
    | Excluded Tables
    |--------------------------------------------------------------------------
    |
    | Tabel yang tidak ikut di-dump karena bersifat sementara / dapat dibangun
    | ulang oleh framework.
    |
    */

    'excluded_tables' => ['cache', 'cache_locks', 'sessions'],

    /*
    |--------------------------------------------------------------------------
    | Tabel Verifikasi Restore
    |--------------------------------------------------------------------------
    |
    | Tabel inti yang jumlah barisnya dibandingkan antara database aktif dan
    | hasil restore oleh `backup:verify`. Tabel yang tidak ada akan dilewati.
    |
    */

    'verify_tables' => ['users', 'documents', 'notifications', 'audit_logs'],

];
