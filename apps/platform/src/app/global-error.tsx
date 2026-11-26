"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ErrorState } from "@offer-hub/ui/components/error-state";
import "@offer-hub/ui/globals.css";

export default function GlobalError({
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return (
		<html lang="pt-BR">
			<body className="bg-background font-sans text-foreground">
				<ErrorState
					code="500"
					title="Algo deu errado"
					description="Não foi possível carregar esta página. Tente de novo em instantes."
					actions={
						<>
							<Button type="button" onClick={reset}>
								Tentar de novo
							</Button>
							<Button variant="outline" asChild>
								<a href="/dashboard">Ir para o início</a>
							</Button>
						</>
					}
				/>
			</body>
		</html>
	);
}
