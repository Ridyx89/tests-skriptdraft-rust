#!/usr/bin/env sh
# Installe, compile et lance Skript Draft sous macOS ou Linux.
set -e
cd "$(dirname "$0")"
npm install
npm install --no-save "@tauri-apps/cli@2"
[ -f src-tauri/icons/icon.png ] || npx tauri icon build/icon.png
npx tauri dev
