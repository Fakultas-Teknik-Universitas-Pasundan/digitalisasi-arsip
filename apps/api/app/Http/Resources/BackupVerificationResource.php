<?php

namespace App\Http\Resources;

use App\Models\BackupVerification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BackupVerificationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var BackupVerification $verification */
        $verification = $this->resource;

        return [
            'id' => $verification->id,
            'status' => $verification->status,
            'message' => $verification->message,
            'row_counts' => $verification->row_counts,
            'duration_seconds' => $verification->duration_seconds,
            'backup' => $this->whenLoaded(
                'backup',
                fn () => $verification->backup
                    ? [
                        'id' => $verification->backup->id,
                        'filename' => $verification->backup->filename,
                        'finished_at' => $verification->backup->finished_at?->toISOString(),
                    ]
                    : null
            ),
            'triggered_by' => $this->whenLoaded(
                'triggeredBy',
                fn () => $verification->triggeredBy
                    ? ['id' => $verification->triggeredBy->id, 'name' => $verification->triggeredBy->name]
                    : null
            ),
            'created_at' => $verification->created_at?->toISOString(),
        ];
    }
}
