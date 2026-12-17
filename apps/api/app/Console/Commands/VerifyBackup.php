<?php

namespace App\Console\Commands;

use App\Models\Backup;
use App\Services\BackupAlertService;
use App\Services\BackupVerificationService;
use Illuminate\Console\Command;

class VerifyBackup extends Command
{
    protected $signature = 'backup:verify
        {--backup= : ID backup yang diverifikasi (default: backup sukses terbaru)}
        {--no-notify : Jangan kirim notifikasi ke manager saat verifikasi gagal}
        {--json : Keluarkan hasil dalam format JSON}
        {--keep-temp : Jangan hapus database sementara setelah verifikasi}';

    protected $description = 'Unduh backup sukses terbaru, verifikasi checksum, restore ke database sementara, dan bandingkan jumlah baris tabel inti';

    public function handle(BackupVerificationService $verifier, BackupAlertService $alerts): int
    {
        $backupId = $this->option('backup');

        $backup = $backupId !== null
            ? Backup::query()->find((int) $backupId)
            : Backup::query()
                ->where('status', Backup::STATUS_COMPLETED)
                ->orderByDesc('finished_at')
                ->first();

        if ($backup === null) {
            $message = $backupId !== null
                ? "Backup dengan ID {$backupId} tidak ditemukan."
                : 'Belum ada backup sukses untuk diverifikasi.';

            $this->reportFailure($alerts, null, $message);

            return self::FAILURE;
        }

        $outcome = $verifier->verifyAndRecord($backup, (bool) $this->option('keep-temp'));

        if (! $outcome['passed'] || $outcome['result'] === null) {
            $this->reportFailure(
                $alerts,
                $backup,
                $outcome['error'] ?? 'Verifikasi backup gagal.'
            );

            return self::FAILURE;
        }

        $this->report($outcome['result']);

        return self::SUCCESS;
    }

    private function reportFailure(BackupAlertService $alerts, ?Backup $backup, string $message): void
    {
        if (! $this->option('no-notify')) {
            $alerts->notifyVerificationFailure($backup, $message);
        }

        if ($this->option('json')) {
            $this->line(json_encode([
                'verified' => false,
                'backup_id' => $backup?->id,
                'error' => $message,
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

            return;
        }

        $this->error('Verifikasi backup gagal: '.$message);
    }

    /**
     * @param array{
     *     backup: Backup,
     *     checksum: string,
     *     restored_statements: int,
     *     row_counts: array<string, array{source: int, restored: int}>,
     *     temporary_database: string|null,
     *     duration_seconds: float
     * } $result
     */
    private function report(array $result): void
    {
        $backup = $result['backup'];

        if ($this->option('json')) {
            $this->line(json_encode([
                'verified' => true,
                'backup_id' => $backup->id,
                'filename' => $backup->filename,
                'path' => $backup->path,
                'checksum' => $result['checksum'],
                'restored_statements' => $result['restored_statements'],
                'row_counts' => $result['row_counts'],
                'temporary_database' => $result['temporary_database'],
                'duration_seconds' => $result['duration_seconds'],
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

            return;
        }

        $this->info("Verifikasi backup berhasil: {$backup->filename}");
        $this->line("Path: {$backup->path}");
        $this->line('Checksum: cocok (sha256 '.substr($result['checksum'], 0, 12).'...)');
        $this->line('Statement direstore: '.$result['restored_statements']);

        foreach ($result['row_counts'] as $table => $counts) {
            $this->line("  - {$table}: {$counts['source']} baris");
        }

        if ($result['temporary_database'] !== null) {
            $this->line('Database sementara disimpan: '.$result['temporary_database']);
        }

        $this->line('Durasi: '.$result['duration_seconds'].' detik');
    }
}
