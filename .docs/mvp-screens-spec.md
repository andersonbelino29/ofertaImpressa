# OfertaHub MVP — Especificação completa de telas (screen-by-screen)

Source analysed: `OfertaHub_V2_DEV/src` (Next.js App Router, client components, Supabase backend) plus the 13 screenshots in `imagens/*.png`.
All Portuguese UI strings are quoted verbatim. `{x}` marks dynamic values.

---

## 0. Global / brand

### 0.1 App metadata (`src/app/layout.tsx`)
- `<html lang="pt-BR">`
- `title: "OfertaHub MVP"`
- `description: "MVP de comunicação comercial para supermercados"`
- `/` (`src/app/page.tsx`) → `redirect("/admin")`.
- `/admin/reports` → `notFound()` (route exists but is disabled, shows 404).

### 0.2 Logo
- File: `public/ofertahub-logo.png` (207 px wide in auth/sidebar). Green rounded square with white "%" + wordmark "Oferta" (near-black) "Hub" (green), on a light grey gradient background. Rendered with `mix-blend-mode:multiply` in the sidebar.
- Fallback text logo (cadastro, primeiro-acesso, recuperar/redefinir-senha): green square `#08ae4b` with "%" (39×39, radius 11) + "OfertaHub" text 25px/900.
- Other public assets: `public/modelos/OfertaHub_MODELO_Importacao_Promocoes.xlsx`, `public/modelos/OfertaHub_MODELO_Importacao_Contatos.xlsx`.

### 0.3 Typography
- Font family everywhere: `Arial, Helvetica, sans-serif` (no web font).
- Admin base font-size: 20px on `.admin-layout`; `.oh-page` 16px / line-height 1.5.
- H1 sizes: admin page head 42.5px (Promoções), Contatos 40px, `.oh-page h1` 37.5px, Dashboard 35px (37.5 ≥1700px, 31.25 small), letter-spacing −.035/−.045em, weight 800–900.
- Heavy weights (800–950) for buttons and kiosk; button labels often UPPERCASE.

### 0.4 Color palette (design tokens)
CSS root (`globals.css`):
| Token | Hex | Use |
|---|---|---|
| `--g` | `#08a943` | primary green (buttons, active tab "ATIVAS") |
| `--g2` | `#087d35` | dark green (KPI numbers, links) |
| `--ink` | `#07170f` | body text |
| `--muted` | `#65756b` | muted text |
| `--line` | `#dce8df` | borders |
| `--soft` | `#f2f8f4` | soft background |
| body bg | `#f7faf8` | |
| admin layout bg | `#f5f7fa` (latest), earlier `#f6f8f5` | |

Brand / store defaults:
- **Store primary ("Cor prevalecente / Cor principal")**: `#078738`
- **Store secondary ("Cor secundária / Cor de apoio")**: `#0bb34b`
- Company blank defaults (StructureManager): primary `#08a83f`, secondary `#ffd400`.

Greens used for buttons/accents: `#08ae4b` / `#08ad45` (auth & CRM buttons), `#10a66a` (`.oh-primary`), `#11965c` (sidebar brand mark), `#0b8651` (active nav text), `#e7f6ed` (active nav bg), `#098c50`/`#088f52` (dashboard primary), `#008e52` (`--ex-green`), `#0ba364` (station activation button), `#078b3d` (auth links), `#067b37` (badge text), `#e8f8ee` (badge bg), `#24473a` ("BAIXAR PLANILHA MODELO" dark button).

Dashboard KPI accent colors (top border 3px):
- default green `#07975b`; KPI 2 blue `#4a80d1` (bg gradient to `#f3f7ff`); KPI 3 purple `#9a68c6` (to `#faf5ff`); KPI 4 amber `#d39736` (to `#fffbf1`); KPI 6 blue `#4a80d1`; KPI 8 purple `#9a68c6`.
- Flow card: gradient `#fff → #eff6ff`, border `#d9e4f1`, eyebrow `#4173a5`, button `#3176cc`.
- Charts: impressions `#008b52` (area fill `#dff4e9`), cadastros `#5687d2`; funnel `#11a368, #41ba86, #79d2aa, #079258`; donut `#07975b, #49ba84, #8b9ca6, #d6e0e4`; heatmap `rgba(0,156,86, .18–1)`, empty cell `#edf4ef`.
- OperationsView palette: `#17a772, #4c88d5, #dca242, #9772cd, #dc798b`.

Neutral/status:
- Ink variants `#13231e`, `#20362d`, `#283849`; muted `#7a8994`, `#617168`, `#607067`.
- Neutral button `#eef2ef` / text `#26352d`.
- Danger `#c93232` (buttons), `#b42318` (text), `#d92d20` (invalid field border 2px), error box bg `#fff0ee`/`#fff1ed` text `#9b3024`/`#a13320`.
- Status pills: Ativa `#dff5e5`/`#087a31`; Programada `#fff3cd`/`#7a5b00`; Inativa `#fde8e8`/`#a12a2a`.
- Warning homologação `#fff7d6`/`#6f5600`. Dev-password box `#fff8df`.
- `.oh-alert` `#fff3ed` bg, `#9d4d39` text, `#f2d9cf` border.
- Kiosk "contrast" background `#16232d`; "minimal" `#f7faf8` with text `#173b2a`/`#162d24`; kiosk frame border `#092d1d`; disabled `#c4ccc7`.
- Auth page background gradient `linear-gradient(145deg,#eef8f1,#dbe9df)`; station activation `linear-gradient(145deg,#e9f9f1,#eef3f9)`.

### 0.5 Radii / shadows
- Auth cards radius 22 (station 24), inputs 10, buttons 11.
- `.oh-card` radius 14, padding 24, border `#e3e9ed`; `.panel` radius 16–18; `.ex-card`/`.ex-kpi` radius 12; flow card 18; modals 16–17.
- `.oh-stat` radius 13 with 3px top border in tone color.
- Buttons `.oh-primary/.oh-secondary/.oh-quiet` radius 9, padding 12×17, 14px/700.
- Pills radius 6 (`.oh-pill`) or 999 (status chips).
- Kiosk frame radius 28, kiosk buttons 15–16.
- Shadows: soft `0 4px 13px #133d2805`, cards `0 4px 18px #263a4b04`, auth `0 20px 60px rgba(16,55,35,.12)`, modals `0 30px 90px #09261055`.
- Focus ring: `outline:3px solid #55b882; outline-offset:2px`.

### 0.6 Responsive
- ≤900px: sidebar hidden → mobile header (logo + "Sair ↗" button) + horizontal scroll nav; grids collapse to 1 column.
- ≤1200px: 3-column grids → 2. ≤560px: stats 2 columns.

---

## 1. Admin shell & navigation (`components/AdminShell.tsx`)

Layout: left sidebar 260px (white, right border `#e8eee9`, sticky full height) + main (max-width 1800px, padding 34px clamp).

Sidebar content (top → bottom):
1. Logo image (link to `/admin`).
2. Label `MENU PRINCIPAL` (9px, letter-spacing .16em, `#a5b3a8`).
3. Nav items (order, label, icon glyph):
   | # | Route | Label | Icon |
   |---|---|---|---|
   | 1 | `/admin` | Dashboard | ▦ |
   | 2 | `/admin/promotions` | Promoções | ◇ |
   | 3 | `/admin/totem` | Totens | ▣ |
   | 4 | `/admin/clients` | Clientes | ♙ |
   | 5 | `/admin/stores` | Lojas | ▤ |
   | 6 | `/admin/settings` | Configurações | ⚙ |
   Active item: bg `#e7f6ed`, text/icon `#0b8651`, `aria-current="page"`; active also on sub-routes (e.g. `/admin/totem/simular` highlights Totens). Hover bg `#f6faf6`.
4. Bottom (border-top): button `↪ Sair da conta` → `supabase.auth.signOut()` then `/login`.

Mobile (≤900px): header with logo (165px) and button `Sair ↗` (aria-label "Sair da conta"); nav as horizontal pills.

Auth guard states:
- Loading: centered `%` mark (green `#11965c` square), `OfertaHub`, `Validando acesso…` (role=status).
- No session → redirect `/login`. Listener on auth change also redirects.
- MFA required (AAL2 pending) screen: logo, `<h1>Confirme seu acesso</h1>`, `Digite o código do seu aplicativo autenticador.`, input (aria-label "Código de autenticação", numeric, maxLength 6, one-time-code, digits only), button `Verificar`, error `Código inválido ou expirado.`, button `Sair da conta`.

