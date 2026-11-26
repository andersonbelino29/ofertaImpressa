import { getTranslations } from "next-intl/server";
import { ContactListsPage } from "@/features/customers/lists/pages/contact-lists-page";

export async function generateMetadata() {
	const t = await getTranslations("Contacts.lists");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <ContactListsPage />;
}
