<?php

namespace App\Console\Commands;

use App\Services\BackupService;
use Illuminate\Console\Command;

class PruneBackups extends Command
{
    protected $signature = 'backup:prune';

    protected $description = 'Hapus backup yang melewati masa retensi';

    public function handle(BackupService $service): int
    {
        $deleted = $service->prune();
        $retention = (int) config('backup.retention_days', 14);

        $this->info("{$deleted} backup lama dihapus (retensi {$retention} hari).");

        return self::SUCCESS;
    }
}
