import type { WhatsappConnectSession } from "../model/types";
import { sdkMode } from "../model/whatsapp";

/**
 * Opens D-API's hosted popup (Embedded Signup) for the session the API gave.
 * The SDK is loaded on click: it only matters on the integrations screen.
 *
 * The popup's result is not trusted for anything: the connection becomes
 * `connected` when D-API posts `session.created` to our webhook. On mobile the
 * promise may even reject although the number was connected, so callers
 * refetch the status either way.
 */
export async function openDApiConnect(
	session: WhatsappConnectSession,
): Promise<{ phoneNumber: string | null }> {
	const { DApiConnect } = await import("d-api-sdk/connect");
	const connect = new DApiConnect({ publishableKey: session.publishableKey });
	const result = await connect.start({
		mode: sdkMode(session.mode),
		webhookUrl: session.webhookUrl,
		metadata: session.metadata,
	});
	return { phoneNumber: result.phoneNumber };
}
