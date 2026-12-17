"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@repo/ui/button";
import { Badge } from "@repo/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/dropdown-menu";
import { notificationQueries } from "@/features/notifications/queries/notifications.queries";
import {
  notificationsService,
  type NotificationItem,
} from "@/features/notifications/services/notifications.service";
import { formatRelativeTime } from "@/features/notifications/lib/relative-time";
import { NotificationIcon } from "@/features/notifications/lib/notification-visuals";

export function NotificationsDropdown() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const listQuery = useQuery(notificationQueries.list(1, 6));
  const unreadCountQuery = useQuery(notificationQueries.unreadCount());

  const notifications = listQuery.data?.data ?? [];
  const unreadCount =
    unreadCountQuery.data ?? listQuery.data?.meta.unread_count ?? 0;

  const invalidateNotifications = () =>
    queryClient.invalidateQueries({ queryKey: notificationQueries.all });

  const markAsRead = useMutation({
    mutationFn: (id: string) => notificationsService.markAsRead(id),
    onSuccess: invalidateNotifications,
  });

  const markAllAsRead = useMutation({
    mutationFn: () => notificationsService.markAllAsRead(),
    onSuccess: invalidateNotifications,
  });

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.read_at) {
      markAsRead.mutate(item.id);
    }

    router.push(item.action_url ?? "/notifications");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative h-9 w-9 rounded-lg"
          />
        }
      >
        <Bell className="w-5 h-5 text-muted-foreground" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 sm:w-96 p-0 shadow-lg border border-border/60"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm">Notifikasi</span>
              {unreadCount > 0 && (
                <Badge
                  variant="secondary"
                  className="bg-orange-500/10 text-orange-600 text-[10px]"
                >
                  {unreadCount} baru
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  markAllAsRead.mutate();
                }}
                disabled={markAllAsRead.isPending}
                className="text-[11px] h-7 px-2 text-muted-foreground hover:text-foreground"
              >
                {markAllAsRead.isPending ? (
                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                ) : (
                  <Check className="w-3 h-3 mr-1" />
                )}
                Tandai dibaca
              </Button>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="m-0" />

        <div className="max-h-80 overflow-y-auto divide-y divide-border/40">
          {listQuery.isLoading ? (
            <div className="p-6 flex items-center justify-center text-xs text-muted-foreground gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Memuat notifikasi...
            </div>
          ) : listQuery.isError ? (
            <div className="p-6 text-center text-xs text-rose-600">
              Gagal memuat notifikasi.
            </div>
          ) : notifications.length > 0 ? (
            notifications.map((item) => (
              <DropdownMenuItem
                key={item.id}
                className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                  item.read_at ? "opacity-60" : "bg-muted/30"
                }`}
                onClick={() => handleNotificationClick(item)}
              >
                <NotificationIcon
                  type={item.type}
                  className="w-4 h-4 shrink-0 mt-0.5"
                />

                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">
                      {item.title}
                    </p>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.message}
                  </p>
                </div>
              </DropdownMenuItem>
            ))
          ) : (
            <div className="p-6 text-center text-xs text-muted-foreground">
              Tidak ada notifikasi.
            </div>
          )}
        </div>

        <DropdownMenuSeparator className="m-0" />
        <div className="p-2 bg-muted/20 text-center">
          <Link
            href="/notifications"
            className="w-full text-xs text-[#F54A00] hover:text-[#d64100] hover:bg-[#F54A00]/10 font-medium inline-flex items-center justify-center h-8 gap-1.5 rounded-lg transition-colors"
          >
            Lihat Semua Notifikasi
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
