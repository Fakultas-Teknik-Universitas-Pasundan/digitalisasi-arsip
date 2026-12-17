"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/card";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/dialog";
import { Field, FieldLabel } from "@repo/ui/field";
import { Input } from "@repo/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { Skeleton } from "@repo/ui/skeleton";
import { masterDataQueries } from "../queries/master-data.queries";
import { useCreateProdi } from "../hooks/use-create-prodi";

const EMPTY_FORM = { code: "", name: "", degree: "S1" };
const DEGREE_OPTIONS = ["S1", "S2", "S3", "D3", "D4"];

export function ProdiPanel() {
  const { data, isLoading, isError } = useQuery(masterDataQueries.prodis());
  const prodis = data ?? [];

  return (
    <Card className="border border-border/60 shadow-sm">
      <CardHeader className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base font-semibold">
              Program Studi
            </CardTitle>
            <CardDescription className="text-xs">
              Data dari GET /api/prodis
            </CardDescription>
          </div>
          <AddProdiDialog />
        </div>
      </CardHeader>
      <CardContent className="p-5 pt-0 text-xs">
        {isLoading ? (
          <Skeleton className="h-24 w-full rounded-lg" />
        ) : isError ? (
          <p className="text-rose-600">
            Gagal memuat daftar program studi dari server.
          </p>
        ) : prodis.length === 0 ? (
          <p className="text-muted-foreground">Belum ada program studi aktif.</p>
        ) : (
          <div className="space-y-2">
            {prodis.map((prodi) => (
              <div
                key={prodi.id}
                className="flex items-center justify-between gap-4 p-3 rounded-lg border"
              >
                <div>
                  <p className="font-semibold text-foreground">{prodi.name}</p>
                  <p className="text-muted-foreground font-mono text-[11px]">
                    {prodi.code}
                  </p>
                </div>
                <Badge variant="secondary">{prodi.degree}</Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AddProdiDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const { mutate, isPending } = useCreateProdi();

  const update = (field: keyof typeof EMPTY_FORM, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    mutate(
      { code: form.code.trim(), name: form.name.trim(), degree: form.degree },
      {
        onSuccess: (prodi) => {
          toast.success(`${prodi.name} berhasil ditambahkan.`);
          setOpen(false);
        },
        onError: (err) => {
          const errors = isAxiosError(err)
            ? (err.response?.data?.errors as
                | Record<string, string[]>
                | undefined)
            : undefined;
          const message = errors
            ? Object.values(errors)[0]?.[0]
            : undefined;

          toast.error("Gagal menambah program studi", {
            description: message ?? "Coba lagi beberapa saat.",
          });
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Form selalu kosong saat dialog dibuka.
        if (next) setForm(EMPTY_FORM);
      }}
    >
      <DialogTrigger render={<Button size="sm" className="gap-1.5" />}>
        <Plus className="w-4 h-4" />
        Tambah Prodi
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tambah Program Studi</DialogTitle>
          <DialogDescription>
            Data program studi baru disimpan ke master data.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field>
            <FieldLabel htmlFor="prodi-code">Kode</FieldLabel>
            <Input
              id="prodi-code"
              value={form.code}
              onChange={(event) => update("code", event.target.value.toUpperCase())}
              placeholder="Contoh: TS"
              maxLength={20}
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="prodi-name">Nama Program Studi</FieldLabel>
            <Input
              id="prodi-name"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="Contoh: Teknik Sipil"
              maxLength={100}
              required
            />
          </Field>

          <Field>
            <FieldLabel>Jenjang</FieldLabel>
            <Select
              value={form.degree}
              onValueChange={(value) => value && update("degree", value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih jenjang" />
              </SelectTrigger>
              <SelectContent>
                {DEGREE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
