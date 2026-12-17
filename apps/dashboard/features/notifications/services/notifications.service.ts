import { http } from "@/shared/lib/http";

export type NotificationType = "info" | "success" | "warning" | "danger";

export interface NotificationItem {
  id: string;
  user_id: number;
  title: string;
  message: string;
  type: NotificationType;
  action_url: string | null;
  read_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface NotificationListMeta extends MetaPagination {
  unread_count: number;
}

export interface NotificationListResponse {
  message: string;
  data: NotificationItem[];
  meta: NotificationListMeta;
}

export interface FetchNotificationsParams {
  page?: number;
  perPage?: number;
  unreadOnly?: boolean;
  search?: string;
}

export const notificationsService = {
  async getNotifications(
    params: FetchNotificationsParams = {},
  ): Promise<NotificationListResponse> {
    const { data } = await http.get<NotificationListResponse>(
      "/api/notifications",
      {
        params: {
          page: params.page ?? 1,
          per_page: params.perPage ?? 10,
          unread_only: params.unreadOnly ?? false,
          search: params.search?.trim() || undefined,
        },
      },
    );

    return data;
  },

  async getUnreadCount(): Promise<number> {
    const { data } = await http.get<{ message: string; unread_count: number }>(
      "/api/notifications/unread-count",
    );

    return data.unread_count;
  },

  async markAsRead(id: string): Promise<void> {
    await http.patch(`/api/notifications/${id}/read`);
  },

  async markAllAsRead(): Promise<void> {
    await http.post("/api/notifications/mark-all-read");
  },

  async deleteNotification(id: string): Promise<void> {
    await http.delete(`/api/notifications/${id}`);
  },
};
