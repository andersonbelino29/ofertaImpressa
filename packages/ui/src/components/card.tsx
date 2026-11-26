import { cn } from "@offer-hub/ui/lib/utils";
import type * as React from "react";

function Card({
	className,
	size = "default",
	...props
}: React.ComponentProps<"div"> & {
	size?: "default" | "sm";
}) {
	return (
		<div
			data-slot="card"
			data-size={size}
			className={cn(
				"group/card @container/card flex flex-col gap-1 overflow-hidden rounded-xl bg-muted/40 text-card-foreground text-sm ring-1 ring-foreground/10 [--card-spacing:--spacing(4)] data-[size=sm]:[--card-spacing:--spacing(3)] *:[img:first-child]:rounded-t-lg *:[img:last-child]:rounded-b-lg",
				className,
			)}
			{...props}
		/>
	);
}
function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-header"
			className={cn(
				"group/card-header @container/card-header @max-md/card:flex grid min-h-13 auto-rows-min @max-md/card:flex-wrap content-center items-center gap-1 px-(--card-spacing) py-2.5 has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] **:data-[slot=tabs-list]:bg-foreground/10 @max-md/card:[&:has(>[data-slot=card-title],>[data-slot=card-description])>*:not([data-slot=card-title]):not([data-slot=card-description]):not([data-slot=card-action])]:w-full",
				className,
			)}
			{...props}
		/>
	);
}
function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-title"
			className={cn(
				"font-heading font-semibold text-sm leading-snug",
				className,
			)}
			{...props}
		/>
	);
}
function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-description"
			className={cn(
				"text-muted-foreground text-sm group-has-data-[slot=card-title]/card-header:@max-md/card:order-last group-has-data-[slot=card-title]/card-header:@max-md/card:w-full",
				className,
			)}
			{...props}
		/>
	);
}
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-action"
			className={cn(
				"col-start-2 row-start-1 @max-md/card:ms-auto self-center justify-self-end group-has-data-[slot=card-description]/card-header:row-end-3",
				className,
			)}
			{...props}
		/>
	);
}
function CardContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-content"
			className={cn(
				"flex-1 overflow-hidden rounded-lg bg-card p-(--card-spacing) shadow-2xs ring-1 ring-foreground/5",
				className,
			)}
			{...props}
		/>
	);
}
function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-footer"
			className={cn("flex items-center px-(--card-spacing) py-2.5", className)}
			{...props}
		/>
	);
}

export {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
};
