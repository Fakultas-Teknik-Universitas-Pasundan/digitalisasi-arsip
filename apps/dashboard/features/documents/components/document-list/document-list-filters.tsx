import React from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@repo/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { ArrowUpDown, Filter, Search } from "lucide-react";

interface DocumentListFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedStatus: string;
  onStatusChange: (value: string) => void;
  selectedProdi: string;
  onProdiChange: (value: string) => void;
  prodiOptions: string[];
  sortValue: string;
  onSortChange: (value: string) => void;
}

const STATUS_OPTIONS = [
  { value: "all", label: "Semua Status" },
  { value: "terverifikasi", label: "Terverifikasi" },
  { value: "menunggu verifikasi", label: "Menunggu Verifikasi" },
  { value: "tidak terverifikasi", label: "Ditolak" },
];

const SORT_OPTIONS = [
  { value: "created_at:desc", label: "Terbaru" },
  { value: "created_at:asc", label: "Terlama" },
  { value: "file_name:asc", label: "Nama File A-Z" },
  { value: "file_name:desc", label: "Nama File Z-A" },
];

export function DocumentListFilters({
  searchQuery,
  onSearchChange,
  selectedStatus,
  onStatusChange,
  selectedProdi,
  onProdiChange,
  prodiOptions,
  sortValue,
  onSortChange,
}: DocumentListFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
      <InputGroup className="w-full sm:max-w-md">
        <InputGroupAddon>
          <Search className="w-4 h-4 text-muted-foreground" />
        </InputGroupAddon>
        <InputGroupInput
          placeholder="Cari dokumen..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </InputGroup>

      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
        <Filter className="w-4 h-4 text-muted-foreground shrink-0" />
        <Select
          value={selectedStatus}
          onValueChange={(val) => onStatusChange(val || "")}
        >
          <SelectTrigger className="w-full sm:w-48 h-10 text-xs">
            <SelectValue placeholder="Semua Status">
              {STATUS_OPTIONS.find((opt) => opt.value === selectedStatus)?.label ??
                "Semua Status"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={selectedProdi}
          onValueChange={(val) => onProdiChange(val || "all")}
        >
          <SelectTrigger className="w-full sm:w-48 h-10 text-xs">
            <SelectValue placeholder="Semua Prodi">
              {selectedProdi === "all" ? "Semua Prodi" : selectedProdi}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">
              Semua Prodi
            </SelectItem>
            {prodiOptions.map((prodi) => (
              <SelectItem key={prodi} value={prodi} className="text-xs">
                {prodi}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ArrowUpDown className="w-4 h-4 text-muted-foreground shrink-0" />
        <Select
          value={sortValue}
          onValueChange={(val) => onSortChange(val || "created_at:desc")}
        >
          <SelectTrigger className="w-full sm:w-40 h-10 text-xs">
            <SelectValue placeholder="Terbaru">
              {SORT_OPTIONS.find((opt) => opt.value === sortValue)?.label ??
                "Terbaru"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
