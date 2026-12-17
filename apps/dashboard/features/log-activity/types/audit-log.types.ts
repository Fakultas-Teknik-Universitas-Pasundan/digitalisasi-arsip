export interface AuditLogActionInfo {
  name: string;
  label: string;
  color?: string;
}

export interface AuditLogListItem {
  id: number;
  user: {
    name: string;
    role: string;
  };
  action: AuditLogActionInfo;
  document: {
    id_formatted: string;
    name: string;
  };
  description: string;
  ip_address?: string | null;
  date: {
    formatted?: string;
    time?: string;
    timestamp?: string;
  };
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogListParams {
  action?: string;
  search?: string;
  user_id?: number;
  page?: number;
  per_page?: number;
}

export interface AuditLogListMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface AuditLogListResponse {
  message: string;
  data: AuditLogListItem[];
  meta: AuditLogListMeta;
}
