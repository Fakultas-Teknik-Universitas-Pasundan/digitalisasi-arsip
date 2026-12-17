<?php

namespace App\Services;

use App\Models\Backup;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Throwable;

class BackupAlertService
{
    private const MISSING_ALERT_KEY = 'backup:alert:missing';

    /**
     * Kirim notifikasi ke semua manager bahwa satu proses backup gagal.
     */
    public function notifyFailure(Backup $backup): bool
    {
        $reason = $backup->error_message ?: 'kesalahan tidak diketahui';

        return $this->notifyManagers(
            'Backup Gagal',
            "Backup {$backup->filename} gagal: {$reason}.",
            'danger'
        );
    }

    /**
     * Kirim peringatan bahwa tidak ada backup sukses dalam batas waktu.
     * Dibatasi cooldown agar tidak spam saat scheduler diperiksa tiap jam.
     */
    public function notifyMissingBackup(?Backup $lastSuccess, int $maxAgeHours): bool
    {
        $cooldownHours = max((int) config('backup.alert_cooldown_hours', 12), 1);

        if (! Cache::add(self::MISSING_ALERT_KEY, true, now()->addHours($cooldownHours))) {
            return false;
        }

        $detail = $lastSuccess?->finished_at
            ? "Backup sukses terakhir: {$lastSuccess->finished_at->toDateTimeString()}."
            : 'Belum pernah ada backup yang sukses.';

        return $this->notifyManagers(
            'Backup Harian Terlewat',
            "{$detail} Tidak ada backup sukses dalam {$maxAgeHours} jam terakhir. Periksa scheduler dan konfigurasi backup.",
            'warning'
        );
    }

    /**
     * Hapus cooldown agar insiden berikutnya langsung diberitakan.
     */
    public function clearMissingAlert(): void
    {
        Cache::forget(self::MISSING_ALERT_KEY);
    }

    /**
     * Beri tahu manager bahwa sebuah backup gagal diverifikasi.
     */
    public function notifyVerificationFailure(?Backup $backup, string $reason): bool
    {
        $subject = $backup !== null
            ? "Backup {$backup->filename} ({$backup->path})"
            : 'Backup';

        return $this->notifyManagers(
            'Verifikasi Backup Gagal',
            "{$subject} gagal diverifikasi: {$reason}",
            'danger'
        );
    }

    private function notifyManagers(string $title, string $message, string $type): bool
    {
        try {
            $managerIds = User::query()->where('role', 'manager')->pluck('id');

            foreach ($managerIds as $managerId) {
                Notification::create([
                    'user_id' => $managerId,
                    'title' => $title,
                    'message' => $message,
                    'type' => $type,
                    // Langsung buka tab "Sistem & Backup" pada halaman pengaturan.
                    'action_url' => '/system-settings?tab=system',
                ]);
            }

            return $managerIds->isNotEmpty();
        } catch (Throwable) {
            // Notifikasi bersifat best-effort: kegagalan asli tetap dilaporkan.
            return false;
        }
    }
}
