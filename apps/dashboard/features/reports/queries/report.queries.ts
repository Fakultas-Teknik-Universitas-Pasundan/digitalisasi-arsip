import { queryOptions } from "@tanstack/react-query";
import { reportService } from "../services/report.service";

export const reportQueries = {
  dashboardStats: (params?: { start_date?: string; end_date?: string }) =>
    queryOptions({
      queryKey: ["reports", "dashboard", params],
      queryFn: () => reportService.getDashboardStats(params),
    }),
  qcPerformance: (params?: {
    start_date?: string;
    end_date?: string;
    per_page?: number;
    page?: number;
  }) =>
    queryOptions({
      queryKey: ["reports", "qc-performance", params],
      queryFn: () => reportService.getQcPerformance(params),
    }),
};
