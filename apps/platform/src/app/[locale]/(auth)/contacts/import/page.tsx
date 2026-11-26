import { getTranslations } from "next-intl/server";
import { ContactImportPage } from "@/features/customers/contacts/pages/contact-import-page";

export async function generateMetadata() {
	const t = await getTranslations("Contacts.import");
	return { title: t("documentTitle") };
}

export default function Page() {
	return <ContactImportPage />;
}
