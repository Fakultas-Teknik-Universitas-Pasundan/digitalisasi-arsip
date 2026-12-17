"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { Card, CardContent } from "@repo/ui/card";
import { Input } from "@repo/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { masterDataQueries } from "@/features/master-data/queries/master-data.queries";
import type { QCFilterCategoryOption } from "./qc-verified-document-filter";

interface QCRejectedDocumentFilterProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  categoryFilter: QCFilterCategoryOption;
  onCategoryFilterChange: (cat: QCFilterCategoryOption) => void;
  totalCount: number;
}

export function QCRejectedDocumentFilter({
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  totalCount,
}: QCRejectedDocumentFilterProps) {
  const docTypesQuery = useQuery(masterDataQueries.documentTypes());
  const docTypes = docTypesQuery.data ?? [];

  return (
    <Card className="border border-border/60 bg-card shadow-xs">
      <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Cari nama file, uploader, atau alasan penolakan..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 text-xs h-9"
          />
        </div>

        {/* Category Tabs Filter */}
        <Tabs
          value={categoryFilter}
          onValueChange={(val) => onCategoryFilterChange(val)}
          className="w-full sm:w-auto"
        >
          <TabsList className="flex flex-wrap h-auto min-h-9 text-xs">
            <TabsTrigger value="all" className="text-xs">
              Semua ({totalCount})
            </TabsTrigger>
            {docTypes.map((type) => (
              <TabsTrigger
                key={type.code}
                value={type.code}
                className="text-xs"
              >
                {type.name}
              </TabsTrigger>
            ))}
          </TabsList>
          {(docTypesQuery.isLoading || docTypesQuery.isError) && (
            <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
              {docTypesQuery.isLoading && (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Memuat jenis dokumen...</span>
                </>
              )}
              {docTypesQuery.isError && (
                <button
                  type="button"
                  onClick={() => docTypesQuery.refetch()}
                  className="font-medium text-[#F54A00] underline"
                >
                  Gagal memuat jenis dokumen - Coba lagi
                </button>
              )}
            </div>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
}
