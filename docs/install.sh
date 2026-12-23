#!/usr/bin/env sh
set -eu

REPO="oniya-labs/core"
VERSION="${ONIYA_VERSION:-latest}"

uname_s="$(uname -s)"
uname_m="$(uname -m)"
uname_o="$(uname -o 2>/dev/null || true)"

case "$uname_m" in
  x86_64|amd64) ARCH="amd64" ;;
  aarch64|arm64) ARCH="arm64" ;;
  armv7*|armv6*) ARCH="armv7" ;;
  *) echo "Unsupported architecture: $uname_m" >&2; exit 1 ;;
esac

if [ "$uname_o" = "Android" ] || [ -n "${TERMUX_VERSION:-}" ]; then
  BIN_NAME="oniya-android-arm64"
  INSTALL_DIR="${ONIYA_INSTALL_DIR:-${PREFIX:-/data/data/com.termux/files/usr}/bin}"
else
  case "$uname_s" in
    Linux)  BIN_NAME="oniya-linux-$ARCH" ;;
    Darwin) BIN_NAME="oniya-darwin-$ARCH" ;;
    *) echo "Unsupported OS: $uname_s" >&2; exit 1 ;;
  esac
  if [ -n "${ONIYA_INSTALL_DIR:-}" ]; then
    INSTALL_DIR="$ONIYA_INSTALL_DIR"
  elif [ -w "/usr/local/bin" ]; then
    INSTALL_DIR="/usr/local/bin"
  else
    INSTALL_DIR="$HOME/.local/bin"
  fi
fi

if [ "$VERSION" = "latest" ]; then
  URL="https://github.com/$REPO/releases/latest/download/$BIN_NAME"
else
  URL="https://github.com/$REPO/releases/download/$VERSION/$BIN_NAME"
fi

mkdir -p "$INSTALL_DIR"
TMP="$(mktemp)"
echo "Installing Oniya ($BIN_NAME) from $URL ..."
curl -fsSL "$URL" -o "$TMP"
chmod +x "$TMP"
mv "$TMP" "$INSTALL_DIR/oniya"

echo "Installed to $INSTALL_DIR/oniya"
case ":$PATH:" in
  *":$INSTALL_DIR:"*) ;;
  *) echo "Add to PATH: export PATH=\"$INSTALL_DIR:\$PATH\"" ;;
esac
echo "Run 'oniya init' to get started."
