"use client";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@repo/ui/input-group";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { archiveTableColumns } from "./archive-table-columns";
import { DataTableArchive } from "./data-table-archive";
import { useArchiveTable } from "../hooks/use-archive-table";
import { masterDataQueries } from "@/features/master-data/queries/master-data.queries";
import { ARCHIVE_STATUS_FILTER_OPTIONS } from "@/features/archives/constants/archive-document";

export function ArchiveDataContent() {
  const {
    pagination,
    setPagination,
    columnFilters,
    setColumnFilters,
    globalFilter,
    setGlobalFilter,
    sorting,
    setSorting,
    data,
    isPending,
    isFetching,
    isError,
    filterOptionsData,
  } = useArchiveTable();

  const docTypesQuery = useQuery(masterDataQueries.documentTypes());
  const docTypes = docTypesQuery.data ?? [];
  const prodisQuery = useQuery(masterDataQueries.prodis());
  const prodis = prodisQuery.data ?? [];

  return (
    <>
      <div className="px-6">
        <InputGroup className="w-md">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Cari berdasarkan nama file, npm, atau mata kuliah..."
            value={globalFilter}
            onChange={(e) => {
              setGlobalFilter(String(e.target.value));
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
          />
        </InputGroup>
      </div>

      <DataTableArchive
        columns={archiveTableColumns}
        data={data?.data || []}
        pagination={pagination}
        setPagination={setPagination}
        totalItems={data?.meta?.total || 0}
        isError={isError}
        isPending={isPending}
        isFetching={isFetching}
        columnFilters={columnFilters}
        setColumnFilters={setColumnFilters}
        globalFilter={globalFilter}
        setGlobalFilter={setGlobalFilter}
        sorting={sorting}
        setSorting={setSorting}
        filterOptions={{
          document_type: docTypes.map((type) => ({
            value: type.code,
            label: type.name,
          })),
          prodi: prodis.map((prodi) => ({
            value: prodi.name,
            label: prodi.name,
          })),
          status: [...ARCHIVE_STATUS_FILTER_OPTIONS],
          mata_kuliah: filterOptionsData
            ? Array.from(
                new Set(filterOptionsData.map((item) => item.mata_kuliah)),
              )
                .map((mata_kuliah) => ({
                  value: mata_kuliah,
                  label: mata_kuliah,
                }))
                .filter((option) => option.value)
            : [],
          tahun_ajaran: filterOptionsData
            ? Array.from(
                new Set(filterOptionsData.map((item) => item.tahun_ajaran)),
              )
                .map((tahun_ajaran) => ({
                  value: tahun_ajaran,
                  label: tahun_ajaran,
                }))
                .filter((option) => option.value)
            : [],
        }}
      />
    </>
  );
}
