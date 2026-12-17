import { useQuery } from "@tanstack/react-query";
import { dashboardQueries } from "../queries/dashboard.queries";
import type {
  YearlyStat,
  DocumentTypeStat,
  NotificationItem,
} from "../types/dashboard.types";

export function useDashboardData(startDate?: string, endDate?: string) {
  // Date-filtered query for period-based statistics
  const reportsStatsQuery = useQuery(
    dashboardQueries.stats(startDate, endDate),
  );

  // Unfiltered global queries for pending queue & system-wide totals
  const docStatsQuery = useQuery(dashboardQueries.documentStats());
  const auditLogStatsQuery = useQuery(dashboardQueries.auditLogStats());
  const userStatsQuery = useQuery(dashboardQueries.userStats());

  const isLoading =
    reportsStatsQuery.isLoading ||
    docStatsQuery.isLoading ||
    auditLogStatsQuery.isLoading ||
    userStatsQuery.isLoading;

  const filteredDocApi = reportsStatsQuery.data?.data;
  const globalDocApi = docStatsQuery.data?.data;
  const auditApi = auditLogStatsQuery.data?.data;
  const userApi = userStatsQuery.data?.data;

  // Primary Metrics
  const primaryMetrics = {
    totalDocuments:
      filteredDocApi?.total_documents ?? globalDocApi?.total_documents ?? 0,
    verifiedDocuments:
      filteredDocApi?.verified_documents ??
      globalDocApi?.verified_documents ??
      0,
    pendingDocuments:
      globalDocApi?.pending_documents ?? filteredDocApi?.pending_documents ?? 0,
    rejectedDocuments:
      filteredDocApi?.rejected_documents ??
      globalDocApi?.rejected_documents ??
      0,
  };

  const secondaryMetrics = {
    todayActivity: auditApi?.today_total ?? 0,
    avgVerifyTime:
      globalDocApi?.avg_verification_time ??
      filteredDocApi?.avg_verification_time ??
      "-",
    activeStaffRatio:
      userApi?.active_users !== undefined && userApi?.total_users !== undefined
        ? `${userApi.active_users}/${userApi.total_users}`
        : "0/0",
    urgentCount: globalDocApi?.pending_documents ?? 0,
  };

  // Notifications Data Map: Global System Activity Stream
  const apiNotifications: NotificationItem[] = (() => {
    if (auditApi?.recent_activities && auditApi.recent_activities.length > 0) {
      return auditApi.recent_activities.map((log, idx) => {
        const actionStr =
          typeof log.action === "string"
            ? log.action
            : typeof log.action === "object" && log.action?.name
              ? String(log.action.name)
              : typeof log.action === "object" && log.action?.label
                ? String(log.action.label)
                : "";

        const isDestructive =
          actionStr.includes("reject") ||
          actionStr.includes("delete") ||
          actionStr.includes("destroy");
        const isSuccess =
          actionStr.includes("verify") ||
          actionStr.includes("create") ||
          actionStr.includes("store");

        let timeStr: string;
        if (log.date?.time) {
          timeStr = `${log.date.time} WIB`;
        } else if (log.created_at) {
          try {
            timeStr =
              new Date(log.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }) + " WIB";
          } catch {
            timeStr = "-";
          }
        } else {
          timeStr = "Baru Saja";
        }

        return {
          id: log.id || idx,
          title: log.user?.name
            ? `Aktivitas ${log.user.name}`
            : "Aktivitas Sistem",
          message: log.description || "Aktivitas sistem tercatat",
          time: timeStr,
          type: isDestructive ? "destructive" : isSuccess ? "success" : "info",
          iconName: isDestructive
            ? "alert-triangle"
            : isSuccess
              ? "check-circle"
              : "info",
          bgColor: isDestructive
            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800"
            : isSuccess
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
              : "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800",
          textColor: isDestructive
            ? "text-rose-800 dark:text-rose-300"
            : isSuccess
              ? "text-emerald-800 dark:text-emerald-300"
              : "text-blue-800 dark:text-blue-300",
          iconColor: isDestructive
            ? "text-rose-600 dark:text-rose-400"
            : isSuccess
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-blue-600 dark:text-blue-400",
          href: isDestructive
            ? "/rejected-documents"
            : isSuccess
              ? "/verified-documents"
              : "/log-activity",
        };
      });
    }

        return [];
  })();

  // 1. Yearly Stats Breakdown (yearly_stats from /api/documents/statistics)
  const yearlyStats: YearlyStat[] = (() => {
    const rawYearly = (globalDocApi as unknown as Record<string, unknown>)
      ?.yearly_stats as YearlyStat[] | undefined;

    return Array.isArray(rawYearly) ? rawYearly : [];
  })();

  // 2. Document Types Distribution Breakdown
  const documentTypes: DocumentTypeStat[] = (() => {
    const docSource = globalDocApi || filteredDocApi;
    if (!docSource) return [];

    const byType =
      (docSource as unknown as Record<string, unknown>)?.by_document_type ||
      (docSource as unknown as Record<string, unknown>)?.document_types ||
      (docSource as unknown as Record<string, unknown>)?.by_type ||
      null;

    const colorMap: Record<string, string> = {
      nilai: "var(--chart-1)",
      grade: "var(--chart-1)",
      transkrip: "var(--chart-2)",
      transcript: "var(--chart-2)",
      ijazah: "var(--chart-3)",
      certificate: "var(--chart-3)",
      berita_acara_sidang: "var(--chart-4)",
      sidang: "var(--chart-4)",
    };

    const labelMap: Record<string, string> = {
      nilai: "Nilai",
      grade: "Nilai",
      transkrip: "Transkrip",
      transcript: "Transkrip",
      ijazah: "Ijazah",
      certificate: "Ijazah",
      berita_acara_sidang: "Berita Acara Sidang",
      sidang: "Berita Acara Sidang",
    };

    if (byType && typeof byType === "object") {
      const total = Object.values(byType as Record<string, number>).reduce(
        (sum, val) => sum + (typeof val === "number" ? val : 0),
        0,
      );

      return Object.entries(byType as Record<string, number>)
        .filter(([, count]) => typeof count === "number" && count > 0)
        .map(([key, count]) => ({
          name: labelMap[key.toLowerCase()] ?? key,
          count,
          percentage: total > 0 ? Math.round((count / total) * 100) : 0,
          color: colorMap[key.toLowerCase()] ?? "var(--chart-5)",
        }));
    }

    return [];
  })();

  return {
    isLoading,
    primaryMetrics,
    secondaryMetrics,
    yearlyStats,
    documentTypes,
    notificationsData: apiNotifications,
    refetch: () => {
      reportsStatsQuery.refetch();
      docStatsQuery.refetch();
      auditLogStatsQuery.refetch();
      userStatsQuery.refetch();
    },
  };
}
