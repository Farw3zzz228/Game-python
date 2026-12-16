#!/usr/bin/env bash
set -euo pipefail

# Скачивает Phaser 3, CodeMirror 5 и ядро Pyodide в папку vendor/
# После запуска приложение «Код и Клинок» работает полностью БЕЗ интернета.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
VENDOR="${APP_DIR}/vendor"

if ! command -v curl >/dev/null 2>&1; then
  echo "❌ Нужен curl (установите: sudo dnf install curl)"
  exit 1
fi

mkdir -p "${VENDOR}/codemirror" "${VENDOR}/pyodide"

echo "⬇️  1/3 Скачиваю Phaser 3.80.1..."
curl -fL --progress-bar \
  "https://cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js" \
  -o "${VENDOR}/phaser.min.js"

echo "⬇️  2/3 Скачиваю CodeMirror 5.65.16..."
curl -fL -sS "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/lib/codemirror.min.css" \
  -o "${VENDOR}/codemirror/codemirror.min.css"
curl -fL -sS "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/lib/codemirror.min.js" \
  -o "${VENDOR}/codemirror/codemirror.min.js"
curl -fL -sS "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/mode/python/python.min.js" \
  -o "${VENDOR}/codemirror/python.min.js"
curl -fL -sS "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/addon/edit/closebrackets.min.js" \
  -o "${VENDOR}/codemirror/closebrackets.min.js"
curl -fL -sS "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/addon/edit/matchbrackets.min.js" \
  -o "${VENDOR}/codemirror/matchbrackets.min.js"

echo "⬇️  3/3 Скачиваю ядро Pyodide 0.26.4 (~16 МБ)..."
PY_BASE="https://cdn.jsdelivr.net/pyodide/v0.26.4/full"
for f in pyodide.js pyodide.asm.js pyodide.asm.wasm python_stdlib.zip pyodide-lock.json; do
  echo "   • ${f}"
  curl -fL --progress-bar "${PY_BASE}/${f}" -o "${VENDOR}/pyodide/${f}"
done

echo
echo "✅ Все офлайн-библиотеки сохранены в ${VENDOR}!"
echo "   Теперь «Код и Клинок» работает полностью без интернета."
