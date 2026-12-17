"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { documentListQueries } from "../queries/document-list.queries";

export function useDocumentList() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedProdi, setSelectedProdi] = useState<string>("all");
  const [sortValue, setSortValue] = useState("created_at:desc");
  const [page, setPage] = useState(1);

  const statsQuery = useQuery(documentListQueries.stats());

  const [sortBy, sortDirection] = sortValue.split(":") as [
    string,
    "asc" | "desc",
  ];

  const params = {
    page,
    per_page: 10,
    search: searchQuery,
    sort_by: sortBy,
    sort_direction: sortDirection,
    ...(selectedStatus && selectedStatus !== "all"
      ? { status: selectedStatus }
      : {}),
    ...(selectedProdi && selectedProdi !== "all"
      ? { prodi: selectedProdi }
      : {}),
  };

  const listQuery = useQuery(documentListQueries.list(params));

  return {
    searchQuery,
    setSearchQuery: (value: string) => {
      setSearchQuery(value);
      setPage(1);
    },
    selectedStatus,
    setSelectedStatus: (value: string) => {
      setSelectedStatus(value);
      setPage(1);
    },
    selectedProdi,
    setSelectedProdi: (value: string) => {
      setSelectedProdi(value);
      setPage(1);
    },
    sortValue,
    setSortValue: (value: string) => {
      setSortValue(value);
      setPage(1);
    },
    page,
    setPage,
    stats: statsQuery.data?.data,
    isStatsLoading: statsQuery.isLoading,
    documents: listQuery.data?.data || [],
    meta: listQuery.data?.meta,
    isLoading: listQuery.isLoading,
  };
}
