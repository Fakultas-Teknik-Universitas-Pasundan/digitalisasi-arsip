"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  Download,
  FileArchive,
  HardDriveDownload,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/table";
import { backupQueries } from "../queries/backups.queries";
import { backupsService, type BackupStatus } from "../services/backups.service";

const formatDateTime = (value: string | null) => {
  if (!value) return "-";
  try {
    return new Date(value).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
};

const formatDuration = (seconds: number | null) => {
  if (seconds === null) return "-";
  if (seconds < 60) return `${seconds} dtk`;
  return `${Math.floor(seconds / 60)} mnt ${seconds % 60} dtk`;
};

const statusBadge = (status: BackupStatus) => {
  if (status === "completed") {
    return {
      label: "Selesai",
      className:
        "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-[10px]",
      icon: <CheckCircle2 className="w-3 h-3 mr-1" />,
    };
  }

  if (status === "running") {
    return {
      label: "Berjalan",
      className:
        "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-[10px]",
      icon: <Loader2 className="w-3 h-3 mr-1 animate-spin" />,
    };
  }

  return {
    label: "Gagal",
    className:
      "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-[10px]",
    icon: <AlertTriangle className="w-3 h-3 mr-1" />,
  };
};

export const BackupPanel = () => {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const backupQuery = useQuery(backupQueries.list(page));

  const createMutation = useMutation({
    mutationFn: () => backupsService.createBackup(),
    onSuccess: () => {
      toast.success("Backup berhasil dibuat.");
      queryClient.invalidateQueries({ queryKey: backupQueries.all });
    },
    onError: (error: unknown) => {
      const message = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      toast.error(message ?? "Backup gagal dijalankan.");
    },
  });

  const settings = backupQuery.data?.settings;
  const backups = backupQuery.data?.data ?? [];
  const meta = backupQuery.data?.meta;
  const fallbackMode = settings?.fallback_mode ?? false;
  const isLoading = backupQuery.isLoading;
  const isDisabled =
    createMutation.isPending || settings?.disk_configured === false;

  const verificationQuery = useQuery(backupQueries.latestVerification());
  const verification = verificationQuery.data ?? null;
  const rowCounts = Object.entries(verification?.row_counts ?? {});
  const verificationPassed = verification?.status === "passed";

  const verifyMutation = useMutation({
    mutationFn: () => backupsService.verifyBackup(),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: backupQueries.all });

      if (result.status === "passed") {
        toast.success(
          "Backup terverifikasi: restore berhasil dan jumlah baris cocok.",
        );
      } else {
        toast.error(result.message ?? "Verifikasi backup gagal.");
      }
    },
    onError: (error: unknown) => {
      const message = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      toast.error(message ?? "Verifikasi backup gagal dijalankan.");
    },
  });

  return (
    <div className="space-y-4">
      <Card className="border border-border/60 shadow-sm">
        <CardHeader className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Manajemen Backup &amp; Log Sistem
            </CardTitle>
            <CardDescription className="text-xs">
              Salinan database dan file arsip disimpan terpisah dari data utama
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5"
              onClick={() =>
                window.open(
                  backupsService.auditLogExportUrl(),
                  "_blank",
                  "noopener,noreferrer",
                )
              }
            >
              <FileArchive className="w-3.5 h-3.5" />
              Ekspor Log Audit
            </Button>
            <Button
              size="sm"
              className="h-8 text-xs gap-1.5 bg-[#F54A00] hover:bg-[#d64100] text-white"
              onClick={() => createMutation.mutate()}
              disabled={isDisabled}
            >
              {createMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <DatabaseBackup className="w-3.5 h-3.5" />
              )}
              Backup Sekarang
            </Button>
          </div>
        </CardHeader>
      </Card>

      {settings && !settings.disk_configured && (
        <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Disk backup belum dikonfigurasi</p>
            <p>
              Isi <code className="font-mono">R2_BACKUP_BUCKET</code>,{" "}
              <code className="font-mono">R2_BACKUP_ENDPOINT</code>,{" "}
              <code className="font-mono">R2_BACKUP_ACCESS_KEY_ID</code>, dan{" "}
              <code className="font-mono">R2_BACKUP_SECRET_ACCESS_KEY</code> pada{" "}
              <code className="font-mono">.env</code> backend, lalu jalankan{" "}
              <code className="font-mono">php artisan config:clear</code>.
            </p>
          </div>
        </div>
      )}

      {settings && settings.disk_configured && fallbackMode && (
        <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Mode fallback: bucket backup sama dengan bucket dokumen
            </p>
            <p>
              Backup disimpan di bucket{" "}
              <code className="font-mono">
                {settings.backup_bucket ?? settings.disk}
              </code>{" "}
              pada folder <code className="font-mono">backups/</code>, sama dengan
              file arsip. Backup ini tidak melindungi data bila bucket atau akun
              Cloudflare terhapus/dikompromikan, dan file dokumen tidak disalin ulang.
            </p>
            <p>
              Buat bucket R2 terpisah, isi{" "}
              <code className="font-mono">R2_BACKUP_BUCKET</code>,{" "}
              <code className="font-mono">R2_BACKUP_ENDPOINT</code>,{" "}
              <code className="font-mono">R2_BACKUP_ACCESS_KEY_ID</code>, dan{" "}
              <code className="font-mono">R2_BACKUP_SECRET_ACCESS_KEY</code>, lalu
              jalankan <code className="font-mono">php artisan config:clear</code>.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="border border-border/60 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Penyimpanan
              </p>
              <p className="text-sm font-semibold text-foreground mt-1 break-all">
                {settings?.backup_bucket ?? settings?.disk ?? "-"}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {fallbackMode
                  ? "Bucket sama dengan dokumen (fallback)"
                  : "Bucket terpisah dari data utama"}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-blue-500/10 text-blue-600">
              <HardDriveDownload className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border border-border/60 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Jadwal &amp; Retensi
              </p>
              <p className="text-sm font-semibold text-foreground mt-1">
                Setiap hari {settings?.schedule_at ?? "02:00"}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {settings?.retention_days ?? 14} hari terakhir disimpan
              </p>
            </div>
            <div className="p-3 rounded-xl bg-orange-500/10 text-orange-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border border-border/60 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Cakupan
              </p>
              <p className="text-sm font-semibold text-foreground mt-1">
                Database
                {settings?.include_files
                  ? fallbackMode
                    ? " (file dokumen tidak disalin)"
                    : " + file dokumen"
                  : ""}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {settings?.include_env
                  ? ".env terenkripsi ikut disimpan"
                  : ".env tidak dibackup (password belum diisi)"}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      <Card className="border border-border/60 shadow-sm">
        <CardHeader className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Verifikasi Backup
            </CardTitle>
            <CardDescription className="text-xs">
              Uji apakah backup terakhir benar-benar bisa dipulihkan: unduh,
              cek checksum, restore ke database sementara, lalu bandingkan
              jumlah baris tabel inti.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
            onClick={() => verifyMutation.mutate()}
            disabled={verifyMutation.isPending || !settings?.disk_configured}
          >
            {verifyMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            {verifyMutation.isPending ? "Memverifikasi..." : "Verifikasi"}
          </Button>
        </CardHeader>
        <CardContent className="p-5 pt-0 space-y-3 text-xs">
          {verificationQuery.isLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : verificationQuery.isError ? (
            <p className="text-muted-foreground">
              Status verifikasi tidak dapat dimuat.
            </p>
          ) : verification === null ? (
            <p className="text-muted-foreground">
              Belum pernah diverifikasi. Klik &quot;Verifikasi&quot; untuk menguji
              backup sukses terbaru.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className={
                    verificationPassed
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-[10px]"
                      : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-[10px]"
                  }
                >
                  {verificationPassed ? (
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 mr-1" />
                  )}
                  {verificationPassed ? "Berhasil" : "Gagal"}
                </Badge>
                <span className="text-muted-foreground">
                  {formatDateTime(verification.created_at)}
                </span>
                {verification.backup && (
                  <span className="text-muted-foreground">
                    • {verification.backup.filename}
                  </span>
                )}
                {verification.duration_seconds !== null && (
                  <span className="text-muted-foreground">
                    • {verification.duration_seconds} dtk
                  </span>
                )}
                {verification.triggered_by && (
                  <span className="text-muted-foreground">
                    • oleh {verification.triggered_by.name}
                  </span>
                )}
              </div>

              {!verificationPassed && verification.message && (
                <p className="text-rose-600">{verification.message}</p>
              )}

              {rowCounts.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border/60">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[180px]">Tabel</TableHead>
                        <TableHead className="w-[130px]">Baris Sumber</TableHead>
                        <TableHead className="w-[130px]">Baris Restore</TableHead>
                        <TableHead className="w-[90px]">Hasil</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rowCounts.map(([table, counts]) => {
                        const match = counts.source === counts.restored;

                        return (
                          <TableRow key={table}>
                            <TableCell className="text-xs font-mono text-foreground">
                              {table}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {counts.source}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {counts.restored}
                            </TableCell>
                            <TableCell>
                              {match ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <AlertTriangle className="w-4 h-4 text-rose-600" />
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card className="border border-border/60 shadow-sm">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="text-base font-semibold">
            Riwayat Backup
          </CardTitle>
          <CardDescription className="text-xs">
            Backup terbaru di urutan atas. Klik unduh untuk mengambil dump
            database (.sql.gz).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 pt-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[170px]">Waktu</TableHead>
                <TableHead className="w-[110px]">Status</TableHead>
                <TableHead className="w-[110px]">Ukuran DB</TableHead>
                <TableHead className="w-[110px]">File Baru</TableHead>
                <TableHead className="w-[110px]">Config</TableHead>
                <TableHead className="w-[100px]">Durasi</TableHead>
                <TableHead className="w-[90px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [1, 2, 3].map((i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Skeleton className="h-4 w-32" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-14" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-8 w-16 ml-auto" />
                    </TableCell>
                  </TableRow>
                ))
              ) : backups.length > 0 ? (
                backups.map((backup) => {
                  const badge = statusBadge(backup.status);

                  return (
                    <TableRow key={backup.id} className="hover:bg-muted/40">
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(
                          backup.finished_at ?? backup.created_at,
                        )}
                        {backup.triggered_by && (
                          <p className="text-[10px]">
                            oleh {backup.triggered_by.name}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={badge.className}
                          title={backup.error_message ?? undefined}
                        >
                          {badge.icon}
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-foreground whitespace-nowrap">
                        {backup.size_for_humans}
                      </TableCell>
                      <TableCell className="text-xs text-foreground whitespace-nowrap">
                        {fallbackMode ? (
                          <span
                            className="text-muted-foreground"
                            title="File dokumen berada di bucket yang sama dengan backup"
                          >
                            -
                          </span>
                        ) : (
                          <>
                            {backup.file_count} file
                            {backup.files_skipped > 0 && (
                              <p className="text-[10px] text-muted-foreground">
                                {backup.files_skipped} sudah ada
                              </p>
                            )}
                          </>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {backup.has_config_backup ? "Terenkripsi" : "-"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDuration(backup.duration_seconds)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1.5"
                          disabled={backup.status !== "completed"}
                          onClick={() =>
                            window.open(
                              backupsService.downloadUrl(backup.id),
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                        >
                          <Download className="w-3.5 h-3.5" />
                          Unduh
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="h-32 text-center text-xs text-muted-foreground"
                  >
                    Belum ada backup. Jalankan &quot;Backup Sekarang&quot; atau
                    tunggu jadwal harian.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {meta && meta.last_page > 1 && (
            <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground">
              <p>
                Halaman {meta.current_page} dari {meta.last_page} ({meta.total}{" "}
                backup)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage((current) => Math.max(current - 1, 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
