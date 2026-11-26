"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Card, CardContent } from "@offer-hub/ui/components/card";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@offer-hub/ui/components/dropdown-menu";
import { Input } from "@offer-hub/ui/components/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@offer-hub/ui/components/table";
import {
	type ColumnVisibilityState,
	columnFilteringFeature,
	columnVisibilityFeature,
	createFilteredRowModel,
	createPaginatedRowModel,
	createSortedRowModel,
	filterFn_includesString,
	flexRender,
	type RowData,
	type RowSelectionState,
	rowPaginationFeature,
	rowSelectionFeature,
	rowSortingFeature,
	type SortingState,
	sortFn_alphanumeric,
	sortFn_basic,
	sortFn_text,
	type ColumnDef as TanStackColumnDef,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	Columns3Icon,
	SearchIcon,
} from "lucide-react";
import * as React from "react";

const features = tableFeatures({
	columnFilteringFeature,
	rowSortingFeature,
	rowPaginationFeature,
	columnVisibilityFeature,
	rowSelectionFeature,
	filteredRowModel: createFilteredRowModel(),
	sortedRowModel: createSortedRowModel(),
	paginatedRowModel: createPaginatedRowModel(),
	filterFns: { includesString: filterFn_includesString },
	sortFns: {
		alphanumeric: sortFn_alphanumeric,
		basic: sortFn_basic,
		text: sortFn_text,
	},
});

export type ColumnDef<TData extends RowData> = TanStackColumnDef<
	typeof features,
	TData
>;

export type DataTableSearchProps = {
	value: string;
	onValueChange: (value: string) => void;
	placeholder?: string;
	className?: string;
};

export type DataTableSelectionContext = {
	selectedCount: number;
	clearSelection: () => void;
};

/**
 * Server mode: the API sorts and paginates (cursor). The table only shows the
 * page it gets, reports sort and page-size changes and offers previous/next.
 */
export type DataTableServerProps = {
	sorting: SortingState;
	onSortingChange: (sorting: SortingState) => void;
	pageSize: number;
	onPageSizeChange: (pageSize: number) => void;
	hasPreviousPage: boolean;
	hasNextPage: boolean;
	onPreviousPage: () => void;
	onNextPage: () => void;
	/** e.g. "Página 2" */
	pageLabel?: string;
	/** First load: skeleton rows. */
	loading?: boolean;
	/** Refetching: the current page stays visible, dimmed. */
	fetching?: boolean;
};

export type DataTableProps<TData extends RowData> = {
	data: TData[];
	columns: ColumnDef<TData>[];
	getRowId?: (row: TData) => string;
	columnLabels?: Record<string, string>;
	emptyMessage?: string;
	/** Rendered instead of `emptyMessage` (e.g. an `EmptyState` with an action). */
	empty?: React.ReactNode;
	server?: DataTableServerProps;
	pageSizeOptions?: number[];
	initialPageSize?: number;
	search?: DataTableSearchProps;
	header?: React.ReactNode;
	filters?: React.ReactNode;
	toolbarLayout?: "inline" | "stacked";
	toolbarLeading?: React.ReactNode;
	toolbarTrailing?: React.ReactNode;
	selectionToolbar?: (ctx: DataTableSelectionContext) => React.ReactNode;
	showColumnVisibility?: boolean;
	labels?: {
		columns?: string;
		rowsPerPage?: string;
		of?: string;
		previousPage?: string;
		nextPage?: string;
	};
	className?: string;
};

