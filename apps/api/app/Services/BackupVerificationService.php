<?php

namespace App\Services;

use App\Models\Backup;
use App\Models\BackupVerification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use PDO;
use RuntimeException;
use Throwable;

class BackupVerificationService
{
    /**
     * Verifikasi satu backup: unduh, cek checksum, restore ke database
     * sementara, lalu bandingkan jumlah baris tabel inti.
     *
     * @return array{
     *     backup: Backup,
     *     checksum: string,
     *     restored_statements: int,
     *     row_counts: array<string, array{source: int, restored: int}>,
     *     temporary_database: string|null,
     *     duration_seconds: float
     * }
     */
    public function verify(Backup $backup, bool $keepTemporaryDatabase = false): array
    {
        $startedAt = microtime(true);

        $gzPath = $this->temporaryFile('arsip-verify-gz-');
        $sqlPath = $this->temporaryFile('arsip-verify-sql-');
        $restore = null;

        try {
            $this->download($backup, $gzPath);

            $checksum = hash_file('sha256', $gzPath);

            if ($checksum === false) {
                throw new RuntimeException('Gagal menghitung checksum backup.');
            }

            if (! filled($backup->checksum)) {
                throw new RuntimeException('Backup tidak memiliki checksum tersimpan sehingga tidak dapat diverifikasi.');
            }

            if (! hash_equals((string) $backup->checksum, $checksum)) {
                throw new RuntimeException(
                    "Checksum tidak cocok: tersimpan {$backup->checksum}, hasil unduhan {$checksum}."
                );
            }

            $this->decompress($gzPath, $sqlPath);

            $driver = DB::connection()->getDriverName();
            $restore = $this->openTemporaryDatabase($driver);

            $statementCount = $this->importDump($restore['pdo'], $sqlPath);
            $rowCounts = $this->compareRowCounts($driver, $restore['pdo']);

            if ($rowCounts === []) {
                throw new RuntimeException(
                    'Tidak ada tabel verifikasi yang ditemukan. Periksa config backup.verify_tables.'
                );
            }

            $mismatches = array_filter(
                $rowCounts,
                fn (array $counts): bool => $counts['restored'] !== $counts['source']
            );

            if ($mismatches !== []) {
                $details = implode(', ', array_map(
                    fn (string $table, array $counts): string => "{$table} ({$counts['source']} vs {$counts['restored']})",
                    array_keys($mismatches),
                    $mismatches
                ));

                throw new RuntimeException("Jumlah baris tidak cocok: {$details}.");
            }

            return [
                'backup' => $backup,
                'checksum' => $checksum,
                'restored_statements' => $statementCount,
                'row_counts' => $rowCounts,
                'temporary_database' => $keepTemporaryDatabase
                    ? ($restore['path'] ?? $restore['name'])
                    : null,
                'duration_seconds' => round(microtime(true) - $startedAt, 2),
            ];
        } finally {
            if ($restore !== null) {
                $restore['pdo'] = null;

                if ($restore['path'] !== null && ! $keepTemporaryDatabase) {
                    @unlink($restore['path']);
                }

                if ($restore['name'] !== null && $restore['admin'] !== null && ! $keepTemporaryDatabase) {
                    $restore['admin']->exec("DROP DATABASE IF EXISTS `{$restore['name']}`");
                }
            }

            @unlink($gzPath);
            @unlink($sqlPath);
        }
    }

    /**
     * Jalankan verifikasi sekaligus simpan hasilnya (lulus maupun gagal).
     *
     * Dipakai bersama oleh command `backup:verify` dan endpoint dashboard agar
     * pencatatan hasil tidak terduplikasi di dua tempat.
     *
     * @return array{verification: BackupVerification, passed: bool, error: string|null, result: array<string, mixed>|null}
     */
    public function verifyAndRecord(
        Backup $backup,
        bool $keepTemporaryDatabase = false,
        ?int $userId = null
    ): array {
        $startedAt = microtime(true);

        try {
            $result = $this->verify($backup, $keepTemporaryDatabase);
            $verification = $this->record(
                $backup,
                true,
                null,
                $result['row_counts'],
                $result['duration_seconds'],
                $userId
            );

            return ['verification' => $verification, 'passed' => true, 'error' => null, 'result' => $result];
        } catch (Throwable $e) {
            report($e);

            $verification = $this->record(
                $backup,
                false,
                $e->getMessage(),
                [],
                round(microtime(true) - $startedAt, 2),
                $userId
            );

            return ['verification' => $verification, 'passed' => false, 'error' => $e->getMessage(), 'result' => null];
        }
    }

