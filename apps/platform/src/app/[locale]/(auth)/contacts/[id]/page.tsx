import { getTranslations } from "next-intl/server";
import { ContactDetailPage } from "@/features/customers/contacts/pages/contact-detail-page";

export async function generateMetadata() {
	const t = await getTranslations("Contacts.detail");
	return { title: t("documentTitle") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <ContactDetailPage id={id} />;
}
