import { log } from "evlog";
import { injectTraceContext, type TraceCarrier } from "../traces/propagation";

export type PublishedEvent = {
	type: string;
	organizationId: string;
	payload: object;
	occurredAt: string;
	/** W3C trace context, so a consumer continues the producer's trace. */
	trace: TraceCarrier;
};

export type EventSink = (event: PublishedEvent) => void | Promise<void>;

const logSink: EventSink = (event) => {
	log.info({ domainEvent: event });
};

/**
 * Today's event transport: one evlog entry per event (Loki/OTLP and
 * `.evlog/` in dev). Redis Streams or an outbox replace it in `services.ts`;
 * contexts only see their own `EventPublisher` port.
 */
export function createEvlogEventPublisher(
	options: { sink?: EventSink; now?: () => Date } = {},
) {
	const sink = options.sink ?? logSink;
	const now = options.now ?? (() => new Date());
	return {
		async publish(type: string, organizationId: string, payload: object) {
			await sink({
				type,
				organizationId,
				payload,
				occurredAt: now().toISOString(),
				trace: injectTraceContext(),
			});
		},
	};
}

export type EvlogEventPublisher = ReturnType<typeof createEvlogEventPublisher>;
