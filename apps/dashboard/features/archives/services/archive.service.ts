import { http } from "@/shared/lib/http";
import type {
  ArchiveListParams,
  ArchiveListResponse,
  ArchiveMetadataPayload,
  TrashedDocument,
  TrashedListParams,
  TrashedListResponse,
} from "../types/archive.types";

export const archiveService = {
  getArchiveList: async (
    params: ArchiveListParams = {},
  ): Promise<ArchiveListResponse> => {
    const { data } = await http.get<ApiResponse<ArchiveDocument[]>>(
      "/api/documents",
      {
        params,
      },
    );
    return data;
  },

  /**
   * Ubah metadata dokumen. Status dokumen dikembalikan ke
   * `menunggu verifikasi` oleh API. Uploader hanya boleh untuk
   * dokumen miliknya yang berstatus ditolak.
   */
  updateDocument: async (
    id: number,
    payload: ArchiveMetadataPayload,
  ): Promise<ArchiveDocument> => {
    const { data } = await http.put<ApiResponse<ArchiveDocument>>(
      `/api/documents/${id}`,
      payload,
    );
    return data.data;
  },

  /**
   * Batalkan verifikasi dokumen (Manager only). Status kembali ke
   * `menunggu verifikasi` dan metadata verifikasi dibersihkan.
   */
  revokeVerification: async (
    id: number,
    reason?: string,
  ): Promise<ArchiveDocument> => {
    const { data } = await http.post<ApiResponse<ArchiveDocument>>(
      `/api/documents/${id}/revoke-verification`,
      reason ? { reason } : {},
    );
    return data.data;
  },

  /** Daftar dokumen yang sudah dipindah ke tempat sampah (Manager only). */
  getTrashedDocuments: async (
    params: TrashedListParams = {},
  ): Promise<TrashedListResponse> => {
    const { data } = await http.get<TrashedListResponse>(
      "/api/documents/trashed",
      { params },
    );
    return data;
  },

  /** Pulihkan dokumen dari tempat sampah (Manager only). */
  restoreTrashedDocument: async (id: number): Promise<TrashedDocument> => {
    const { data } = await http.post<ApiResponse<TrashedDocument>>(
      `/api/documents/${id}/restore`,
    );
    return data.data;
  },

  /** Hapus dokumen dan berkasnya secara permanen (Manager only). */
  forceDeleteTrashedDocument: async (id: number): Promise<void> => {
    await http.delete(`/api/documents/${id}/force-delete`);
  },

  getFilterOptions: async (totalHint = 1000): Promise<ArchiveDocument[]> => {
    const { data } = await http.get<ApiResponse<ArchiveDocument[]>>(
      "/api/documents",
      {
        params: { per_page: totalHint },
      },
    );
    return data.data;
  },
};
