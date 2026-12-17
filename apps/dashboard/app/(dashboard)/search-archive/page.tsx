"use client";

import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { dashboardQueries } from "@/features/dashboard/queries/dashboard.queries";
import {
  PageDescription,
  PageHeader,
  PageTitle,
} from "@/shared/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/card";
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
import { Checkbox } from "@repo/ui/checkbox";
import { ViewArchiveModal } from "@/features/archives/components/ui/view-archive-modal";
import { masterDataQueries } from "@/features/master-data/queries/master-data.queries";
import { MasterDataSelect } from "@/features/master-data/components/master-data-select";
import { documentDownloadService } from "@/features/documents/services/document-download.service";
import { Search, Download, RotateCcw, FileCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { DocumentItem } from "@/features/dashboard/types/dashboard.types";

export default function SearchArchivePage() {
  const [npmSearch, setNpmSearch] = useState("");
  const [nameSearch, setNameSearch] = useState("");
  const [selectedProdi, setSelectedProdi] = useState<string>("all");
  const [selectedDocType, setSelectedDocType] = useState<string>("all");
  const [selectedTahunAjaran, setSelectedTahunAjaran] = useState<string>("all");

  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [isBulkDownloading, setIsBulkDownloading] = useState(false);

  const prodiQuery = useQuery(masterDataQueries.prodis());
  const docTypeQuery = useQuery(masterDataQueries.documentTypes());

  const docsQuery = useQuery(
    dashboardQueries.documents({ status: "terverifikasi", per_page: 50 }),
  );
  const isLoading = docsQuery.isLoading;

  const rawDocs: DocumentItem[] = useMemo(
    () => docsQuery.data?.data || [],
    [docsQuery.data],
  );

  const tahunAjaranOptions = useMemo(() => {
    const values = rawDocs
      .map((doc) => doc.tahun_ajaran || doc.academic_year || "")
      .filter((value) => value.trim() !== "");

    return Array.from(new Set(values)).sort((a, b) => b.localeCompare(a));
  }, [rawDocs]);

  const filteredDocs = useMemo(() => {
    return rawDocs.filter((doc) => {
      if (npmSearch.trim()) {
        const docNpm = doc.npm || doc.student_number || "";
        if (!docNpm.toLowerCase().includes(npmSearch.trim().toLowerCase())) {
          return false;
        }
      }

      if (nameSearch.trim()) {
        const titleStr = doc.title || doc.file_name || "";
        if (!titleStr.toLowerCase().includes(nameSearch.trim().toLowerCase())) {
          return false;
        }
      }

      if (selectedProdi !== "all") {
        const docProdi = (doc.prodi || "").toLowerCase();
        if (!docProdi.includes(selectedProdi.toLowerCase())) {
          return false;
        }
      }

      if (selectedTahunAjaran !== "all") {
        const docTahunAjaran = doc.tahun_ajaran || doc.academic_year || "";
        if (docTahunAjaran !== selectedTahunAjaran) {
          return false;
        }
      }

      if (selectedDocType !== "all") {
        const categoryStr =
          doc.category || doc.document_type || doc.file_name || "";
        if (
          !categoryStr.toLowerCase().includes(selectedDocType.toLowerCase())
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    rawDocs,
    npmSearch,
    nameSearch,
    selectedProdi,
    selectedDocType,
    selectedTahunAjaran,
  ]);

  const handleResetFilters = () => {
    setNpmSearch("");
    setNameSearch("");
    setSelectedProdi("all");
    setSelectedDocType("all");
    setSelectedTahunAjaran("all");
    setSelectedDocIds([]);
  };

  const toggleSelectAll = () => {
    if (selectedDocIds.length === filteredDocs.length) {
      setSelectedDocIds([]);
    } else {
      setSelectedDocIds(filteredDocs.map((d) => d.id));
    }
  };

  const toggleSelectDoc = (id: number) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDownloadSingle = (doc: DocumentItem) => {
    toast.success(`Mengunduh arsip "${doc.title || doc.file_name}"`);
    window.open(documentDownloadService.downloadUrl(doc.id), "_blank");
  };

  const handleBulkDownload = async () => {
    if (selectedDocIds.length === 0 || isBulkDownloading) return;

    setIsBulkDownloading(true);
    toast.info(`Menyiapkan ZIP untuk ${selectedDocIds.length} arsip...`);

    try {
      await documentDownloadService.downloadMultiple(selectedDocIds);
      toast.success(`${selectedDocIds.length} arsip diunduh sebagai ZIP.`);
    } catch {
      toast.error("Gagal mengunduh ZIP. Coba lagi.");
    } finally {
      setIsBulkDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full pb-10">
      <PageHeader>
        <PageTitle>Pencarian Arsip Digital</PageTitle>
        <PageDescription>
          Pencarian cepat dan akurat dokumen terverifikasi berdasarkan NPM,
          Nama, Prodi, Jenis Dokumen, &amp; Tahun Ajaran
        </PageDescription>
      </PageHeader>

      {/* 1. Multi-Criteria Filter Card */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardHeader className="p-5 pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              Form Filter Multi-Kriteria
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Input NPM */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                NPM / NIM Mahasiswa
              </label>
              <Input
                placeholder="Contoh: 203040001"
                value={npmSearch}
                onChange={(e) => setNpmSearch(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            {/* Input Nama Mahasiswa */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Nama Mahasiswa / Judul
              </label>
              <Input
                placeholder="Contoh: Ahmad Subagja"
                value={nameSearch}
                onChange={(e) => setNameSearch(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            {/* Select Program Studi */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Program Studi
              </label>
              <MasterDataSelect
                value={selectedProdi}
                onValueChange={setSelectedProdi}
                options={(prodiQuery.data ?? []).map((prodi) => ({
                  value: prodi.name,
                  label: prodi.name,
                }))}
                placeholder="Pilih Program Studi"
                allLabel="Semua Program Studi"
                isLoading={prodiQuery.isLoading}
                isError={prodiQuery.isError}
                onRetry={() => prodiQuery.refetch()}
                emptyLabel="Belum ada program studi aktif."
                triggerClassName="h-9 text-xs"
              />
            </div>

            {/* Select Jenis Dokumen */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Jenis Dokumen
              </label>
              <MasterDataSelect
                value={selectedDocType}
                onValueChange={setSelectedDocType}
                options={(docTypeQuery.data ?? []).map((type) => ({
                  value: type.code,
                  label: type.name,
                }))}
                placeholder="Pilih Jenis Dokumen"
                allLabel="Semua Jenis Dokumen"
                isLoading={docTypeQuery.isLoading}
                isError={docTypeQuery.isError}
                onRetry={() => docTypeQuery.refetch()}
                emptyLabel="Belum ada jenis dokumen."
                triggerClassName="h-9 text-xs"
              />
            </div>

            {/* Select Tahun Ajaran */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Tahun Ajaran / Semester
              </label>
              <MasterDataSelect
                value={selectedTahunAjaran}
                onValueChange={setSelectedTahunAjaran}
                options={tahunAjaranOptions.map((tahun) => ({
                  value: tahun,
                  label: tahun,
                }))}
                placeholder="Pilih Tahun Ajaran"
                allLabel="Semua Tahun Ajaran"
                isLoading={isLoading}
                isError={docsQuery.isError}
                onRetry={() => docsQuery.refetch()}
                emptyLabel="Belum ada tahun ajaran pada data."
                triggerClassName="h-9 text-xs"
              />
            </div>

            {/* Search Trigger */}
            <div className="flex items-end">
              <Button className="w-full h-9 text-xs bg-[#F54A00] hover:bg-[#d64100] text-white font-medium gap-2">
                <Search className="w-4 h-4" />
                Cari Arsip
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Results Table */}
      <Card className="border border-border/60 bg-card shadow-sm">
        <CardHeader className="p-5 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-semibold text-foreground">
                Hasil Pencarian Arsip ({filteredDocs.length})
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Daftar arsip terverifikasi yang cocok dengan kriteria pencarian
              </p>
            </div>

            {selectedDocIds.length > 0 && (
              <Button
                onClick={handleBulkDownload}
                disabled={isBulkDownloading}
                className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                {isBulkDownloading
                  ? "Menyiapkan ZIP..."
                  : `Unduh Selected (${selectedDocIds.length} ZIP)`}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-0">
          {isLoading ? (
            <div className="space-y-3 pt-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : filteredDocs.length > 0 ? (
            <div className="rounded-xl border border-border/60 overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-12 text-center">
                      <Checkbox
                        checked={
                          filteredDocs.length > 0 &&
                          selectedDocIds.length === filteredDocs.length
                        }
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Nama Dokumen
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Jenis
                    </TableHead>
                    <TableHead className="font-semibold text-xs text-foreground">
                      Program Studi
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
                  {filteredDocs.map((doc) => {
                    const isChecked = selectedDocIds.includes(doc.id);
                    const categoryName =
                      doc.category || doc.document_type || "Dokumen";

                    return (
                      <TableRow
                        key={doc.id}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <TableCell className="text-center">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() => toggleSelectDoc(doc.id)}
                          />
                        </TableCell>
                        <TableCell className="font-medium text-xs text-foreground">
                          {doc.title || doc.file_name}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground capitalize">
                          {categoryName}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {doc.prodi ||
                            (selectedProdi !== "all" ? selectedProdi : "-")}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 text-[10px]"
                          >
                            <FileCheck className="w-3 h-3 mr-1" />
                            TERVERIFIKASI
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <ViewArchiveModal id={doc.id} />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDownloadSingle(doc)}
                              className="h-8 text-xs gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-muted-foreground text-xs rounded-xl border border-dashed p-6">
              <span>
                Tidak ditemukan arsip terverifikasi yang sesuai dengan kriteria
                pencarian Anda.
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
