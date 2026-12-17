"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { AlertCircle, Loader2, Pencil } from "lucide-react";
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
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import {
  KELAS_OPTIONS,
  TAHUN_AJARAN_OPTIONS,
} from "@/features/documents/constants/document-metadata";
import { masterDataQueries } from "@/features/master-data/queries/master-data.queries";
import type { ArchiveMetadataPayload } from "../../types/archive.types";
import { archiveService } from "../../services/archive.service";

interface EditMetadataModalProps {
  document: ArchiveDocument;
  onOpenChange: (open: boolean) => void;
}

// Tampilkan nilai lama walau tidak ada di daftar pilihan, agar data lama
// tidak terlihat kosong saat modal dibuka.
const withCurrent = (options: string[], current: string) =>
  current && !options.includes(current) ? [current, ...options] : options;

export const EditMetadataModal = ({
  document,
  onOpenChange,
}: EditMetadataModalProps) => {
  const queryClient = useQueryClient();
  const isNilai = document.document_type === "nilai";

  const [prodi, setProdi] = useState(document.prodi ?? "");
  const [tahunAjaran, setTahunAjaran] = useState(document.tahun_ajaran ?? "");
  const [mataKuliah, setMataKuliah] = useState(document.mata_kuliah ?? "");
  const [kelas, setKelas] = useState(document.kelas ?? "");
  const [npm, setNpm] = useState(document.npm ?? "");
  const [tahunLulus, setTahunLulus] = useState(document.tahun_lulus ?? "");

  const prodisQuery = useQuery(masterDataQueries.prodis());
  const prodiOptions = withCurrent(
    (prodisQuery.data ?? []).map((item) => item.name),
    prodi,
  );

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (payload: ArchiveMetadataPayload) =>
      archiveService.updateDocument(document.id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["archive"] });
      await queryClient.invalidateQueries({ queryKey: ["uploader-documents"] });
      await queryClient.invalidateQueries({ queryKey: ["upload-history"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      toast.success("Metadata diperbarui", {
        description:
          "Dokumen kembali ke status menunggu verifikasi dan akan diperiksa ulang.",
      });
      onOpenChange(false);
    },
    onError: (err) => {
      if (isAxiosError(err)) {
        const payload = err.response?.data as
          | { message?: string; errors?: Record<string, string[]> }
          | undefined;
        const detail =
          payload?.errors?.duplicate?.[0] ??
          payload?.errors?.prodi?.[0] ??
          payload?.errors?.document?.[0];
        toast.error("Gagal menyimpan metadata", {
          description:
            detail || payload?.message || "Terjadi kesalahan saat menyimpan.",
        });
        return;
      }
      toast.error("Gagal menyimpan metadata", {
        description: "Terjadi kesalahan koneksi. Silakan coba lagi.",
      });
    },
  });

  const canSubmit = isNilai
    ? Boolean(prodi && tahunAjaran && mataKuliah && kelas)
    : Boolean(prodi && npm && tahunLulus);

  const handleSubmit = async () => {
    const payload: ArchiveMetadataPayload = isNilai
      ? { prodi, tahun_ajaran: tahunAjaran, mata_kuliah: mataKuliah, kelas }
      : { prodi, npm, tahun_lulus: tahunLulus };

    await mutateAsync(payload);
  };

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              <Pencil className="size-5" />
            </div>
            <div className="text-left">
              <DialogTitle className="text-base">Ubah Metadata</DialogTitle>
              <DialogDescription className="text-xs">
                {document.file_name || `Dokumen ID ${document.id}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Program Studi</Label>
            <Select value={prodi} onValueChange={(val) => setProdi(val ?? "")}>
              <SelectTrigger className="w-full h-10 text-xs">
                <SelectValue placeholder="Pilih Program Studi" />
              </SelectTrigger>
              <SelectContent>
                {prodiOptions.map((item) => (
                  <SelectItem key={item} value={item} className="text-xs">
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isNilai ? (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tahun Ajaran</Label>
                <Select
                  value={tahunAjaran}
                  onValueChange={(val) => setTahunAjaran(val ?? "")}
                >
                  <SelectTrigger className="w-full h-10 text-xs">
                    <SelectValue placeholder="Pilih Tahun Ajaran" />
                  </SelectTrigger>
                  <SelectContent>
                    {withCurrent(TAHUN_AJARAN_OPTIONS, tahunAjaran).map(
                      (item) => (
                        <SelectItem
                          key={item}
                          value={item}
                          className="text-xs"
                        >
                          {item}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Mata Kuliah</Label>
                <Input
                  value={mataKuliah}
                  onChange={(event) => setMataKuliah(event.target.value)}
                  placeholder="Contoh: Pemrograman Web"
                  className="h-10 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Kelas</Label>
                <Select
                  value={kelas}
                  onValueChange={(val) => setKelas(val ?? "")}
                >
                  <SelectTrigger className="w-full h-10 text-xs">
                    <SelectValue placeholder="Pilih Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {withCurrent(KELAS_OPTIONS, kelas).map((item) => (
                      <SelectItem key={item} value={item} className="text-xs">
                        Kelas {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">NPM</Label>
                <Input
                  value={npm}
                  onChange={(event) => setNpm(event.target.value)}
                  placeholder="Masukkan NPM Mahasiswa"
                  className="h-10 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tahun Lulus</Label>
                <Input
                  value={tahunLulus}
                  onChange={(event) => setTahunLulus(event.target.value)}
                  placeholder="Contoh: 2024"
                  className="h-10 text-xs"
                />
              </div>
            </>
          )}

          <Alert>
            <AlertCircle />
            <AlertTitle>Status akan direset</AlertTitle>
            <AlertDescription>
              Setelah disimpan, status dokumen kembali ke{" "}
              <strong>Menunggu Verifikasi</strong> dan catatan verifikasi lama
              dihapus.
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
            onClick={handleSubmit}
            disabled={isPending || !canSubmit}
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                Menyimpan...
              </>
            ) : (
              <>
                <Pencil className="size-4 mr-2" />
                Simpan Perubahan
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
