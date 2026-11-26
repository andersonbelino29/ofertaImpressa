import { getTranslations } from "next-intl/server";
import { MembersPage } from "@/features/admin/members/pages/members-page";

export async function generateMetadata() {
	const t = await getTranslations("Members.page");
	return { title: t("title") };
}

export default function Page() {
	return <MembersPage />;
}
