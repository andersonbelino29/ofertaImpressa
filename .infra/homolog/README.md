# Homologação (Dokploy)

Stack de staging da **Oferta Impressa**: Postgres + Redis + migrate + api-auth + api-platform + worker + platform (admin).

| Serviço | Porta no container | Domínio sugerido |
| --- | --- | --- |
| `platform` | 3001 | `https://hml.…` (`WEB_URL`) |
| `api-platform` | 3000 | `https://api-hml.…` (`API_URL`) |
| `api-auth` | 3002 | `https://auth-hml.…` (`AUTH_URL`) |
| `postgres` / `redis` | internas | sem domínio público |
| `db-migrate` | one-shot | roda e sai no boot |
| `worker` | — | sem HTTP |

Totem físico (Capacitor) **não** entra neste compose: aponta `NEXT_PUBLIC_API_URL` do app Android para `API_URL`.

## Dokploy — passo a passo

1. Crie o projeto apontando para o GitHub `andersonbelino29/ofertaImpressa`, branch **`develop`**.
2. Tipo: **Docker Compose**.
3. Compose path: `.infra/homolog/docker-compose.yml`.
4. Base directory / context: raiz do repo (`/`).
5. Cole as variáveis de [`.env.example`](./.env.example) no Environment (preencha senhas e domínios reais).
6. Domínios no Dokploy (porta **do container**, sem publicar no host):
   - `WEB_URL` → serviço `platform` porta **3001**
   - `API_URL` → serviço `api-platform` porta **3000**
   - `AUTH_URL` → serviço `api-auth` porta **3002**
7. Deploy. O `db-migrate` aplica as migrations antes das APIs subirem.

O compose **não** faz bind em `0.0.0.0:3000/3001/3002` — evita conflito com outros apps no mesmo servidor. O proxy do Dokploy alcança as portas pela rede do compose.

Rebuild o **platform** sempre que mudar `API_URL` / `AUTH_URL` (ficam no bundle `NEXT_PUBLIC_*`).

## Envs obrigatórios

| Variável | Onde | O que é |
| --- | --- | --- |
| `WEB_URL` | Dokploy | URL HTTPS do painel |
| `API_URL` | Dokploy + build args | URL HTTPS da API de negócio / station |
| `AUTH_URL` | Dokploy + build args | URL HTTPS do Better Auth (`BETTER_AUTH_URL`) |
| `CORS_ORIGIN` | APIs | Em geral = `WEB_URL` |
| `POSTGRES_PASSWORD` | Postgres + `DATABASE_URL` | senha forte |
| `BETTER_AUTH_SECRET` | api-auth, api-platform, worker | ≥ 32 chars, **igual** nos três |

Opcionais: `GEMINI_API_KEY`, `GEMINI_MODEL`, `TRIAL_DAYS`, OTEL_*.

Arquivos em `secrets/*.env` são só placeholders de **build** (varlock). Não coloque segredo real aí — segredo fica no painel do Dokploy.

## Dados iniciais (depois do primeiro deploy)

Não há seed automático. Fluxo mínimo:

1. Abra `WEB_URL` → **criar conta** (sign-up).
2. Crie a **organização** (mercado) e a **empresa / loja**.
3. Cadastre um **Totem**, gere o **código de instalação** e ative no app apontando para `API_URL`.
4. Publique promoções na loja para testar impressão / simulação.

Backup: volume Docker `postgres_data` (e `api_storage` para logos).

## Conferir saúde

```bash
curl -sf "$AUTH_URL/ready"
curl -sf "$API_URL/ready"
curl -sf "$WEB_URL/"
```

Docs OpenAPI (homolog): `$AUTH_URL/docs` e `$API_URL/docs`.

## Local (opcional)

Este compose é para Dokploy (sem `ports:` no host). Para subir homolog localmente e acessar via localhost, acrescente temporariamente `ports` nos serviços HTTP, ou use o `docker-compose.yml` da raiz (`bun run infra:up` / `stack:up`).
