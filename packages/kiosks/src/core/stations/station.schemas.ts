import { z } from "zod";

export const INVALID_DEVICE = "Identificação do equipamento inválida.";

export const stationActivationInputSchema = z
	.object({
		code: z
			.string({ error: "Informe o código de instalação." })
			.trim()
			.min(1, { error: "Informe o código de instalação." })
			.max(80, { error: "Código de instalação inválido." }),
		installationId: z.uuid({ error: INVALID_DEVICE }),
		secret: z
			.string({ error: INVALID_DEVICE })
			.regex(/^[a-f0-9]{64}$/, { error: INVALID_DEVICE }),
	})
	.meta({ id: "StationActivationInput" });

export const stationCredentialsSchema = z.object({
	installationId: z.uuid(),
	secret: z.string().regex(/^[a-f0-9]{64}$/),
});

export type StationActivationInput = z.infer<
	typeof stationActivationInputSchema
>;
export type StationCredentials = z.infer<typeof stationCredentialsSchema>;
