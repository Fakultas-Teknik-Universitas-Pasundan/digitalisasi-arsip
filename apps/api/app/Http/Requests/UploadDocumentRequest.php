<?php

namespace App\Http\Requests;

use App\Enums\DocumentType;
use App\Enums\Prodi;
use App\Models\SystemSetting;
use App\Rules\ValidPdfFile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UploadDocumentRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // Authorization handled by Policy
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        [$maxMb, $allowedTypes] = $this->uploadSettings();

        $fileRules = [
            'required',
            'file',
            'mimes:'.implode(',', $allowedTypes),
            'min:1024',
            'max:'.($maxMb * 1024),
        ];

        // Aturan tanda tangan PDF hanya berlaku bila PDF satu-satunya format.
        if ($allowedTypes === ['pdf']) {
            $fileRules[] = new ValidPdfFile();
        }

        $rules = [
            'document_type' => ['required', Rule::enum(DocumentType::class)],
            'file' => $fileRules,
            'prodi' => ['required', Rule::enum(Prodi::class)],
        ];


        // Conditional validation based on document_type
        $documentType = $this->input('document_type');

        if ($documentType === 'nilai') {
            // Required fields for nilai documents
            $rules['tahun_ajaran'] = ['required', 'string', 'max:255'];
            $rules['mata_kuliah'] = ['required', 'string', 'max:255'];
            $rules['kelas'] = ['required', 'string', 'max:255'];
        } elseif (in_array($documentType, ['ijazah', 'transkrip', 'berita_acara_sidang'])) {
            // Required fields for ijazah/transkrip/berita acara sidang  documents
            $rules['tahun_lulus'] = ['required', 'string', 'max:255'];
            $rules['npm'] = ['required', 'string', 'max:255'];
        }

        return $rules;
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array
     */
    public function messages(): array
    {
        [$maxMb, $allowedTypes] = $this->uploadSettings();

        return [
            'document_type.required' => 'Tipe dokumen wajib diisi.',
            'document_type.Illuminate\Validation\Rules\Enum' => 'Tipe dokumen tidak valid.',
            'file.required' => 'File dokumen wajib diunggah.',
            'file.file' => 'File yang diunggah tidak valid.',
            'file.mimes' => 'File harus berformat '.strtoupper(implode(', ', $allowedTypes)).'.',
            'file.min' => 'Ukuran file minimal 1MB.',
            'file.max' => 'Ukuran file maksimal '.$maxMb.'MB.',
            'prodi.required' => 'Program studi wajib diisi.',
            'tahun_ajaran.required' => 'Tahun ajaran wajib diisi untuk dokumen nilai.',
            'mata_kuliah.required' => 'Mata kuliah wajib diisi untuk dokumen nilai.',
            'kelas.required' => 'Kelas wajib diisi untuk dokumen nilai.',
            'tahun_lulus.required' => 'Tahun lulus wajib diisi untuk dokumen ijazah/transkrip/berita acara sidang.',
            'npm.required' => 'NPM wajib diisi untuk dokumen ijazah/transkrip/berita acara sidang.',
        ];
    }

    /**
     * Batas ukuran dan format file dari pengaturan sistem.
     *
     * @var array{0: int, 1: array<int, string>}|null
     */
    protected ?array $uploadSettings = null;

    /**
     * Batas ukuran (MB) dan format file yang diizinkan.
     * Dibaca sekali per request, dipakai oleh rules() dan messages().
     *
     * @return array{0: int, 1: array<int, string>}
     */
    protected function uploadSettings(): array
    {
        if ($this->uploadSettings !== null) {
            return $this->uploadSettings;
        }

        $settings = SystemSetting::query()
            ->whereIn('key', ['max_upload_size_mb', 'allowed_file_types'])
            ->pluck('value', 'key');

        $maxMb = (int) ($settings['max_upload_size_mb'] ?? 0);

        if ($maxMb < 1) {
            $maxMb = 7;
        }

        $allowedTypes = array_values(array_filter(array_map(
            fn ($type) => strtolower(trim($type)),
            explode(',', (string) ($settings['allowed_file_types'] ?? 'pdf'))
        )));

        return $this->uploadSettings = [$maxMb, $allowedTypes ?: ['pdf']];
    }

    /**
     * Get validated data with only relevant fields for the document type.
     *
     * @return array
     */
    public function validatedData(): array
    {
        $data = $this->validated();
        $documentType = $data['document_type'];

        // Remove irrelevant fields based on document type
        if ($documentType === 'nilai') {
            unset($data['tahun_lulus'], $data['npm']);
        } elseif (in_array($documentType, ['ijazah', 'transkrip', 'berita_acara_sidang'])) {
            unset($data['tahun_ajaran'], $data['mata_kuliah'], $data['kelas']);
        }

        return $data;
    }
}
