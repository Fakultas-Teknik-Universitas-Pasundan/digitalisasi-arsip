import { apiUrl, http } from "@/shared/lib/http";

export type BackupStatus = "running" | "completed" | "failed";

export interface BackupItem {
  id: number;
  filename: string;
  disk: string;
  status: BackupStatus;
  size_bytes: number;
  size_for_humans: string;
  checksum: string | null;
  file_count: number;
  files_skipped: number;
  has_config_backup: boolean;
  error_message: string | null;
  finished_at: string | null;
  duration_seconds: number | null;
  triggered_by: { id: number; name: string } | null;
  created_at: string | null;
}

export interface BackupSettings {
  retention_days: number;
  schedule_at: string;
  disk: string;
  disk_configured: boolean;
  fallback_mode: boolean;
  backup_bucket: string | null;
  include_files: boolean;
  include_env: boolean;
}

export type BackupVerificationStatus = "passed" | "failed";

export interface BackupRowCount {
  source: number;
  restored: number;
}

export interface BackupVerificationItem {
  id: number;
  status: BackupVerificationStatus;
  message: string | null;
  row_counts: Record<string, BackupRowCount> | null;
  duration_seconds: number | null;
  backup: {
    id: number;
    filename: string;
    finished_at: string | null;
  } | null;
  triggered_by: { id: number; name: string } | null;
  created_at: string | null;
}

export interface BackupListResponse {
  message: string;
  data: BackupItem[];
  meta: MetaPagination;
  settings: BackupSettings;
}

export const backupsService = {
  async getBackups(page = 1, perPage = 20): Promise<BackupListResponse> {
    const { data } = await http.get<BackupListResponse>("/api/backups", {
      params: { page, per_page: perPage },
    });
    return data;
  },

  async createBackup(): Promise<BackupItem> {
    const { data } = await http.post<ApiResponse<BackupItem>>("/api/backups");
    return data.data;
  },

  async verifyBackup(backupId?: number): Promise<BackupVerificationItem> {
    const { data } = await http.post<{
      message: string;
      data: BackupVerificationItem;
    }>("/api/backups/verify", backupId ? { backup_id: backupId } : {});

    return data.data;
  },

  async getLatestVerification(): Promise<BackupVerificationItem | null> {
    const { data } = await http.get<{
      message: string;
      data: BackupVerificationItem | null;
    }>("/api/backups/verifications/latest");

    return data.data;
  },

  downloadUrl(id: number) {
    return apiUrl(`/api/backups/${id}/download`);
  },

  auditLogExportUrl() {
    return apiUrl("/api/audit-logs/export");
  },
};
