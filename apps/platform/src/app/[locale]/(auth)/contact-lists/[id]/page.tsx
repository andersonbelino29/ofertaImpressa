import { getTranslations } from "next-intl/server";
import { ContactListDetailPage } from "@/features/customers/lists/pages/contact-list-detail-page";

export async function generateMetadata() {
	const t = await getTranslations("Contacts.lists.detail");
	return { title: t("documentTitle") };
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <ContactListDetailPage id={id} />;
}
