#!/usr/bin/env bash
set -euo pipefail

APP_ID="kod-i-klinok"
INSTALL_ROOT="${XDG_DATA_HOME:-$HOME/.local/share}/${APP_ID}"
BIN_FILE="$HOME/.local/bin/${APP_ID}"
DESKTOP_FILE="${XDG_DATA_HOME:-$HOME/.local/share}/applications/${APP_ID}.desktop"
ICON_BASE="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor"

PURGE=0
if [[ "${1:-}" == "--purge" ]]; then
  PURGE=1
fi

echo "🗑️  Удаление «Код и Клинок»..."
rm -f "${BIN_FILE}" "${DESKTOP_FILE}" \
      "${ICON_BASE}/scalable/apps/${APP_ID}.svg" \
      "${ICON_BASE}/256x256/apps/${APP_ID}.png"
rm -rf "${INSTALL_ROOT}/app"

if [[ "$PURGE" -eq 1 ]]; then
  rm -rf "${INSTALL_ROOT}"
  echo "   Удалены и файлы игры, и сохранения (webdata)."
else
  echo "   Файлы игры удалены. Ваши сохранения оставлены в ${INSTALL_ROOT}/webdata"
  echo "   (Чтобы удалить и сохранения, запустите: ./uninstall-fedora.sh --purge)"
fi

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${XDG_DATA_HOME:-$HOME/.local/share}/applications" >/dev/null 2>&1 || true
fi

echo "✅ Готово."
