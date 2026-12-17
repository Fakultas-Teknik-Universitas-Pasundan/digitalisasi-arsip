import { http } from "@/shared/lib/http";

export interface DownloadHistoryParams {
  search?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  per_page?: number;
}

export interface DownloadHistoryItem {
  id: number;
  document_id: number | null;
  file_name: string | null;
  npm: string | null;
  prodi: string | null;
  user_name: string;
  description: string;
  total_files: number | null;
  downloaded_at: string | null;
}

export interface DownloadHistoryResponse {
  message: string;
  data: DownloadHistoryItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export const downloadHistoryService = {
  async getHistory(
    params: DownloadHistoryParams = {},
  ): Promise<DownloadHistoryResponse> {
    const { data } = await http.get<DownloadHistoryResponse>(
      "/api/documents/download-history",
      { params },
    );

    return data;
  },
};
