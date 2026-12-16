#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NAME="kod-i-klinok"
VERSION="3.0.0"

if ! command -v rpmbuild >/dev/null 2>&1; then
  echo "❌ Утилита rpmbuild не найдена."
  echo "   Установите её на Fedora командой:"
  echo "     sudo dnf install -y rpm-build"
  exit 1
fi

TMP_TOP="$(mktemp -d)"
trap 'rm -rf "${TMP_TOP}"' EXIT

mkdir -p "${TMP_TOP}"/{BUILD,RPMS,SOURCES,SPECS,SRPMS}
STAGE_DIR="${TMP_TOP}/${NAME}-${VERSION}"
mkdir -p "${STAGE_DIR}"

for item in index.html kod-i-klinok-app.py README.md css js data python assets fedora scripts tests; do
  if [ -e "${SCRIPT_DIR}/${item}" ]; then
    cp -a "${SCRIPT_DIR}/${item}" "${STAGE_DIR}/"
  fi
done
if [ -d "${SCRIPT_DIR}/vendor" ]; then
  echo "ℹ️  Найдена папка vendor/ — собираю полностью ОФЛАЙН .rpm пакет!"
  cp -a "${SCRIPT_DIR}/vendor" "${STAGE_DIR}/"
fi

tar -C "${TMP_TOP}" -czf "${TMP_TOP}/SOURCES/${NAME}-${VERSION}.tar.gz" "${NAME}-${VERSION}"
cp "${SCRIPT_DIR}/fedora/${NAME}.spec" "${TMP_TOP}/SPECS/"

echo "🔨 Сборка RPM-пакета ${NAME}-${VERSION} для Fedora..."
rpmbuild --define "_topdir ${TMP_TOP}" -bb "${TMP_TOP}/SPECS/${NAME}.spec"

RPM_OUT="$(find "${TMP_TOP}/RPMS" -name '*.rpm' | head -n 1)"
cp -f "${RPM_OUT}" "${SCRIPT_DIR}/"
RPM_BASENAME="$(basename "${RPM_OUT}")"

echo
echo "✅ RPM-пакет собран: ${SCRIPT_DIR}/${RPM_BASENAME}"
echo "   Установить в систему Fedora:"
echo "     sudo dnf install ./${RPM_BASENAME}"
echo "   Удалить позже:"
echo "     sudo dnf remove ${NAME}"
