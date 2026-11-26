import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { ForgotPasswordForm } from "@/features/auth/forms/forgot-password-form";

export async function generateMetadata() {
	const t = await getTranslations("Auth.forgot");
	return { title: t("documentTitle") };
}

export default function Page() {
	return (
		<AuthLayout>
			<Suspense>
				<ForgotPasswordForm />
			</Suspense>
		</AuthLayout>
	);
}
