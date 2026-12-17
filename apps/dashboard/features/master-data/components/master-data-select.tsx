"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";

export interface MasterDataOption {
  value: string;
  label: string;
}

interface MasterDataSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: MasterDataOption[];
  placeholder: string;
  allLabel?: string;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  emptyLabel?: string;
  triggerClassName?: string;
  className?: string;
}

/**
 * Select untuk data master (prodi / jenis dokumen) dengan penanganan state
 * memuat, gagal, dan kosong agar tidak pernah menampilkan daftar hardcoded.
 */
export function MasterDataSelect({
  value,
  onValueChange,
  options,
  placeholder,
  allLabel,
  isLoading = false,
  isError = false,
  onRetry,
  emptyLabel = "Belum ada data.",
  triggerClassName = "h-9 text-xs",
  className,
}: MasterDataSelectProps) {
  if (isLoading || isError || options.length === 0) {
    return (
      <div className={className}>
        <div
          className={`flex w-full items-center gap-2 rounded-md border border-input bg-muted/40 px-3 text-xs text-muted-foreground ${triggerClassName}`}
        >
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span className="truncate">
            {isLoading
              ? "Memuat data..."
              : isError
                ? "Gagal memuat data"
                : emptyLabel}
          </span>
        </div>
        {isError && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 text-[10px] font-medium text-[#F54A00] underline"
          >
            Coba lagi
          </button>
        )}
      </div>
    );
  }

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
    >
      <SelectTrigger className={`${triggerClassName} ${className ?? ""}`}>
        <SelectValue placeholder={placeholder}>
          {(selected: string | null) => {
            if (!selected) return null;
            if (selected === "all") return allLabel ?? placeholder;

            return (
              options.find((option) => option.value === selected)?.label ??
              selected
            );
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {allLabel && (
          <SelectItem value="all" className="text-xs">
            {allLabel}
          </SelectItem>
        )}
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="text-xs"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
