<?php

namespace App\Http\Resources;

use App\Models\Backup;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BackupResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var Backup $backup */
        $backup = $this->resource;

        return [
            'id' => $backup->id,
            'filename' => $backup->filename,
            'disk' => $backup->disk,
            'status' => $backup->status,
            'size_bytes' => $backup->size_bytes,
            'size_for_humans' => Backup::humanBytes($backup->size_bytes),
            'checksum' => $backup->checksum,
            'file_count' => $backup->file_count,
            'files_skipped' => $backup->files_skipped,
            'has_config_backup' => filled($backup->config_path),
            'metadata' => $backup->metadata,
            'error_message' => $backup->error_message,
            'finished_at' => $backup->finished_at?->toISOString(),
            'duration_seconds' => $backup->durationInSeconds(),
            'triggered_by' => $this->whenLoaded(
                'triggeredBy',
                fn () => $backup->triggeredBy
                    ? ['id' => $backup->triggeredBy->id, 'name' => $backup->triggeredBy->name]
                    : null
            ),
            'created_at' => $backup->created_at?->toISOString(),
        ];
    }
}
