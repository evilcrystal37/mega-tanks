#!/bin/sh
# Double-click this file to start the Mega Tanks server.
#
# It builds (once) and launches a small menu bar app that runs the server, shows a
# running/stopped status label, and exits the server via "Stop and Quit".
# Override the port before launching with: PORT=9000 ./Start\ Mega\ Tanks.command

set -eu

ROOT=$(cd "$(dirname "$0")" && pwd)
PORT=${PORT:-8000}

BUILD="$ROOT/scripts/.build"
APP="$BUILD/Mega Tanks Tray.app"
BIN="$APP/Contents/MacOS/MegaTanksTray"
GEN="$BUILD/TrayApp.generated.swift"
STAMP="$BUILD/TrayApp.last.swift"

if [ -x "$ROOT/.venv/bin/python" ]; then
  PYTHON="$ROOT/.venv/bin/python"
else
  PYTHON=$(command -v python3)
fi

if [ -z "$PYTHON" ]; then
  echo "error: no Python interpreter found (looked for .venv/bin/python and python3)" >&2
  exit 1
fi
if ! command -v swiftc >/dev/null 2>&1; then
  echo "error: swiftc not found — install the Xcode Command Line Tools (xcode-select --install)" >&2
  exit 1
fi

mkdir -p "$BUILD"
sed -e "s|__PROJECT_ROOT__|$ROOT|g" \
    -e "s|__PYTHON__|$PYTHON|g" \
    -e "s|__PORT__|$PORT|g" \
    "$ROOT/scripts/tray_app.swift" > "$GEN"

if [ ! -x "$BIN" ] || ! cmp -s "$GEN" "$STAMP"; then
  echo "Building Mega Tanks tray app (first run only)…"
  mkdir -p "$APP/Contents/MacOS"
  cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Mega Tanks Tray</string>
  <key>CFBundleDisplayName</key><string>Mega Tanks Tray</string>
  <key>CFBundleIdentifier</key><string>local.megatanks.tray</string>
  <key>CFBundleExecutable</key><string>MegaTanksTray</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST
  swiftc -O -o "$BIN" "$GEN"
  cp "$GEN" "$STAMP"
fi

open "$APP"
