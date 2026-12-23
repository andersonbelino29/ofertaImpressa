"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@offer-hub/ui/components/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@offer-hub/ui/components/table";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
	extendOpsTrial,
	listOpsOrganizations,
	patchOpsSubscription,
} from "@/lib/ops-api";
import { clearOpsToken, readOpsToken } from "@/lib/ops-token";
import {
	formatOpsPlan,
	formatOpsStatus,
	formatTrialEndsAt,
	type OpsOrganization,
	parseExtendTrialDays,
} from "@/model/ops-org";

export function OrganizationsConsole() {
	const router = useRouter();
	const [token, setToken] = useState<string | null>(null);
	const [rows, setRows] = useState<OpsOrganization[]>([]);
	const [loading, setLoading] = useState(true);
	const [busyId, setBusyId] = useState<string | null>(null);

	const load = useCallback(async (bearer: string) => {
		const data = await listOpsOrganizations(bearer);
		setRows(data);
	}, []);

	useEffect(() => {
		const stored = readOpsToken();
		if (!stored) {
			router.replace("/login");
			return;
		}
		setToken(stored);
		setLoading(true);
		load(stored)
			.catch((err) => {
				const message =
					err instanceof Error ? err.message : "Falha ao carregar.";
				toast.error(message);
				if (message.toLowerCase().includes("unauthenticated")) {
					clearOpsToken();
					router.replace("/login");
				}
			})
			.finally(() => setLoading(false));
	}, [load, router]);

	function handleLogout() {
		clearOpsToken();
		router.replace("/login");
	}

	async function handleExtend(org: OpsOrganization) {
		if (!token) return;
		const raw = window.prompt(
			`Quantos dias adicionar ao teste de "${org.name}"?`,
			"30",
		);
		if (raw === null) return;
		const days = parseExtendTrialDays(raw, 30);
		setBusyId(org.id);
		try {
			const updated = await extendOpsTrial(token, org.id, days);
			setRows((prev) => prev.map((row) => (row.id === org.id ? updated : row)));
			toast.success(`Teste estendido por ${days} dia(s).`);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Falha ao estender.");
		} finally {
			setBusyId(null);
		}
	}

	async function handleActivateMonthly(org: OpsOrganization) {
		if (!token) return;
		if (!window.confirm(`Ativar plano mensal (ativo) para "${org.name}"?`)) {
			return;
		}
		setBusyId(org.id);
		try {
			const updated = await patchOpsSubscription(token, org.id, {
				plan: "monthly",
				status: "active",
			});
			setRows((prev) => prev.map((row) => (row.id === org.id ? updated : row)));
			toast.success("Plano mensal ativado.");
		} catch (err) {
			toast.error(
				err instanceof Error ? err.message : "Falha ao atualizar plano.",
			);
		} finally {
			setBusyId(null);
		}
	}

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="font-semibold text-2xl tracking-tight">
						Organizações
					</h1>
					<p className="text-muted-foreground text-sm">
						Lista de mercados cadastrados e assinaturas.
					</p>
				</div>
				<Button type="button" variant="outline" onClick={handleLogout}>
					Sair
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Mercados</CardTitle>
					<CardDescription>
						Estenda o teste grátis ou ative o plano mensal quando o cliente
						contratar.
					</CardDescription>
				</CardHeader>
				<CardContent>
					{loading ? (
						<p className="text-muted-foreground text-sm">Carregando…</p>
					) : rows.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							Nenhuma organização encontrada.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Nome</TableHead>
									<TableHead>Slug</TableHead>
									<TableHead>Dono (e-mail)</TableHead>
									<TableHead>Plano</TableHead>
									<TableHead>Situação</TableHead>
									<TableHead>Fim do teste</TableHead>
									<TableHead className="text-right">Ações</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{rows.map((org) => (
									<TableRow key={org.id}>
										<TableCell className="font-medium">{org.name}</TableCell>
										<TableCell>{org.slug}</TableCell>
										<TableCell>{org.ownerEmail ?? "—"}</TableCell>
										<TableCell>{formatOpsPlan(org.plan)}</TableCell>
										<TableCell>{formatOpsStatus(org.status)}</TableCell>
										<TableCell>{formatTrialEndsAt(org.trialEndsAt)}</TableCell>
										<TableCell className="space-x-2 text-right">
											<Button
												type="button"
												size="sm"
												variant="secondary"
												disabled={busyId === org.id}
												onClick={() => handleExtend(org)}
											>
												Estender teste
											</Button>
											<Button
												type="button"
												size="sm"
												disabled={busyId === org.id}
												onClick={() => handleActivateMonthly(org)}
											>
												Mensal ativo
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
