/**
 * Facts announced by a context, after its transaction commits. `E` maps each
 * event type (`<entity>.<past_tense>`) to its payload: ids and what changed,
 * never personal data.
 */
export type EventMap = Record<string, object>;

export interface EventPublisher<E extends EventMap = EventMap> {
	publish<K extends keyof E & string>(
		type: K,
		organizationId: string,
		payload: E[K],
	): Promise<void> | void;
}

/** Changed fields of an update, as carried by `*.updated` events. */
export type FieldChanges = Record<string, { from: unknown; to: unknown }>;