---

## 2. Auth screens

Common layout: full-height centered card (max 430px, white, radius 22, padding 34) on green gradient bg. Inputs 46px high, radius 10, border `#cfdad3`, 16px. Primary button full width, 49px, `#08ae4b`, white 15px/900; disabled/loading bg `#bdc8c1`. Error box `#fff0ee`/`#9b3024`, radius 10, 700 weight.

### 2.1 Login — `/login`
- On mount: if session exists → `/primeiro-acesso` if `user_metadata.must_change_password === true`, else `/admin`.
- Logo image (207px).
- H1: `Acesse sua conta`
- Text: `Entre para gerenciar promoções, clientes, lojas e seus Totens.`
- Fields:
  - `E-mail` — type email, required, autocomplete email (trimmed + lowercased on submit).
  - `Senha` — type password, required, autocomplete current-password.
- Link (right-aligned, `#078b3d`, 13px/800): `Esqueci minha senha` → `/recuperar-senha`.
- Button: `ENTRAR` / loading `ENTRANDO...`
- Footer: `Ainda não conhece o OfertaHub?` + link `Teste grátis por 3 dias` → `/cadastro`.
- Errors (verbatim):
  - Wrong credentials: `E-mail ou senha inválidos.`
  - RPC `get_my_saas_access` fails: `Não foi possível validar o acesso da sua conta.` (signs out)
  - Status `trial_expired`: `Seu período gratuito de 3 dias terminou. Em breve você poderá ativar seu plano por esta tela.` (signs out)
  - Status `suspended`: `Esta conta está suspensa. Entre em contato com a equipe OfertaHub.` (signs out)
- Success → `/primeiro-acesso` (if must_change_password) else `/admin`.

### 2.2 Cadastro / Trial — `/cadastro`
Single-step form (plus a dormant "success with password" view).
- Text logo. Badge pill: `TESTE GRÁTIS POR 3 DIAS` (bg `#e8f8ee`, text `#067b37`, 12px/900).
- H1: `Conheça o OfertaHub`
- Text: `Crie sua conta em poucos segundos. Sem cartão e sem compromisso.`
- Fields:
  | Label | Type | Placeholder | Mask / validation |
  |---|---|---|---|
  | `Nome completo` | text | `Ex.: João da Silva` | trimmed length ≥ 5 |
  | `Nome do mercado` | text | `Ex.: Mercado Central` | trimmed length ≥ 2 |
  | `E-mail` | email | `voce@mercado.com.br` | must contain "@" |
  | `WhatsApp` | text, inputMode numeric | `(48) 99999-9999` | mask `(DD) DDDD-DDDD` / `(DD) DDDDD-DDDD`, max 11 digits, ≥ 10 digits |
- Checkbox (required): `Concordo com o uso dos meus dados para criação da conta, contato comercial e funcionamento do período de teste.`
- Button disabled (grey) until all valid: `COMEÇAR MEU TESTE GRÁTIS` / loading `CRIANDO SUA CONTA...`
- Footer: `Já possui uma conta?` + link `Entrar` → `/login`.
- Flow: POST `/api/signup-trial` {fullName, marketName, email, whatsapp} → server creates user with temporary password → client logs in with it → calls `get_my_saas_access` (starts trial) → `window.location = /primeiro-acesso`.
- Server errors (shown in error box): `Informe seu nome completo.`, `Informe o nome do mercado.`, `Informe um e-mail válido.`, `Informe um WhatsApp válido.`, `Configuração do servidor incompleta.`, `Este e-mail já possui cadastro no OfertaHub.` (409), `Não foi possível criar sua conta.`, `Não foi possível concluir o cadastro.`
- Client errors: `Não foi possível criar sua conta.` (fallback), `Sua conta foi criada, mas não conseguimos iniciar seu acesso automaticamente.`, `Sua conta foi criada, mas não conseguimos iniciar o período de teste.`, `Não foi possível concluir seu cadastro.`
- Dormant success view (state `senhaCriada`, currently unreachable): ✓ circle, `Seu teste foi criado!`, `Você ganhou **3 dias de acesso ao OfertaHub**. O período começa somente no seu primeiro login.`, box `LOGIN` {email}, yellow box `SENHA PROVISÓRIA` {senha}, note `**Modo de desenvolvimento:** futuramente essa senha será enviada automaticamente pelo WhatsApp informado.`, button-link `IR PARA O LOGIN`.

### 2.3 Primeiro acesso — `/primeiro-acesso`
- Guard: no user → `/login`. While checking: `Validando seu acesso...`
- Text logo. Badge `PRIMEIRO ACESSO`.
- H1: `Crie sua senha definitiva`
- Text: `Por segurança, substitua a senha provisória antes de continuar.`
- Fields: `Nova senha` (password, minLength 8, required, new-password), `Repita a nova senha` (same).
- Button: `SALVAR MINHA SENHA` / `SALVANDO...`
- Errors: `A nova senha precisa ter pelo menos 8 caracteres.`, `As duas senhas não são iguais.`, Supabase message or `Não foi possível alterar sua senha.`
- Success: updates password + `must_change_password:false` → `/admin`.

### 2.4 Recuperar senha — `/recuperar-senha`
- Text logo.
- State A (form): H1 `Recuperar senha`; text `Informe o e-mail cadastrado no OfertaHub para receber as instruções de recuperação.`; field `E-mail` (email, required); button `ENVIAR LINK DE RECUPERAÇÃO` / `ENVIANDO...`; error = Supabase error message.
- Calls `resetPasswordForEmail(email, { redirectTo: origin + "/redefinir-senha" })`.
- State B (sent): ✓ circle, H1 `Confira seu e-mail`, text `Enviamos as instruções para redefinir sua senha para:` + **{email}**.
- Always: link `Voltar para o login` → `/login`.

### 2.5 Redefinir senha — `/redefinir-senha`
- Waits for session or `PASSWORD_RECOVERY` event (fallback 1.5s). Loading: `Validando seu link de recuperação...`
- Form: badge `RECUPERAÇÃO DE ACESSO`; H1 `Crie uma nova senha`; text `Digite sua nova senha para voltar a acessar o OfertaHub.`; fields `Nova senha`, `Repita a nova senha` (min 8, required); button `SALVAR NOVA SENHA` / `SALVANDO...`; link `Voltar para o login`.
- Errors: `A nova senha precisa ter pelo menos 8 caracteres.`, `As duas senhas não são iguais.`, `Não foi possível redefinir sua senha. Solicite um novo link de recuperação.`
- Success: signs out; ✓, H1 `Senha alterada!`, `Sua nova senha foi salva com sucesso.`, `Você será direcionado para o login.`, button `IR PARA O LOGIN`; auto-redirect to `/login` after 2.5s.

---

## 3. Dashboard Executivo — `/admin` (`app/admin/page.tsx` + `dashboard.css`)

Purpose: executive view of Totem performance, engagement and conversion.

### 3.1 Header
- H1: `Dashboard Executivo`
- Subtitle: `Acompanhe o desempenho, engajamento e conversão dos seus Totens.`
- Controls (right, pill selects with icons):
  1. Período (calendar icon): `Hoje`, `Ontem`, `Últimos 7 dias` (default), `Últimos 30 dias`, `Personalizado`.
  2. Loja (store icon): `Todas as lojas` (default) + each store.
  3. Origem (layers icon, aria "Origem das impressões"): `Todas as origens` (default), `Totens físicos`, `Simulações`, `Histórico anterior`.
  4. Bell button (aria "Ver avisos operacionais"), red dot when lojas sem oferta + totens inativos > 0. Popover: **Avisos operacionais**, `{n} lojas sem ofertas vigentes · {m} Totens inativos.`, link `Ver ações recomendadas →` (anchor `#insights`).
  5. Profile chip (link to `/admin/settings`): avatar with 2 initials of account name (uppercase), name, `OfertaHub`, chevron.

