"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@offer-hub/ui/components/table";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@offer-hub/ui/components/tabs";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatDate, formatDayMonth, formatInt } from "../model/format";
import type { DashboardOverview } from "../model/types";

/** "Resultados do período": per day and per store, with the CSV export. */
export function DetailsDialog({
	open,
	onOpenChange,
	overview,
	storeName,
	tab,
	onTabChange,
	onExport,
	exporting,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	overview: DashboardOverview;
	storeName: string;
	tab: "days" | "stores";
	onTabChange: (tab: "days" | "stores") => void;
	onExport: () => void;
	exporting: boolean;
}) {
	const t = useTranslations("Dashboard.details");
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>
					<DialogDescription>
						{t("subtitle", {
							from: formatDayMonth(overview.period.from),
							to: formatDayMonth(overview.period.to),
							store: storeName,
						})}
					</DialogDescription>
				</DialogHeader>
				<Tabs
					value={tab}
					onValueChange={(value) => onTabChange(value as "days" | "stores")}
					className="min-h-0 flex-1"
				>
					<TabsList>
						<TabsTrigger value="days">{t("byDay")}</TabsTrigger>
						<TabsTrigger value="stores">{t("byStore")}</TabsTrigger>
					</TabsList>
					<TabsContent value="days" className="min-h-0 overflow-y-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{t("day")}</TableHead>
									<TableHead className="text-right">
										{t("impressions")}
									</TableHead>
									<TableHead className="text-right">
										{t("newContacts")}
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{overview.daily.map((point) => (
									<TableRow key={point.day}>
										<TableCell>{formatDate(point.day)}</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatInt(point.impressions)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatInt(point.newContacts)}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</TabsContent>
					<TabsContent value="stores" className="min-h-0 overflow-y-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{t("store")}</TableHead>
									<TableHead className="text-right">
										{t("impressions")}
									</TableHead>
									<TableHead className="text-right">
										{t("newContacts")}
									</TableHead>
									<TableHead className="text-right">
										{t("activeOffers")}
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{overview.ranking.map((store) => (
									<TableRow key={store.storeId}>
										<TableCell className="font-medium">{store.name}</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatInt(store.impressions)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatInt(store.newContacts)}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{formatInt(store.activeOffers)}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</TabsContent>
				</Tabs>
				<div className="flex justify-end">
					<Button variant="outline" onClick={onExport} disabled={exporting}>
						<Download />
						{t("export")}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
