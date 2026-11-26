"use client";
import { Button } from "@offer-hub/ui/components/button";
import { cn } from "@offer-hub/ui/lib/utils";
import {
	CheckIcon,
	ChevronDownIcon,
	ChevronUpIcon,
	PlusIcon,
	SearchIcon,
} from "lucide-react";
import { Select as SelectPrimitive } from "radix-ui";
import * as React from "react";

function Select({
	...props
}: React.ComponentProps<typeof SelectPrimitive.Root>) {
	return <SelectPrimitive.Root data-slot="select" {...props} />;
}
function SelectGroup({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.Group>) {
	return (
		<SelectPrimitive.Group
			data-slot="select-group"
			className={cn("scroll-my-1 p-1", className)}
			{...props}
		/>
	);
}
function SelectValue({
	...props
}: React.ComponentProps<typeof SelectPrimitive.Value>) {
	return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}
function SelectTrigger({
	className,
	size = "default",
	children,
	...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
	size?: "sm" | "default";
}) {
	return (
		<SelectPrimitive.Trigger
			data-slot="select-trigger"
			data-size={size}
			className={cn(
				"flex w-fit select-none items-center justify-between gap-1.5 whitespace-nowrap rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] data-placeholder:text-muted-foreground *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 dark:hover:bg-input/50 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
				className,
			)}
			{...props}
		>
			{children}
			<SelectPrimitive.Icon asChild>
				<ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
			</SelectPrimitive.Icon>
		</SelectPrimitive.Trigger>
	);
}
type SelectFilterContextValue = {
	query: string;
	notify: (id: string, visible: boolean) => void;
};

const SelectFilterContext =
	React.createContext<SelectFilterContextValue | null>(null);

function nodeText(node: React.ReactNode): string {
	if (node == null || typeof node === "boolean") return "";
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(nodeText).join(" ");
	if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
		return nodeText(node.props.children);
	}
	return "";
}

function useSelectItemVisible(label: string) {
	const id = React.useId();
	const filter = React.useContext(SelectFilterContext);
	const query = filter?.query.trim().toLowerCase() ?? "";
	const visible = query.length === 0 || label.toLowerCase().includes(query);
	React.useLayoutEffect(() => {
		if (!filter) return;
		filter.notify(id, visible);
		return () => filter.notify(id, false);
	}, [filter, id, visible]);
	return visible;
}

