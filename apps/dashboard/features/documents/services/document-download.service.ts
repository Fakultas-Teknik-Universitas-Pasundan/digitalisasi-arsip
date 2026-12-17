import { apiUrl, http } from "@/shared/lib/http";
import { downloadFile } from "@/shared/utils/download-helper";

/**
 * Unduhan dokumen lewat API. Unduhan tunggal memakai URL absolut karena
 * dibuka di tab baru (path relatif akan jatuh ke origin dashboard).
 */
export const documentDownloadService = {
  downloadUrl(id: number) {
    return apiUrl(`/api/documents/${id}/download`);
  },

  async downloadMultiple(ids: number[]): Promise<void> {
    const response = await http.post(
      "/api/documents/download-multiple",
      { ids },
      { responseType: "blob" },
    );

    const blob = new Blob([response.data], { type: "application/zip" });
    const disposition = response.headers["content-disposition"] as
      | string
      | undefined;
    const fileName = disposition?.match(/filename="?([^";]+)"?/)?.[1];

    downloadFile(blob, fileName ?? `documents_${Date.now()}.zip`);
  },
};
