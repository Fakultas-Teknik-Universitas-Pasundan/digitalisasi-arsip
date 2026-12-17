// Keys are the document_type codes returned by /api/document-types.
export const ARCHIVE_DOCUMENT_TYPE: Record<
  ArchiveDocumentTypeKey,
  ArchiveDocumentType
> = {
  nilai: "Nilai",
  transkrip: "Transkrip",
  ijazah: "Ijazah",
  berita_acara_sidang: "Berita Acara Sidang",
} as const;

// The API filters `status` on the exact enum value, not the Title Case label.
export const ARCHIVE_STATUS_FILTER_OPTIONS = [
  { value: "menunggu verifikasi", label: "Menunggu Verifikasi" },
  { value: "terverifikasi", label: "Terverifikasi" },
  { value: "tidak terverifikasi", label: "Tidak Terverifikasi" },
] as const;
