import { queryOptions } from "@tanstack/react-query";
import { masterDataService } from "../services/master-data.service";

export const masterDataQueries = {
  all: ["master-data"] as const,
  prodis: () =>
    queryOptions({
      queryKey: [...masterDataQueries.all, "prodis"],
      queryFn: () => masterDataService.getProdis(),
      staleTime: 1000 * 60 * 5,
    }),
  documentTypes: () =>
    queryOptions({
      queryKey: [...masterDataQueries.all, "document-types"],
      queryFn: () => masterDataService.getDocumentTypes(),
      staleTime: 1000 * 60 * 5,
    }),
};
