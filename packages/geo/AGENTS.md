# @offer-hub/geo

Consultas públicas que preenchem os formulários de empresa e loja: CEP (ViaCEP) e CNPJ (BrasilAPI), e o `GeoService` das rotas `/v1/geo`. Adaptadores com timeout que nunca derrubam a requisição, spans (`viacep.lookup`, `brasilapi.cnpj`) e métrica `geo.address_lookup.duration`. Fakes em `@offer-hub/geo/testing`.

Padrões e skills não moram aqui. Leia, na raiz do monorepo:

- `../../.docs/README.md`
- `../../.docs/architecture.md`
- `../../.docs/testing.md`
- `../../AGENTS.md`
