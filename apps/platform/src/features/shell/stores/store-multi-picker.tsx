"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@offer-hub/ui/components/popover";
import { cn } from "@offer-hub/ui/lib/utils";
import { ChevronDown, Store } from "lucide-react";
import { useId } from "react";
import {
	ALL_STORES,
	pickerSummary,
	type StoreOption,
	toggleStore,
} from "./store-options";
import { useStoreOptions } from "./use-store-options";

/**
 * Several stores with checkboxes, "TODAS AS LOJAS" first (publish and
 * replicate promotions). `invalid` paints the trigger as a field error.
 */
export function StoreMultiPicker({
	value,
	onChange,
	invalid,
	className,
	stores: given,
	label = "Lojas",
}: {
	value: string[];
	onChange: (value: string[]) => void;
	invalid?: boolean;
	className?: string;
	/** Defaults to the organization's active stores. */
	stores?: StoreOption[];
	label?: string;
}) {
	const query = useStoreOptions();
	const stores = given ?? query.data ?? [];
	const id = useId();
	const all = stores.length > 0 && stores.every((s) => value.includes(s.id));

	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					aria-label={label}
					aria-invalid={invalid || undefined}
					className={cn(
						"h-9 w-full justify-between font-normal",
						invalid && "border-destructive ring-destructive/20",
						className,
					)}
				>
					<span className="flex min-w-0 items-center gap-2">
						<Store className="size-4 shrink-0 text-muted-foreground" />
						<span className="truncate">{pickerSummary(value, stores)}</span>
					</span>
					<ChevronDown className="size-4 shrink-0 opacity-60" />
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="w-(--radix-popover-trigger-width) min-w-64 p-1"
			>
				{stores.length === 0 ? (
					<p className="px-2 py-3 text-muted-foreground text-sm">
						Nenhuma loja ativa cadastrada.
					</p>
				) : (
					<ul className="max-h-72 overflow-y-auto">
						<li>
							<label
								htmlFor={`${id}-all`}
								className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 font-semibold text-sm hover:bg-accent"
							>
								<Checkbox
									id={`${id}-all`}
									checked={all}
									onCheckedChange={() =>
										onChange(toggleStore(value, ALL_STORES, stores))
									}
								/>
								TODAS AS LOJAS
							</label>
						</li>
						{stores.map((store) => (
							<li key={store.id}>
								<label
									htmlFor={`${id}-${store.id}`}
									className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
								>
									<Checkbox
										id={`${id}-${store.id}`}
										checked={value.includes(store.id)}
										onCheckedChange={() =>
											onChange(toggleStore(value, store.id, stores))
										}
									/>
									<span className="truncate">{store.name}</span>
								</label>
							</li>
						))}
					</ul>
				)}
			</PopoverContent>
		</Popover>
	);
}