### 3.2 Status bar
- Left: green dot (warning style on error) + `Atualizando indicadores…` (loading) / `Atualizado às {HH:MM:SS} · atualização a cada 30s` / `Aguardando conexão`.
- Right: `{dd/mm} a {dd/mm} · Brasília`, button `Atualizar` (refresh icon), button `Exportar` (download icon; disabled until loaded/no error).
- Custom period row (only when `Personalizado`): `De` [date], `Até` [date], hint `Máximo de 366 dias`.
- Validation error: `Selecione um intervalo válido de até 366 dias.`
- Load error banner: **Os indicadores não foram atualizados.** {error} + button `Tentar novamente`. Default message: `Falha ao carregar os indicadores. Confira a migração SQL V2.1.6.`
- Initial loading skeleton: `Carregando o desempenho das suas lojas…`
- Error with no data: empty state title `Conecte a nova telemetria`, text `Execute o arquivo SQL da V2.1.6 no Supabase e clique em Atualizar.`
- Auto-refresh: every 30s while tab visible, on focus/visibilitychange, and on `storage` key `ofertahub_activity_updated`.
- Export: CSV (UTF-8 BOM, `;` separator) named `OfertaHub_{start}_{end}.csv`, columns `Loja; Impressões; Novos cadastros; Ofertas vigentes`.

### 3.3 Flow card ("Fluxo da loja")
- Icon ↗ in blue square. Eyebrow `FLUXO DA LOJA · HOJE`.
- Value: sum of today's coupons (store filter) + `cupons fiscais`.
- Line: `{data longa pt-BR, ex.: 27 de outubro de 2026} · {Todas as lojas | nome da loja}`
- Note: `Último valor informado por loja/data. Salvar novamente substitui o anterior.`
- Button (blue `#3176cc`): `＋ INSERIR FLUXO DA LOJA` (disabled with no stores).

Modal **Inserir fluxo da loja**:
- Sub: `Informe o número de cupons fiscais emitidos pela loja no dia. Ele será a base para calcular a conversão do fluxo em impressões.`
- `Loja` select (required; `Selecione uma loja` + stores; default = filtered store or first).
- `Data` date (required; default today).
- `Quantidade de clientes / cupons fiscais` number (min 0, max 2147483647, step 1, required; placeholder `Ex.: 1420` or `Consultando…` while loading existing value).
- Note: if a value exists → `Já existe um valor para esta loja e data. Salvar substituirá o valor anterior, sem somar.` else `Cada cupom fiscal representa uma passagem pelo caixa; não identifica clientes únicos.` + ` Após salvar, o painel exibirá esta loja e data.`
- Errors: `Selecione a loja, a data e uma quantidade inteira válida.`, `Não foi possível consultar o fluxo existente.`, `Não foi possível salvar o fluxo.`
- Buttons: `Cancelar`, `Salvar fluxo` / `Salvando…`. After save: filters switch to that store/date (period Hoje or Personalizado).
- Modal: Esc closes, focus trap, × close (aria "Fechar"), click on backdrop closes.

### 3.4 KPI cards (8, grid 4×2)
Each card: icon, title, big number, optional rate block (rate + label), variation line (`↑ x,x%` / `↓ x,x%` red when negative / `Novo movimento` / `Sem variação` / `Estado atual`), footnote (`vs. período anterior` default). Tooltip (`title`) = detail text. Percent format `0,0%` (comma decimal). Previous period = same-length window immediately before.

| # | Title | Value | Rate | Footnote / variation | Tooltip (verbatim) | Link |
|---|---|---|---|---|---|---|
| 1 | `Impressões do Totem` | count of prints in period | impressions ÷ coupons (only if flow complete & >0; else `—`) label `do fluxo da loja`; extra note in amber: `Informe o fluxo de todas as lojas/dias selecionados` or `Fluxo informado como zero` | vs previous prints | `Impressões ÷ cupons fiscais das mesmas lojas e datas. A taxa fica indisponível se o fluxo estiver incompleto ou zerado. Não confirma saída física do papel.` | — |
| 2 | `Novos Cadastros` | new contacts in period | contacts ÷ prints, `das impressões` | vs previous contacts | `Novos cadastros ÷ impressões do Totem. Contatos repetidos não são novos cadastros.` | — |
| 3 | `Impressões sem cadastro` | prints with choice NAO | NAO ÷ prints, `das impressões` | vs previous NAO | `Impressões com resposta NÃO ÷ total de impressões. Não inclui a opção JÁ SOU CADASTRADO nem jornadas antigas sem resposta.` | — |
| 4 | `Impressões já cadastrados` | prints with choice CADASTRADO | ÷ prints, `das impressões` | vs previous | `Impressões de quem escolheu JÁ SOU CADASTRADO ÷ total de impressões do Totem.` | — |
| 5 | `Ofertas Ativas` | promotions active today | — | `Estado atual` / `{n} itens vigentes hoje` | `Promoções ativas hoje nas lojas selecionadas, independentemente do período histórico.` | `/admin/promotions` |
| 6 | `Lojas Monitoradas` | active stores in selection | — | `Estado atual` / `Lojas ativas na seleção` | `Lojas cadastradas e ativas nas configurações.` | `/admin/stores` |
| 7 | `Totens Ativos` | `{ativos}/{cadastrados}` + 5 kiosk illustrations (green = active, grey = inactive) | — | `Estado atual` / `Habilitados / cadastrados` | `Habilitação administrativa. Não indica conexão em tempo real. Simulações não são dispositivos físicos.` | `/admin/totem` |
| 8 | `Contatos Captados` | CRM base (not deleted) accumulated until period end | — | vs base at previous end | `Base CRM não excluída das lojas selecionadas, acumulada até o último dia do período; inclui outras origens do CRM.` | `/admin/clients` |

Icons: eye, userplus, eye, refresh, tag, store, device, users.

### 3.5 Charts & cards (body)
1. **Evolução de impressões e cadastros** — action `Ver detalhes →` (opens details modal). Legend `● Impressões` (green) `● Novos cadastros` (blue). SVG line chart (550×205): X = days (label `dd/mm`, ~7 labels), Y = count with 5 gridlines (ceil to multiple of 4, min 4). Impressions line `#008b52` with area fill `#dff4e9`; contacts line `#5687d2`; point tooltips `{dd/mm} · {n} impressões · {m} cadastros`. Empty overlay: `Sem movimento no período`.
2. **Funil de conversão do Totem** — 4-step SVG funnel trapezoids; rows: count + label + % of impressions: `Impressões`, `Responderam`, `Aceitaram cadastro`, `Novos contatos`. Footnote: `{n} respostas “Já sou cadastrado”. Cadastros históricos podem não ter vínculo individual com a impressão.`
3. Right column:
   - **Desempenho por loja** (id `lojas`), action `Ver todas →` (details modal). Ranking top 5: position number, name, horizontal bar (relative to leader), impressions count; clicking a row filters by that store (title `Filtrar {nome}`). Empty: title `Sua rede começa aqui`, text `Cadastre uma loja para acompanhar resultados.`, link `Começar agora →` (`/admin/settings`).
   - **Comportamento dos clientes** (info: `Distribuição das respostas que antecedem a impressão. Jornadas sem resposta aparecem separadamente.`) — donut (conic gradient) with center `{respostas}` / `respostas`; legend rows with %: `Aceitaram cadastro`, `Já cadastrados`, `Não quiseram cadastrar`, `Sem resposta`.
   - **Top insights e ações recomendadas** (bulb icon, id `insights`) — up to 4 linked rows (icon tone, title, body, `›`):
     - per store without offer: `{loja} está sem oferta vigente` / `Publique uma promoção para manter o Totem abastecido.` → `/admin/promotions` (amber, tag)
     - per inactive kiosk: `{totem} está inativo` / `Confira a habilitação nas configurações da loja.` → `/admin/settings` (blue, device)
     - peak hour: `Maior movimento às {HH}h` / `{n} solicitações de impressão no período selecionado.` → `#horarios` (purple, clock)
     - leader: `{loja} lidera as impressões` / `{n} impressões e {m} novos contatos.` → `#lojas` (green, trend)
     - Empty: `Pronto para gerar resultados` / `Publique ofertas e teste uma impressão na Simulação Totem.` / `Começar agora →` (`/admin/totem`).
4. Bottom row:
   - **Interações por horário** (id `horarios`; info `Solicitações de impressão agrupadas pela hora de Brasília, inclusive as que não tiveram resposta de cadastro.`) — vertical bar chart by hour; shows 06h–21h unless there's activity outside; labels every 3h (`06h`, `09h`…); value above bar; tooltip `{h}h · {n} impressões`. Footnote `Solicitações de impressão · horário de Brasília`.
   - **Engajamento por dia e loja** (info `Total de solicitações por dia da semana, somando o período selecionado.`) — heatmap: rows = stores (max 6), columns `Seg Ter Qua Qui Sex Sáb Dom`; cell tooltip `{loja} · {Segunda…Domingo}: {n} impressões`; scale `Baixo ▢▢▢▢▢ Alto`. Empty: `Cadastre suas lojas para acompanhar o engajamento.`

