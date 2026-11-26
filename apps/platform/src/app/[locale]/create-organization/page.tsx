import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { CreateOrganizationScreen } from "@/features/shell/company/components/create-organization-screen";

export async function generateMetadata() {
	const t = await getTranslations("Organization.create");
	return { title: t("documentTitle") };
}

export default function CreateOrganizationPage() {
	return (
		<AuthLayout>
			<Suspense>
				<CreateOrganizationScreen />
			</Suspense>
		</AuthLayout>
	);
}
