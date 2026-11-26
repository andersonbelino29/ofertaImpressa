/** Time for rules and records. Never `new Date()` inside a rule. */
export interface Clock {
	now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };
