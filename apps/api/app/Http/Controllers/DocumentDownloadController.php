<?php

namespace App\Http\Controllers;

use App\Enums\AuditAction;
use App\Enums\ModelType;
use App\Http\Requests\BulkActionRequest;
use App\Models\AuditLog;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use OpenApi\Attributes as OA;
use ZipArchive;

class DocumentDownloadController extends Controller
{
    private const DISK = 'r2';

    /**
     * Download the specified document.
     */
    #[OA\Get(
        path: '/api/documents/{id}/download',
        operationId: 'downloadDocument',
        summary: 'Download Document (UC-10)',
        description: "Download file dokumen.\n\n**Aturan akses download:**\n- Dokumen **terverifikasi**: semua role bisa download\n- Dokumen **belum terverifikasi**:\n  - Manager: bisa download semua dokumen\n  - Uploader: hanya dokumen miliknya sendiri\n  - QC: hanya dokumen pending (untuk verifikasi)\n  - SBAP: tidak bisa download",
        security: [['cookieAuth' => []]],
        tags: ['Documents'],
        parameters: [
            new OA\Parameter(name: 'id', in: 'path', required: true, description: 'Document ID', schema: new OA\Schema(type: 'integer', example: 1)),
        ],
        responses: [
            new OA\Response(response: 200, description: 'File PDF', content: new OA\MediaType(mediaType: 'application/pdf', schema: new OA\Schema(type: 'string', format: 'binary'))),
            new OA\Response(response: 401, description: 'Unauthenticated', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'Unauthenticated.')])),
            new OA\Response(response: 403, description: 'Forbidden', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'This action is unauthorized.')])),
            new OA\Response(response: 404, description: 'Not Found', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'Not Found.')])),
        ]
    )]
    public function download(Document $document)
    {
        $this->authorize('download', $document);

        if (! Storage::disk(self::DISK)->exists($document->file_path)) {
            abort(404, 'File tidak ditemukan.');
        }

        AuditLog::log(
            action: AuditAction::DOWNLOAD_DOCUMENT->value,
            description: "Dokumen '{$document->file_name}' diunduh.",
            metadata: [
                'document_id' => $document->id,
                'document_type' => $document->document_type->value,
                'file_name' => $document->file_name,
                'prodi' => $document->prodi->value,
            ],
            modelType: ModelType::DOCUMENT->value,
            modelId: $document->id
        );

        return Storage::disk(self::DISK)->download(
            $document->file_path,
            $document->file_name,
            ['Content-Type' => 'application/pdf']
        );
    }

    /**
     * Download multiple documents as ZIP
     */
    #[OA\Post(
        path: '/api/documents/download-multiple',
        operationId: 'downloadMultipleDocuments',
        summary: 'Download Multiple Documents (ZIP)',
        description: "Download beberapa dokumen sekaligus dalam format ZIP.\n\nAkses download sesuai dengan policy:\n- Manager: semua dokumen\n- Uploader: dokumen milik sendiri\n- QC: dokumen pending (untuk verifikasi)\n- SBAP: dokumen terverifikasi saja",
        security: [['cookieAuth' => []]],
        tags: ['Documents'],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/DeleteMultipleRequest')),
        responses: [
            new OA\Response(response: 200, description: 'File ZIP berisi dokumen', content: new OA\MediaType(mediaType: 'application/zip', schema: new OA\Schema(type: 'string', format: 'binary'))),
            new OA\Response(response: 401, description: 'Unauthenticated', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'Unauthenticated.')])),
            new OA\Response(response: 403, description: 'Forbidden', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'This action is unauthorized.')])),
            new OA\Response(response: 422, description: 'Validation Error', content: new OA\JsonContent(ref: '#/components/schemas/ValidationError')),
        ]
    )]
    public function downloadMultiple(BulkActionRequest $request)
    {
        $request->validate([
            'ids.*' => 'exists:documents,id',
        ]);

        $documentIds = $request->input('ids');
        $documents = Document::whereIn('id', $documentIds)->get();

        foreach ($documents as $document) {
            $this->authorize('download', $document);
        }

        $zipFileName = 'documents_'.now()->format('YmdHis').'.zip';
        $zipPath = storage_path('app/temp/'.$zipFileName);

        if (! file_exists(storage_path('app/temp'))) {
            mkdir(storage_path('app/temp'), 0755, true);
        }

        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Gagal membuat file ZIP');
        }

        foreach ($documents as $document) {
            if (Storage::disk(self::DISK)->exists($document->file_path)) {
                $fileName = $document->file_name;
                $counter = 1;

                while ($zip->locateName($fileName) !== false) {
                    $pathInfo = pathinfo($document->file_name);
                    $fileName = $pathInfo['filename'].'_'.$counter.'.'.$pathInfo['extension'];
                    $counter++;
                }

                $zip->addFromString(
                    $fileName,
                    Storage::disk(self::DISK)->get($document->file_path)
                );
            }
        }

        $zip->close();

        AuditLog::log(
            action: AuditAction::DOWNLOAD_DOCUMENT->value,
            description: 'Mengunduh '.count($documents).' dokumen sebagai ZIP.',
            metadata: [
                'document_ids' => $documentIds,
                'total_files' => count($documents),
            ]
        );

        return response()->download($zipPath, $zipFileName)->deleteFileAfterSend(true);
    }

    /**
     * Riwayat unduhan dokumen (diambil dari audit log aksi download_document).
     * SBAP hanya melihat unduhan miliknya sendiri, Manager melihat semua.
     */
    #[OA\Get(
        path: '/api/documents/download-history',
        operationId: 'getDocumentDownloadHistory',
        summary: 'Download History (UC-10)',
        description: "Riwayat unduhan dokumen dari audit log (Manager & SBAP). SBAP hanya menerima riwayat unduhannya sendiri.",
        security: [['cookieAuth' => []]],
        tags: ['Documents'],
        parameters: [
            new OA\Parameter(name: 'search', in: 'query', description: 'Cari nama file, NPM, prodi, atau deskripsi', schema: new OA\Schema(type: 'string')),
            new OA\Parameter(name: 'start_date', in: 'query', description: 'Filter dari tanggal (YYYY-MM-DD)', schema: new OA\Schema(type: 'string', format: 'date')),
            new OA\Parameter(name: 'end_date', in: 'query', description: 'Filter sampai tanggal (YYYY-MM-DD)', schema: new OA\Schema(type: 'string', format: 'date')),
            new OA\Parameter(name: 'per_page', in: 'query', description: 'Jumlah data per halaman', schema: new OA\Schema(type: 'integer', default: 20)),
            new OA\Parameter(name: 'page', in: 'query', description: 'Nomor halaman', schema: new OA\Schema(type: 'integer', default: 1)),
        ],
        responses: [
            new OA\Response(response: 200, description: 'Riwayat unduhan berhasil diambil'),
            new OA\Response(response: 401, description: 'Unauthenticated', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'Unauthenticated.')])),
            new OA\Response(response: 403, description: 'Forbidden', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'This action is unauthorized.')])),
        ]
    )]
    public function history(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->hasRole('sbap') && ! $user->hasRole('manager')) {
            abort(403, 'This action is unauthorized.');
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $documentType = ModelType::DOCUMENT->value;

        $query = AuditLog::query()
            ->leftJoin('documents', function ($join) use ($documentType) {
                $join->on('documents.id', '=', 'audit_logs.model_id')
                    ->where('audit_logs.model_type', '=', $documentType);
            })
            ->where('audit_logs.action', AuditAction::DOWNLOAD_DOCUMENT->value)
            ->select([
                'audit_logs.*',
                'documents.file_name as document_file_name',
                'documents.npm as document_npm',
                'documents.prodi as document_prodi',
            ])
            ->with('user');

        if ($user->hasRole('sbap')) {
            $query->where('audit_logs.user_id', $user->id);
        }

        if ($request->filled('start_date')) {
            $query->whereDate('audit_logs.created_at', '>=', $request->input('start_date'));
        }

        if ($request->filled('end_date')) {
            $query->whereDate('audit_logs.created_at', '<=', $request->input('end_date'));
        }

        if ($request->filled('search')) {
            $search = addcslashes((string) $request->input('search'), '%_\\');
            $query->where(function ($subQuery) use ($search) {
                $subQuery->where('documents.file_name', 'like', "%{$search}%")
                    ->orWhere('documents.npm', 'like', "%{$search}%")
                    ->orWhere('documents.prodi', 'like', "%{$search}%")
                    ->orWhere('audit_logs.description', 'like', "%{$search}%");
            });
        }

        $logs = $query->orderByDesc('audit_logs.created_at')->paginate($perPage);

        $logs->through(function ($log) use ($documentType) {
            return [
                'id' => $log->id,
                'document_id' => $log->model_type === $documentType ? $log->model_id : null,
                'file_name' => $log->document_file_name ?? ($log->metadata['file_name'] ?? null),
                'npm' => $log->document_npm,
                'prodi' => $log->document_prodi,
                'user_name' => $log->user?->name ?? 'System',
                'description' => $log->description,
                'total_files' => $log->metadata['total_files'] ?? null,
                'downloaded_at' => $log->created_at?->toISOString(),
            ];
        });

        return response()->json([
            'message' => 'Riwayat unduhan berhasil diambil.',
            'data' => $logs->items(),
            'meta' => [
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
                'per_page' => $logs->perPage(),
                'total' => $logs->total(),
            ],
        ], 200);
    }

    /**
     * View the specified document inline (PDF Viewer).
     */
    #[OA\Get(
        path: '/api/documents/{id}/view',
        operationId: 'viewDocument',
        summary: 'View Document Inline (PDF Viewer)',
        description: "Menampilkan file dokumen secara inline (untuk PDF viewer di browser).\n\n**Aturan akses view:** sama dengan aturan download.\n- Dokumen **terverifikasi**: semua role bisa view\n- Dokumen **belum terverifikasi**:\n  - Manager: bisa view semua dokumen\n  - Uploader: hanya dokumen miliknya sendiri\n  - QC: hanya dokumen pending (untuk verifikasi)\n  - SBAP: tidak bisa view",
        security: [['cookieAuth' => []]],
        tags: ['Documents'],
        parameters: [
            new OA\Parameter(name: 'id', in: 'path', required: true, description: 'Document ID', schema: new OA\Schema(type: 'integer', example: 1)),
        ],
        responses: [
            new OA\Response(response: 200, description: 'File PDF inline', content: new OA\MediaType(mediaType: 'application/pdf', schema: new OA\Schema(type: 'string', format: 'binary'))),
            new OA\Response(response: 401, description: 'Unauthenticated', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'Unauthenticated.')])),
            new OA\Response(response: 403, description: 'Forbidden', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'This action is unauthorized.')])),
            new OA\Response(response: 404, description: 'Not Found', content: new OA\JsonContent(properties: [new OA\Property(property: 'message', type: 'string', example: 'Not Found.')])),
        ]
    )]
    public function view(Document $document)
    {
        // Inline view streams the same file as download, so it must follow
        // the same authorization rules as download.
        $this->authorize('download', $document);

        if (! Storage::disk(self::DISK)->exists($document->file_path)) {
            abort(404, 'File tidak ditemukan.');
        }

        AuditLog::log(
            action: AuditAction::VIEW_DOCUMENT->value,
            description: "Dokumen '{$document->file_name}' dilihat.",
            metadata: [
                'document_id' => $document->id,
                'document_type' => $document->document_type->value,
                'file_name' => $document->file_name,
                'prodi' => $document->prodi->value,
            ],
            modelType: ModelType::DOCUMENT->value,
            modelId: $document->id
        );

        return Storage::disk(self::DISK)->response(
            $document->file_path,
            $document->file_name,
            [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="'.$document->file_name.'"',
            ]
        );
    }
}
