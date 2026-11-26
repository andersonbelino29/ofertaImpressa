"use client";

import { useQuery } from "@tanstack/react-query";
import type { Envelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type { Account } from "../model/account";

export const accountQueryKey = ["billing", "account"] as const;

export function fetchAccount(): Promise<Account> {
	return platformApi
		.get<Envelope<Account>>("/v1/account")
		.then((body) => body.data);
}

/** The account's plan and access (the first call starts the free trial). */
export function useAccount() {
	return useQuery({
		queryKey: accountQueryKey,
		queryFn: fetchAccount,
		staleTime: 60_000,
		refetchOnWindowFocus: true,
	});
}