    /**
     * Simpan hasil verifikasi agar bisa ditampilkan di dashboard.
     *
     * @param  array<string, array{source: int, restored: int}>  $rowCounts
     */
    private function record(
        Backup $backup,
        bool $passed,
        ?string $message,
        array $rowCounts,
        float $durationSeconds,
        ?int $userId = null
    ): BackupVerification {
        return $backup->verifications()->create([
            'status' => $passed ? BackupVerification::STATUS_PASSED : BackupVerification::STATUS_FAILED,
            'message' => $message,
            'row_counts' => $rowCounts,
            'duration_seconds' => $durationSeconds,
            'triggered_by' => $userId,
        ]);
    }

    private function temporaryFile(string $prefix): string
    {
        $path = tempnam(sys_get_temp_dir(), $prefix);

        if ($path === false) {
            throw new RuntimeException('Gagal membuat file sementara untuk verifikasi backup.');
        }

        return $path;
    }

    /**
     * Unduh objek backup dari disk penyimpanan ke file sementara.
     */
    private function download(Backup $backup, string $destination): void
    {
        $disk = Storage::disk($backup->disk);

        if (! $disk->exists($backup->path)) {
            throw new RuntimeException("Objek backup tidak ditemukan di disk {$backup->disk}: {$backup->path}.");
        }

        $stream = $disk->readStream($backup->path);

        if (! is_resource($stream)) {
            throw new RuntimeException("Gagal mengunduh objek backup {$backup->path}.");
        }

        $out = fopen($destination, 'wb');

        if ($out === false) {
            fclose($stream);

            throw new RuntimeException('Gagal membuka file sementara hasil unduhan.');
        }

        try {
            if (stream_copy_to_stream($stream, $out) === false) {
                throw new RuntimeException('Gagal menyalin objek backup ke file sementara.');
            }
        } finally {
            fclose($stream);
            fclose($out);
        }
    }

    /**
     * Ekstrak dump .sql.gz menjadi file SQL biasa.
     */
    private function decompress(string $gzPath, string $sqlPath): void
    {
        $in = gzopen($gzPath, 'rb');
        $out = fopen($sqlPath, 'wb');

        if ($in === false || $out === false) {
            throw new RuntimeException('Arsip backup tidak dapat dibuka (gzip rusak).');
        }

        try {
            while (! gzeof($in)) {
                $chunk = gzread($in, 1024 * 256);

                if ($chunk === false) {
                    throw new RuntimeException('Gagal membaca isi arsip backup.');
                }

                if ($chunk !== '') {
                    fwrite($out, $chunk);
                }
            }
        } finally {
            gzclose($in);
            fclose($out);
        }
    }