### 3.6 Modal "Resultados do período"
- Sub: `{dd/mm} a {dd/mm} · {Todas as lojas | loja}`
- Table: `Dia | Impressões | Novos cadastros` (one row per day).
- Button `Exportar comparação por loja` (same CSV).

---

## 4. Promoções — `/admin/promotions`

Categories (fixed list): `Açougue`, `Bebidas`, `Hortifruti`, `Padaria`, `Mercearia`, `Limpeza`, `Frios e Laticínios`, `Bombonieri`, `Outros`. Auto-guess by keywords when importing (default `Mercearia`).

### 4.1 Header
- H1 `Promoções`; subtitle `Importe, confira, publique e gerencie suas ofertas.`

### 4.2 Action panel (buttons, green except last)
1. `IMPORTAR PLANILHA` → opens draft panel in IMPORT mode.
2. `IMPORTAR RELATÓRIO ERP (PDF)` → opens file picker (`application/pdf,.pdf`) directly.
3. `INCLUIR MANUALMENTE` → draft panel in MANUAL mode.
4. `BAIXAR PLANILHA MODELO` (dark `#24473a`) → downloads `/modelos/OfertaHub_MODELO_Importacao_Promocoes.xlsx`.
- Status notice (green box) below, e.g.:
  - `Lendo planilha...` → `{n} itens encontrados. Ajustando descrições e setores com IA...` → `IA concluída com {model}. Pronto para conferência.` / `Importado. Revise as informações.` / `Importado. IA não concluiu a normalização: {erro}`
  - `Lendo relatório do ERP e identificando promoções...` → `{n} promoção(ões) identificada(s) no relatório. Confira antes de publicar.` / `Erro: {msg}` (e.g. `Nenhuma promoção foi identificada no relatório.`, `Não foi possível interpretar o PDF.`)
  - `Publicando promoção...` → `Promoção publicada com sucesso em {n} loja(s).` / `Erro ao publicar: {msg}`
  - `Selecione pelo menos uma loja e preencha nome, início e fim da promoção.`
  - `Oferta excluída definitivamente.` / `Erro ao atualizar promoções: {msg}`

### 4.3 Processing overlay (full screen, blurred backdrop)
Spinner + `Processando informações` + message:
- PDF: `Aguarde enquanto o OfertaHub identifica as promoções, datas e produtos do relatório e a IA corrige os nomes.`
- Normalizing: `Aguarde enquanto a IA processa as informações, corrige os nomes dos produtos e organiza as categorias.`
- Publishing: `Aguarde enquanto o OfertaHub publica as ofertas nas lojas selecionadas.`

### 4.4 Draft panel (IMPORT / MANUAL)
- Title: `Importar oferta via planilha` or `Incluir oferta manualmente`.
- Fields (grid 1.2fr 2fr 1fr 1fr):
  - `Loja(s)` — MultiStorePicker (dropdown with checkboxes): summary text `Selecione uma ou mais lojas` / single name / `{n} lojas selecionadas` / `TODAS AS LOJAS`; first option checkbox `TODAS AS LOJAS`; empty `Nenhuma loja ativa cadastrada.`; invalid → red 2px border.
  - `Nome da oferta` — text, placeholder `ESCREVA O NOME DA OFERTA`, required ≥3 chars.
  - `Início` — date, required. `Fim` — date, required. Invalid fields get red border `#d92d20` (no text message).
  - MANUAL only: `Quantidade de itens (1 a 99)` — number, default `1`, clamp 1–99.
- Buttons: `Cancelar` (neutral) + `SELECIONAR PLANILHA` (IMPORT: validates then opens `.xlsx,.xls,.csv`) or `CRIAR ITENS` (MANUAL: creates N blank rows).
- Spreadsheet column detection by header regex: description (`desc|produto|item|nome`), price (`preço|valor|oferta`), SKU (`sku|cod`), unit (`unid|und|medida`), sector (`setor|categoria|depart`). Then POST `/api/normalize` (Gemini) to fix names/categories.

### 4.5 Report (PDF) review panel
- Title `Promoções identificadas no relatório`; text `Selecione a loja de destino e as promoções que deseja publicar em lote, ou abra uma delas para revisar item por item.`
- `Lojas de destino` multi-store picker.
- Rows: checkbox (default checked) | **{nome}** + `{dd/mm/aaaa} até {dd/mm/aaaa}` | `{n} produtos` | `REVISAR` (loads into item editor) | `REMOVER` (red outline).
- Button `PUBLICAR SELECIONADAS` / `Publicando...`. Success `{n} promoção(ões) publicada(s) em {m} loja(s) com sucesso.`; error `Selecione pelo menos uma loja que receberá as ofertas.`

### 4.6 Item editor (draft items)
- Header: **{nome}**, `Loja(s): {lista | Todas as lojas | Nenhuma selecionada} · Vigência: {início} até {fim} · {n} itens`
- Actions: `+ INSERIR ITEM` (outline green), `Cancelar`, `PUBLICAR OFERTA` (`Ajustando com IA...` / `Publicando...`).
- Table columns: `Original ERP` (read-only; "Item manual" for manual) | `Descrição OfertaHub` (input) | `Categoria` (select) | `Preço` (number step 0.01) | `Un.` (text, uppercased; default `UN`) | 🗑 (title "Excluir item").

### 4.7 "Promoções publicadas" list
- Title `Promoções publicadas`; sub `Ofertas inativas permanecem salvas até você excluí-las.`
- Tabs (pill buttons, active `#08a943` white): `ATIVAS` (default; active today), `PROGRAMADAS` (start > today), `INATIVAS` (ended or inactivated). No counts shown.
- Auto-refresh every 60s.
- Row card (click to expand; active rows bg `#f4fbf6`; selected border 2px green): **{nome}** + `Loja: {loja} · Publicada em {dd/mm/aaaa hh:mm:ss}` | `Vigência` `{início} até {fim}` | `Itens` {n} | status chip `Ativa`/`Programada`/`Inativa` | ▾/▴.
- Expanded editor:
  - `Salvar / replicar para lojas` (multi-store picker; preselected with promo store), `Nome`, `Início`, `Fim`.
  - Buttons: `Salvar nas lojas selecionadas` (`Salvando…`), `Inativar` (if active/scheduled) or `Reativar` (if inactive), `EXCLUIR` (red; browser confirm `Excluir definitivamente a oferta "{nome}"?`).
  - Messages: `Selecione pelo menos uma loja.`, `Confira nome e vigência da oferta.`, `Oferta salva em {n} loja(s). A oferta original é mantida.`, `Erro: {msg}`.
  - Items table: `SKU | Descrição | Categoria | Preço | Un. | Ação` (button `Excluir`).
- Empty: `Nenhuma promoção nesta aba.`

### 4.8 Modal "Reativar oferta"
- Text `Informe a nova vigência de **{nome}**.`; `Início` (default today), `Fim` (min = início); buttons `Cancelar`, `Salvar e reativar`. Error `A data final não pode ser anterior à inicial.`

---

## 5. Clientes / Contatos — `/admin/clients`

Nav label "Clientes", page title "Contatos".

### 5.1 Header
- H1 `Contatos`; subtitle `Base de clientes, relacionamento, segmentação e campanhas do OfertaHub.`
- Right actions: select store filter (`Todas as lojas` + stores), outline `Configurar boas-vindas`, outline `Importar contatos`, green `+ Nova campanha`.
- Notice bar for messages (`Mensagem enviada no simulador para {n} contato(s).`, `Nenhum contato ativo com consentimento foi encontrado.`, `Mensagem agendada para {data}.`, `Erro: escolha data e horário para o agendamento.`, `Lista criada com sucesso.`, `Mensagem adicionada à conversa.`, `Mensagem de boas-vindas salva.`, `Erro: {msg}`).

### 5.2 KPI cards (6 in a row; label, green value, note)
| Label | Value | Note |
|---|---|---|
| `Total de contatos` | all clients | `base captada` |
| `Novos 72h` | created ≤72h ago | `aguardando boas-vindas` |
| `Ativos` | status active | `{x.x%} da base` |
| `Consentimento` | consent = true | `{x.x%} da base` |
| `Conversão hoje` | SIM ÷ today's print events (`0.0%` format, dot decimal) | `{n} SIM / {m} interações` |
| `Recorrência hoje` | CADASTRADO ÷ today's events | `{n} já cadastrados` |

