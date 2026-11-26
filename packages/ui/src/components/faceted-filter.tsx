"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@offer-hub/ui/components/popover";
import { cn } from "@offer-hub/ui/lib/utils";
import { CheckIcon, CirclePlusIcon, SearchIcon } from "lucide-react";
import * as React from "react";

export type FacetedFilterOption = {
	value: string;
	label: string;
};

type Common = {
	title: string;
	options: FacetedFilterOption[];
	allValue?: string;
	allLabel: string;
	searchPlaceholder?: string;
	emptyLabel?: string;
	className?: string;
};

/** One value (`value`/`onValueChange`) or several (`values`/`onValuesChange`). */
export type FacetedFilterProps = Common & {
	value?: string;
	onValueChange?: (value: string) => void;
	values?: string[];
	onValuesChange?: (values: string[]) => void;
};

export function FacetedFilter(props: FacetedFilterProps) {
	const {
		title,
		options,
		allValue = "all",
		allLabel,
		searchPlaceholder,
		emptyLabel = "Nenhum resultado",
		className,
	} = props;
	const multiple = props.values !== undefined;
	const selectedValues =
		props.values ??
		(props.value === undefined || props.value === allValue
			? []
			: [props.value]);
	const [query, setQuery] = React.useState("");
	const selected = options.filter((option) =>
		selectedValues.includes(option.value),
	);
	const isChecked = (optionValue: string) =>
		optionValue === allValue
			? selectedValues.length === 0
			: selectedValues.includes(optionValue);
	const choose = (optionValue: string) => {
		if (!multiple) {
			props.onValueChange?.(optionValue);
			return;
		}
		props.onValuesChange?.(
			optionValue === allValue
				? []
				: selectedValues.includes(optionValue)
					? selectedValues.filter((v) => v !== optionValue)
					: [...selectedValues, optionValue],
		);
	};
	const rows = React.useMemo(() => {
		const all = [{ value: allValue, label: allLabel }, ...options];
		const term = query.trim().toLowerCase();
		if (!term) return all;
		return all.filter((option) => option.label.toLowerCase().includes(term));
	}, [allLabel, allValue, options, query]);

	return (
		<Popover
			onOpenChange={(open) => {
				if (!open) setQuery("");
			}}
		>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					className={cn("h-8 bg-background px-3 font-normal", className)}
				>
					<CirclePlusIcon data-icon="inline-start" />
					{title}
					{selected.length > 2 ? (
						<span className="rounded-sm bg-muted px-1.5 font-medium text-xs">
							{selected.length}
						</span>
					) : (
						selected.map((option) => (
							<span
								key={option.value}
								className="rounded-sm bg-muted px-1.5 font-medium text-xs"
							>
								{option.label}
							</span>
						))
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-56 gap-0 p-0">
				<div className="border-b p-1.5">
					<div className="flex h-8 items-center gap-2 rounded-md bg-muted px-2.5">
						<SearchIcon className="size-4 shrink-0 text-muted-foreground" />
						<input
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder={searchPlaceholder ?? title}
							aria-label={searchPlaceholder ?? title}
							className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
						/>
					</div>
				</div>
				<div className="max-h-60 overflow-y-auto p-1">
					{rows.length === 0 ? (
						<p className="px-2 py-3 text-center text-muted-foreground text-sm">
							{emptyLabel}
						</p>
					) : (
						rows.map((option) => {
							const checked = isChecked(option.value);
							return (
								<button
									key={option.value}
									type="button"
									className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
									role="menuitemcheckbox"
									aria-checked={checked}
									onClick={() => choose(option.value)}
								>
									<span
										aria-hidden
										className={cn(
											"flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input",
											checked &&
												"border-primary bg-primary text-primary-foreground",
										)}
									>
										{checked ? <CheckIcon className="size-3" /> : null}
									</span>
									<span className="truncate">{option.label}</span>
								</button>
							);
						})
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}
