"use client";

import React, { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { downloadHistoryQueries } from "@/features/documents/queries/download-history.queries";
import { documentDownloadService } from "@/features/documents/services/document-download.service";
import {
  PageDescription,
  PageHeader,
  PageTitle,
} from "@/shared/components/page-header";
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
  Search,
  Download,
  History,
  CheckCircle2,
  RotateCcw,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

const PER_PAGE = 20;

export default function DownloadHistoryPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);

  // Tunggu sampai user berhenti mengetik sebelum memanggil server.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const historyQuery = useQuery({
    ...downloadHistoryQueries.list({
      search: search || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      page,
      per_page: PER_PAGE,
    }),
    placeholderData: keepPreviousData,
  });

  const logs = historyQuery.data?.data ?? [];
  const meta = historyQuery.data?.meta;

  const handleReDownload = (documentId: number | null, fileName: string) => {
    if (!documentId) return;
    toast.success(`Mengunduh ulang "${fileName}"`);
    window.open(documentDownloadService.downloadUrl(documentId), "_blank");
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setSearch("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const hasFilter = Boolean(search || startDate || endDate);

  return (
    <div className="flex flex-col gap-6 w-full pb-10">
      <PageHeader>
        <PageTitle>Riwayat Unduhan Dokumen</PageTitle>
        <PageDescription>
          Catatan log aktivitas pengunduhan arsip digital terverifikasi yang
          dilakukan oleh Pegawai SBAP
        </PageDescription>
      </PageHeader>

      {/* Filter Card */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardHeader className="p-5 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Filter Log Unduhan
            </CardTitle>
            {hasFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Cari file, NPM, atau prodi..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            {/* Tanggal Dari */}
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
              <Input
                type="date"
                aria-label="Tanggal dari"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="h-9 text-xs"
              />
            </div>

            {/* Tanggal Sampai */}
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
              <Input
                type="date"
                aria-label="Tanggal sampai"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="h-9 text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Log Table Card */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="text-lg font-semibold text-foreground">
            Daftar Log Unduhan {meta ? `(${meta.total})` : ""}
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Daftar arsip yang pernah diunduh, diambil dari audit log sistem
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 pt-0">
          {historyQuery.isLoading ? (
            <div className="space-y-3 pt-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : logs.length > 0 ? (
            <div className="rounded-xl border border-border/60 overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Nama File Dokumen
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      NPM Mahasiswa
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Program Studi
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Waktu Unduh
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Status
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground text-right">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((item) => (
                    <TableRow
                      key={item.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <TableCell className="font-medium text-xs text-foreground">
                        <p>{item.file_name || item.description}</p>
                        {item.total_files ? (
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {item.total_files} file dalam satu ZIP
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.npm || "-"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.prodi || "-"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.downloaded_at
                          ? new Date(item.downloaded_at).toLocaleString(
                              "id-ID",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )
                          : "-"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 text-[10px] gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Tercatat
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!item.document_id}
                          onClick={() =>
                            handleReDownload(
                              item.document_id,
                              item.file_name || item.description,
                            )
                          }
                          className="h-8 text-xs gap-1 text-[#F54A00] hover:text-[#d64100] hover:bg-orange-50 dark:hover:bg-orange-950/20"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Ulang
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="h-44 flex flex-col items-center justify-center text-muted-foreground text-xs rounded-xl border border-dashed p-6">
              <span>Belum ada riwayat unduhan dokumen yang sesuai.</span>
            </div>
          )}

          {meta && meta.last_page > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <p className="text-xs text-muted-foreground">
                Halaman {meta.current_page} dari {meta.last_page} ({meta.total}{" "}
                unduhan)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  disabled={meta.current_page <= 1 || historyQuery.isFetching}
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
                    meta.current_page >= meta.last_page ||
                    historyQuery.isFetching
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

          {historyQuery.isError && (
            <p className="text-xs text-rose-600 pt-3">
              Gagal memuat riwayat unduhan. Coba muat ulang halaman.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