### 5.3 Contacts table (left panel, ~1.65fr)
- Tabs with counts: `Todos ({n})`, `Novos ({n})` (≤72h), `Ativos ({n})` (active and not new), `Inativos ({n})`, `Listas ({n})`. Active tab: green underline 3px, bg `#effaf3`.
- Search input `Buscar contato...` (name, WhatsApp, tags) — hidden on Listas tab.
- Bulk bar: `Selecione contatos para ações em massa.` / `{n} contato(s) selecionado(s)` + select `AÇÕES EM MASSA`: `Inativar selecionados`, `Inserir em lista` (opens modal), `Excluir selecionados` (confirm `Excluir {n} contato(s)?`).
- Columns: [checkbox select-all-visible] | `Nome` (bold name + `{dd/mm/aaaa}` + ` · Novo` if new) | `WhatsApp` (`(DD) DDDDD-DDDD`) | `Origem` (`Totem` / `Importação` …) | `Status` (chip `● Ativo` green / `● Inativo` red) | `Tags` (first 2, comma, or `—`) | `Ações` (✎ Editar, 🗑 Excluir red).
- Row click → opens conversation panel; selected row bg `#f2fbf5`.

### 5.4 Conversation simulation panel (right, ~.75fr, min 350px)
- Empty: `Selecione um contato para abrir a simulação da conversa.`
- Header: **{nome}** (22.5px/900), `{WhatsApp} · {loja}`.
- Message list (bg `#fbfcfb`): outgoing right-aligned bubble `#dcf8e5`, incoming left white; each with body and status label below (`draft|queued|sent|delivered|read|failed|received`).
- Composer: input `Digite uma mensagem...` (Enter sends) + green `➤` button → queues outgoing message (status `queued`).

### 5.5 Listas tab
- Header **Listas de envio** / `Um contato pode participar de várias listas.` + `+ NOVA LISTA`.
- Two columns: list buttons (**{nome}**, `{n} contatos`) | detail: H3 {nome}, `{descrição | Sem descrição}`, buttons `+ Adicionar contatos`, `Excluir lista` (red text; confirm `Excluir esta lista?`); member rows **{nome}** {WhatsApp} + `Remover`. Empty detail: `Clique em uma lista para consultar seus contatos.`

### 5.6 Modals (white, radius 16, max 760px, backdrop click closes)
- **Nova campanha**: `Nome da campanha` (placeholder `Ex.: Quinta da Carne`); `Lista` select (`Todos os contatos da loja/filtro` + `{lista} ({n})`); AI box (bg `#f1f8f3`): **FAZER CAMPANHA COM IA**, `Informe a campanha, data e produtos.`, `Contexto da campanha` textarea (max 6000), button `Gerar copy com IA` / `Criando copy...` (disabled when empty), error alert; `Mensagem` textarea; `Data e hora para agendar (opcional)` datetime-local; buttons `Cancelar`, `AGENDAR MENSAGEM`, `ENVIAR`. Validation: `Informe nome e mensagem da campanha.`, `Cadastre uma loja antes de criar campanhas.` Sending targets only active contacts with consent (simulator, no real WhatsApp).
- **Configurar mensagem de boas-vindas**: `Use **[NOME]** e **[LOJA]**.`; `Loja` select; `Mensagem` textarea (default: `Olá [NOME], agradecemos pela visita no [LOJA] e ficamos felizes que você queira receber nossas ofertas em primeira mão. Em breve você receberá as ofertas.`); buttons `MELHORAR COM IA` (`Melhorando...`) and `SALVAR MENSAGEM`.
- **Importar contatos**: outline link `Baixar modelo padrão` (`/modelos/OfertaHub_MODELO_Importacao_Contatos.xlsx`); `Loja` select; file input `.xlsx,.xls,.csv` (columns NOME/Nome, WHATSAPP/TELEFONE, TAGS split by `, ; |`; rows need name and ≥10 digits); `{n} contato(s) válido(s)`; buttons `Cancelar`, `Importar` (source "Importação", consent true).
- **Nova lista**: `Nome da lista` (max 120), `Descrição` (max 500), help `Marque contatos individualmente ou selecione todos. Você também pode criar a lista vazia e adicionar contatos depois.`, `Buscar contatos para a lista` (placeholder `Nome ou WhatsApp`), buttons `Selecionar todos os resultados`, `Limpar seleção`, **{n} selecionados**, checkbox list (**nome** WhatsApp · loja), empty `Sem contatos cadastrados. A lista pode ser criada vazia.`; errors `Informe o nome da lista.`, `Cadastre uma loja primeiro.`, `Não foi possível criar a lista.`; buttons `Cancelar`, `Criar lista` / `Criando…`.
- **Adicionar contatos — {lista}**: `Selecione vários contatos. São exibidos somente os que ainda não fazem parte desta lista.`; checkbox list; button `INCLUIR SELECIONADOS ({n})`.
- **Inserir selecionados em lista**: `{n} contato(s) selecionado(s).`; `Lista existente` (`Selecione...`), `ou`, `Criar nova lista` (placeholder `Nome da nova lista`); button `INCLUIR SELECIONADOS`.
- **Editar contato**: `Nome`, `WhatsApp` (mask), `Status` toggle `ATIVO` (green) / `INATIVO` (red), `Tags` (comma separated), `Observações` textarea; button `Salvar`.
- **Excluir contato**: `Tem certeza que deseja excluir **{nome}**?`; red button `SIM, EXCLUIR` (soft delete/archive).

---

## 6. Totens — `/admin/totem` (OperationsView kind="totem")

### 6.1 Header
- Eyebrow `GESTÃO DA SUA REDE`; H1 `Totens`; subtitle `Sua operação, seus dispositivos e a experiência do cliente.`
- Actions: secondary `▷ Simular Totem` (`/admin/totem/simular`), primary `+ Novo Totem / gerenciar` (toggles manage mode; becomes `Voltar ao painel`).

### 6.2 Filters (shared with Lojas)
- `Loja` (`Todas as lojas` + stores), `De` date (default today−29), `Até` date (today), `Origem` (`Todas as origens`, `Totem físico`, `Simulação`, `Histórico anterior`); right hint `Datas e horários de Brasília`.
- Error `Escolha um intervalo válido de até 366 dias.`; loading `Atualizando indicadores…`. Auto refresh 30s / focus / storage event.

### 6.3 Stat cards (`.oh-stat`, ↗ icon, colored top border)
| Label | Value | Note | Tone |
|---|---|---|---|
| `Totens instalados` | kiosks (store filter) | `Dispositivos cadastrados` | green |
| `Impressões` | prints | `Solicitações no período` | blue |
| `Novos cadastros` | new contacts | `Captados pelo Totem` | green |
| `Conversão` | contacts ÷ prints (`—` if 0) | `Cadastros ÷ impressões` | amber |
| `Totens habilitados` | `{ativos}/{total}` | `Habilitação administrativa` | purple |

### 6.4 "Meus Totens" card
- Pill `{n} dispositivos`; text `Atualização automática a cada 30 segundos. Habilitação e última comunicação aparecem separadamente.`
- Device row: KioskArt illustration (90×160; grey when inactive), H3 name, pill `Habilitado` / `Inativo` (grey), store name, `Última comunicação: {data hora} | Sem registro`, `**{n}** impressões · **{m}** novos cadastros`, buttons `Configurar layout` (opens per-device DisplayEditor with `← Voltar aos Totens`) and `Simular →`.
- "Instalar no equipamento" collapsible (StationAdminControls):
  - Text `Abra o aplicativo OfertaHub Totem no equipamento e use um código de instalação. É diferente do código permanente do Totem.`
  - Button `Gerar código de instalação` → read-only code input, `Válido até {hh:mm:ss}. Um equipamento por Totem.`, `Copiar código` (`Código copiado.` / `Selecione o código acima e copie manualmente.`).
  - Button `Liberar para troca de equipamento` (confirm `Desvincular o equipamento atual? Ele deixará de operar até uma nova ativação.`) → `Equipamento liberado. Gere um novo código de instalação.`
- Empty: `Nenhum Totem cadastrado. Use Novo Totem / gerenciar para começar.`
- Right stack: bar cards **Impressões por Totem**, **Novos contatos por Totem** (empty: `Sem registros para este filtro.`); note `{n} impressões sem dispositivo identificado no período. Simulações antigas não podem ser atribuídas a um Totem com segurança.`

