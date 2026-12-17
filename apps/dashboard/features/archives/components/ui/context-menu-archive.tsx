"use client";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@repo/ui/context-menu";
import { TableCell, TableRow } from "@repo/ui/table";
import { flexRender, Row } from "@tanstack/react-table";
import { Download, Eye, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { resolveDocumentStatus } from "@/features/documents/types/document-status";
import { DeleteArchiveModal } from "./delete-archive-modal";
import { DownloadArchiveModal } from "./download-archive-modal";
import { EditMetadataModal } from "./edit-metadata-modal";
import { RevokeVerificationModal } from "./revoke-verification-modal";
import { ViewArchiveModal } from "./view-archive-modal";

export const ContextMenuArchive = ({ row }: { row: Row<ArchiveDocument> }) => {
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);

  const { user } = useAuth();
  const canRevoke =
    user?.role?.toLowerCase() === "manager" &&
    resolveDocumentStatus(row.original.status) === "verified";
  const canEditMetadata = user?.role?.toLowerCase() === "manager";

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger
          render={(triggerProps) => (
            <TableRow
              {...triggerProps}
              data-state={row.getIsSelected() ? "selected" : undefined}
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} align="center">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          )}
        />
        <ContextMenuContent className="grid gap-2">
          <ContextMenuItem onClick={() => setIsViewOpen(true)}>
            <Eye /> Lihat Detail
          </ContextMenuItem>
          {canEditMetadata && (
            <ContextMenuItem onClick={() => setIsEditOpen(true)}>
              <Pencil /> Ubah Metadata
            </ContextMenuItem>
          )}
          {canRevoke && (
            <ContextMenuItem onClick={() => setIsRevokeOpen(true)}>
              <RotateCcw /> Batalkan Verifikasi
            </ContextMenuItem>
          )}
          <ContextMenuItem onClick={() => setIsDownloadOpen(true)}>
            <Download /> Unduh
          </ContextMenuItem>
          <ContextMenuItem
            variant="destructive"
            onClick={() => setIsDeleteOpen(true)}
          >
            <Trash2 /> Hapus Arsip
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      <ViewArchiveModal
        id={row.original.id}
        open={isViewOpen}
        onOpenChange={setIsViewOpen}
        showTrigger={false}
      />

      {isEditOpen && (
        <EditMetadataModal
          document={row.original}
          onOpenChange={setIsEditOpen}
        />
      )}

      <RevokeVerificationModal
        id={row.original.id}
        fileName={row.original.file_name}
        open={isRevokeOpen}
        onOpenChange={setIsRevokeOpen}
      />

      <DeleteArchiveModal
        id={row.original.id}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        showTrigger={false}
      />

      <DownloadArchiveModal
        id={row.original.id}
        open={isDownloadOpen}
        onOpenChange={setIsDownloadOpen}
        showTrigger={false}
      />
    </>
  );
};
