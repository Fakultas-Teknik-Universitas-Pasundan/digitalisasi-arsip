"use client";

import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { dashboardQueries } from "@/features/dashboard/queries/dashboard.queries";
import { auditLogQueries } from "../queries/audit-log.queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { Badge } from "@repo/ui/badge";
import { Input } from "@repo/ui/input";
import { Skeleton } from "@repo/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/table";
import {
  Activity,
  FileCheck,
  FileX,
  Upload,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  AlertTriangle,
  Info,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const ACTION_FILTERS = [
  { label: "Semua Aksi", value: undefined },
  { label: "Verifikasi", value: "verify_document" },
  { label: "Unggah", value: "upload_document" },
  { label: "Tolak", value: "reject_document" },
  { label: "Hapus", value: "delete_document" },
] as const;

const PER_PAGE = 20;

interface LogActivityContentProps {
  filterAction?: string;
  onFilterActionChange: (value: string | undefined) => void;
}

export const LogActivityContent = ({
  filterAction,
  onFilterActionChange,
}: LogActivityContentProps) => {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const auditLogQuery = useQuery(dashboardQueries.auditLogStats());
  const docStatsQuery = useQuery(dashboardQueries.documentStats());
  const listQuery = useQuery({
    ...auditLogQueries.list({
      action: filterAction,
      search: search || undefined,
      page,
      per_page: PER_PAGE,
    }),
    placeholderData: keepPreviousData,
  });

  const isLoading = auditLogQuery.isLoading || docStatsQuery.isLoading;

  const auditData = auditLogQuery.data?.data;
  const docStats = docStatsQuery.data?.data;

  const logs = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;
  const isListLoading = listQuery.isLoading;

  const applyFilter = (value: string | undefined) => {
    onFilterActionChange(value);
    setPage(1);
  };

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const resetFilter = () => {
    onFilterActionChange(undefined);
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const hasFilter = Boolean(filterAction || search);

  return (
    <div className="space-y-6">
      {/* 1. Filter Bar */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filter Aksi:
            </span>
            {ACTION_FILTERS.map((filter) => (
              <Button
                key={filter.label}
                variant={filterAction === filter.value ? "default" : "outline"}
                size="sm"
                onClick={() => applyFilter(filter.value)}
                className={
                  filterAction === filter.value
                    ? "h-8 text-xs bg-[#F54A00] text-white"
                    : "h-8 text-xs"
                }
              >
                {filter.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <form onSubmit={submitSearch} className="flex items-center gap-2">
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Cari deskripsi aktivitas..."
                className="h-8 w-56 text-xs"
              />
              <Button type="submit" variant="outline" size="sm" className="h-8">
                <Search className="w-3.5 h-3.5" />
              </Button>
            </form>
            {hasFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilter}
                className="h-8 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Metrics Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-border/60 bg-card shadow-sm p-5">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Total Aktivitas Hari Ini
                </p>
                <p className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {auditData?.today_total ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-orange-500/10 text-orange-600 dark:bg-orange-950 dark:text-orange-400">
                <Activity className="w-5 h-5" />
              </div>
            </div>
          )}
        </Card>

        <Card className="border border-border/60 bg-card shadow-sm p-5">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Total Dokumen Arsip
                </p>
                <p className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {docStats?.total_documents ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <Upload className="w-5 h-5" />
              </div>
            </div>
          )}
        </Card>

        <Card className="border border-border/60 bg-card shadow-sm p-5">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Terverifikasi QC
                </p>
                <p className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {docStats?.verified_documents ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <FileCheck className="w-5 h-5" />
              </div>
            </div>
          )}
        </Card>

        <Card className="border border-border/60 bg-card shadow-sm p-5">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">
                  Ditolak / Invalid
                </p>
                <p className="text-2xl font-bold tracking-tight text-rose-600 mt-1">
                  {docStats?.rejected_documents ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                <FileX className="w-5 h-5" />
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* 3. Monitoring Table Card */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="text-lg font-semibold text-foreground">
            Audit Trail &amp; Log Aktivitas Sistem
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Daftar seluruh aktivitas pengguna yang tercatat oleh sistem
            {meta ? ` (total ${meta.total} log)` : ""}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 pt-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Pengguna</TableHead>
                <TableHead className="w-[180px]">Aksi / Event</TableHead>
                <TableHead>Deskripsi Aktivitas</TableHead>
                <TableHead className="w-[150px] text-right">Waktu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isListLoading ? (
                [1, 2, 3, 4, 5].map((i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Skeleton className="h-4 w-32" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-6 w-24 rounded-full" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-64" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20 ml-auto" />
                    </TableCell>
                  </TableRow>
                ))
              ) : logs.length > 0 ? (
                logs.map((log) => {
                  const color = log.action?.color ?? "secondary";
                  const isDestructive = color === "danger";
                  const isSuccess = color === "success";

                  const timeStr = log.date?.time
                    ? `${log.date.time} WIB`
                    : log.date?.timestamp
                      ? new Date(log.date.timestamp).toLocaleString("id-ID", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "numeric",
                          month: "short",
                        })
                      : "-";

                  return (
                    <TableRow key={log.id} className="hover:bg-muted/40">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-foreground">
                              {log.user?.name || "Sistem"}
                            </p>
                            {log.user?.role && (
                              <p className="text-[10px] text-muted-foreground">
                                {log.user.role}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={
                            isDestructive
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-[10px]"
                              : isSuccess
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-[10px]"
                                : "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-[10px]"
                          }
                        >
                          {isDestructive ? (
                            <AlertTriangle className="w-3 h-3 mr-1" />
                          ) : isSuccess ? (
                            <FileCheck className="w-3 h-3 mr-1" />
                          ) : (
                            <Info className="w-3 h-3 mr-1" />
                          )}
                          {(log.action?.label ?? "-").toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-foreground leading-relaxed">
                        <p>{log.description || "Aktivitas sistem tercatat."}</p>
                        {log.document?.id_formatted &&
                          log.document.id_formatted !== "-" && (
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {log.document.id_formatted} ·{" "}
                              {log.document.name}
                            </p>
                          )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground text-right whitespace-nowrap">
                        <p>{timeStr}</p>
                        {log.date?.formatted && (
                          <p className="text-[10px]">{log.date.formatted}</p>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="h-32 text-center text-xs text-muted-foreground"
                  >
                    Tidak ditemukan log aktivitas yang sesuai.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {meta && meta.last_page > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <p className="text-xs text-muted-foreground">
                Halaman {meta.current_page} dari {meta.last_page} ({meta.total}{" "}
                log)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  disabled={meta.current_page <= 1 || listQuery.isFetching}
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  disabled={
                    meta.current_page >= meta.last_page || listQuery.isFetching
                  }
                  onClick={() =>
                    setPage((prev) => Math.min(prev + 1, meta.last_page))
                  }
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}

          {listQuery.isError && (
            <p className="text-xs text-rose-600 pt-3">
              Gagal memuat log aktivitas. Coba muat ulang halaman.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
