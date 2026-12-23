# Homologação (Dokploy)

Stack de staging da **Oferta Impressa**: Postgres + Redis + OTEL/Grafana + migrate + api-auth + api-platform + worker + platform + **admin** (console ops interno).

| Serviço | Porta no container | Domínio sugerido |
| --- | --- | --- |
| `platform` | 3001 | `https://hml.…` (`WEB_URL`) |
| `admin` | 3003 | `https://admin-hml.…` (`ADMIN_URL`) |
| `api-platform` | 3000 | `https://api-hml.…` (`API_URL`) |
| `api-auth` | 3002 | `https://auth-hml.…` (`AUTH_URL`) |
| `otel` (Grafana LGTM) | 3000 | `https://grafana-hml.…` (`GRAFANA_URL`) |
| `postgres` / `redis` | internas | sem domínio público |
| `db-migrate` | one-shot | roda e sai no boot |
| `worker` | — | sem HTTP |

OTLP (`otel:4318`) fica só na rede do compose — as APIs exportam traces/metrics/logs para lá.

Totem físico (Capacitor) **não** entra neste compose: aponta `NEXT_PUBLIC_API_URL` do app Android para `API_URL`.

## Dokploy — passo a passo

1. Crie o projeto apontando para o GitHub `andersonbelino29/ofertaImpressa`, branch **`develop`**.
2. Tipo: **Docker Compose**.
3. Compose path: `.infra/homolog/docker-compose.yml`.
4. Base directory / context: raiz do repo (`/`).
5. Cole as variáveis de [`.env.example`](./.env.example) no Environment (preencha senhas e domínios reais).
6. Domínios no Dokploy (porta **do container**, sem publicar no host):
   - `WEB_URL` → serviço `platform` porta **3001**
   - `ADMIN_URL` → serviço `admin` porta **3003**
   - `API_URL` → serviço `api-platform` porta **3000**
   - `AUTH_URL` → serviço `api-auth` porta **3002**
   - `GRAFANA_URL` → serviço `otel` porta **3000**
7. Deploy. O `db-migrate` aplica as migrations antes das APIs subirem.

O compose **não** faz bind em `0.0.0.0:3000/3001/3002` — evita conflito com outros apps no mesmo servidor. O proxy do Dokploy alcança as portas pela rede do compose.

Rebuild **platform** e **admin** quando mudar `API_URL` / `AUTH_URL` (ficam no bundle `NEXT_PUBLIC_*`).

O **admin** usa login próprio (`ADMIN_EMAIL` / `ADMIN_PASSWORD` na api-platform, rota `/v1/ops/*`). Inclua `ADMIN_URL` em `CORS_ORIGIN` nas duas APIs.

## Envs obrigatórios

| Variável | Onde | O que é |
| --- | --- | --- |
| `WEB_URL` | Dokploy | URL HTTPS do app cliente (platform) |
| `ADMIN_URL` | Dokploy | URL HTTPS do console ops |
| `API_URL` | Dokploy + build args | URL HTTPS da API de negócio / station |
| `AUTH_URL` | Dokploy + build args | URL HTTPS do Better Auth (`BETTER_AUTH_URL`) |
| `CORS_ORIGIN` | **api-auth e api-platform** | Lista com vírgula: `WEB_URL`, `ADMIN_URL` + origens do APK (`https://localhost,capacitor://localhost`). As duas APIs precisam do mesmo valor. |
| `ADMIN_EMAIL` | api-platform | E-mail do login ops |
| `ADMIN_PASSWORD` | api-platform | Senha do login ops |
| `ADMIN_SESSION_SECRET` | api-platform | Segredo do token Bearer ops (default: `BETTER_AUTH_SECRET`) |
| `AUTH_COOKIE_DOMAIN` | api-auth + api-platform | `.ofertaimpressa.com.br` (login cross-subdomain) |
| `POSTGRES_PASSWORD` | Postgres + `DATABASE_URL` | use `openssl rand -hex 32` (URL-safe) |
| `BETTER_AUTH_SECRET` | api-auth, api-platform, worker | ≥ 32 chars, **igual** nos três |
| `GRAFANA_ADMIN_PASSWORD` | serviço `otel` | senha do login Grafana |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | APIs + worker | padrão `http://otel:4318` |

Opcionais: `GEMINI_API_KEY`, `GEMINI_MODEL`, `TRIAL_DAYS`, `GRAFANA_ADMIN_USER` (default `admin`).

Arquivos em `secrets/*.env` são só placeholders de **build** (varlock). Não coloque segredo real aí — segredo fica no painel do Dokploy.

## Dados iniciais (depois do primeiro deploy)

Não há seed automático. Fluxo mínimo:

1. Abra `WEB_URL` → **criar conta** (sign-up).
2. Crie a **organização** (mercado) e a **empresa / loja**.
3. Cadastre um **Totem**, gere o **código de instalação** e ative no app apontando para `API_URL`.
4. Publique promoções na loja para testar impressão / simulação.

Backup: volume Docker `postgres_data` (e `api_storage` para logos).

Se o `db-migrate` falhar com erro de autenticação depois de mudar `POSTGRES_PASSWORD`, o volume `postgres_data` ainda tem a senha antiga: volte a senha anterior **ou** apague esse volume no Dokploy (reset do banco hml).

## Conferir saúde

```bash
curl -sf "$AUTH_URL/ready"
curl -sf "$API_URL/ready"
curl -sf "$WEB_URL/"
curl -sf "$ADMIN_URL/"
```

Grafana: `$GRAFANA_URL` (user `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`).

Docs OpenAPI (homolog): `$AUTH_URL/docs` e `$API_URL/docs`.

## Local (opcional)

Este compose é para Dokploy (sem `ports:` no host). Para subir homolog localmente e acessar via localhost, acrescente temporariamente `ports` nos serviços HTTP, ou use o `docker-compose.yml` da raiz (`bun run infra:up` / `stack:up`).
