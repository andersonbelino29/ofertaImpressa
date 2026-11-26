"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchStoreOptions, storeOptionsQueryKey } from "./store-options";

/** Active stores for selects and pickers ("Todas as lojas"). */
export function useStoreOptions() {
	return useQuery({
		queryKey: storeOptionsQueryKey,
		queryFn: fetchStoreOptions,
		staleTime: 60_000,
	});
}