### 6.5 "Padrão visual da loja"
- Text `Configure o layout usado pela simulação e pelos dispositivos sem personalização própria.` + DisplayEditor (section 9.1).

### 6.6 Bottom cards
- **Atividades recentes**: last 5 prints, green dot, `Impressão na simulação` / `Solicitação de impressão`, `{loja} · {data hora}`. Empty `Sem atividades no período.`
- **Atenção à operação**: `{n} Totens inativos.`, `Sem telemetria de papel, conectividade contínua ou manutenção. Confira o equipamento na loja.`, button `Gerenciar dispositivos` (manage mode).

### 6.7 Manage mode
- Renders StructureManager on the Totens tab (section 9.2).

---

## 7. Simulação Totem — `/admin/totem/simular`
- H1 `Simulação Totem`; sub `Pré-visualização das ofertas vigentes. Não depende de um Totem físico cadastrado.`
- Selects: `Simular loja` (stores; from `?store=`), `Totem da simulação` (kiosks of that store + `Padrão da loja · sem dispositivo`; from `?kiosk=`).
- Stage (bg `#f4f7f5`, border, radius 16): phone-like frame 9:16, max 430px wide, dark bezel `#10271a`, radius 28, containing iframe `/kiosk?previewStore={id}&previewKiosk={id}` (title "Simulação vertical do Totem").
- Loading `Carregando...`; no store: H2 `Cadastre uma loja para usar a simulação` + `A simulação utiliza a identidade visual e as promoções vigentes da loja escolhida.`; error text.
- Simulated prints are recorded with origin "simulation".

---

## 8. Lojas — `/admin/stores` (OperationsView kind="stores")
- Eyebrow `GESTÃO DA SUA REDE`; H1 `Lojas`; subtitle `Compare resultados e acompanhe cada unidade.`
- Action: `+ Nova loja / gerenciar` ↔ `Voltar ao painel` (manage mode → StructureManager Lojas tab, see Novaloja screenshot).
- Same filters as 6.2.
- Stats: `Lojas na seleção` (`Unidades ativas`), `Impressões` (`Solicitações no período`), `Novos cadastros` (`Captados pelo Totem`), `Conversão` (`Cadastros ÷ impressões`).
- **Desempenho por loja** card (pill `{n} unidades`) — table: `Loja` (logo or ▤ icon + name + address `rua · cidade · UF`) | `Impressões` | `Cadastros` | `Conversão` (pill %) | `Totens` (active count) | `Ações` (`Editar →` → manage mode). Empty `Nenhuma loja ativa. Cadastre sua primeira unidade para acompanhar o desempenho.`
- Right: bar cards **Impressões por loja**, **Novos cadastros por loja**.
- **Evolução de impressões e cadastros** — legend `● Impressões` `● Cadastros`; SVG polyline (650×200, 4 gridlines), start/end date labels `dd/mm/aaaa`.
- **Distribuição das impressões** — ring/donut 150px with total + `impressões`; legend per store with %.

---

## 9. Shared components

### 9.1 DisplayEditor (Totem layout) — used in Totens page and Configurações › Totens
Left card **Identidade do Totem**:
- Sub: `Padrão da loja para a simulação e totens sem layout próprio.` (or `Personalização deste dispositivo.` per kiosk).
- `Loja` select (disabled when editing a specific kiosk).
- `Composição` select: `Clássico · destaque nas ofertas` (classic, default), `Essencial · fundo claro` (minimal), `Impacto · fundo escuro` (contrast).
- `Título principal` (max 48; default `OFERTAS DO DIA`).
- `Mensagem de abertura` (max 160; default `Confira as ofertas que preparamos para você.`).
- `Texto do botão` (max 48; default `IMPRIMIR OFERTAS`).
- `Cor principal` (color; default `#078738`), `Cor de apoio` (color; default `#0bb34b`).
- `Logo da loja` file (png/jpeg/webp) → `Logo enviada. Salve o layout para aplicar.`; link-button `Usar logo padrão da loja` when custom logo set.
- Button `Salvar layout do Totem` / `Salvando…`. Messages: `Preencha o título e o botão.`, `Layout salvo. O Totem recebe a alteração na próxima atualização.`, `Não foi possível ler o layout. Execute o SQL V2.1.8 no Supabase.`
Right card **Prévia do layout**: device mock (max 360px, 11px bezel `#253943`, radius 25) with bg = primary (classic) / `#f7faf8` (minimal) / `#16232d` (contrast); logo (store or OfertaHub) in white box; title, message, button (bg secondary, text auto-contrast `#102c20` or white); caption `Prévia visual do layout salvo`. Below: primary `▷ Simular Totem` (link to simular with store/kiosk).
Stored per (store, device_key=`default`|kioskId) in `display_settings`; also stores weekly hours.

### 9.2 StructureManager (Empresa / Lojas / Totens)
Tab buttons: `Empresa`, `Lojas`, `Totens` (active: bg `#e6f7ed`, green border). Loading `Carregando configurações...`. Notice (red when starts with "Erro").

**Empresa tab**: header **Empresa** / `{n} empresa(s) cadastrada(s)`; `+ Incluir Empresa` only if none. Collapsible card (title trade name, subtitle legal name, ▼/▲). View fields: `CNPJ`, `Razão Social`, `Nome Fantasia`, `E-mail`, `Telefone`, `WhatsApp`, `CEP`, `Endereço`, `Cidade/UF`; buttons `EDITAR`, `EXCLUIR`. Form: `CNPJ` (mask `00.000.000/0000-00`, alphanumeric-ready) + `Consultar CNPJ` (`Consultando...`), `Nome Fantasia`, `Razão Social`, `E-mail *` (required, red border when empty), `Telefone` (phone mask), `WhatsApp *` (required), `CEP`, `Endereço`, `Número`, `Complemento`, `Bairro`, `Cidade`, `UF` (2 chars uppercase). Buttons `Cancelar` + `Salvar alterações` / `Salvar empresa`. Messages: `CNPJ consultado. Preencha obrigatoriamente E-mail e WhatsApp.`, `Erro: E-mail e WhatsApp são obrigatórios.`, `Erro: informe ou consulte o CNPJ.`, `Empresa salva.`, `Empresa criada.`

**Lojas tab**: **Lojas** / `{n} unidade(s) cadastrada(s)`; `+ Nova Loja` (if no company: `Cadastre a empresa antes de cadastrar uma loja.`). View: `Empresa (Razão Social)`, `Razão Social da Loja`, `Nome Fantasia`, `CNPJ`, `Telefone`, `WhatsApp`, `CEP`, `Endereço`, `Cidade/UF`, `Cor prevalecente`, `Cor secundária`, logo or `Logo` = `Padrão OfertaHub`. Form **Cadastrar nova loja**: `CNPJ` + `Consultar CNPJ`; grid 3 cols: `Empresa (Razão Social)` select, `Razão Social`, `Nome Fantasia`, `Telefone`, `WhatsApp`, `CEP`, `Endereço`, `Número`, `Complemento`, `Bairro`, `Cidade`, `UF`, `Cor prevalecente` (swatch button `#078738`), `Cor secundária` (`#0bb34b`), `Logo do Totem` (png/jpeg/webp/svg; edit mode shows preview + `Remover logo`). Selected logo note `Logo selecionada: {arquivo}`. Buttons `Cancelar`, `Criar loja` / `Salvar alterações`. Messages: `CNPJ consultado. Confira Razão Social e informe o Nome Fantasia da unidade.`, `Erro: informe empresa, Razão Social e Nome Fantasia.`, `Erro: informe Razão Social e Nome Fantasia.`, `Loja criada.`, `Loja salva.` CNPJ API errors: `Informe um CNPJ completo.`, `CNPJ deve conter 14 posições.`, `CNPJ não encontrado na base de consulta.`, `Não foi possível consultar o CNPJ agora.`, `Serviço de consulta de CNPJ indisponível no momento.`
- Color picker modal **Selecione a cor**: native color input (120px tall), `HEX` field, `Cancelar`, `SALVAR COR`.

