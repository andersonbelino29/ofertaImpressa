"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiKeysApi, apiKeysKeys } from "./api-keys-api";

export function useApiKeys(organizationId: string | undefined) {
	return useQuery({
		queryKey: apiKeysKeys.list(organizationId ?? ""),
		queryFn: () => apiKeysApi.list(organizationId as string),
		enabled: Boolean(organizationId),
	});
}

export function useCreateApiKey() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: apiKeysApi.create,
		onSuccess: () => client.invalidateQueries({ queryKey: apiKeysKeys.all }),
	});
}

export function useRevokeApiKey() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: apiKeysApi.revoke,
		onSuccess: () => client.invalidateQueries({ queryKey: apiKeysKeys.all }),
	});
}
