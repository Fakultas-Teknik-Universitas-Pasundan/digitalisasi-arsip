import { http } from "@/shared/lib/http";
import { downloadFile } from "@/shared/utils/download-helper";

export interface GenerateReportPayload {
  period_start: string;
  period_end: string;
  format: "pdf" | "xlsx" | "csv";
  type: "monthly" | "annual" | "custom";
  style?: "detailed" | "summary" | "executive";
  content?: string[];
}

export interface DashboardReportStats {
  total_documents: number;
  verified_documents: number;
  pending_documents: number;
  rejected_documents: number;
}

export interface QcPerformanceItem {
  id: number;
  staff: string;
  email: string;
  role: string;
  terverifikasi: number;
  ditolak: number;
  false_rejections_count: number;
  avg_time: string;
  accuracy_rate: string;
  is_online: boolean;
  last_seen_at: string | null;
}

export interface QcPerformanceResponse {
  status: string;
  data: QcPerformanceItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export const reportService = {
  async getDashboardStats(params?: { start_date?: string; end_date?: string }) {
    const res = await http.get<{
      message: string;
      data: DashboardReportStats;
      period: { start_date: string; end_date: string };
    }>("/api/reports/dashboard", { params });
    return res.data;
  },

  async getQcPerformance(params?: {
    start_date?: string;
    end_date?: string;
    per_page?: number;
    page?: number;
  }) {
    const res = await http.get<QcPerformanceResponse>(
      "/api/reports/qc-performance",
      { params },
    );
    return res.data;
  },

  async generate(payload: GenerateReportPayload, filename = "laporan.pdf") {
    const res = await http.post("/api/reports/generate", payload, {
      responseType: "blob",
    });
    const blob = new Blob([res.data], {
      type:
        payload.format === "pdf"
          ? "application/pdf"
          : payload.format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "text/csv",
    });
    downloadFile(blob, filename);
    return true;
  },
};
