"use client";

import { Input } from "@offer-hub/ui/components/input";
import { cn } from "@offer-hub/ui/lib/utils";
import type { ComponentProps } from "react";
import { maskBrl } from "../model/format";

/** BRL price field: digits fill from the cents (`3999` → `39,99`). */
export function MoneyInput({
	value,
	onValueChange,
	className,
	...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
	value: string;
	onValueChange: (value: string) => void;
}) {
	return (
		<div className={cn("relative", className)}>
			<span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-muted-foreground text-xs">
				R$
			</span>
			<Input
				{...props}
				inputMode="numeric"
				autoComplete="off"
				placeholder="0,00"
				className="ps-8 text-right tabular-nums"
				value={value}
				onChange={(event) => onValueChange(maskBrl(event.target.value))}
			/>
		</div>
	);
}
