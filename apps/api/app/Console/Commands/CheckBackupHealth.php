<?php

namespace App\Console\Commands;

use App\Models\Backup;
use App\Services\BackupAlertService;
use App\Services\BackupService;
use Illuminate\Console\Command;

class CheckBackupHealth extends Command
{
    protected $signature = 'backup:health
        {--max-age= : Umur maksimal backup sukses dalam jam}
        {--no-notify : Jangan kirim notifikasi ke manager}
        {--json : Keluarkan hasil dalam format JSON}';

    protected $description = 'Periksa apakah backup sukses terakhir masih dalam batas waktu (cocok untuk cron/monitoring)';

    public function handle(BackupService $backupService, BackupAlertService $alerts): int
    {
        $maxAgeHours = max(
            (int) ($this->option('max-age') ?: config('backup.max_age_hours', 24)),
            1
        );
        $threshold = now()->subHours($maxAgeHours);

        $lastSuccess = Backup::query()
            ->where('status', Backup::STATUS_COMPLETED)
            ->whereNotNull('finished_at')
            ->orderByDesc('finished_at')
            ->first();

        $lastFailure = Backup::query()
            ->where('status', Backup::STATUS_FAILED)
            ->orderByDesc('finished_at')
            ->first();

        $running = Backup::query()->where('status', Backup::STATUS_RUNNING)->count();
        $diskConfigured = $backupService->isConfigured();
        $fresh = $lastSuccess?->finished_at !== null && $lastSuccess->finished_at->gte($threshold);
        $healthy = $diskConfigured && $fresh;

        if ($healthy) {
            $alerts->clearMissingAlert();
        } elseif (! $this->option('no-notify')) {
            $alerts->notifyMissingBackup($lastSuccess, $maxAgeHours);
        }

        $this->report([
            'healthy' => $healthy,
            'max_age_hours' => $maxAgeHours,
            'last_success_at' => $lastSuccess?->finished_at?->toIso8601String(),
            'last_failure_at' => $lastFailure?->finished_at?->toIso8601String(),
            'last_failure_message' => $lastFailure?->error_message,
            'running' => $running,
            'disk_configured' => $diskConfigured,
        ], $lastSuccess);

        return $healthy ? self::SUCCESS : self::FAILURE;
    }

    /**
     * @param array<string, mixed> $payload
     */
    private function report(array $payload, ?Backup $lastSuccess): void
    {
        if ($this->option('json')) {
            $this->line(json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

            return;
        }

        $this->line('Status: ' . ($payload['healthy'] ? 'SEHAT' : 'TIDAK SEHAT'));
        $this->line(
            'Backup sukses terakhir: '
            . ($lastSuccess?->finished_at?->toDateTimeString() ?? 'belum ada')
        );

        if ($payload['last_failure_at'] !== null) {
            $this->line("Backup gagal terakhir: {$payload['last_failure_at']} ({$payload['last_failure_message']})");
        }

        $this->line("Batas umur backup: {$payload['max_age_hours']} jam");
        $this->line("Backup sedang berjalan: {$payload['running']}");
        $this->line('Disk backup terkonfigurasi: ' . ($payload['disk_configured'] ? 'ya' : 'tidak'));

        if (! $payload['healthy']) {
            $this->warn('Backup tidak sehat. Periksa riwayat backup dan scheduler.');
        }
    }
}
