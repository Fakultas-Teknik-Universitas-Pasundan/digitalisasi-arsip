"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Loader2, RotateCcw, ShieldAlert } from "lucide-react";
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
import { Field, FieldGroup, FieldLabel } from "@repo/ui/field";
import { Textarea } from "@repo/ui/textarea";
import { archiveService } from "../../services/archive.service";

interface RevokeVerificationModalProps {
  id: number;
  fileName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const RevokeVerificationModal = ({
  id,
  fileName,
  open,
  onOpenChange,
}: RevokeVerificationModalProps) => {
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();

  const { mutateAsync, isPending } = useMutation({
    mutationFn: () => archiveService.revokeVerification(id, reason.trim() || undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["archive"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["documents"] });

      toast.success("Verifikasi dibatalkan", {
        description:
          "Dokumen kembali ke status menunggu verifikasi dan dapat diverifikasi ulang.",
      });
      setReason("");
      onOpenChange(false);
    },
    onError: (err) => {
      if (isAxiosError(err)) {
        const message =
          (err.response?.data as { message?: string } | undefined)?.message ||
          "Terjadi kesalahan saat membatalkan verifikasi.";

        if (err.response?.status === 403) {
          toast.error("Tidak diizinkan", {
            description: "Hanya manager yang dapat membatalkan verifikasi.",
          });
          return;
        }

        toast.error("Gagal membatalkan verifikasi", { description: message });
        return;
      }

      toast.error("Gagal membatalkan verifikasi", {
        description: "Terjadi kesalahan saat membatalkan verifikasi.",
      });
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) {
          if (!next) setReason("");
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
              <RotateCcw className="size-5" />
            </div>
            <div className="text-left">
              <DialogTitle className="text-base">
                Batalkan Verifikasi
              </DialogTitle>
              <DialogDescription className="text-xs">
                {fileName ? fileName : `Dokumen ID ${id}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="revoke-reason" className="text-xs font-semibold">
                Alasan Pembatalan (Opsional)
              </FieldLabel>
              <Textarea
                id="revoke-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value.slice(0, 500))}
                placeholder="Contoh: dokumen salah unggah dan perlu diperbaiki uploader."
                className="text-xs resize-none"
                rows={3}
                maxLength={500}
              />
              <p className="text-[11px] text-muted-foreground text-right">
                {reason.length}/500
              </p>
            </Field>
          </FieldGroup>

          <Alert>
            <ShieldAlert />
            <AlertTitle>Status akan dikembalikan</AlertTitle>
            <AlertDescription>
              Dokumen kembali ke <strong>Menunggu Verifikasi</strong>. Data
              verifikator, waktu verifikasi, dan catatan verifikasi dihapus.
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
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
                <RotateCcw className="size-4 mr-2" />
                Batalkan Verifikasi
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
