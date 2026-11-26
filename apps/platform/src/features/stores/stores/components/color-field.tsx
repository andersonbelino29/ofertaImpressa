"use client";

import {
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { formFieldLabelClass } from "@offer-hub/ui/components/form-section";
import { Input } from "@offer-hub/ui/components/input";
import { useId } from "react";
import { useFormContext } from "react-hook-form";
import { isHexColor, type StoreFormValues } from "../model/store-form";

/** Brand color: swatch with the native color input + the `#rrggbb` text field. */
export function ColorField({
	name,
	label,
}: {
	name: "primaryColor" | "secondaryColor";
	label: string;
}) {
	const form = useFormContext<StoreFormValues>();
	const id = useId();
	return (
		<FormField
			control={form.control}
			name={name}
			render={({ field }) => {
				const valid = isHexColor(field.value);
				return (
					<FormItem>
						<FormLabel htmlFor={id} className={formFieldLabelClass}>
							{label}
						</FormLabel>
						<div className="flex min-w-0 items-center gap-2">
							<label
								className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-md shadow-sm ring-1 ring-foreground/15 focus-within:ring-2 focus-within:ring-ring"
								style={{ backgroundColor: valid ? field.value : undefined }}
							>
								<span className="sr-only">{label}</span>
								<input
									type="color"
									aria-label={label}
									value={valid ? field.value.toLowerCase() : "#000000"}
									onChange={(event) =>
										field.onChange(event.target.value.toLowerCase())
									}
									onBlur={field.onBlur}
									className="absolute inset-0 size-full cursor-pointer opacity-0"
								/>
							</label>
							<Input
								id={id}
								ref={field.ref}
								name={field.name}
								value={field.value}
								onBlur={field.onBlur}
								onChange={(event) => {
									const raw = event.target.value.trim();
									field.onChange(
										(raw.startsWith("#") ? raw : `#${raw}`).slice(0, 7),
									);
								}}
								maxLength={7}
								spellCheck={false}
								className="font-mono uppercase"
							/>
						</div>
						<FormMessage />
					</FormItem>
				);
			}}
		/>
	);
}
