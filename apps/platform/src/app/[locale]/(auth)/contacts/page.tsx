import { getTranslations } from "next-intl/server";
import { ContactsPage } from "@/features/customers/contacts/pages/contacts-page";

export async function generateMetadata() {
	const t = await getTranslations("Contacts");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <ContactsPage />;
}
