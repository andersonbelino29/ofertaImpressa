export function digitsOnly(value: string) {
	return value.replace(/\D/g, "");
}

export function formatCnpj(value: string) {
	const digits = digitsOnly(value).slice(0, 14);
	return digits
		.replace(/^(\d{2})(\d)/, "$1.$2")
		.replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
		.replace(/\.(\d{3})(\d)/, ".$1/$2")
		.replace(/(\d{4})(\d)/, "$1-$2");
}

export function formatCpf(value: string) {
	const digits = digitsOnly(value).slice(0, 11);
	return digits
		.replace(/^(\d{3})(\d)/, "$1.$2")
		.replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
		.replace(/\.(\d{3})(\d)/, ".$1-$2");
}

export function formatCep(value: string) {
	const digits = digitsOnly(value).slice(0, 8);
	return digits.replace(/^(\d{5})(\d)/, "$1-$2");
}

export function formatPhone(value: string) {
	const digits = digitsOnly(value).slice(0, 11);
	if (digits.length <= 10) {
		return digits
			.replace(/^(\d{2})(\d)/, "($1) $2")
			.replace(/(\d{4})(\d)/, "$1-$2");
	}
	return digits
		.replace(/^(\d{2})(\d)/, "($1) $2")
		.replace(/(\d{5})(\d)/, "$1-$2");
}

export async function lookupCep(cep: string, signal?: AbortSignal) {
	const response = await fetch(
		`https://viacep.com.br/ws/${digitsOnly(cep)}/json/`,
		{ signal },
	);
	if (!response.ok) return null;
	const data = (await response.json()) as {
		erro?: boolean;
		logradouro?: string;
		bairro?: string;
		localidade?: string;
		uf?: string;
	};
	if (data.erro || !data.localidade || !data.uf) return null;
	return {
		street: data.logradouro ?? "",
		district: data.bairro ?? "",
		city: data.localidade,
		state: data.uf,
	};
}
