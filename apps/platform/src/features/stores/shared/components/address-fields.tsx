"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Spinner } from "@offer-hub/ui/components/spinner";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { type FieldValues, type Path, useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useZipLookup } from "../api/hooks";
import { typeZipCode } from "../model/br-format";
import type { AddressValues } from "../model/types";
import { TextField } from "./masked-field";

const upperUf = (value: string) =>
	value
		.replace(/[^a-z]/gi, "")
		.toUpperCase()
		.slice(0, 2);

/**
 * CEP + street, number, complement, neighborhood, city and UF. A complete CEP
 * fills the address (on blur or with the search button) without overwriting
 * the number.
 */
export function AddressFields<T extends FieldValues & AddressValues>() {
	const t = useTranslations("Stores.shared.address");
	const form = useFormContext<AddressValues>();
	const lookup = useZipLookup();
	const showError = useApiErrorToast();
	const lastLooked = useRef<string | null>(null);

	async function search(force = false) {
		const digits = form.getValues("zipCode").replace(/\D/g, "");
		if (digits.length !== 8) {
			if (force) form.setError("zipCode", { message: t("zipIncomplete") });
			return;
		}
		if (!force && lastLooked.current === digits) return;
		lastLooked.current = digits;
		try {
			const address = await lookup.mutateAsync(digits);
			const fill = (name: keyof AddressValues, value: string | null) => {
				if (value)
					form.setValue(name, value, {
						shouldDirty: true,
						shouldValidate: true,
					});
			};
			fill("street", address.street);
			fill("neighborhood", address.neighborhood);
			fill("city", address.city);
			fill("state", address.state);
			if (!form.getValues("complement")) fill("complement", address.complement);
			form.clearErrors("zipCode");
			toast.success(t("filled"));
		} catch (error) {
			if (error instanceof ApiError && error.status === 404) {
				form.setError("zipCode", { message: t("zipNotFound") });
				return;
			}
			showError(error);
		}
	}

	const field = (name: keyof AddressValues) => name as Path<T>;

	return (
		<div className="grid min-w-0 @xl/main:grid-cols-6 gap-4">
			<TextField<T>
				name={field("zipCode")}
				className="@xl/main:col-span-2"
				onBlur={() => void search(false)}
				label={t("zipCode")}
				mask={typeZipCode}
				inputMode="numeric"
				placeholder="00000-000"
				autoComplete="postal-code"
				trailing={
					<Button
						type="button"
						variant="outline"
						size="icon"
						aria-label={t("search")}
						title={t("search")}
						disabled={lookup.isPending}
						onClick={() => void search(true)}
					>
						{lookup.isPending ? <Spinner /> : <Search />}
					</Button>
				}
			/>
			<TextField<T>
				name={field("street")}
				label={t("street")}
				className="@xl/main:col-span-4"
				autoComplete="address-line1"
				maxLength={160}
			/>
			<TextField<T>
				name={field("number")}
				label={t("number")}
				className="@xl/main:col-span-2"
				maxLength={20}
			/>
			<TextField<T>
				name={field("complement")}
				label={t("complement")}
				className="@xl/main:col-span-4"
				maxLength={80}
			/>
			<TextField<T>
				name={field("neighborhood")}
				label={t("neighborhood")}
				className="@xl/main:col-span-2"
				maxLength={80}
			/>
			<TextField<T>
				name={field("city")}
				label={t("city")}
				className="@xl/main:col-span-3"
				autoComplete="address-level2"
				maxLength={80}
			/>
			<TextField<T>
				name={field("state")}
				label={t("state")}
				mask={upperUf}
				placeholder="SC"
				className="@xl/main:col-span-1"
				autoComplete="address-level1"
			/>
		</div>
	);
}
