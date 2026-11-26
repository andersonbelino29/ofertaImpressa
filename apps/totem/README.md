# Oferta Impressa Totem

App Next.js do equipamento na loja (`output: "export"` + Capacitor Android).
Consome a API de estação (`/v1/station/*`) com credencial de pareamento — **sem**
login de usuário. Reusa `@offer-hub/ui` e `@offer-hub/kiosk-station`.

## Pré-requisitos

- Bun (monorepo)
- **JDK 21+** (`JAVA_HOME`) — Capacitor 8 / AGP exige source 21
- **Android SDK** (`ANDROID_HOME` / `ANDROID_SDK_ROOT`) com Platform 36+ e Build-Tools
- Device ou emulador Android (para instalar o APK)
- API local: `bun run infra:up` e `bun run dev:api-platform` (porta **3000**)

No WSL, configure por exemplo:

```bash
export JAVA_HOME=~/.local/jdk-21
export ANDROID_HOME=/mnt/c/Users/<user>/AppData/Local/Android/Sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
```

Crie `android/local.properties` (não versionado) com:

```properties
sdk.dir=/mnt/c/Users/<user>/AppData/Local/Android/Sdk
```

## Web (browser)

```bash
cp apps/totem/.env.example apps/totem/.env   # ajuste NEXT_PUBLIC_API_URL se preciso
bun run dev --filter=totem
# ou: bun run dev:totem
```

Abre em `http://localhost:5173`. Fluxo: `/totem` (código de instalação) → `/kiosk`.

A API (`apps/api-platform/.env`) precisa liberar essa origem no CORS, por exemplo:

`CORS_ORIGIN=http://localhost:3001,http://localhost:5173`

Gere o código no painel: Totens → Instalar no equipamento → Gerar código (válido 10 min).

## Live reload no device

1. Suba o Next (`bun run dev --filter=totem`) acessível na LAN ou use `10.0.2.2` no emulador.
2. Exporte a URL e sincronize:

```bash
export CAP_LIVE_RELOAD_URL=http://10.0.2.2:5173   # emulador Android
# export CAP_LIVE_RELOAD_URL=http://192.168.x.x:5173  # device físico
bun run android:dev --filter=totem
```

`CAP_LIVE_RELOAD_URL` alimenta `server.url` em `capacitor.config.ts`. **Não** defina em builds de produção.

## APK debug

```bash
bun run build --filter=totem
bun run android:sync --filter=totem
bun run android:apk --filter=totem
```

O `build` gera a pasta `out/` (static export). Capacitor usa `webDir: out`.

APK gerado em:

`apps/totem/android/app/build/outputs/apk/debug/app-debug.apk`

Instalar:

```bash
adb install -r apps/totem/android/app/build/outputs/apk/debug/app-debug.apk
```

No emulador, use `NEXT_PUBLIC_API_URL=http://10.0.2.2:3000` no `.env` antes do `build`/`sync`.

## Release

```bash
bun run android:release --filter=totem
```

Assinatura: configure keystore via variáveis/Gradle **fora do repositório**.

## Impressão térmica

Interface TS: `printer.print({ id, html, paperWidth })` (`@offer-hub/kiosk-station` /
`src/native/printer.ts`). Hoje: fake web (log + iframe `print()`). Plugin nativo depois.

## Lock task / kiosk (Device Owner)

**Desligado por padrão.** Ver comentário em `MainActivity.java` e `startLockTask()`.

## Scripts

| Script | Função |
| --- | --- |
| `dev` | Next.js em `:5173` |
| `build` | `next build` → `out/` (static export) |
| `test` | Vitest |
| `android:sync` | build + `cap sync android` |
| `android:dev` | sync (+ live reload se `CAP_LIVE_RELOAD_URL`) e abre Android Studio |
| `android:apk` | `./gradlew assembleDebug` |
| `android:release` | `./gradlew assembleRelease` |
