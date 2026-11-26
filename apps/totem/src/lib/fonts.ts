import { Inter, JetBrains_Mono, Source_Serif_4 } from "next/font/google";

const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
	display: "swap",
});

const sourceSerif = Source_Serif_4({
	subsets: ["latin"],
	variable: "--font-source-serif-4",
	display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
	subsets: ["latin"],
	variable: "--font-jetbrains-mono",
	display: "swap",
});

/** CSS variables consumed by `@offer-hub/ui` globals (`--font-sans` etc.). */
export const fontVariables = [
	inter.variable,
	sourceSerif.variable,
	jetbrainsMono.variable,
].join(" ");
