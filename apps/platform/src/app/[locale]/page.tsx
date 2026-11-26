import { redirect } from "@/i18n/navigation";

type PageProps = {
	params: Promise<{ locale: string }>;
};

export default async function Home({ params }: PageProps) {
	const { locale } = await params;
	redirect({ href: "/login", locale });
}
