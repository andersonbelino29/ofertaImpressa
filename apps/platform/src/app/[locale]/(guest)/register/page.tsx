import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { SignUpForm } from "@/features/auth/forms/sign-up-form";

export async function generateMetadata() {
	const t = await getTranslations("Auth.signUp");
	return { title: t("documentTitle") };
}

export default function Page() {
	return (
		<AuthLayout>
			<Suspense>
				<SignUpForm />
			</Suspense>
		</AuthLayout>
	);
}
