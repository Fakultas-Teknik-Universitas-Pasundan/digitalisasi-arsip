import { queryOptions } from "@tanstack/react-query";
import { auditLogService } from "../services/audit-log.service";
import type { AuditLogListParams } from "../types/audit-log.types";

export const auditLogQueries = {
  all: ["audit-logs"] as const,
  list: (params: AuditLogListParams) =>
    queryOptions({
      queryKey: [...auditLogQueries.all, "list", params],
      queryFn: () => auditLogService.getAuditLogs(params),
      staleTime: 1000 * 60,
    }),
};
