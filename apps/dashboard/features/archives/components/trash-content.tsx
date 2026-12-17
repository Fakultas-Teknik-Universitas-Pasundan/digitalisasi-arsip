"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/card";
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
import { archiveQueries } from "../queries/archive.queries";
import { ARCHIVE_DOCUMENT_TYPE } from "../constants/archive-document";
import { DOCUMENT_STATUS_LABEL, resolveDocumentStatus } from "@/features/documents/types/document-status";
import {
  ForceDeleteTrashDialog,
  RestoreTrashDialog,
} from "./ui/trash-action-dialogs";
import type { TrashedDocument } from "../types/archive.types";

const PER_PAGE = 10;

type DialogState = {
  type: "restore" | "force-delete";
  document: TrashedDocument;
} | null;

function formatDeletedAt(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TrashContent() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<DialogState>(null);

  const trashedQuery = useQuery(
    archiveQueries.trashed({
      search: search || undefined,
      page,
      per_page: PER_PAGE,
    }),
  );

  const documents = trashedQuery.data?.data ?? [];
  const meta = trashedQuery.data?.meta;

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <>
      <Card className="w-full">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-1.5">
              <Trash2 className="size-4 md:size-5 text-primary" />
              Dokumen Terhapus
            </CardTitle>
            <CardDescription>
              Pulihkan dokumen ke daftar arsip atau hapus permanen
              {meta ? ` (total ${meta.total} dokumen)` : ""}
            </CardDescription>
          </div>

          <form onSubmit={submitSearch} className="flex items-center gap-2">
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari nama berkas atau NPM..."
              className="h-8 w-56 text-xs"
            />
            <Button type="submit" variant="outline" size="sm" className="h-8">
              <Search className="w-3.5 h-3.5" />
            </Button>
          </form>
        </CardHeader>

        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama File</TableHead>
                <TableHead>Jenis Dokumen</TableHead>
                <TableHead>NPM</TableHead>
                <TableHead>Status Terakhir</TableHead>
                <TableHead>Dihapus Pada</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trashedQuery.isLoading ? (
                [1, 2, 3, 4, 5].map((i) => (
                  <TableRow key={i}>
                    {[1, 2, 3, 4, 5, 6].map((cell) => (
                      <TableCell key={cell}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : documents.length > 0 ? (
                documents.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell className="text-xs font-medium text-foreground">
                      {document.file_name}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {ARCHIVE_DOCUMENT_TYPE[
                          document.document_type as ArchiveDocumentTypeKey
                        ] ?? document.document_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {document.npm || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {DOCUMENT_STATUS_LABEL[
                          resolveDocumentStatus(document.status)
                        ]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDeletedAt(document.deleted_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1"
                          onClick={() =>
                            setDialog({ type: "restore", document })
                          }
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Pulihkan
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-8 text-xs gap-1"
                          onClick={() =>
                            setDialog({ type: "force-delete", document })
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus Permanen
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-32 text-center text-xs text-muted-foreground"
                  >
                    Tidak ada dokumen di tempat sampah.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {trashedQuery.isError && (
            <p className="text-xs text-rose-600 pt-3 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Gagal memuat daftar dokumen terhapus.
            </p>
          )}

          {meta && meta.last_page > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <p className="text-xs text-muted-foreground">
                Halaman {meta.current_page} dari {meta.last_page} ({meta.total}{" "}
                dokumen)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  disabled={meta.current_page <= 1 || trashedQuery.isFetching}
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
                    trashedQuery.isFetching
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
        </CardContent>
      </Card>

      <RestoreTrashDialog
        id={dialog?.document.id ?? 0}
        fileName={dialog?.document.file_name}
        open={dialog?.type === "restore"}
        onOpenChange={(open) => !open && setDialog(null)}
      />

      <ForceDeleteTrashDialog
        id={dialog?.document.id ?? 0}
        fileName={dialog?.document.file_name}
        open={dialog?.type === "force-delete"}
        onOpenChange={(open) => !open && setDialog(null)}
      />
    </>
  );
}