function SelectContent({
	className,
	children,
	position = "popper",
	align = "start",
	sideOffset = 6,
	searchable = true,
	searchPlaceholder = "Buscar...",
	emptyLabel = "Nenhum resultado",
	createLabel,
	onCreate,
	...props
}: React.ComponentProps<typeof SelectPrimitive.Content> & {
	searchable?: boolean;
	searchPlaceholder?: string;
	emptyLabel?: string;
	createLabel?: string;
	onCreate?: (query: string) => void;
}) {
	const searchRef = React.useRef<HTMLInputElement>(null);
	const matches = React.useRef(new Map<string, boolean>());
	const [query, setQuery] = React.useState("");
	const [matchCount, setMatchCount] = React.useState(0);
	const notify = React.useCallback((id: string, visible: boolean) => {
		const current = matches.current.get(id) ?? false;
		if (current === visible) return;
		if (visible) matches.current.set(id, true);
		else matches.current.delete(id);
		setMatchCount(matches.current.size);
	}, []);
	const filter = React.useMemo(
		() => (searchable ? { query, notify } : null),
		[notify, query, searchable],
	);
	const showEmpty = searchable && query.trim().length > 0 && matchCount === 0;
	React.useEffect(() => {
		if (!searchable) return;
		searchRef.current?.focus();
	}, [searchable]);

	return (
		<SelectFilterContext.Provider value={filter}>
			<SelectPrimitive.Portal>
				<SelectPrimitive.Content
					data-slot="select-content"
					data-align-trigger={position === "item-aligned"}
					className={cn(
						"data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:fade-in-0 data-open:zoom-in-95 data-closed:fade-out-0 data-closed:zoom-out-95 relative z-50 max-h-(--radix-select-content-available-height) w-max min-w-(--radix-select-trigger-width) max-w-(--radix-select-content-available-width) origin-(--radix-select-content-transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[align-trigger=true]:animate-none data-closed:animate-out data-open:animate-in",
						className,
					)}
					position={position}
					align={align}
					sideOffset={sideOffset}
					{...props}
				>
					{searchable ? (
						<div className="border-b p-1.5">
							<div className="flex h-8 items-center gap-2 rounded-md bg-muted px-2.5">
								<SearchIcon className="size-4 shrink-0 text-muted-foreground" />
								<input
									ref={searchRef}
									value={query}
									onChange={(event) => setQuery(event.target.value)}
									placeholder={searchPlaceholder}
									aria-label={searchPlaceholder}
									className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
									onKeyDown={(event) => {
										if (event.key === "ArrowDown") {
											event.preventDefault();
											event.stopPropagation();
											const first = event.currentTarget
												.closest("[data-slot=select-content]")
												?.querySelector<HTMLElement>(
													"[data-slot=select-item]:not([hidden])",
												);
											first?.focus();
											return;
										}
										if (event.key !== "Escape" && event.key !== "Tab") {
											event.stopPropagation();
										}
									}}
								/>
							</div>
						</div>
					) : null}
					<SelectScrollUpButton />
					<SelectPrimitive.Viewport
						data-position={position}
						className="max-h-60 w-full min-w-(--radix-select-trigger-width) scroll-my-1 overflow-y-auto p-1"
					>
						{children}
						{showEmpty ? (
							<div className="px-2 py-3 text-center text-muted-foreground text-sm">
								{emptyLabel}
							</div>
						) : null}
					</SelectPrimitive.Viewport>
					<SelectScrollDownButton />
					{createLabel ? (
						<div className="border-t p-1">
							<Button
								type="button"
								variant="ghost"
								className="w-full justify-start text-primary"
								onPointerDown={(event) => event.preventDefault()}
								onClick={() => onCreate?.(query)}
							>
								<PlusIcon data-icon="inline-start" />
								{createLabel}
							</Button>
						</div>
					) : null}
				</SelectPrimitive.Content>
			</SelectPrimitive.Portal>
		</SelectFilterContext.Provider>
	);
}
function SelectLabel({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.Label>) {
	return (
		<SelectPrimitive.Label
			data-slot="select-label"
			className={cn("px-1.5 py-1 text-muted-foreground text-xs", className)}
			{...props}
		/>
	);
}
function SelectItem({
	className,
	children,
	disabled,
	...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
	const visible = useSelectItemVisible(nodeText(children));
	return (
		<SelectPrimitive.Item
			data-slot="select-item"
			hidden={!visible || undefined}
			disabled={disabled || !visible}
			className={cn(
				"relative flex w-full cursor-default select-none items-center gap-1.5 whitespace-nowrap rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
				!visible && "hidden",
				className,
			)}
			{...props}
		>
			<span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
				<SelectPrimitive.ItemIndicator>
					<CheckIcon className="pointer-events-none text-primary" />
				</SelectPrimitive.ItemIndicator>
			</span>
			<SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
		</SelectPrimitive.Item>
	);
}
function SelectSeparator({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
	return (
		<SelectPrimitive.Separator
			data-slot="select-separator"
			className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
			{...props}
		/>
	);
}
function SelectScrollUpButton({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
	return (
		<SelectPrimitive.ScrollUpButton
			data-slot="select-scroll-up-button"
			className={cn(
				"z-10 flex cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			<ChevronUpIcon />
		</SelectPrimitive.ScrollUpButton>
	);
}
function SelectScrollDownButton({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
	return (
		<SelectPrimitive.ScrollDownButton
			data-slot="select-scroll-down-button"
			className={cn(
				"z-10 flex cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
				className,
			)}
			{...props}
		>
			<ChevronDownIcon />
		</SelectPrimitive.ScrollDownButton>
	);
}

export {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectScrollDownButton,
	SelectScrollUpButton,
	SelectSeparator,
	SelectTrigger,
	SelectValue,
};
