"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@offer-hub/ui/components/card";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { opsLogin } from "@/lib/ops-api";
import { writeOpsToken } from "@/lib/ops-token";

export function LoginForm() {
	const router = useRouter();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	async function handleSubmit(event: React.FormEvent) {
		event.preventDefault();
		setError(null);
		setPending(true);
		try {
			const session = await opsLogin(email.trim().toLowerCase(), password);
			writeOpsToken(session.token);
			router.replace("/");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao entrar.");
		} finally {
			setPending(false);
		}
	}

	return (
		<Card className="w-full max-w-md">
			<CardHeader>
				<CardTitle>Console de operações</CardTitle>
				<CardDescription>
					Acesso interno OfertaHub para gerenciar organizações, testes grátis e
					planos.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
					<div className="flex flex-col gap-2">
						<Label htmlFor="ops-email">E-mail</Label>
						<Input
							id="ops-email"
							type="email"
							autoComplete="username"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
						/>
					</div>
					<div className="flex flex-col gap-2">
						<Label htmlFor="ops-password">Senha</Label>
						<Input
							id="ops-password"
							type="password"
							autoComplete="current-password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							required
						/>
					</div>
					{error ? (
						<p className="text-destructive text-sm" role="alert">
							{error}
						</p>
					) : null}
					<Button type="submit" disabled={pending}>
						{pending ? "Entrando…" : "Entrar"}
					</Button>
				</form>
			</CardContent>
		</Card>
	);
}
