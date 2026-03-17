import { QueryClient, useQuery, useQueryClient, type DefaultOptions } from "@tanstack/react-query";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import type {
  QueryKey,
  UseQueryOptions,
  UseQueryResult,
} from "@tanstack/react-query";

const defaultOptions: DefaultOptions = {
  queries: {
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  },
};

export const queryClient = new QueryClient({ defaultOptions });

export function useSmartQuery<
  TQueryFnData = unknown,
  TError = unknown,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(
  options: UseQueryOptions<TQueryFnData, TError, TData, TQueryKey>,
): UseQueryResult<TData, TError> {
  const { isConnected } = useNetworkStatus();
  const client = useQueryClient();

  const state = client.getQueryState<TData, TError>(options.queryKey);
  const hasCachedData = !!state?.data;

  const enabledBase =
    typeof options.enabled === "boolean" ? options.enabled : true;

  return useQuery({
    ...options,
    enabled: enabledBase && (isConnected || hasCachedData),
  });
}