export function DataTable<TData extends RowData>({
	data,
	columns,
	getRowId,
	columnLabels = {},
	emptyMessage = "No results.",
	empty,
	server,
	pageSizeOptions = [12, 24, 48],
	initialPageSize = 12,
	search,
	header,
	filters,
	toolbarLayout = "inline",
	toolbarLeading,
	toolbarTrailing,
	selectionToolbar,
	showColumnVisibility = true,
	labels,
	className,
}: DataTableProps<TData>) {
	const text = {
		columns: "Columns",
		rowsPerPage: "Rows per page",
		of: "of",
		previousPage: "Previous page",
		nextPage: "Next page",
		...labels,
	};
	const [localSorting, setLocalSorting] = React.useState<SortingState>([]);
	const sorting = server ? server.sorting : localSorting;
	const [columnVisibility, setColumnVisibility] =
		React.useState<ColumnVisibilityState>({});
	const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

	const table = useTable({
		features,
		data,
		columns,
		getRowId,
		onSortingChange: (updater) => {
			const next = typeof updater === "function" ? updater(sorting) : updater;
			if (server) server.onSortingChange(next);
			else setLocalSorting(next);
		},
		manualSorting: Boolean(server),
		manualPagination: Boolean(server),
		onColumnVisibilityChange: setColumnVisibility,
		onRowSelectionChange: setRowSelection,
		initialState: {
			pagination: { pageIndex: 0, pageSize: initialPageSize },
		},
		state: {
			...(server
				? { pagination: { pageIndex: 0, pageSize: server.pageSize } }
				: {}),
			sorting,
			columnVisibility,
			rowSelection,
		},
	});

	const dataRef = React.useRef(data);
	React.useEffect(() => {
		if (dataRef.current !== data) {
			dataRef.current = data;
			if (!server) table.setPageIndex(0);
		}
	}, [data, table, server]);

	const selectedCount = table.getFilteredSelectedRowModel().rows.length;
	const { pageIndex, pageSize } = table.state.pagination;
	const pageCount = table.getPageCount();
	const firstRow = data.length === 0 ? 0 : pageIndex * pageSize + 1;
	const lastRow = Math.min((pageIndex + 1) * pageSize, data.length);
	const showSelection = selectedCount > 0 && selectionToolbar;

	const searchField = search ? (
		<div
			className={
				toolbarLayout === "stacked" ? "relative min-w-48 flex-1" : "relative"
			}
		>
			<SearchIcon
				className={
					toolbarLayout === "stacked"
						? "absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
						: "absolute inset-s-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
				}
			/>
			<Input
				placeholder={search.placeholder ?? "Search..."}
				value={search.value}
				onChange={(event) => {
					search.onValueChange(event.target.value);
				}}
				className={search.className ?? "h-7 w-40 ps-8 text-[0.8rem] lg:w-56"}
			/>
		</div>
	) : null;
	const columnMenu = showColumnVisibility ? (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="outline"
					size={toolbarLayout === "stacked" ? "default" : "sm"}
					className={
						toolbarLayout === "stacked" ? "ms-auto h-10 px-3" : "ms-auto"
					}
				>
					<Columns3Icon />
					<span className="hidden lg:inline">{text.columns}</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				{table
					.getAllColumns()
					.filter((column) => column.getCanHide())
					.map((column) => (
						<DropdownMenuCheckboxItem
							key={column.id}
							checked={column.getIsVisible()}
							onCheckedChange={(value) => column.toggleVisibility(value)}
						>
							{columnLabels[column.id] ?? column.id}
						</DropdownMenuCheckboxItem>
					))}
			</DropdownMenuContent>
		</DropdownMenu>
	) : null;
	const selection = showSelection
		? selectionToolbar({
				selectedCount,
				clearSelection: () => table.resetRowSelection(),
			})
		: null;

	return (
		<Card className={className}>
			<CardContent className="flex flex-col p-0 **:data-[slot=table-container]:flex-1">
				{header ? (
					<div className="border-b px-(--card-spacing) py-4">{header}</div>
				) : null}
				{toolbarLayout === "stacked" ? (
					<div className="flex flex-col gap-3 border-b px-(--card-spacing) py-4">
						<div className="flex min-h-10 flex-wrap items-center gap-3">
							{selection ?? (
								<>
									{toolbarLeading}
									{searchField}
									{toolbarTrailing}
								</>
							)}
							{columnMenu}
						</div>
						{selection || !filters ? null : (
							<div className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 ring-1 ring-foreground/5">
								{filters}
							</div>
						)}
					</div>
				) : (
					<div className="flex min-h-14 items-center gap-2 border-b px-(--card-spacing) py-3">
						{selection ?? (
							<>
								{toolbarLeading}
								{searchField}
								{filters}
								{toolbarTrailing}
							</>
						)}
						{columnMenu}
					</div>
				)}

				<Table className="[&_td:first-child]:ps-(--card-spacing) [&_td:last-child]:pe-(--card-spacing) [&_th:first-child]:ps-(--card-spacing) [&_th:last-child]:pe-(--card-spacing)">
					<TableHeader>
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow key={headerGroup.id}>
								{headerGroup.headers.map((header) => (
									<TableHead key={header.id}>
										{header.isPlaceholder
											? null
											: flexRender(
													header.column.columnDef.header,
													header.getContext(),
												)}
									</TableHead>
								))}
							</TableRow>
						))}
					</TableHeader>
					<TableBody
						aria-busy={server?.loading || server?.fetching || undefined}
						className={
							server?.fetching ? "opacity-60 transition-opacity" : undefined
						}
					>
						{server?.loading && data.length === 0 ? (
							Array.from({ length: Math.min(server.pageSize, 6) }, (_, row) => (
								<TableRow key={row} data-testid="data-table-skeleton">
									{columns.map((_column, cell) => (
										<TableCell key={cell}>
											<div className="h-4 w-full max-w-32 animate-pulse rounded bg-muted" />
										</TableCell>
									))}
								</TableRow>
							))
						) : table.getRowModel().rows?.length ? (
							table.getRowModel().rows.map((row) => (
								<TableRow
									key={row.id}
									data-state={row.getIsSelected() && "selected"}
								>
									{row.getVisibleCells().map((cell) => (
										<TableCell key={cell.id}>
											{flexRender(
												cell.column.columnDef.cell,
												cell.getContext(),
											)}
										</TableCell>
									))}
								</TableRow>
							))
						) : (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className="h-24 text-center"
								>
									{empty ?? emptyMessage}
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>

				<div className="flex flex-col items-center justify-between gap-3 border-t px-(--card-spacing) py-3 sm:flex-row">
					<div className="flex items-center gap-2 text-muted-foreground text-sm">
						{text.rowsPerPage}
						<Select
							value={String(pageSize)}
							onValueChange={(value) =>
								server
									? server.onPageSizeChange(Number(value))
									: table.setPageSize(Number(value))
							}
						>
							<SelectTrigger
								size="sm"
								className="w-fit"
								aria-label={text.rowsPerPage}
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{pageSizeOptions.map((size) => (
									<SelectItem key={size} value={String(size)}>
										{size}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{server ? (
						<div className="flex items-center gap-3">
							{server.pageLabel ? (
								<span className="text-muted-foreground text-sm tabular-nums">
									{server.pageLabel}
								</span>
							) : null}
							<div className="flex items-center gap-1">
								<Button
									variant="outline"
									size="icon-sm"
									onClick={server.onPreviousPage}
									disabled={!server.hasPreviousPage}
								>
									<span className="sr-only">{text.previousPage}</span>
									<ChevronLeftIcon />
								</Button>
								<Button
									variant="outline"
									size="icon-sm"
									onClick={server.onNextPage}
									disabled={!server.hasNextPage}
								>
									<span className="sr-only">{text.nextPage}</span>
									<ChevronRightIcon />
								</Button>
							</div>
						</div>
					) : (
						<div className="flex items-center gap-3">
							<span className="text-muted-foreground text-sm tabular-nums">
								{firstRow} - {lastRow} {text.of} {data.length}
							</span>
							<div className="flex items-center gap-1">
								<Button
									variant="outline"
									size="icon-sm"
									onClick={() => table.previousPage()}
									disabled={!table.getCanPreviousPage()}
								>
									<span className="sr-only">{text.previousPage}</span>
									<ChevronLeftIcon />
								</Button>
								{Array.from({ length: pageCount }, (_, index) => (
									<Button
										key={index}
										variant={index === pageIndex ? "outline" : "ghost"}
										size="icon-sm"
										className="tabular-nums"
										onClick={() => table.setPageIndex(index)}
									>
										{index + 1}
									</Button>
								))}
								<Button
									variant="outline"
									size="icon-sm"
									onClick={() => table.nextPage()}
									disabled={!table.getCanNextPage()}
								>
									<span className="sr-only">{text.nextPage}</span>
									<ChevronRightIcon />
								</Button>
							</div>
						</div>
					)}
				</div>
			</CardContent>
		</Card>
	);
}
