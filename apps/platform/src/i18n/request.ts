import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale: explicitLocale }) => {
	let locale = explicitLocale;
	if (!locale) {
		const paramValue = await rootParams.locale();
		locale = hasLocale(routing.locales, paramValue)
			? paramValue
			: routing.defaultLocale;
	}

	return {
		locale,
		messages: (await import(`../../messages/${locale}.ts`)).default,
	};
});
