"use client";

import { useMutation } from "@tanstack/react-query";
import { geoApi } from "./geo-api";

export function useCnpjLookup() {
	return useMutation({ mutationFn: (cnpj: string) => geoApi.cnpj(cnpj) });
}

export function useZipLookup() {
	return useMutation({ mutationFn: (cep: string) => geoApi.zip(cep) });
}

export function useUploadLogo() {
	return useMutation({ mutationFn: (file: File) => geoApi.uploadLogo(file) });
}
