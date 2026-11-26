import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { SignInForm } from "@/features/auth/forms/sign-in-form";

export async function generateMetadata() {
	const t = await getTranslations("Auth.signIn");
	return { title: t("documentTitle") };
}

export default function Page() {
	return (
		<AuthLayout>
			<Suspense>
				<SignInForm />
			</Suspense>
		</AuthLayout>
	);
}
