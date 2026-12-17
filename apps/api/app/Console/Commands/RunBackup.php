<?php

namespace App\Console\Commands;

use App\Exceptions\BackupInProgressException;
use App\Models\Backup;
use App\Services\BackupService;
use Illuminate\Console\Command;
use Throwable;

class RunBackup extends Command
{
    protected $signature = 'backup:run {--user= : ID user yang memicu backup}';

    protected $description = 'Backup database, file arsip baru, dan konfigurasi ke disk backup';

    public function handle(BackupService $service): int
    {
        if (! $service->isConfigured()) {
            $this->error('Disk backup belum dikonfigurasi (R2_BACKUP_BUCKET / kredensial R2).');

            return self::FAILURE;
        }

        $userId = $this->option('user');

        try {
            $backup = $service->run($userId !== null ? (int) $userId : null);
        } catch (BackupInProgressException $e) {
            $this->warn($e->getMessage());

            return self::FAILURE;
        } catch (Throwable $e) {
            $this->error('Backup gagal: ' . $e->getMessage());

            return self::FAILURE;
        }

        $this->info(
            "Backup selesai: {$backup->path} ("
            . Backup::humanBytes($backup->size_bytes)
            . ", {$backup->file_count} file baru, {$backup->files_skipped} file sudah ada)"
        );

        return self::SUCCESS;
    }
}