**Totens tab**: **Totens** / `{n} dispositivo(s) cadastrado(s)`; `+ Novo Totem` (if no store: `Cadastre uma loja antes de cadastrar um Totem.`). Card title = name, subtitle `{loja} · Código {code}` or `{loja} · Aguardando ativação`, badge `ATIVO` (green) / `INATIVO` (red). View: `Empresa`, `Loja`, `Nome`, `Código` (`Será gerado na ativação`), `Impressora`, `Tela` (`15.6"`), `Posição` (`Vertical`/`Horizontal`), `Status`. Buttons: `ATIVAR TOTEM` (if inactive), `EDITAR`, `EXCLUIR`. New form **Cadastrar novo Totem**: `Nome do Totem`, `Loja (Nome Fantasia)`, `Modelo da impressora` (`Epson TM-T20X` default, `Elgin i9`, `Bematech MP-4200 TH`), `Polegadas do Totem` (default `15.6`), `Posição` (`Vertical` default / `Horizontal`); note `O Totem será criado INATIVO e sem código. O código será gerado somente após a ativação/licenciamento.`; buttons `Cancelar`, `Cadastrar Totem` → `Totem cadastrado como inativo.` Edit form: `Nome`, `Loja (Nome Fantasia)`, `Impressora`, `Polegadas`, `Posição`, `Código do Totem` (read-only) → `Totem salvo.`
- Modal **Ativar Totem**: warning `AMBIENTE DE HOMOLOGAÇÃO — nenhuma cobrança real será realizada nesta etapa.`; `Plano` (`Plano Mensal` / `Plano Anual`); `Forma de pagamento` (`PIX`, `Cartão de crédito`, `Cartão de débito`); buttons `Cancelar`, `CONFIRMAR ATIVAÇÃO DE TESTE` → `Totem ativado em homologação. Código gerado: {code}`.
- Modal **Confirmar exclusão**: `Excluir **{nome}**?`; `NÃO`, `SIM, EXCLUIR` → `Cadastro excluído com sucesso.`

### 9.3 KioskArt
SVG illustration (90×150) of a kiosk: dark screen with "%" header, lines, printer slot with receipt; green `#12a36b` when active, grey `#b5bec4` when inactive.

---

## 10. Configurações — `/admin/settings`

### 10.1 Header
- Eyebrow `PREFERÊNCIAS DA OPERAÇÃO`; H1 `Configurações`; subtitle `Organize sua empresa e personalize cada ponto de contato.`
- Right: `Loja de referência` select (stores; drives hours, welcome message).
- Tabs (underline style, active `#13935e` with bg `#edf8f2`): `Geral`, `Totens`, `Marketing`, `Usuários`, `Integrações`, `Segurança`, `Planos`.
- Shared feedback `.oh-alert` (role status), e.g. `Não foi possível concluir.`

### 10.2 Geral
Row 1 (3 cards):
- **Dados da empresa** — `Informações cadastrais da sua operação.`; fields `Nome da empresa`, `Razão social`, `CNPJ`, `Telefone`, `WhatsApp`, `E-mail` (plain inputs, no mask here); button `Salvar alterações` (validation `E-mail e WhatsApp são obrigatórios.`, success `Dados da empresa salvos.`); link `Endereço e dados completos ↓` (anchor `#estrutura`). No company: `Cadastre sua empresa na estrutura abaixo.`
- **Suas lojas** — link `Gerenciar →` (`/admin/stores`); up to 4 rows: H3 name, `{endereço · cidade · UF}` or `Endereço não informado`, logo thumb. Empty `Cadastre uma loja na estrutura abaixo.`
- **Horário de funcionamento** — `Agenda de referência da loja. Não bloqueia a impressão.`; 7 rows `Segunda`…`Domingo`: checkbox open (accent `#12a96d`), time from (default 08:00), time to (default 20:00) (disabled when closed); button `Salvar horários` → `Horários salvos para a loja selecionada.`; error `Informe abertura anterior ao fechamento para cada dia aberto.`
Row 2 (3 cards):
- **Impressão do Totem** — `Lista completa das ofertas vigentes. O diálogo de impressão abre após a resposta do cliente.`; `Testar impressão →` (`/admin/totem/simular`).
- **Relacionamento e marketing** — `Mensagem de boas-vindas e criação de campanhas.`; `Configurar marketing →` (switches tab).
- **Integrações** — `Veja a configuração da IA e os canais disponíveis.`; `Ver integrações →`.
Row 3: **Estrutura da empresa** (id `estrutura`) — StructureManager (Empresa tab).

### 10.3 Totens
DisplayEditor + card **Cadastro e ativação** with StructureManager on Totens tab.

### 10.4 Marketing
- **Mensagem de boas-vindas** — `Loja: {loja | Selecione uma loja}. Use [NOME] e [LOJA].`; `Mensagem` textarea; `Salvar mensagem` (disabled if empty) → `Mensagem salva. O envio depende do canal de mensagens conectado.`
- **Campanhas e listas** — `Crie públicos, escreva com IA e acompanhe suas campanhas no módulo Clientes.`; primary `Abrir campanhas →` (`/admin/clients`). Sub-heading **Consentimento** — `O cadastro no Totem pede autorização para receber ofertas. O padrão é preservado em todos os layouts.`

### 10.5 Usuários
- **Administrador da empresa** — pill `Conta atual`; H3 display name or `Administrador`; email or `Carregando conta…`; `Acesso à empresa, às suas lojas e aos dispositivos vinculados.`; `Nome de exibição` (max 80); `Salvar perfil` → `Nome atualizado.` / `Informe seu nome.`
- **Modelo de acesso** — `1 usuário → 1 empresa → várias lojas e Totens.`; `Esta versão possui um administrador por empresa. Convites e papéis de equipe ainda não fazem parte do modelo atual.`; `Gerenciar segurança da conta →`.

### 10.6 Integrações
- **Inteligência artificial** — pill `Chave configurada` / `Configuração pendente` / `Consultando configuração`; `Gemini · {model | —}` (screenshot: `Gemini · Seleção automática`); `A chave fica no servidor, em GEMINI_API_KEY no .env.local. Reinicie o servidor após alterar. A presença da chave não comprova crédito ou acesso ao provedor.`; error `Não foi possível consultar a configuração da IA.`; buttons `Verificar configuração`, `Criar copy com IA →`.
- **ERP e importação** — pill `Importação de arquivos`; `Importação de produtos e ofertas por PDF/planilha. Sincronização automática com ERP ainda não conectada.`; `Importar promoções →`.
- **Canais de mensagens** — grey pill `Envio externo não conectado`; `As campanhas e mensagens de boas-vindas ficam no sistema. WhatsApp/Meta e e-mail precisam de uma integração de envio antes de comprovar entrega.`; `Gerenciar mensagens →`.

### 10.7 Segurança
- **Alterar senha** — `Conta: {email}`; `Nova senha` (min 8), `Confirmar senha`; `Salvar nova senha` → `Senha alterada.` / `Use pelo menos 8 caracteres e confirme a mesma senha.`
- **Sessões** — `Encerrar outras sessões` → `As outras sessões foram encerradas.`
- **Autenticação em duas etapas** — `Use um aplicativo autenticador para proteger o acesso.`; if verified factor: pill `Autenticador ativo` + `Remover` (→ `Autenticador removido.`); else `Configurar autenticador` → `Leia o QR code e confirme o código.` + QR image + `Código do autenticador` (6 digits) + `Confirmar código` → `Autenticador ativado.`

### 10.8 Planos
- Card: pill `Ambiente atual`; H2 `OfertaHub · Homologação`; `Empresa com {n} lojas e {m} Totens cadastrados.`; `{k} Totens habilitados. As ativações atuais são de teste, sem cobrança real.`; `Gerenciar ativações →`.
- **Assinatura e pagamento** — `SaaS é o modelo definido para o produto. Cobrança, faturas e troca de plano dependem da futura integração de pagamento.`; `Nenhum valor ou plano comercial fictício é exibido.`; `Ver dispositivos →`.

---

## 11. Estação do Totem (activation) — `/totem`
- If station already activated (localStorage) → `/kiosk?station=1`.
- Layout: centered white card (max 550, radius 24) on gradient.
- Logo; eyebrow `ESTAÇÃO DO TOTEM` (green `#168651`, letter-spacing 2px).
- H1 `Vamos conectar este equipamento`
- Text: `No administrativo, abra **Totens → Instalar no equipamento → Gerar código de instalação**. O código é válido por 10 minutos.`
- Field `Código de instalação` (auto-uppercase, max 80, placeholder `Cole o código gerado no administrativo`, 19px).
- Button `Ativar este Totem` / `Conectando equipamento…` (`#0ba364`, disabled if empty).
- Errors: `Execute o SQL V2.2.0 antes de ativar este equipamento.`, `Não foi possível ativar o equipamento.`, or server message (box `#fff0eb`/`#a34429`).
- Footer: `Ative apenas no equipamento da loja. Não é necessário entrar com a conta administrativa.`

