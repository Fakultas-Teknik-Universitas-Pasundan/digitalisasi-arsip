"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { Skeleton } from "@repo/ui/skeleton";
import { masterDataQueries } from "@/features/master-data/queries/master-data.queries";

/**
 * Kode jenis dokumen mengikuti master data backend (`document_types.code`).
 */
export type DocumentTypeOption = string;

interface DocumentTypeSelectorProps {
  selectedType: DocumentTypeOption | null;
  onSelect: (type: DocumentTypeOption) => void;
}

export function DocumentTypeSelector({
  selectedType,
  onSelect,
}: DocumentTypeSelectorProps) {
  const typesQuery = useQuery(masterDataQueries.documentTypes());
  const options = typesQuery.data ?? [];

  return (
    <Card className="border border-border/60 bg-card shadow-sm">
      <CardHeader className="p-4 sm:p-5 pb-2 sm:pb-3">
        <CardTitle className="text-base font-bold text-foreground">
          1. Pilih Jenis Dokumen
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 sm:p-5 pt-0 space-y-2.5">
        {typesQuery.isLoading ? (
          [1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-16 w-full rounded-xl" />
          ))
        ) : typesQuery.isError ? (
          <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-700">
            <p className="font-medium">Gagal memuat jenis dokumen.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => typesQuery.refetch()}
              className="h-7 text-[11px] gap-1.5"
            >
              {typesQuery.isFetching ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              Coba lagi
            </Button>
          </div>
        ) : options.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-center text-[11px] text-muted-foreground">
            Belum ada jenis dokumen yang tersedia. Hubungi manager untuk mengisi
            master data jenis dokumen.
          </p>
        ) : (
          options.map((option) => {
            const isSelected = selectedType === option.code;

            return (
              <div
                key={option.id}
                onClick={() => onSelect(option.code)}
                className={`relative flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#FFF7ED] dark:bg-orange-950/20 border-[#F54A00] ring-1 ring-[#F54A00]/30 shadow-sm"
                    : "bg-card border-border/60 hover:border-border hover:bg-muted/30"
                }`}
              >
                {/* Radio Circle */}
                <div
                  className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 shrink-0 transition-colors ${
                    isSelected
                      ? "border-[#F54A00] bg-[#F54A00]"
                      : "border-muted-foreground/40 bg-background"
                  }`}
                >
                  {isSelected && (
                    <div className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </div>

                {/* Label & Description */}
                <div className="space-y-0.5">
                  <h4 className="text-xs sm:text-sm font-semibold text-foreground">
                    {option.name}
                  </h4>
                  <p className="text-[11px] text-muted-foreground leading-tight">
                    {option.requires_verification
                      ? "Perlu verifikasi Quality Control"
                      : "Tidak memerlukan verifikasi"}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
