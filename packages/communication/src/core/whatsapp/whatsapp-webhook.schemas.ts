import { z } from "zod";

/** D-API's common envelope; `data` is read per event. */
export const dapiEnvelopeSchema = z.object({
	event: z.string().min(1),
	sessionId: z.string().min(1),
	data: z.record(z.string(), z.unknown()).default({}),
	timestamp: z.string().optional(),
	traceId: z.string().optional(),
});
export type DapiEnvelope = z.infer<typeof dapiEnvelopeSchema>;

export const sessionCreatedSchema = z.object({
	connectionId: z.string().min(1),
	phoneNumber: z.string().optional(),
	metadata: z.record(z.string(), z.unknown()).optional(),
});

export const connectionStatusSchema = z.object({ status: z.string() });

const jidSchema = z.object({ jid: z.string() });

export const messageReceivedSchema = z.object({
	id: z.string().min(1),
	type: z.string().default("text"),
	message: z.string().default(""),
	fromMe: z.boolean().default(false),
	is_group: z.boolean().default(false),
	timestamp: z.number().optional(),
	from: jidSchema.optional(),
	to: jidSchema.optional(),
});

export const messageReceiptSchema = z.object({ message_id: z.string().min(1) });
