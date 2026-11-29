import { useQuery } from "@tanstack/react-query";

import { apiGet } from "./client";
import type { HealthResponse, Limits } from "./types";

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => apiGet<HealthResponse>("/api/health", signal),
    // Screens share one answer instead of asking again each time they open
    staleTime: 20_000,
    refetchInterval: 30_000,
    retry: 1,
  });
}

// Used until the server has answered; the server enforces the real limits anyway
const DEFAULT_LIMITS: Limits = {
  maxUploadMb: 10,
  maxRequestMb: 40,
  maxFiles: 10,
  maxPages: 15,
  maxChars: 60_000,
};

export function useLimits(): Limits {
  return useHealth().data?.limits ?? DEFAULT_LIMITS;
}
