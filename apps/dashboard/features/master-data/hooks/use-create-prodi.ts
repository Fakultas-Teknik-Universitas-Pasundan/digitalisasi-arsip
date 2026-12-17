"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { masterDataService } from "../services/master-data.service";
import { masterDataQueries } from "../queries/master-data.queries";

export const useCreateProdi = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: masterDataService.createProdi,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: masterDataQueries.all }),
  });
};
