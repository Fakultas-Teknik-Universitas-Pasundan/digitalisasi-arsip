<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Backup extends Model
{
    public const STATUS_RUNNING = 'running';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_FAILED = 'failed';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'filename',
        'disk',
        'path',
        'config_path',
        'status',
        'size_bytes',
        'checksum',
        'file_count',
        'file_bytes',
        'files_skipped',
        'metadata',
        'error_message',
        'started_at',
        'finished_at',
        'triggered_by',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'size_bytes' => 'integer',
            'file_count' => 'integer',
            'file_bytes' => 'integer',
            'files_skipped' => 'integer',
            'started_at' => 'datetime',
            'finished_at' => 'datetime',
        ];
    }

    /**
     * User yang memicu backup (null bila dijalankan oleh scheduler).
     */
    public function triggeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'triggered_by');
    }

    /**
     * Riwayat verifikasi restore untuk backup ini.
     */
    public function verifications(): HasMany
    {
        return $this->hasMany(BackupVerification::class);
    }

    /**
     * Durasi backup dalam detik.
     */
    public function durationInSeconds(): ?int
    {
        if (! $this->started_at || ! $this->finished_at) {
            return null;
        }

        return (int) $this->started_at->diffInSeconds($this->finished_at);
    }

    /**
     * Ubah ukuran byte menjadi teks yang mudah dibaca.
     */
    public static function humanBytes(int $bytes): string
    {
        $units = ['B', 'KB', 'MB', 'GB', 'TB'];

        if ($bytes <= 0) {
            return '0 B';
        }

        $power = min((int) floor(log($bytes, 1024)), count($units) - 1);
        $value = $bytes / (1024 ** $power);

        return ($power === 0 ? (string) (int) $value : number_format($value, 1, '.', ''))
            .' '.$units[$power];
    }
}
