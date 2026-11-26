import type { Clock } from "../ports/clock";
import type { EventMap, EventPublisher } from "../ports/events";

export class FixedClock implements Clock {
	private current: Date;

	constructor(start: Date | string = "2025-08-10T12:00:00.000Z") {
		this.current = new Date(start);
	}

	now(): Date {
		return new Date(this.current);
	}

	/** Moves time forward (default 1 s) so timestamps differ. */
	advance(ms = 1000) {
		this.current = new Date(this.current.getTime() + ms);
	}
}

export type RecordedEvent<E extends EventMap> = {
	[K in keyof E & string]: { type: K; organizationId: string; payload: E[K] };
}[keyof E & string];

export class RecordingEventPublisher<E extends EventMap = EventMap>
	implements EventPublisher<E>
{
	readonly events: RecordedEvent<E>[] = [];

	publish<K extends keyof E & string>(
		type: K,
		organizationId: string,
		payload: E[K],
	) {
		this.events.push({ type, organizationId, payload } as RecordedEvent<E>);
	}

	types() {
		return this.events.map((e) => e.type);
	}
}
