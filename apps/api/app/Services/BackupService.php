<?php

namespace App\Services;

use App\Exceptions\BackupInProgressException;
use App\Models\Backup;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PDO;
use RuntimeException;
use Throwable;

class BackupService
{
    private const ROW_CHUNK = 500;

    private const LOCK_KEY = 'backup:run';

    private const HEARTBEAT_KEY = 'backup:run:heartbeat';

    private const LOCK_TTL = 3600;

    private const HEARTBEAT_EVERY_FILES = 25;

    /**
     * Penanda pemilik lock pada proses ini (null bila tidak sedang run).
     */
    private ?string $lockOwner = null;

    public function diskName(): string
    {
        return (string) config('backup.disk', 'r2_backup');
    }

    public function sourceDiskName(): string
    {
        return (string) config('backup.source_disk', 'r2');
    }

    public function pathPrefix(): string
    {
        return trim((string) config('backup.path_prefix', 'backups'), '/');
    }

    /**
     * Pastikan disk backup punya kredensial yang cukup.
     */
    public function isConfigured(): bool
    {
        $name = $this->diskName();
        $config = config("filesystems.disks.{$name}");

        if (! is_array($config)) {
            return false;
        }

        if (($config['driver'] ?? null) === 's3') {
            return filled($config['key'] ?? null)
                && filled($config['secret'] ?? null)
                && filled($config['bucket'] ?? null)
                && filled($config['endpoint'] ?? null);
        }

        return true;
    }

    /**
     * True bila backup dan file dokumen berada di bucket/endpoint yang sama,
     * sehingga penyalinan file tidak melindungi dari kehilangan bucket.
     */
    public function isFallbackMode(): bool
    {
        $sourceName = $this->sourceDiskName();
        $backupName = $this->diskName();

        if ($sourceName === $backupName) {
            return true;
        }

        $source = config("filesystems.disks.{$sourceName}");
        $backup = config("filesystems.disks.{$backupName}");

        if (! is_array($source) || ! is_array($backup)) {
            return false;
        }

        $bucket = $source['bucket'] ?? null;

        return filled($bucket)
            && $bucket === ($backup['bucket'] ?? null)
            && ($source['endpoint'] ?? null) === ($backup['endpoint'] ?? null);
    }

