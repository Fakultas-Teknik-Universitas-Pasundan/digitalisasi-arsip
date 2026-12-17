<?php

namespace App\Http\Controllers;

use App\Enums\AuditAction;
use App\Exceptions\BackupInProgressException;
use App\Http\Resources\BackupResource;
use App\Http\Resources\BackupVerificationResource;
use App\Models\AuditLog;
use App\Models\Backup;
use App\Models\BackupVerification;
use App\Services\BackupService;
use App\Services\BackupVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class BackupController extends Controller
{
    public function __construct(private readonly BackupService $backupService) {}

    /**
     * Riwayat backup beserta konfigurasi backup (Manager only).
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Backup::class);

        $perPage = min((int) $request->input('per_page', 20), 100);
        $backups = Backup::with('triggeredBy')->latest()->paginate($perPage);

        return response()->json([
            'message' => 'Riwayat backup berhasil diambil.',
            'data' => BackupResource::collection($backups->getCollection()),
            'meta' => [
                'current_page' => $backups->currentPage(),
                'last_page' => $backups->lastPage(),
                'per_page' => $backups->perPage(),
                'total' => $backups->total(),
            ],
            'settings' => $this->settings(),
        ], 200);
    }

    /**
     * Jalankan backup baru (Manager only).
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', Backup::class);

        try {
            $backup = $this->backupService->run($request->user()->id);
        } catch (BackupInProgressException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 409);
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Backup gagal dijalankan: '.$e->getMessage(),
            ], 500);
        }

        AuditLog::log(
            action: AuditAction::CREATE_BACKUP->value,
            description: "Backup '{$backup->filename}' berhasil dibuat.",
            metadata: [
                'backup_id' => $backup->id,
                'filename' => $backup->filename,
                'size_bytes' => $backup->size_bytes,
            ],
            userId: $request->user()->id
        );

        return response()->json([
            'message' => 'Backup berhasil dibuat.',
            'data' => new BackupResource($backup->load('triggeredBy')),
        ], 201);
    }

    /**
     * Verifikasi restore backup sukses terbaru (Manager only).
     *
     * Hasil selalu disimpan; kegagalan verifikasi tetap dikembalikan sebagai
     * data agar dashboard bisa menampilkan penyebabnya.
     */
    public function verify(Request $request, BackupVerificationService $verifier): JsonResponse
    {
        $this->authorize('create', Backup::class);

        $backupId = $request->input('backup_id');

        $backup = $backupId !== null
            ? Backup::query()->find((int) $backupId)
            : Backup::query()
                ->where('status', Backup::STATUS_COMPLETED)
                ->orderByDesc('finished_at')
                ->first();

        if ($backup === null) {
            return response()->json([
                'message' => $backupId !== null
                    ? "Backup dengan ID {$backupId} tidak ditemukan."
                    : 'Belum ada backup sukses untuk diverifikasi.',
            ], 422);
        }

        $outcome = $verifier->verifyAndRecord($backup, false, $request->user()->id);
        $resource = new BackupVerificationResource(
            $outcome['verification']->load('backup', 'triggeredBy')
        );

                AuditLog::log(
            action: AuditAction::VERIFY_BACKUP->value,
            description: $outcome['passed']
                ? "Backup '{$backup->filename}' berhasil diverifikasi."
                : "Verifikasi backup '{$backup->filename}' gagal: {$outcome['error']}",
            metadata: [
                'backup_id' => $backup->id,
                'filename' => $backup->filename,
                'passed' => $outcome['passed'],
            ],
            userId: $request->user()->id
        );

        if (! $outcome['passed']) {
            return response()->json([
                'message' => 'Verifikasi backup gagal: ' . $outcome['error'],
                'data' => $resource,
            ], 200);
        }

        return response()->json([
            'message' => 'Backup berhasil diverifikasi.',
            'data' => $resource,
        ], 200);
    }

    /**
     * Hasil verifikasi backup terakhir (Manager only).
     */
    public function latestVerification(): JsonResponse
    {
        $this->authorize('viewAny', Backup::class);

        $verification = BackupVerification::query()
            ->with(['backup', 'triggeredBy'])
            ->latest()
            ->first();

        return response()->json([
            'message' => $verification !== null
                ? 'Verifikasi backup terakhir berhasil diambil.'
                : 'Belum ada verifikasi backup.',
            'data' => $verification !== null
                ? new BackupVerificationResource($verification)
                : null,
        ], 200);
    }

    /**
     * Unduh file dump database dari penyimpanan backup (Manager only).
     */
    public function download(Backup $backup): StreamedResponse
    {
        $this->authorize('view', $backup);

        $disk = Storage::disk($backup->disk);

                if (! $disk->exists($backup->path)) {
            abort(404, 'File backup tidak ditemukan di penyimpanan.');
        }

        AuditLog::log(
            action: AuditAction::DOWNLOAD_BACKUP->value,
            description: "File backup '{$backup->filename}' diunduh.",
            metadata: [
                'backup_id' => $backup->id,
                'filename' => $backup->filename,
            ],
            userId: request()->user()?->id
        );

        return $disk->download($backup->path, $backup->filename . '.sql.gz');
    }

    /**
     * @return array<string, mixed>
     */
    private function settings(): array
    {
        return [
            'retention_days' => (int) config('backup.retention_days', 14),
            'schedule_at' => (string) config('backup.schedule_at', '02:00'),
            'disk' => $this->backupService->diskName(),
            'disk_configured' => $this->backupService->isConfigured(),
            'fallback_mode' => $this->backupService->isFallbackMode(),
            'backup_bucket' => config(
                'filesystems.disks.'.$this->backupService->diskName().'.bucket'
            ),
            'include_files' => (bool) config('backup.include_files'),
            'include_env' => (bool) config('backup.include_env')
                && filled(config('backup.archive_password')),
        ];
    }
}
