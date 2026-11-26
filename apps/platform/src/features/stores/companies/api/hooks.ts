"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Query } from "@/lib/api/api-client";
import type { RecordStatus } from "../../shared/model/types";
import type { CompanyInput } from "../model/types";
import { companiesApi } from "./companies-api";
import { companyKeys } from "./query-keys";

export function useCompanies(query: Query) {
	return useQuery({
		queryKey: companyKeys.list(query),
		queryFn: () => companiesApi.list(query),
		placeholderData: keepPreviousData,
	});
}

/** Active companies for the store form select (up to 100, by trade name). */
export function useCompanyOptions() {
	return useQuery({
		queryKey: companyKeys.options(),
		queryFn: () =>
			companiesApi
				.list({ status: "active", sort: "tradeName:asc", limit: 100 })
				.then((p) => p.items),
	});
}

export function useCompaniesSummary() {
	return useQuery({
		queryKey: companyKeys.summary(),
		queryFn: () => companiesApi.summary(),
	});
}

export function useCompany(id: string | undefined) {
	return useQuery({
		queryKey: companyKeys.detail(id ?? ""),
		queryFn: () => companiesApi.get(id as string),
		enabled: Boolean(id),
	});
}

function useInvalidateCompanies() {
	const client = useQueryClient();
	return () => client.invalidateQueries({ queryKey: companyKeys.all });
}

export function useSaveCompany(id?: string) {
	const invalidate = useInvalidateCompanies();
	return useMutation({
		mutationFn: (input: CompanyInput) =>
			id ? companiesApi.update(id, input) : companiesApi.create(input),
		onSuccess: invalidate,
	});
}

export function useChangeCompanyStatus() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input: { id: string; status: RecordStatus }) =>
			companiesApi.changeStatus(input.id, input.status),
		onSuccess: () =>
			Promise.all([
				client.invalidateQueries({ queryKey: companyKeys.all }),
				client.invalidateQueries({ queryKey: ["stores"] }),
			]),
	});
}

export function useDeleteCompany() {
	const invalidate = useInvalidateCompanies();
	return useMutation({
		mutationFn: (id: string) => companiesApi.delete(id),
		onSuccess: invalidate,
	});
}
