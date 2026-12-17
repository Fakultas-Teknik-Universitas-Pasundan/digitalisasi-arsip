"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Badge } from "@repo/ui/badge";
import { toast } from "sonner";
import { notificationQueries } from "@/features/notifications/queries/notifications.queries";
import { notificationsService } from "@/features/notifications/services/notifications.service";
import { formatRelativeTime } from "@/features/notifications/lib/relative-time";
import {
  NOTIFICATION_BADGE_CLASSES,
  NOTIFICATION_LABELS,
  NotificationIcon,
} from "@/features/notifications/lib/notification-visuals";

const PER_PAGE = 10;

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const listQuery = useQuery(
    notificationQueries.list(page, PER_PAGE, activeTab === "unread", search),
  );

  const notifications = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  const invalidateNotifications = () =>
    queryClient.invalidateQueries({ queryKey: notificationQueries.all });

  const markAsRead = useMutation({
    mutationFn: (id: string) => notificationsService.markAsRead(id),
    onSuccess: invalidateNotifications,
    onError: () => toast.error("Gagal menandai notifikasi sebagai dibaca."),
  });

  const markAllAsRead = useMutation({
    mutationFn: () => notificationsService.markAllAsRead(),
    onSuccess: () => {
      invalidateNotifications();
      toast.success("Semua notifikasi ditandai telah dibaca.");
    },
    onError: () => toast.error("Gagal menandai semua notifikasi."),
  });

  const deleteNotification = useMutation({
    mutationFn: (id: string) => notificationsService.deleteNotification(id),
    onSuccess: () => {
      invalidateNotifications();
      toast.success("Notifikasi dihapus.");
    },
    onError: () => toast.error("Gagal menghapus notifikasi."),
  });

  return (
    <div className="flex flex-col gap-6 w-full pb-10">
      <Card className="border border-border/60 bg-card/90 shadow-sm backdrop-blur">
        <CardHeader className="p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Notifikasi
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground mt-1">
                Peringatan sistem dan aktivitas terbaru untuk akun Anda
              </CardDescription>
            </div>
            <Button
              onClick={() => markAllAsRead.mutate()}
              disabled={markAllAsRead.isPending || (meta?.unread_count ?? 0) === 0}
              className="bg-[#F54A00] hover:bg-[#d64100] text-white shadow-sm font-medium gap-2 self-start md:self-auto"
            >
              {markAllAsRead.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCheck className="w-4 h-4" />
              )}
              Tandai Semua Telah Dibaca
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-3 text-muted-foreground" />
        <Input
          placeholder="Cari notifikasi (judul atau pesan)..."
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          className="pl-10 h-10 text-xs rounded-xl border-border/60"
        />
      </div>

      <Card className="border border-border/60 bg-card shadow-sm overflow-hidden">
        <div className="grid grid-cols-2 border-b border-border/60 bg-muted/40">
          {(
            [
              { value: "all", label: "Semua", count: meta?.total ?? 0 },
              {
                value: "unread",
                label: "Belum Dibaca",
                count: meta?.unread_count ?? 0,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setActiveTab(tab.value);
                setPage(1);
              }}
              className={`py-3.5 text-xs font-semibold text-center transition-colors border-b-2 ${
                activeTab === tab.value
                  ? "border-[#F54A00] text-[#F54A00] bg-card"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <CardContent className="p-0 divide-y divide-border/60">
          {listQuery.isLoading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Memuat notifikasi...
            </div>
          ) : listQuery.isError ? (
            <div className="p-10 text-center text-xs text-rose-600">
              Gagal memuat notifikasi. Coba muat ulang halaman.
            </div>
          ) : notifications.length > 0 ? (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  item.read_at ? "bg-card opacity-75" : "bg-muted/30"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <NotificationIcon
                    type={item.type}
                    className="w-5 h-5 shrink-0 mt-0.5"
                  />

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-foreground">
                        {item.title}
                      </h4>
                      {!item.read_at && (
                        <span className="w-2 h-2 rounded-full bg-rose-600 inline-block" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.message}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground pt-1 flex-wrap">
                      <span>{formatRelativeTime(item.created_at)}</span>
                      {!item.read_at && (
                        <>
                          <span>•</span>
                          <Button
                            variant="link"
                            size="sm"
                            disabled={markAsRead.isPending}
                            onClick={() => markAsRead.mutate(item.id)}
                            className="h-auto p-0 text-[11px] text-[#F54A00] font-medium"
                          >
                            <Check className="w-3 h-3 mr-1" />
                            Tandai Sudah Dibaca
                          </Button>
                        </>
                      )}
                      {item.action_url && (
                        <>
                          <span>•</span>
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() => {
                              if (!item.read_at) markAsRead.mutate(item.id);
                              router.push(item.action_url as string);
                            }}
                            className="h-auto p-0 text-[11px] text-[#155DFC] font-medium"
                          >
                            <ExternalLink className="w-3 h-3 mr-1" />
                            Buka
                          </Button>
                        </>
                      )}
                      <span>•</span>
                      <Button
                        variant="link"
                        size="sm"
                        disabled={deleteNotification.isPending}
                        onClick={() => deleteNotification.mutate(item.id)}
                        className="h-auto p-0 text-[11px] text-rose-600 font-medium"
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        Hapus
                      </Button>
                    </div>
                  </div>
                </div>

                <Badge
                  variant="secondary"
                  className={`text-[11px] ${NOTIFICATION_BADGE_CLASSES[item.type]}`}
                >
                  {NOTIFICATION_LABELS[item.type]}
                </Badge>
              </div>
            ))
          ) : (
            <div className="p-12 text-center text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">
                Tidak ada notifikasi
              </p>
              <p>
                {search
                  ? `Tidak ada notifikasi yang cocok dengan "${search}".`
                  : "Belum ada notifikasi untuk akun Anda."}
              </p>
            </div>
          )}
        </CardContent>

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-border/60 p-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="h-8 text-xs gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              Sebelumnya
            </Button>
            <span className="text-[11px] text-muted-foreground">
              Halaman {meta.current_page} dari {meta.last_page}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= meta.last_page}
              onClick={() =>
                setPage((current) => Math.min(meta.last_page, current + 1))
              }
              className="h-8 text-xs gap-1"
            >
              Berikutnya
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
