"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@repo/ui/alert";
import { Button } from "@repo/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/dialog";
import { archiveService } from "../../services/archive.service";

interface TrashActionDialogProps {
  id: number;
  fileName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getErrorMessage(err: unknown, fallback: string) {
  if (isAxiosError(err)) {
    const message = (err.response?.data as { message?: string } | undefined)
      ?.message;
    if (message) return message;
  }
  return fallback;
}

export const RestoreTrashDialog = ({
  id,
  fileName,
  open,
  onOpenChange,
}: TrashActionDialogProps) => {
  const queryClient = useQueryClient();

  const { mutateAsync, isPending } = useMutation({
    mutationFn: () => archiveService.restoreTrashedDocument(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["archive"] });
      toast.success("Dokumen dipulihkan", {
        description: "Dokumen kembali ke daftar arsip.",
      });
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error("Gagal memulihkan dokumen", {
        description: getErrorMessage(
          err,
          "Terjadi kesalahan saat memulihkan dokumen.",
        ),
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <RotateCcw className="size-5" />
            </div>
            <div className="text-left">
              <DialogTitle className="text-base">Pulihkan Dokumen</DialogTitle>
              <DialogDescription className="text-xs">
                {fileName ?? `Dokumen ID ${id}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <p className="text-xs text-muted-foreground py-2">
          Dokumen akan kembali ke daftar arsip dengan status terakhir sebelum
          dihapus.
        </p>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button size="sm" onClick={() => mutateAsync()} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                Memproses...
              </>
            ) : (
              <>
                <RotateCcw className="size-4 mr-2" />
                Pulihkan
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const ForceDeleteTrashDialog = ({
  id,
  fileName,
  open,
  onOpenChange,
}: TrashActionDialogProps) => {
  const queryClient = useQueryClient();

  const { mutateAsync, isPending } = useMutation({
    mutationFn: () => archiveService.forceDeleteTrashedDocument(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["archive"] });
      toast.success("Dokumen dihapus permanen", {
        description: "Dokumen dan berkasnya sudah dihapus dari sistem.",
      });
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error("Gagal menghapus permanen", {
        description: getErrorMessage(
          err,
          "Terjadi kesalahan saat menghapus dokumen.",
        ),
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <Trash2 className="size-5" />
            </div>
            <div className="text-left">
              <DialogTitle className="text-base">Hapus Permanen</DialogTitle>
              <DialogDescription className="text-xs">
                {fileName ?? `Dokumen ID ${id}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Alert variant="destructive">
          <Trash2 />
          <AlertTitle>Peringatan!</AlertTitle>
          <AlertDescription>
            Dokumen dan berkasnya dihapus dari sistem. Tindakan ini tidak dapat
            dibatalkan.
          </AlertDescription>
        </Alert>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => mutateAsync()}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                Memproses...
              </>
            ) : (
              <>
                <Trash2 className="size-4 mr-2" />
                Hapus Permanen
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