---

## 12. Kiosk — customer journey `/kiosk`

Modes:
- **Station mode** (`?station=1` / Electron `window.ofertaHubStation`): full-screen 9:16 (`.station-live`), data via `get_station_snapshot` (20s timeout).
- **Code mode**: `?code={código}` (persisted to localStorage `ofertahub_kiosk_code`).
- **Preview mode**: `?previewStore={id}&previewKiosk={id}` (used by admin simulation iframe).

Frame: always vertical 9:16 (`height:min(96dvh,960px)`), border 8–14px `#092d1d`, radius 28; page background = brand primary. Logo area occupies top 28% (store logo or OfertaHub logo on white). Footer identification (10px): `{loja} • Totem {code}`.

Data sync: realtime subscription on `promotions`, `promotion_items`, `stores`, `kiosks` (debounced 350ms) + fallback poll every 30s + on visibility.

Brand variables: `--brand-primary` (default `#078738`), `--brand-secondary` (`#0bb34b`, buttons), `--brand-button-ink` (auto-contrast).

### 12.1 System states
- Loading: `Carregando ofertas...`
- Error: H1 `Totem indisponível` + message (e.g. `Não foi possível carregar o Totem.`, `Código do Totem não informado.`, `Este dispositivo ainda não possui código de Totem.`, `Totem {code} não encontrado ou inativo.`, `Loja da simulação não encontrada ou inativa.`, `Ative o equipamento pela tela /totem.`, `Estação sem loja vinculada.`).
- No offers: H1 `Nenhuma oferta ativa agora` + `Cadastre uma promoção para esta loja no painel administrativo.`
- Top alert banner (fixed, `#fff0ed`/`#a12e20`) for sync errors: `Não foi possível salvar sua resposta. Tente novamente.`, `As ofertas foram atualizadas. Toque novamente para imprimir as ofertas atuais.`, `Não foi possível registrar esta impressão.`, `Aplique o SQL da atualização V2.1.9 no Supabase antes de imprimir.`, `Não foi possível preparar a impressão.`
- No dedicated offline screen; failures surface as the error state or alert banner.

### 12.2 Step HOME
- Title (big, 950 weight): `{display.title}` (default `OFERTAS DO DIA`) + line `{display.message}` (default `Confira as ofertas que preparamos para você.`).
- Primary button (94% width, 68–92px tall): `{display.button}` (default `IMPRIMIR OFERTAS`); `REGISTRANDO...` while syncing.
- Counter: `{n} oferta|ofertas • {m} itens`.
- Tap → snapshots all items of active promotions, generates journey id, goes to QUESTION. (Offers are not listed on screen — they are printed.)

### 12.3 Step QUESTION
- Title: `GOSTARIA DE RECEBER AS OFERTAS DIÁRIAS EM PRIMEIRA MÃO?`
- Three stacked buttons (secondary color): `SIM` → FORM; `NÃO` → finish("NAO") (records + prints); `JÁ SOU CADASTRADO` → finish("CADASTRADO") (records + prints).
- Inactivity timeout: 60s → reset to HOME (timer resets on any pointer/key).

### 12.4 Step FORM
- Top-left small button `← VOLTAR` → QUESTION.
- Title `RECEBA NOSSAS OFERTAS`.
- `Nome` — read-only input, placeholder `Toque aqui para digitar`, opens on-screen keyboard; valid ≥3 chars, max 40.
- `WhatsApp` — read-only, placeholder `(48) 99999-9999`, opens numeric keypad; mask `(DD) DDDDD-DDDD`; exactly 11 digits required.
- Consent checkbox (required): `Desejo receber ofertas e promoções desta loja pelo WhatsApp.`
- Primary button `{display.button}` (e.g. `IMPRIMIR OFERTAS`) disabled until name+phone+consent valid → finish("SIM").
- Inactivity timeout: 120s → HOME.
- Name keyboard panel (bottom overlay, border secondary color): heading `DIGITE SEU NOME`, value display; QWERTY keys `Q W E R T Y U I O P A S D F G H J K L Ç Z X C V B N M` + wide `ESPAÇO`, `APAGAR`, `OK` (disabled until ≥3 chars).
- Phone keypad: heading `DIGITE SEU WHATSAPP`, value display (placeholder `(  ) _____-____`), 3×4 grid `1–9`, `APAGAR`, `0`, `OK` (disabled until 11 digits).

### 12.5 finish(choice) — record + print behaviour
1. Station preflight (gets printer paper width 58/80mm).
2. Station mode: re-fetch offers; if changed → reset to HOME with alert `As ofertas foram atualizadas. Toque novamente para imprimir as ofertas atuais.`
3. Record journey (choice, name, phone, consent) via RPC (`record_kiosk_journey_v219` or station RPC); creates CRM contact when SIM.
4. Print: station → native `printReceipt`; browser → hidden iframe + `window.print()` (system print dialog). Station reports print status `submitted` / `failed` / `unknown`.
5. Go to SUCCESS; after **5 s** auto-reset to HOME (clears name/phone/consent).

### 12.6 Step SUCCESS
- Round ✓ icon (secondary color), H1 `PRONTO!`, `Suas ofertas estão sendo impressas.`, **`Boas compras!`**

### 12.7 Printed receipt (thermal, `lib/receipt.ts`)
- Page width 80mm (or 58mm), margin 0, Arial 9.5px black.
- Header: `OFERTAS DE HOJE` (16px centered).
- Line: `Ofertas válidas para hoje, dia {dd/mm/aaaa} ou enquanto durarem os estoques` (9px bold, Brasília date).
- Grouped by category in order of first appearance: category name UPPERCASE centered between dashed rules; each product row: description (left, wraps) + `R$ {0,00}/{unidade em minúsculas}` (right, bold, no-wrap). All items of all active promotions for the store are printed.

### 12.8 Layout variants (`display.layout`)
- **classic** (`Clássico · destaque nas ofertas`): frame background = brand primary, white text; counter/message text `#ffffffbf`; buttons secondary color.
- **minimal** (`Essencial · fundo claro`): page and frame `#f7faf8`, text `#173b2a`.
- **contrast** (`Impacto · fundo escuro`): page and frame `#16232d`, white text.
- Button text color auto-computed for contrast against secondary (`#102c20` or `#ffffff`).
- Station mode scales fonts with viewport height (e.g. home title `clamp(38px,6vh,110px)`, buttons min-height `clamp(70px,9vh,170px)`); ≥1100px tall screens get larger form/keyboard sizes.

---

## 13. Screenshot ↔ route map
| Screenshot | Route / state |
|---|---|
| `dashboard.png` | `/admin` (empty data, store "teste belino") |
| `Promocoes.png` | `/admin/promotions` default |
| `Promocoesitens.png` | `/admin/promotions` with "Incluir oferta manualmente" draft |
| `Clientes.png` | `/admin/clients` empty |
| `ClienteDados.png` | `/admin/clients` "Editar contato" modal + conversation panel |
| `Boasvindas.png` | `/admin/clients` "Configurar mensagem de boas-vindas" modal |
| `Configuraçoes.png` | `/admin/settings` › Geral |
| `ConfigTotem.png` | `/admin/settings` › Totens |
| `Markingconfig.png` | `/admin/settings` › Marketing |
| `ConfigIntegracoes.png` | `/admin/settings` › Integrações |
| `Lojas.png` | `/admin/stores` |
| `Novaloja.png` | `/admin/stores` manage mode › Lojas › Cadastrar nova loja |
| `Totem.png` | `/admin/totem` |

## 14. Routes summary
| Route | Auth | Screen |
|---|---|---|
| `/` | — | redirect `/admin` |
| `/login` | public | Login |
| `/cadastro` | public | Trial sign-up |
| `/primeiro-acesso` | session | Set definitive password |
| `/recuperar-senha` | public | Request reset link |
| `/redefinir-senha` | recovery link | New password |
| `/admin` | session (+MFA) | Dashboard Executivo |
| `/admin/promotions` | session | Promoções |
| `/admin/totem` | session | Totens |
| `/admin/totem/simular` | session | Simulação Totem |
| `/admin/clients` | session | Contatos |
| `/admin/stores` | session | Lojas |
| `/admin/settings` | session | Configurações (7 tabs) |
| `/admin/reports` | — | 404 (disabled) |
| `/totem` | public (device) | Station activation |
| `/kiosk` | public (code/station/preview) | Customer kiosk journey |
