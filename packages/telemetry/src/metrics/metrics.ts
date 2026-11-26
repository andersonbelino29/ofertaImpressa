import { metrics as otel } from "@opentelemetry/api";

const meter = otel.getMeter("app");

export const metrics = {
	counter: (name: string, description?: string) =>
		meter.createCounter(name, { description }),
	histogram: (name: string, description?: string, unit?: string) =>
		meter.createHistogram(name, { description, unit }),
	upDownCounter: (name: string, description?: string) =>
		meter.createUpDownCounter(name, { description }),
};
