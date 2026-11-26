import type { WelcomeService } from "./welcome/welcome.service";

/** What other areas (kiosks, later a real channel) may ask communication. */
export interface MessagingDirectory {
	/** The store's welcome text for a contact, `[NOME]`/`[LOJA]` replaced. */
	welcomeText(
		organizationId: string,
		query: { storeId: string; contactName: string },
	): Promise<string>;
}

export function createMessagingDirectory(
	welcome: WelcomeService,
): MessagingDirectory {
	return {
		welcomeText: (organizationId, { storeId, contactName }) =>
			welcome.renderFor(organizationId, storeId, contactName),
	};
}
