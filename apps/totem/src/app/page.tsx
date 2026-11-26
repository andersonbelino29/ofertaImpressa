"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Client redirect so static export works inside Capacitor WebView. */
export default function HomePage() {
	const router = useRouter();
	useEffect(() => {
		router.replace("/totem");
	}, [router]);
	return <main className="h-dvh w-screen bg-[#08160e]" />;
}
