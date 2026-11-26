import { getTranslations } from "next-intl/server";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { AcceptInvitationForm } from "@/features/auth/forms/accept-invitation-form";

export async function generateMetadata() {
	const t = await getTranslations("Auth.invitation");
	return { title: t("documentTitle") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return (
		<AuthLayout>
			<AcceptInvitationForm invitationId={id} />
		</AuthLayout>
	);
}
