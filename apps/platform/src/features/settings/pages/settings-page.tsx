"use client";

import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@offer-hub/ui/components/tabs";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { GeneralTab } from "../components/general-tab";
import { IntegrationsTab } from "../components/integrations-tab";
import { KiosksTab } from "../components/kiosks-tab";
import { MarketingTab } from "../components/marketing-tab";
import { PlansTab } from "../components/plans-tab";
import { SecurityTab } from "../components/security-tab";
import { UsersTab } from "../components/users-tab";
import {
	SETTINGS_TABS,
	type SettingsTab,
	settingsTabParser,
} from "../model/tabs";

/** Configurações: `?tab=` and `?store=` (Loja de referência) live in the URL. */
export function SettingsPage() {
	const t = useTranslations("Settings");
	const [tab, setTab] = useQueryState("tab", settingsTabParser);
	const [store, setStore] = useQueryState("store", parseAsString);
	const stores = useStoreOptions();
	const { me, can } = usePermissions();
	const options = stores.data ?? [];
	const referenceStoreId =
		(store && options.some((option) => option.id === store) ? store : null) ??
		options[0]?.id ??
		null;

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				eyebrow={t("header.eyebrow")}
				title={t("header.title")}
				description={t("header.description")}
				actions={
					<div className="flex w-full flex-col gap-1.5 sm:w-auto">
						<span className="font-medium text-muted-foreground text-xs">
							{t("header.referenceStore")}
						</span>
						<StoreSelect
							value={referenceStoreId ?? ""}
							onChange={(value) => void setStore(value)}
							allowAll={false}
							label={t("header.referenceStore")}
							disabled={options.length === 0}
							className="sm:w-64"
						/>
					</div>
				}
			/>

			<Tabs
				value={tab}
				onValueChange={(value) => void setTab(value as SettingsTab)}
				className="gap-5"
			>
				<div className="-mx-4 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
					<TabsList variant="line" className="h-10 w-max justify-start">
						{SETTINGS_TABS.map((id) => (
							<TabsTrigger
								key={id}
								value={id}
								className="px-3 data-active:text-primary"
							>
								{t(`tabs.${id}`)}
							</TabsTrigger>
						))}
					</TabsList>
				</div>
				<TabsContent value="general">
					<GeneralTab
						referenceStoreId={referenceStoreId}
						can={can}
						onTab={(next) => void setTab(next)}
					/>
				</TabsContent>
				<TabsContent value="kiosks">
					<KiosksTab referenceStoreId={referenceStoreId} />
				</TabsContent>
				<TabsContent value="marketing">
					<MarketingTab referenceStoreId={referenceStoreId} />
				</TabsContent>
				<TabsContent value="users">
					<UsersTab role={me?.role} canReadMembers={can("member:read")} />
				</TabsContent>
				<TabsContent value="integrations">
					<IntegrationsTab
						canEditErp={can("integration:update")}
						canReadMessaging={can("messaging:read")}
						canManageMessaging={can("messaging:manage")}
					/>
				</TabsContent>
				<TabsContent value="security">
					<SecurityTab />
				</TabsContent>
				<TabsContent value="plans">
					<PlansTab />
				</TabsContent>
			</Tabs>
		</div>
	);
}