    /**
     * Jalankan backup dengan lock agar dua proses tidak berjalan bersamaan.
     */
    public function run(?int $userId = null): Backup
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException(
                'Disk backup belum dikonfigurasi. Isi R2_BACKUP_BUCKET atau kredensial R2 utama terlebih dahulu.'
            );
        }

        $lock = Cache::lock(self::LOCK_KEY, self::LOCK_TTL);

        if (! $lock->get()) {
            throw new BackupInProgressException();
        }

        $activeOwner = Cache::get(self::HEARTBEAT_KEY);

        // Lock bisa kedaluwarsa saat backup besar masih berjalan. Heartbeat
        // membedakan proses yang masih hidup dari proses yang mati.
        if (is_string($activeOwner) && $activeOwner !== $lock->owner()) {
            $lock->release();

            throw new BackupInProgressException();
        }

        if ($activeOwner === null) {
            // Tidak ada proses hidup yang memegang lock, jadi semua baris
            // "running" yang tersisa ditinggalkan proses yang mati.
            $this->recoverOrphanedRuns();
        }

        $this->lockOwner = $lock->owner();
        $this->touchHeartbeat();

        try {
            return $this->performBackup($userId);
        } finally {
            if (Cache::get(self::HEARTBEAT_KEY) === $this->lockOwner) {
                Cache::forget(self::HEARTBEAT_KEY);
            }

            $this->lockOwner = null;
            $lock->release();
        }
    }

    /**
     * Segarkan penanda bahwa proses backup ini masih hidup.
     */
    private function touchHeartbeat(): void
    {
        if ($this->lockOwner !== null) {
            Cache::put(self::HEARTBEAT_KEY, $this->lockOwner, self::LOCK_TTL);
        }
    }

    /**
     * Tandai semua backup berstatus "running" sebagai gagal.
     *
     * Hanya boleh dipanggil saat lock dipegang DAN tidak ada heartbeat proses
     * lain: pada kondisi itu setiap baris "running" pasti ditinggalkan proses
     * yang mati di tengah jalan.
     */
    public function recoverOrphanedRuns(): int
    {
        return Backup::query()
            ->where('status', Backup::STATUS_RUNNING)
            ->update([
                'status' => Backup::STATUS_FAILED,
                'error_message' => 'Proses backup berhenti sebelum selesai (tidak ada proses aktif).',
                'finished_at' => now(),
            ]);
    }

    /**
     * Proses backup sebenarnya; hanya dipanggil setelah lock didapat.
     */
    protected function performBackup(?int $userId = null): Backup
    {
        $startedAt = now();
        $filename = 'backup-' . $startedAt->format('Y-m-d-His');

        $path = $this->uniquePath(
            $this->pathPrefix() . '/db/' . $startedAt->format('Y/m') . '/' . $filename . '.sql.gz'
        );

        $backup = Backup::create([
            'filename' => basename($path, '.sql.gz'),
            'disk' => $this->diskName(),
            'path' => $path,
            'status' => Backup::STATUS_RUNNING,
            'started_at' => $startedAt,
            'triggered_by' => $userId,
        ]);

        $this->touchHeartbeat();

        $sqlPath = tempnam(sys_get_temp_dir(), 'arsip-sql-');
        $gzPath = tempnam(sys_get_temp_dir(), 'arsip-gz-');

        try {
            if ($sqlPath === false || $gzPath === false) {
                throw new RuntimeException('Gagal membuat file sementara untuk backup.');
            }

            $tableCount = $this->dumpDatabase($sqlPath);
            $this->gzip($sqlPath, $gzPath);

            $size = (int) filesize($gzPath);
            $checksum = hash_file('sha256', $gzPath);
            $this->putFile($gzPath, $backup->path);

            $metadata = [
                'tables' => $tableCount,
                'storage_mode' => $this->isFallbackMode() ? 'same_bucket' : 'dedicated_bucket',
            ];

            $fileStats = ['copied' => 0, 'skipped' => 0, 'bytes' => 0];

            if (config('backup.include_files') && $metadata['storage_mode'] === 'dedicated_bucket') {
                $fileStats = $this->syncFiles();
                $metadata['files'] = $fileStats;
            } elseif (config('backup.include_files')) {
                // Bucket sumber dan tujuan sama: file dokumen sudah berada di sana.
                $metadata['files'] = ['mode' => 'same_bucket'];
            }

            $configPath = $this->backupEnvironment(basename($path, '.sql.gz'));

            $backup->update([
                'status' => Backup::STATUS_COMPLETED,
                'size_bytes' => $size,
                'checksum' => $checksum,
                'file_count' => $fileStats['copied'],
                'file_bytes' => $fileStats['bytes'],
                'files_skipped' => $fileStats['skipped'],
                'config_path' => $configPath,
                'metadata' => $metadata,
                'finished_at' => now(),
            ]);

            return $backup->refresh();
        } catch (Throwable $e) {
            try {
                Storage::disk($this->diskName())->delete($backup->path);
            } catch (Throwable) {
                // Diamkan: kegagalan asli lebih penting dilaporkan.
            }

            $backup->update([
                'status' => Backup::STATUS_FAILED,
                'error_message' => $e->getMessage(),
                'finished_at' => now(),
            ]);

            // Peringatan ke manager bersifat best-effort: jangan menutupi
            // error asli bila penyimpanan notifikasi ikut bermasalah.
            app(BackupAlertService::class)->notifyFailure($backup);

            throw $e;
        } finally {
            if (is_string($sqlPath) && is_file($sqlPath)) {
                @unlink($sqlPath);
            }
            if (is_string($gzPath) && is_file($gzPath)) {
                @unlink($gzPath);
            }
        }
    }

    /**
     * Hapus backup yang melewati masa retensi beserta objeknya.
     * File dokumen hasil salinan tidak dihapus karena bersifat akumulatif.
     */
    public function prune(): int
    {
        $retention = (int) config('backup.retention_days', 14);

        if ($retention < 1) {
            return 0;
        }

        $cutoff = now()->subDays($retention);
        $disk = Storage::disk($this->diskName());
        $deleted = 0;

        Backup::query()
            ->where('created_at', '<', $cutoff)
            ->orderBy('id')
            ->chunkById(100, function ($backups) use ($disk, &$deleted): void {
                foreach ($backups as $backup) {
                    foreach (array_filter([$backup->path, $backup->config_path]) as $path) {
                        try {
                            $disk->delete($path);
                        } catch (Throwable) {
                            // Abaikan: baris riwayat tetap dihapus.
                        }
                    }

                    $backup->delete();
                    $deleted++;
                }
            });

        return $deleted;
    }

    /**
     * Tulis seluruh tabel ke file SQL sementara.
     *
     * @return int Jumlah tabel yang berhasil di-dump.
     */
    protected function dumpDatabase(string $sqlPath): int
    {
        $connection = DB::connection();
        $driver = $connection->getDriverName();
        $pdo = $connection->getPdo();

        $handle = fopen($sqlPath, 'wb');

        if ($handle === false) {
            throw new RuntimeException('Gagal membuka file dump database.');
        }

        $excluded = array_values((array) config('backup.excluded_tables', []));
        $dumped = 0;

        try {
            fwrite($handle, "-- Backup Digitalisasi Arsip\n");
            fwrite($handle, '-- Dibuat: ' . now()->toIso8601String() . "\n\n");

            if ($driver === 'mysql') {
                fwrite($handle, "SET FOREIGN_KEY_CHECKS=0;\n");
            } elseif ($driver === 'sqlite') {
                fwrite($handle, "PRAGMA foreign_keys=OFF;\n");
            }

            foreach ($this->listTables($driver, $pdo) as $table) {
                $this->touchHeartbeat();

                if (in_array($table, $excluded, true)) {
                    continue;
                }

                $definition = $this->tableDefinition($driver, $pdo, $table);

                if ($definition === null) {
                    continue;
                }

                $quoted = $this->quoteIdentifier($driver, $table);

                fwrite($handle, "\nDROP TABLE IF EXISTS {$quoted};\n{$definition};\n");

                $offset = 0;

                while (true) {
                    $statement = $pdo->query(
                        "SELECT * FROM {$quoted} LIMIT " . self::ROW_CHUNK . " OFFSET {$offset}"
                    );

                    if ($statement === false) {
                        break;
                    }

                    $rows = $statement->fetchAll(PDO::FETCH_ASSOC);

                    if ($rows === []) {
                        break;
                    }

                    foreach ($rows as $row) {
                        fwrite($handle, $this->insertStatement($driver, $pdo, $table, $row));
                    }

                    if (count($rows) < self::ROW_CHUNK) {
                        break;
                    }

                    $offset += self::ROW_CHUNK;
                }

                $dumped++;
            }

            if ($driver === 'mysql') {
                fwrite($handle, "\nSET FOREIGN_KEY_CHECKS=1;\n");
            } elseif ($driver === 'sqlite') {
                fwrite($handle, "\nPRAGMA foreign_keys=ON;\n");
            }
        } finally {
            fclose($handle);
        }

        return $dumped;
    }

    /**
     * @return list<string>
     */
    protected function listTables(string $driver, PDO $pdo): array
    {
        if ($driver === 'sqlite') {
            $rows = $pdo->query(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )->fetchAll(PDO::FETCH_COLUMN);

            return array_values(array_filter($rows, 'is_string'));
        }

        $rows = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);

        return array_values(array_filter($rows, 'is_string'));
    }

    protected function tableDefinition(string $driver, PDO $pdo, string $table): ?string
    {
        if ($driver === 'sqlite') {
            $statement = $pdo->prepare(
                "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?"
            );
            $statement->execute([$table]);
            $sql = $statement->fetchColumn();

            return is_string($sql) && $sql !== '' ? $sql : null;
        }

        $quoted = $this->quoteIdentifier($driver, $table);
        $row = $pdo->query("SHOW CREATE TABLE {$quoted}")->fetch(PDO::FETCH_ASSOC);

        if (! is_array($row)) {
            return null;
        }

        $values = array_values($row);
        $definition = $values[1] ?? null;

        return is_string($definition) && $definition !== '' ? $definition : null;
    }

    /**
     * @param array<string, mixed> $row
     */
    protected function insertStatement(string $driver, PDO $pdo, string $table, array $row): string
    {
        $columns = implode(', ', array_map(
            fn (string $column): string => $this->quoteIdentifier($driver, $column),
            array_keys($row)
        ));

        $values = implode(', ', array_map(
            fn (mixed $value): string => $value === null ? 'NULL' : $pdo->quote((string) $value),
            array_values($row)
        ));

        return 'INSERT INTO ' . $this->quoteIdentifier($driver, $table)
            . " ({$columns}) VALUES ({$values});\n";
    }

    protected function quoteIdentifier(string $driver, string $identifier): string
    {
        $wrapped = $driver === 'mysql' ? '`' : '"';

        return $wrapped . str_replace($wrapped, $wrapped . $wrapped, $identifier) . $wrapped;
    }

    protected function gzip(string $source, string $destination): void
    {
        $in = fopen($source, 'rb');
        $out = gzopen($destination, 'wb9');

        if ($in === false || $out === false) {
            throw new RuntimeException('Gagal mengompres dump database.');
        }

        try {
            while (! feof($in)) {
                $chunk = fread($in, 1024 * 256);

                if ($chunk === false || $chunk === '') {
                    break;
                }

                gzwrite($out, $chunk);
            }
        } finally {
            fclose($in);
            gzclose($out);
        }
    }

    /**
     * Pastikan path backup belum dipakai (dua run dalam detik yang sama).
     */
    protected function uniquePath(string $path): string
    {
        if (! $this->pathExists($path)) {
            return $path;
        }

        $extension = '.sql.gz';
        $base = str_ends_with($path, $extension)
            ? substr($path, 0, -strlen($extension))
            : $path;

        for ($suffix = 1; $suffix <= 100; $suffix++) {
            $candidate = $base . '-' . $suffix . $extension;

            if (! $this->pathExists($candidate)) {
                return $candidate;
            }
        }

        throw new RuntimeException('Gagal menentukan path backup yang unik.');
    }

    protected function pathExists(string $path): bool
    {
        return Backup::query()->where('path', $path)->exists()
            || Storage::disk($this->diskName())->exists($path);
    }

    protected function putFile(string $localPath, string $remotePath): void
    {
        $stream = fopen($localPath, 'rb');

        if ($stream === false) {
            throw new RuntimeException("Gagal membuka file backup sementara.");
        }

        try {
            $stored = Storage::disk($this->diskName())->writeStream($remotePath, $stream);
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }

        if ($stored === false) {
            throw new RuntimeException("Gagal mengunggah backup ke {$remotePath}.");
        }
    }

    /**
     * Salin file dokumen yang belum ada di disk backup (incremental).
     *
     * @return array{copied: int, skipped: int, bytes: int, failed: int}
     */
    protected function syncFiles(): array
    {
        $source = Storage::disk($this->sourceDiskName());
        $target = Storage::disk($this->diskName());
        $prefix = $this->pathPrefix() . '/';

        $stats = ['copied' => 0, 'skipped' => 0, 'bytes' => 0, 'failed' => 0];
        $processed = 0;

        foreach ($source->allFiles() as $path) {
            if (++$processed % self::HEARTBEAT_EVERY_FILES === 0) {
                $this->touchHeartbeat();
            }

            if (str_starts_with($path, $prefix)) {
                continue;
            }

            if ($target->exists($path)) {
                $stats['skipped']++;
                continue;
            }

            $stream = $source->readStream($path);

            if (! is_resource($stream)) {
                $stats['failed']++;
                continue;
            }

            try {
                $stored = $target->writeStream($path, $stream);
            } catch (Throwable) {
                $stored = false;
            } finally {
                if (is_resource($stream)) {
                    fclose($stream);
                }
            }

            if ($stored === false) {
                $stats['failed']++;
                continue;
            }

            $stats['copied']++;

            try {
                $stats['bytes'] += (int) $source->size($path);
            } catch (Throwable) {
                // Ukuran tidak tersedia; tidak menggagalkan backup.
            }
        }

        return $stats;
    }

    /**
     * Simpan .env terenkripsi AES-256-GCM dengan BACKUP_ARCHIVE_PASSWORD.
     */
    protected function backupEnvironment(string $filename): ?string
    {
        $this->touchHeartbeat();

        if (! config('backup.include_env')) {
            return null;
        }

        $password = (string) config('backup.archive_password');

        if ($password === '') {
            return null;
        }

        $envPath = (string) config('backup.env_path', base_path('.env'));

        if (! is_file($envPath)) {
            return null;
        }

        $plain = file_get_contents($envPath);

        if ($plain === false) {
            throw new RuntimeException('Gagal membaca file .env.');
        }

        $iv = random_bytes(12);
        $tag = '';
        $cipher = openssl_encrypt(
            $plain,
            'aes-256-gcm',
            hash('sha256', $password, true),
            OPENSSL_RAW_DATA,
            $iv,
            $tag
        );

        if ($cipher === false) {
            throw new RuntimeException('Gagal mengenkripsi file .env.');
        }

        $payload = [
            'version' => 1,
            'cipher' => 'aes-256-gcm',
            'created_at' => now()->toIso8601String(),
            'iv' => base64_encode($iv),
            'tag' => base64_encode($tag),
            'data' => base64_encode($cipher),
        ];

        $remotePath = $this->pathPrefix() . '/config/' . $filename . '-env.enc';
        $stored = Storage::disk($this->diskName())->put(
            $remotePath,
            json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)
        );

        if ($stored === false) {
            throw new RuntimeException("Gagal mengunggah konfigurasi ke {$remotePath}.");
        }

        return $remotePath;
    }
}
