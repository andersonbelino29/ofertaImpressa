import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { ActivateForm } from "@/features/auth/forms/activate-form";

export async function generateMetadata() {
	const t = await getTranslations("Auth.activate");
	return { title: t("documentTitle") };
}

async function ActivateFromParams({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	const params = await searchParams;
	const email = (params.email ?? "").trim().toLowerCase();
	return <ActivateForm email={email} />;
}

export default function Page({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	return (
		<AuthLayout>
			<Suspense>
				<ActivateFromParams searchParams={searchParams} />
			</Suspense>
		</AuthLayout>
	);
}