    /**
     * Siapkan database kosong untuk menampung hasil restore.
     *
     * @return array{pdo: PDO|null, path: string|null, name: string|null, admin: PDO|null}
     */
    private function openTemporaryDatabase(string $driver): array
    {
        if ($driver === 'sqlite') {
            $path = $this->temporaryFile('arsip-verify-db-');
            $pdo = new PDO('sqlite:'.$path);
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

            return ['pdo' => $pdo, 'path' => $path, 'name' => null, 'admin' => null];
        }

        if ($driver === 'mysql') {
            $config = DB::connection()->getConfig();
            $name = 'arsip_verify_'.Str::lower(Str::random(10));
            $admin = $this->mysqlConnection($config, null);
            $admin->exec("CREATE DATABASE `{$name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            $pdo = $this->mysqlConnection($config, $name);

            return ['pdo' => $pdo, 'path' => null, 'name' => $name, 'admin' => $admin];
        }

        throw new RuntimeException(
            "Verifikasi restore belum mendukung driver database '{$driver}'. Gunakan koneksi MySQL atau SQLite."
        );
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private function mysqlConnection(array $config, ?string $database): PDO
    {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;charset=utf8mb4%s',
            $config['host'] ?? '127.0.0.1',
            $config['port'] ?? 3306,
            $database !== null ? ";dbname={$database}" : ''
        );

        $pdo = new PDO($dsn, (string) ($config['username'] ?? ''), (string) ($config['password'] ?? ''));
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        return $pdo;
    }

    /**
     * Jalankan semua statement dari dump pada database sementara.
     *
     * @return int Jumlah statement yang dieksekusi.
     */
    private function importDump(PDO $pdo, string $sqlPath): int
    {
        $sql = file_get_contents($sqlPath);

        if ($sql === false) {
            throw new RuntimeException('Gagal membaca file dump hasil ekstrak.');
        }

        $statements = $this->splitStatements($sql);

        foreach ($statements as $statement) {
            $pdo->exec($statement);
        }

        return count($statements);
    }

    /**
     * Pecah dump menjadi statement tanpa memotong titik koma di dalam string.
     *
     * @return list<string>
     */
    public function splitStatements(string $sql): array
    {
        $statements = [];
        $buffer = '';
        $quote = null;
        $inLineComment = false;
        $length = strlen($sql);

        for ($i = 0; $i < $length; $i++) {
            $char = $sql[$i];

            if ($inLineComment) {
                if ($char === "\n") {
                    $inLineComment = false;
                }

                continue;
            }

            if ($quote !== null) {
                $buffer .= $char;

                if ($char === '\\' && $quote === "'" && $i + 1 < $length) {
                    $buffer .= $sql[++$i];

                    continue;
                }

                if ($char === $quote) {
                    // Kutip ganda ('' atau "") adalah escape di dalam string.
                    if ($i + 1 < $length && $sql[$i + 1] === $quote) {
                        $buffer .= $sql[++$i];

                        continue;
                    }

                    $quote = null;
                }

                continue;
            }

            if ($char === '-' && substr($sql, $i, 2) === '--') {
                $inLineComment = true;

                continue;
            }

            if ($char === "'" || $char === '"' || $char === '`') {
                $quote = $char;
                $buffer .= $char;

                continue;
            }

            if ($char === ';') {
                $statement = trim($buffer);

                if ($statement !== '') {
                    $statements[] = $statement;
                }

                $buffer = '';

                continue;
            }

            $buffer .= $char;
        }

        $statement = trim($buffer);

        if ($statement !== '') {
            $statements[] = $statement;
        }

        return $statements;
    }

    /**
     * Bandingkan jumlah baris tabel inti antara database sumber dan hasil restore.
     *
     * @return array<string, array{source: int, restored: int}>
     */
    private function compareRowCounts(string $driver, PDO $restored): array
    {
        $source = DB::connection()->getPdo();
        $counts = [];

        foreach (array_values((array) config('backup.verify_tables', [])) as $table) {
            if (! is_string($table) || ! $this->tableExists($source, $driver, $table)) {
                continue;
            }

            $quoted = $this->quoteIdentifier($driver, $table);

            $counts[$table] = [
                'source' => (int) $source->query("SELECT COUNT(*) FROM {$quoted}")->fetchColumn(),
                'restored' => $this->tableExists($restored, $driver, $table)
                    ? (int) $restored->query("SELECT COUNT(*) FROM {$quoted}")->fetchColumn()
                    : 0,
            ];
        }

        return $counts;
    }

    private function tableExists(PDO $pdo, string $driver, string $table): bool
    {
        if ($driver === 'sqlite') {
            $statement = $pdo->prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?");
            $statement->execute([$table]);

            return $statement->fetchColumn() !== false;
        }

        // `SHOW TABLES LIKE ?` tidak menerima placeholder di MySQL, jadi pakai
        // information_schema untuk database yang sedang terhubung.
        $statement = $pdo->prepare(
            'SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?'
        );
        $statement->execute([$table]);

        return $statement->fetchColumn() !== false;
    }

    private function quoteIdentifier(string $driver, string $identifier): string
    {
        $wrapped = $driver === 'mysql' ? '`' : '"';

        return $wrapped.str_replace($wrapped, $wrapped.$wrapped, $identifier).$wrapped;
    }
}
