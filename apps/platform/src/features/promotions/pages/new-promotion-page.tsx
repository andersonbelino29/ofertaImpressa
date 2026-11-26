"use client";

import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { useRouter } from "@/i18n/navigation";
import { ProcessingOverlay } from "../components/processing-overlay";
import { PromotionEditor } from "../components/promotion-editor";
import { usePublishDraft } from "../components/use-publish-draft";
import { emptyDraft } from "../model/draft";

export function NewPromotionPage() {
	const t = useTranslations("Promotions");
	const access = usePermissions();
	const router = useRouter();
	const publish = usePublishDraft("manual", () => router.push("/promotions"));

	if (!access.isLoading && !access.can("promotion:create"))
		return <ForbiddenState />;

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={t("new.title")}
				description={t("new.description")}
				crumbs={[{ title: t("list.title"), href: "/promotions" }]}
				current={t("new.title")}
			/>
			<ProcessingOverlay kind={publish.pending ? "publishing" : null} />
			<PromotionEditor
				mode="manual"
				initial={emptyDraft()}
				submitLabel={t("editor.publish")}
				submittingLabel={t("editor.publishing")}
				pending={publish.pending}
				serverErrors={publish.serverErrors}
				onSubmit={publish.submit}
				onCancel={() => router.push("/promotions")}
			/>
		</div>
	);
}
