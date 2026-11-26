import { parseAsStringLiteral } from "nuqs";

/** Configurações tabs, in the MVP order; `?tab=` in the URL. */
export const SETTINGS_TABS = [
	"general",
	"kiosks",
	"marketing",
	"users",
	"integrations",
	"security",
	"plans",
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const settingsTabParser =
	parseAsStringLiteral(SETTINGS_TABS).withDefault("general");
