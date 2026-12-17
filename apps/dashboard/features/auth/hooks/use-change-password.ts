"use client";

import { useMutation } from "@tanstack/react-query";
import { authService } from "../services/auth.service";

export const useChangePassword = () =>
  useMutation({ mutationFn: authService.changePassword });
