"use client";

import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Settings,
  Bell,
  HardDrive,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { authQueries } from "@/features/auth/queries/auth.queries";
import { systemSettingsQueries } from "@/features/system-settings/queries/system-settings.queries";
import { BackupPanel } from "@/features/backups/components/backup-panel";
import { ProdiPanel } from "@/features/master-data/components/prodi-panel";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { Badge } from "@repo/ui/badge";
import { Skeleton } from "@repo/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { toast } from "sonner";

type SettingsTab = "role-settings" | "notifications" | "system";

/** Label ramah untuk key pengaturan dari API. */
const SETTING_LABELS: Record<string, string> = {
  app_name: "Nama Aplikasi",
  max_upload_size_mb: "Batas Maksimal Ukuran File",
  allowed_file_types: "Ekstensi File Diizinkan",
  notification_email_enabled: "Notifikasi Email",
};

function formatSettingValue(key: string, value: string) {
  if (key === "max_upload_size_mb") return `${value} MB`;
  if (key === "allowed_file_types") {
    return value
      .split(",")
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean)
      .join(", ");
  }
  if (value === "true") return "AKTIF";
  if (value === "false") return "NONAKTIF";
  return value;
}

function isActiveValue(value: string) {
  return value === "true";
}

function SettingsRows({
  entries,
  isLoading,
  isError,
}: {
  entries: [string, string][];
  isLoading: boolean;
  isError: boolean;
}) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <p className="text-xs text-rose-600 flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5" />
        Gagal memuat pengaturan dari server.
      </p>
    );
  }

  if (entries.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Belum ada pengaturan yang tersimpan di server.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map(([key, value]) => (
        <div
          key={key}
          className="flex items-center justify-between gap-4 p-3 rounded-lg border"
        >
          <div>
            <p className="font-semibold text-foreground">
              {SETTING_LABELS[key] ?? key}
            </p>
            <p className="text-muted-foreground font-mono text-[11px]">{key}</p>
          </div>
          <Badge
            variant="secondary"
            className={
              isActiveValue(value)
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-muted text-foreground"
            }
          >
            {formatSettingValue(key, value)}
          </Badge>
        </div>
      ))}
    </div>
  );
}

export default function SystemSettingPage() {
  return (
    <React.Suspense fallback={null}>
      <SystemSettingsContent />
    </React.Suspense>
  );
}

function SystemSettingsContent() {
  const { data: user } = useQuery(authQueries.userMe());
  const role = user?.role || "manager";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Tab aktif berasal dari URL agar notifikasi backup dapat menautkan langsung
  // ke ?tab=system. Tab "system" hanya berlaku untuk manager.
  const requestedTab = searchParams.get("tab");
  const tab: SettingsTab =
    requestedTab === "system" && role === "manager"
      ? "system"
      : requestedTab === "notifications"
        ? "notifications"
        : "role-settings";

  const settingsQuery = useQuery(systemSettingsQueries.settings());
  const settings = settingsQuery.data ?? {};
  const entries = Object.entries(settings);
  const notificationEntries = entries.filter(([key]) =>
    key.startsWith("notification"),
  );

  const handleTabChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleRefresh = async () => {
    const result = await settingsQuery.refetch();

    if (result.isError) {
      toast.error("Gagal memuat pengaturan", {
        description: "Periksa koneksi ke server lalu coba lagi.",
      });
      return;
    }

    toast.success("Pengaturan dimuat ulang dari server.");
  };

  return (
    <div className="flex flex-col gap-6 w-full pb-10">
      {/* Header Card */}
      <Card className="border border-border/60 bg-card/90 shadow-sm backdrop-blur">
        <CardHeader className="p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Pengaturan Sistem
                </CardTitle>
                <Badge
                  variant="outline"
                  className="bg-orange-500/10 text-orange-600 border-orange-200"
                >
                  {role.toUpperCase()}
                </Badge>
              </div>
              <CardDescription className="text-sm text-muted-foreground mt-1">
                {settings.app_name
                  ? `Konfigurasi ${settings.app_name}`
                  : "Konfigurasi preferensi sistem, notifikasi, dan parameter peran pengguna"}
              </CardDescription>
            </div>
            <Button
              onClick={handleRefresh}
              disabled={settingsQuery.isFetching}
              variant="outline"
              className="gap-2 self-start md:self-auto"
            >
              <RefreshCw
                className={`w-4 h-4 ${settingsQuery.isFetching ? "animate-spin" : ""}`}
              />
              Muat Ulang
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="bg-muted/60 p-1 rounded-xl">
          <TabsTrigger
            value="role-settings"
            className="text-xs font-medium gap-2"
          >
            <Settings className="w-3.5 h-3.5" />
            Konfigurasi Sistem
          </TabsTrigger>
          <TabsTrigger
            value="notifications"
            className="text-xs font-medium gap-2"
          >
            <Bell className="w-3.5 h-3.5" />
            Notifikasi
          </TabsTrigger>
          {role === "manager" && (
            <TabsTrigger value="system" className="text-xs font-medium gap-2">
              <HardDrive className="w-3.5 h-3.5" />
              Sistem &amp; Backup
            </TabsTrigger>
          )}
        </TabsList>

        {/* Tab 1: Konfigurasi Sistem */}
        <TabsContent value="role-settings" className="mt-4 space-y-4">
          <Card className="border border-border/60 shadow-sm">
            <CardHeader className="p-5">
              <CardTitle className="text-base font-semibold">
                Nilai Pengaturan Aktif
              </CardTitle>
              <CardDescription className="text-xs">
                Data langsung dari GET /api/system-settings
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0 text-xs">
              <SettingsRows
                entries={entries}
                isLoading={settingsQuery.isLoading}
                isError={settingsQuery.isError}
              />
            </CardContent>
          </Card>

          {role === "manager" && <ProdiPanel />}
        </TabsContent>

        {/* Tab 2: Notification Settings */}
        <TabsContent value="notifications" className="mt-4">
          <Card className="border border-border/60 shadow-sm">
            <CardHeader className="p-5">
              <CardTitle className="text-base font-semibold">
                Pengaturan Notifikasi Sistem
              </CardTitle>
              <CardDescription className="text-xs">
                Nilai notifikasi yang tersimpan di server
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0 text-xs">
              <SettingsRows
                entries={notificationEntries}
                isLoading={settingsQuery.isLoading}
                isError={settingsQuery.isError}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: System & Backup (Manager Only) */}
        {role === "manager" && (
          <TabsContent value="system" className="mt-4">
            <BackupPanel />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
