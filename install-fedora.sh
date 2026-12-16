#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ID="kod-i-klinok"
INSTALL_ROOT="${XDG_DATA_HOME:-$HOME/.local/share}/${APP_ID}"
APP_DIR="${INSTALL_ROOT}/app"
BIN_DIR="$HOME/.local/bin"
APPS_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICON_BASE="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor"

echo "=================================================="
echo "  ⚔️  Установка «Код и Клинок» для Fedora Linux"
echo "=================================================="
echo

# 1. Проверка Python 3
if ! command -v python3 >/dev/null 2>&1; then
  echo "❌ Не найден python3. Установите его: sudo dnf install python3"
  exit 1
fi

# 2. Проверка GTK3 + WebKit2GTK для нативного окна
check_native_gui() {
  python3 - <<'PY' >/dev/null 2>&1
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk
ok = False
for v in ("4.1", "4.0"):
    try:
        gi.require_version("WebKit2", v)
        from gi.repository import WebKit2
        ok = True
        break
    except Exception:
        pass
raise SystemExit(0 if ok else 1)
PY
}

if ! check_native_gui; then
  echo "⚠️  Для открытия в собственном окне (без браузера) нужны пакеты GTK3 и WebKit2GTK."
  echo "   Команда для Fedora:"
  echo "     sudo dnf install -y python3-gobject gtk3 webkit2gtk4.1"
  echo
  if [ -t 0 ] && command -v dnf >/dev/null 2>&1; then
    read -r -p "Установить их сейчас через sudo dnf? [Y/n]: " ans
    ans="${ans:-Y}"
    if [[ "$ans" =~ ^[YyДд]$ ]]; then
      sudo dnf install -y python3-gobject gtk3 webkit2gtk4.1 || \
      sudo dnf install -y python3-gobject gtk3 webkit2gtk4.0 || true
    fi
  fi
fi

# 3. Копирование файлов приложения (сохранения в webdata/ НЕ затрагиваются!)
echo "📦 Копирую файлы игры в ${APP_DIR}..."
rm -rf "${APP_DIR}"
mkdir -p "${APP_DIR}" "${BIN_DIR}" "${APPS_DIR}" \
         "${ICON_BASE}/scalable/apps" "${ICON_BASE}/256x256/apps"

for item in index.html kod-i-klinok-app.py README.md css js data python assets scripts tests; do
  if [ -e "${SCRIPT_DIR}/${item}" ]; then
    cp -a "${SCRIPT_DIR}/${item}" "${APP_DIR}/"
  fi
done
# Если пользователь уже скачал офлайн-библиотеки vendor/, переносим и их
if [ -d "${SCRIPT_DIR}/vendor" ]; then
  cp -a "${SCRIPT_DIR}/vendor" "${APP_DIR}/"
fi
chmod +x "${APP_DIR}/kod-i-klinok-app.py"

# 4. Создание команды запуска ~/.local/bin/kod-i-klinok
cat > "${BIN_DIR}/${APP_ID}" <<EOF
#!/usr/bin/env bash
export KOD_I_KLINOK_DIR="${APP_DIR}"
exec python3 "${APP_DIR}/kod-i-klinok-app.py" "\$@"
EOF
chmod +x "${BIN_DIR}/${APP_ID}"

# 5. Установка иконок
cp -f "${APP_DIR}/assets/icons/kod-i-klinok.svg" "${ICON_BASE}/scalable/apps/${APP_ID}.svg"
cp -f "${APP_DIR}/assets/icons/kod-i-klinok.png" "${ICON_BASE}/256x256/apps/${APP_ID}.png"

# 6. Установка ярлыка .desktop в меню приложений GNOME/KDE
sed "s|^Exec=.*|Exec=${BIN_DIR}/${APP_ID}|" "${SCRIPT_DIR}/fedora/kod-i-klinok.desktop" \
  > "${APPS_DIR}/${APP_ID}.desktop"
chmod 644 "${APPS_DIR}/${APP_ID}.desktop"

# Обновляем кеши GNOME/KDE (если утилиты есть)
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${APPS_DIR}" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "${ICON_BASE}" >/dev/null 2>&1 || true
fi

echo
echo "✅ Установка завершена!"
echo "   • Запуск из меню приложений Fedora: «Код и Клинок»"
echo "   • Запуск из терминала:              ${BIN_DIR}/${APP_ID}"
if [[ ":$PATH:" != *":${BIN_DIR}:"* ]]; then
  echo "   • Совет: добавьте ~/.local/bin в PATH, чтобы запускать просто командой: kod-i-klinok"
fi
echo "   • Проверка окружения:               ${BIN_DIR}/${APP_ID} --check"
echo "   • (Опционально) Офлайн-режим:       ${APP_DIR}/scripts/download-offline-libs.sh"
echo
