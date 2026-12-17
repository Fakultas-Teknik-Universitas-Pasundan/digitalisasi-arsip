import { apiUrl, http } from "@/shared/lib/http";
import type {
  AuditLogListParams,
  AuditLogListResponse,
} from "../types/audit-log.types";

export const auditLogService = {
  async getAuditLogs(
    params: AuditLogListParams = {},
  ): Promise<AuditLogListResponse> {
    const { data } = await http.get<AuditLogListResponse>("/api/audit-logs", {
      params,
    });

    return data;
  },

  exportUrl(params: AuditLogListParams = {}) {
    const query = new URLSearchParams();
    if (params.action) query.set("action", params.action);
    if (params.user_id) query.set("user_id", String(params.user_id));

    const qs = query.toString();

    return apiUrl(`/api/audit-logs/export${qs ? `?${qs}` : ""}`);
  },
};
