import { queryOptions } from "@tanstack/react-query";
import { notificationsService } from "../services/notifications.service";

export const notificationQueries = {
  all: ["notifications"] as const,
  list: (page = 1, perPage = 10, unreadOnly = false, search = "") =>
    queryOptions({
      queryKey: [
        ...notificationQueries.all,
        "list",
        page,
        perPage,
        unreadOnly,
        search,
      ],
      queryFn: () =>
        notificationsService.getNotifications({
          page,
          perPage,
          unreadOnly,
          search,
        }),
      staleTime: 1000 * 15,
    }),
  unreadCount: () =>
    queryOptions({
      queryKey: [...notificationQueries.all, "unread-count"],
      queryFn: () => notificationsService.getUnreadCount(),
      staleTime: 1000 * 15,
      refetchInterval: 1000 * 60,
    }),
};
