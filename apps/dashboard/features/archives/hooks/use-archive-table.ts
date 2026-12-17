"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ColumnFiltersState,
  OnChangeFn,
  PaginationState,
  SortingState,
} from "@tanstack/react-table";
import { archiveQueries } from "../queries/archive.queries";

export function useArchiveTable() {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState<string>("");
  const [sorting, setSorting] = useState<SortingState>([]);

  // Urutan dikirim ke API agar berlaku untuk seluruh data, bukan per halaman.
  const sort = sorting[0];

  const listQuery = useQuery(
    archiveQueries.list({
      page: pagination.pageIndex + 1,
      per_page: pagination.pageSize,
      search: globalFilter,
      sort_by: sort?.id,
      sort_direction: sort ? (sort.desc ? "desc" : "asc") : undefined,
      ...Object.fromEntries(columnFilters.map((f) => [f.id, f.value])),
    }),
  );

  // Setiap perubahan urutan atau filter mulai lagi dari halaman 1.
  const resetPage = () =>
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));

  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    setSorting(updater);
    resetPage();
  };

  const handleColumnFiltersChange: OnChangeFn<ColumnFiltersState> = (
    updater,
  ) => {
    setColumnFilters(updater);
    resetPage();
  };

  const handleGlobalFilterChange: OnChangeFn<string> = (updater) => {
    setGlobalFilter(updater);
    resetPage();
  };

  const filterOptionsQuery = useQuery(
    archiveQueries.filterOptions(listQuery.data?.meta?.total ?? 1000),
  );

  return {
    pagination,
    setPagination,
    columnFilters,
    setColumnFilters: handleColumnFiltersChange,
    globalFilter,
    setGlobalFilter: handleGlobalFilterChange,
    sorting,
    setSorting: handleSortingChange,
    data: listQuery.data,
    isPending: listQuery.isPending,
    isFetching: listQuery.isFetching,
    isError: listQuery.isError,
    filterOptionsData: filterOptionsQuery.data,
  };
}
