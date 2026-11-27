import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { SelectOrganizationScreen } from "@/features/shell/company/components/select-organization-screen";

export async function generateMetadata() {
	const t = await getTranslations("Organization.select");
	return { title: t("documentTitle") };
}

export default function SelectOrganizationPage() {
	return (
		<AuthLayout>
			<Suspense>
				<SelectOrganizationScreen />
			</Suspense>
		</AuthLayout>
	);
}
