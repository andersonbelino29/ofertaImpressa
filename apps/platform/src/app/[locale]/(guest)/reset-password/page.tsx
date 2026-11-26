import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { ResetPasswordForm } from "@/features/auth/forms/reset-password-form";

export async function generateMetadata() {
	const t = await getTranslations("Auth.reset");
	return { title: t("documentTitle") };
}

export default function Page() {
	return (
		<AuthLayout>
			<Suspense>
				<ResetPasswordForm />
			</Suspense>
		</AuthLayout>
	);
}
