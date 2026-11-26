"use client";

import {
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { formFieldLabelClass } from "@offer-hub/ui/components/form-section";
import { Input } from "@offer-hub/ui/components/input";
import type { ReactNode } from "react";
import { type FieldValues, type Path, useFormContext } from "react-hook-form";
import { Required } from "@/features/shell/forms/panel";

/** Text field of a react-hook-form form, with an optional input mask. */
export function TextField<T extends FieldValues>({
	name,
	label,
	required,
	mask,
	placeholder,
	inputMode,
	type,
	maxLength,
	autoComplete,
	className,
	trailing,
	onBlur,
}: {
	name: Path<T>;
	label: string;
	required?: boolean;
	mask?: (value: string) => string;
	placeholder?: string;
	inputMode?: "text" | "numeric" | "tel" | "email";
	type?: string;
	maxLength?: number;
	autoComplete?: string;
	className?: string;
	trailing?: ReactNode;
	onBlur?: () => void;
}) {
	const form = useFormContext<T>();
	return (
		<FormField
			control={form.control}
			name={name}
			render={({ field }) => (
				<FormItem className={className}>
					<FormLabel className={formFieldLabelClass}>
						{label}
						{required ? <Required /> : null}
					</FormLabel>
					<div className="flex min-w-0 gap-2">
						<FormControl>
							<Input
								{...field}
								value={field.value ?? ""}
								onBlur={() => {
									field.onBlur();
									onBlur?.();
								}}
								onChange={(event) =>
									field.onChange(
										mask ? mask(event.target.value) : event.target.value,
									)
								}
								placeholder={placeholder}
								inputMode={inputMode}
								type={type}
								maxLength={maxLength}
								autoComplete={autoComplete}
								aria-required={required || undefined}
							/>
						</FormControl>
						{trailing}
					</div>
					<FormMessage />
				</FormItem>
			)}
		/>
	);
}
