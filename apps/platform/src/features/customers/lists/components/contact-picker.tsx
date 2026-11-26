"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import { Input } from "@offer-hub/ui/components/input";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import { SearchIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { useContacts } from "../../contacts/api/hooks";
import { formatWhatsapp } from "../../contacts/model/format";
import { selectAll, toggleId } from "../model/list-form";

export type ContactPickerTexts = {
	search: string;
	searchPlaceholder: string;
	selectAll: string;
	clear: string;
	selected: string;
	empty: string;
	noResults: string;
};

/**
 * Search + checkbox list of contacts (first 100 matches), with "select every
 * result" and "clear". `excludeListId` hides the members of that list.
 */
export function ContactPicker({
	value,
	onChange,
	texts,
	excludeListId,
	enabled = true,
}: {
	value: string[];
	onChange: (ids: string[]) => void;
	texts: ContactPickerTexts;
	excludeListId?: string;
	enabled?: boolean;
}) {
	const searchId = useId();
	const [text, setText] = useState("");
	const [search, setSearch] = useState("");
	useEffect(() => {
		const timer = setTimeout(() => setSearch(text.trim()), 300);
		return () => clearTimeout(timer);
	}, [text]);
	const contacts = useContacts(
		{
			search: search || undefined,
			excludeListId,
			limit: 100,
			sort: "name:asc",
		},
		enabled,
	);
	const stores = useStoreOptions();
	const items = contacts.data?.items ?? [];
	const storeName = (id: string) =>
		stores.data?.find((store) => store.id === id)?.name;

	return (
		<div className="grid min-w-0 gap-2">
			<label htmlFor={searchId} className="font-medium text-sm">
				{texts.search}
			</label>
			<div className="relative">
				<SearchIcon className="absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					id={searchId}
					value={text}
					onChange={(event) => setText(event.target.value)}
					placeholder={texts.searchPlaceholder}
					className="h-9 ps-9"
				/>
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={items.length === 0}
					onClick={() =>
						onChange(
							selectAll(
								value,
								items.map((item) => item.id),
							),
						)
					}
				>
					{texts.selectAll}
				</Button>
				<Button
					type="button"
					size="sm"
					variant="ghost"
					disabled={value.length === 0}
					onClick={() => onChange([])}
				>
					{texts.clear}
				</Button>
				<span className="ms-auto font-semibold text-primary text-sm">
					{texts.selected}
				</span>
			</div>
			<div className="max-h-64 min-h-24 overflow-y-auto rounded-lg ring-1 ring-foreground/10">
				{contacts.isPending ? (
					<div className="grid gap-2 p-3">
						<Skeleton className="h-8 w-full" />
						<Skeleton className="h-8 w-full" />
					</div>
				) : items.length === 0 ? (
					<p className="p-4 text-center text-muted-foreground text-sm">
						{search ? texts.noResults : texts.empty}
					</p>
				) : (
					<ul className="divide-y">
						{items.map((contact) => {
							const checked = value.includes(contact.id);
							const id = `pick-${contact.id}`;
							return (
								<li key={contact.id}>
									<label
										htmlFor={id}
										className={cn(
											"flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50",
											checked && "bg-primary/5",
										)}
									>
										<Checkbox
											id={id}
											checked={checked}
											onCheckedChange={() =>
												onChange(toggleId(value, contact.id))
											}
										/>
										<span className="min-w-0 flex-1">
											<span className="block truncate font-medium text-sm">
												{contact.name}
											</span>
											<span className="block truncate text-muted-foreground text-xs">
												{formatWhatsapp(contact.whatsapp)}
												{storeName(contact.storeId)
													? ` · ${storeName(contact.storeId)}`
													: ""}
											</span>
										</span>
									</label>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</div>
	);
}
