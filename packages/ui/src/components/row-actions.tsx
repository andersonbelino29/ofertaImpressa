"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@offer-hub/ui/components/dropdown-menu";
import { MoreHorizontalIcon } from "lucide-react";
import type * as React from "react";

export type RowAction = {
	label: string;
	/** A link element (the app's `Link`), rendered as the item. */
	link?: React.ReactElement;
	onSelect?: () => void;
	destructive?: boolean;
	hidden?: boolean;
};

/** The ⋯ menu of a table row. Destructive actions go last, after a separator. */
export function RowActions({
	label,
	actions,
}: {
	label: string;
	actions: RowAction[];
}) {
	const visible = actions.filter((action) => !action.hidden);
	const regular = visible.filter((action) => !action.destructive);
	const destructive = visible.filter((action) => action.destructive);
	const item = (action: RowAction) =>
		action.link ? (
			<DropdownMenuItem key={action.label} asChild>
				{action.link}
			</DropdownMenuItem>
		) : (
			<DropdownMenuItem
				key={action.label}
				variant={action.destructive ? "destructive" : "default"}
				onClick={action.onSelect}
			>
				{action.label}
			</DropdownMenuItem>
		);
	return (
		<div className="text-end">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="icon-sm">
						<span className="sr-only">{label}</span>
						<MoreHorizontalIcon />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					{regular.map(item)}
					{regular.length > 0 && destructive.length > 0 ? (
						<DropdownMenuSeparator />
					) : null}
					{destructive.map(item)}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
