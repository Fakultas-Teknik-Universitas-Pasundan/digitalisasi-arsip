import { queryOptions } from "@tanstack/react-query";
import {
  downloadHistoryService,
  DownloadHistoryParams,
} from "../services/download-history.service";

export const downloadHistoryQueries = {
  all: ["download-history"] as const,

  list: (params: DownloadHistoryParams) =>
    queryOptions({
      queryKey: [...downloadHistoryQueries.all, "list", params],
      queryFn: () => downloadHistoryService.getHistory(params),
      staleTime: 1000 * 60,
    }),
};
