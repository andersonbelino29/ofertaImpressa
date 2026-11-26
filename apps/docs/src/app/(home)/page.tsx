import {
	ArrowRight,
	ChartColumn,
	KeyRound,
	MonitorSmartphone,
	Store,
	Tag,
	Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Documentação das APIs",
	description:
		"Autenticação, API keys e as APIs do OfertaHub: lojas, Totens, promoções, contatos, campanhas e indicadores.",
};

const paths = [
	{
		href: "/docs",
		title: "Começar a integrar",
		description:
			"Crie a conta e o mercado, entenda o envelope, os erros e as API keys.",
		action: "Começar por aqui",
		icon: KeyRound,
		featured: true,
	},
	{
		href: "/docs/stores/companies",
		title: "Lojas",
		description:
			"Empresas, lojas, horários, cores e logos; consulta de CNPJ e CEP.",
		action: "Ver lojas",
		icon: Store,
		featured: false,
	},
	{
		href: "/docs/kiosks/kiosks",
		title: "Totens",
		description:
			"Cadastro, habilitação, layout da tela e a API do equipamento que imprime as ofertas.",
		action: "Ver Totens",
		icon: MonitorSmartphone,
		featured: false,
	},
	{
		href: "/docs/promotions/promotions",
		title: "Promoções",
		description:
			"Publicar ofertas em várias lojas, importar planilha ou relatório do ERP.",
		action: "Ver promoções",
		icon: Tag,
		featured: false,
	},
	{
		href: "/docs/customers/contacts",
		title: "Clientes",
		description:
			"Contatos captados no Totem, listas, mensagem de boas-vindas e campanhas.",
		action: "Ver clientes",
		icon: Users,
		featured: false,
	},
	{
		href: "/docs/analytics/dashboard",
		title: "Indicadores",
		description:
			"Dashboard, fluxo da loja (cupons fiscais) e a situação da conta.",
		action: "Ver indicadores",
		icon: ChartColumn,
		featured: false,
	},
] as const;

export default function HomePage() {
	return (
		<div className="flex flex-1 flex-col bg-fd-background">
			<section className="border-fd-border border-b">
				<div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-6 py-20 text-center md:py-28">
					<h1 className="font-semibold text-4xl text-fd-foreground tracking-tight md:text-5xl">
						Bem-vindo ao OfertaHub
					</h1>
					<p className="max-w-xl text-fd-muted-foreground text-lg">
						Ofertas do dia impressas no Totem, contatos captados na loja e a
						conversão de cada unidade. Tudo pela API, sempre dentro do mercado
						ativo.
					</p>
				</div>
			</section>

			<section className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-16">
				<div className="flex flex-col items-center gap-2 text-center">
					<h2 className="font-semibold text-2xl text-fd-foreground tracking-tight">
						Por onde você quer começar?
					</h2>
					<p className="text-fd-muted-foreground text-sm">
						Escolha o caminho. A referência de cada endpoint continua nas APIs.
					</p>
				</div>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{paths.map((path) => (
						<Link
							key={path.href}
							href={path.href}
							className={`flex flex-col gap-3 rounded-xl border bg-fd-card p-5 ${
								path.featured
									? "border-fd-primary"
									: "border-fd-border hover:border-fd-primary"
							}`}
						>
							<span
								className={`grid size-8 place-items-center rounded-md ${
									path.featured
										? "bg-fd-primary text-fd-primary-foreground"
										: "bg-fd-secondary text-fd-secondary-foreground"
								}`}
							>
								<path.icon className="size-4" />
							</span>
							<span className="font-semibold text-fd-foreground">
								{path.title}
							</span>
							<span className="text-fd-muted-foreground text-sm">
								{path.description}
							</span>
							<span className="inline-flex items-center gap-1 font-medium text-fd-primary text-sm">
								{path.action}
								<ArrowRight className="size-4" />
							</span>
						</Link>
					))}
				</div>
			</section>
		</div>
	);
}
