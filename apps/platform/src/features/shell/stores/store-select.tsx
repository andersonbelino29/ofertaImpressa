"use client";

import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { cn } from "@offer-hub/ui/lib/utils";
import { Store } from "lucide-react";
import { ALL_STORES } from "./store-options";
import { useStoreOptions } from "./use-store-options";

/**
 * One store, or "Todas as lojas" (`value = "all"`) when `allowAll`.
 * Used by the filters of Dashboard, Totens, Contatos and Configurações.
 */
export function StoreSelect({
	value,
	onChange,
	allowAll = true,
	placeholder = "Selecione uma loja",
	className,
	label = "Loja",
	disabled,
}: {
	value: string;
	onChange: (value: string) => void;
	allowAll?: boolean;
	placeholder?: string;
	className?: string;
	label?: string;
	disabled?: boolean;
}) {
	const stores = useStoreOptions();
	return (
		<Select value={value} onValueChange={onChange} disabled={disabled}>
			<SelectTrigger
				aria-label={label}
				className={cn("h-9 w-full min-w-0 sm:w-56", className)}
			>
				<Store className="text-muted-foreground" />
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent>
				{allowAll ? (
					<SelectItem value={ALL_STORES}>Todas as lojas</SelectItem>
				) : null}
				{(stores.data ?? []).map((store) => (
					<SelectItem key={store.id} value={store.id}>
						{store.name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
