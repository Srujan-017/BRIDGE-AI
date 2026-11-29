import { useQuery } from "@tanstack/react-query";

import { apiGet } from "./client";
import type { HealthResponse } from "./types";

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => apiGet<HealthResponse>("/api/health", signal),
    refetchInterval: 30_000,
    retry: 1,
  });
}
