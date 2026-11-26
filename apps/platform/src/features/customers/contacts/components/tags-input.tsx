"use client";

import { splitTags } from "@offer-hub/crm";
import { Badge } from "@offer-hub/ui/components/badge";
import { Input } from "@offer-hub/ui/components/input";
import { cn } from "@offer-hub/ui/lib/utils";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useState } from "react";

/**
 * Tags as chips: Enter, `,` or `;` adds what was typed; pasting
 * `Açougue; VIP | Bebidas` adds each one; Backspace on an empty input removes
 * the last chip.
 */
export function TagsInput({
	id,
	value,
	onChange,
	onBlur,
	max,
	invalid,
}: {
	id?: string;
	value: string[];
	onChange: (tags: string[]) => void;
	onBlur?: () => void;
	max: number;
	invalid?: boolean;
}) {
	const t = useTranslations("Contacts.form");
	const [text, setText] = useState("");

	function commit(raw: string) {
		const added = splitTags(raw);
		if (added.length === 0) return;
		const lower = new Set(value.map((tag) => tag.toLocaleLowerCase("pt-BR")));
		const next = [
			...value,
			...added.filter((tag) => !lower.has(tag.toLocaleLowerCase("pt-BR"))),
		];
		onChange(next.slice(0, Math.max(max, value.length)));
		setText("");
	}

	function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.key === "Enter" || event.key === "," || event.key === ";") {
			event.preventDefault();
			commit(text);
		} else if (event.key === "Backspace" && text === "" && value.length > 0) {
			onChange(value.slice(0, -1));
		}
	}

	return (
		<div
			className={cn(
				"flex min-h-8 w-full flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
				invalid && "border-destructive ring-3 ring-destructive/20",
			)}
		>
			{value.map((tag) => (
				<Badge key={tag} variant="secondary" className="gap-1 pe-1">
					{tag}
					<button
						type="button"
						className="rounded-sm opacity-70 hover:opacity-100"
						aria-label={t("removeTag", { tag })}
						onClick={() => onChange(value.filter((item) => item !== tag))}
					>
						<XIcon className="size-3" />
					</button>
				</Badge>
			))}
			<Input
				id={id}
				value={text}
				aria-invalid={invalid || undefined}
				placeholder={value.length === 0 ? t("tagsPlaceholder") : undefined}
				className="h-6 min-w-24 flex-1 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
				onChange={(event) => {
					const next = event.target.value;
					if (/[,;|]/.test(next)) commit(next);
					else setText(next);
				}}
				onKeyDown={onKeyDown}
				onBlur={() => {
					commit(text);
					onBlur?.();
				}}
			/>
		</div>
	);
}
