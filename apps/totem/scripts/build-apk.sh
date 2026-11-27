#!/usr/bin/env bash
# Gera APK debug do Totem (Next static export → Capacitor → Gradle).
#
# Uso (na raiz do monorepo ou em apps/totem):
#   bun run totem:apk                 # homolog (padrão)
#   bun run totem:apk -- local        # http://localhost:3000
#   bun run totem:apk -- emulator     # http://10.0.2.2:3000
#   bun run totem:apk -- homolog      # https://api-hml.ofertaimpressa.com.br
#   bun run totem:apk -- https://api.exemplo.com
#
# Requisitos: JDK 21+ (JAVA_HOME), Android SDK (android/local.properties).

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
TOTEM="$ROOT/apps/totem"
OUT_DIR="$TOTEM/dist-apk"
TARGET="${1:-homolog}"

case "$TARGET" in
	local) API_URL="http://localhost:3000" ;;
	emulator) API_URL="http://10.0.2.2:3000" ;;
	homolog) API_URL="https://api-hml.ofertaimpressa.com.br" ;;
	http://*|https://*) API_URL="$TARGET" ;;
	*)
		echo "Uso: $0 [local|emulator|homolog|https://api...]" >&2
		exit 1
		;;
esac

# JDK 21 (Capacitor 8 / AGP)
if [[ -z "${JAVA_HOME:-}" ]]; then
	for candidate in "$HOME/.local/jdk-21" /usr/lib/jvm/java-21-openjdk-amd64; do
		if [[ -x "$candidate/bin/java" ]]; then
			export JAVA_HOME="$candidate"
			break
		fi
	done
fi
if [[ -z "${JAVA_HOME:-}" ]] || [[ ! -x "$JAVA_HOME/bin/java" ]]; then
	echo "JAVA_HOME com JDK 21+ é obrigatório. Ex.: export JAVA_HOME=~/.local/jdk-21" >&2
	exit 1
fi
export PATH="$JAVA_HOME/bin:$PATH"

if [[ ! -f "$TOTEM/android/local.properties" ]]; then
	echo "Falta $TOTEM/android/local.properties (sdk.dir=...)." >&2
	exit 1
fi

echo "==> API: $API_URL"
echo "==> JAVA_HOME: $JAVA_HOME"
cd "$TOTEM"

# Sem live-reload no APK de instalação.
unset CAP_LIVE_RELOAD_URL || true

export NEXT_PUBLIC_API_URL="$API_URL"
export NEXT_PUBLIC_APP_VERSION="${NEXT_PUBLIC_APP_VERSION:-totem-$(date +%Y%m%d)}"
# Detalhe de erro na tela de ativação (status/code/API). Remover / zerar depois do teste.
export NEXT_PUBLIC_STATION_DEBUG_ERRORS="${NEXT_PUBLIC_STATION_DEBUG_ERRORS:-1}"

echo "==> next build (static export → out/)"
echo "==> STATION_DEBUG_ERRORS=$NEXT_PUBLIC_STATION_DEBUG_ERRORS"
bun run build

echo "==> cap sync android"
bunx cap sync android

echo "==> gradlew assembleDebug"
cd android
./gradlew assembleDebug --quiet
cd ..

APK_SRC="android/app/build/outputs/apk/debug/app-debug.apk"
if [[ ! -f "$APK_SRC" ]]; then
	echo "APK não encontrada em $APK_SRC" >&2
	exit 1
fi

mkdir -p "$OUT_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
SAFE_TARGET="$(echo "$TARGET" | sed 's|[^a-zA-Z0-9._-]|-|g')"
APK_DST="$OUT_DIR/oferta-impressa-totem-${SAFE_TARGET}-${STAMP}.apk"
cp -f "$APK_SRC" "$APK_DST"
cp -f "$APK_SRC" "$OUT_DIR/oferta-impressa-totem-latest.apk"

echo
echo "APK pronta:"
echo "  $APK_DST"
echo "  $OUT_DIR/oferta-impressa-totem-latest.apk"
echo
echo "Instalar: adb install -r \"$OUT_DIR/oferta-impressa-totem-latest.apk\""
