"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { WhatsappMode, WhatsappTemplateInput } from "../model/types";
import { whatsappApi, whatsappKeys } from "./whatsapp-api";

/**
 * Connection status. `enabled` is the caller's `messaging:read`; without it
 * the screen behaves as not connected. No retry on failure: it is a hint.
 */
export function useWhatsappStatus(enabled = true) {
	return useQuery({
		queryKey: whatsappKeys.status,
		queryFn: whatsappApi.status,
		enabled,
		retry: false,
	});
}

export function useWhatsappTemplates(enabled = true) {
	return useQuery({
		queryKey: whatsappKeys.templates,
		queryFn: whatsappApi.templates,
		enabled,
	});
}

export function useStartWhatsappConnect() {
	return useMutation({
		mutationFn: (mode: WhatsappMode) => whatsappApi.connectSession(mode),
	});
}

/** Invalidates the status (and what depends on it: templates, integrations). */
export function useRefreshWhatsapp() {
	const client = useQueryClient();
	return () =>
		Promise.all([
			client.invalidateQueries({ queryKey: whatsappKeys.all }),
			client.invalidateQueries({ queryKey: ["settings", "integrations"] }),
		]);
}

export function useDisconnectWhatsapp() {
	const refresh = useRefreshWhatsapp();
	return useMutation({
		mutationFn: () => whatsappApi.disconnect(),
		onSuccess: refresh,
	});
}

export function useCreateWhatsappTemplate() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (body: WhatsappTemplateInput) =>
			whatsappApi.createTemplate(body),
		onSuccess: () =>
			client.invalidateQueries({ queryKey: whatsappKeys.templates }),
	});
}

export function useSyncWhatsappTemplates() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => whatsappApi.syncTemplates(),
		onSuccess: (templates) =>
			client.setQueryData(whatsappKeys.templates, templates),
	});
}

export function useDeleteWhatsappTemplate() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => whatsappApi.deleteTemplate(id),
		onSuccess: () =>
			client.invalidateQueries({ queryKey: whatsappKeys.templates }),
	});
}
