"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { meQueryKey } from "@/features/shell/access/use-permissions";
import type { CompanyFormValues } from "../model/company-form";
import { companyFormToBody } from "../model/company-form";
import type { OpeningHoursDay } from "../model/opening-hours";
import type { sysmoFormToBody } from "../model/sysmo-form";
import { settingsApi, settingsKeys } from "./settings-api";

export function useCompanies() {
	return useQuery({
		queryKey: settingsKeys.companies,
		queryFn: settingsApi.companies,
	});
}

export function useUpdateCompany() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input: { id: string; values: CompanyFormValues }) =>
			settingsApi.updateCompany(input.id, companyFormToBody(input.values)),
		onSuccess: () =>
			client.invalidateQueries({ queryKey: settingsKeys.companies }),
	});
}

export function useStoreHours(storeId: string | null) {
	return useQuery({
		queryKey: settingsKeys.storeHours(storeId ?? ""),
		queryFn: () => settingsApi.storeHours(storeId as string),
		enabled: Boolean(storeId),
	});
}

export function useSaveOpeningHours() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input: { storeId: string; openingHours: OpeningHoursDay[] }) =>
			settingsApi.saveOpeningHours(input.storeId, input.openingHours),
		onSuccess: (_, input) =>
			client.invalidateQueries({
				queryKey: settingsKeys.storeHours(input.storeId),
			}),
	});
}

export function useIntegrationsStatus() {
	return useQuery({
		queryKey: settingsKeys.integrations,
		queryFn: settingsApi.integrations,
	});
}

export function useErpConnection(enabled = true) {
	return useQuery({
		queryKey: settingsKeys.erpConnection,
		queryFn: settingsApi.erpConnection,
		enabled,
	});
}

export function useSaveErpConnection() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (body: ReturnType<typeof sysmoFormToBody>) =>
			settingsApi.saveErpConnection(body),
		onSuccess: (saved) =>
			client.setQueryData(settingsKeys.erpConnection, saved),
	});
}

export function useTestErpConnection() {
	return useMutation({
		mutationFn: (body: ReturnType<typeof sysmoFormToBody>) =>
			settingsApi.testErpConnection(body),
	});
}

export function useUpdateName() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: settingsApi.updateName,
		onSuccess: () => client.invalidateQueries({ queryKey: meQueryKey }),
	});
}

export function useChangePassword() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: settingsApi.changePassword,
		onSuccess: () =>
			client.invalidateQueries({ queryKey: settingsKeys.sessions }),
	});
}

export function useSessions() {
	return useQuery({
		queryKey: settingsKeys.sessions,
		queryFn: settingsApi.sessions,
	});
}

export function useRevokeOtherSessions() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: settingsApi.revokeOtherSessions,
		onSuccess: () =>
			client.invalidateQueries({ queryKey: settingsKeys.sessions }),
	});
}
