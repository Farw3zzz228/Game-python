#!/usr/bin/env python3
"""
Автотесты Fedora-приложения «Код и Клинок»:
1. CLI --check работает без ошибок.
2. Встроенный HTTP-сервер отдаёт index.html, JS, JSON, Python и иконки с верными MIME-типами.
3. Автоматическая офлайн-подмена CDN -> vendor/ срабатывает при наличии vendor/.
4. Проверка .desktop и синтаксиса всех bash-скриптов Fedora.
"""
import importlib.util
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_launcher_module():
    spec = importlib.util.spec_from_file_location("kod_app", ROOT / "kod-i-klinok-app.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_cli_check():
    res = subprocess.run(
        [sys.executable, str(ROOT / "kod-i-klinok-app.py"), "--check"],
        capture_output=True,
        text=True,
    )
    assert res.returncode == 0, f"--check failed: {res.stderr}"
    assert "Каталог игры:" in res.stdout
    assert "Данные WebView:" in res.stdout
    print("[OK] CLI --check работает корректно.")


def test_embedded_server_online_and_offline():
    mod = load_launcher_module()

    # 1) Обычный запуск (без vendor/)
    srv = mod.EmbeddedGameServer(ROOT, preferred_port=0)
    url = srv.start()
    try:
        with urllib.request.urlopen(url) as resp:
            assert resp.status == 200
            html = resp.read().decode("utf-8")
            assert "cdn.jsdelivr.net/npm/phaser@3.80.1" in html
            assert "Код и Клинок" in html

        with urllib.request.urlopen(url + "data/chapter1.json") as resp:
            assert resp.status == 200
            assert "application/json" in resp.headers.get("Content-Type", "")

        with urllib.request.urlopen(url + "js/main.js") as resp:
            assert resp.status == 200
            assert "javascript" in resp.headers.get("Content-Type", "")

        with urllib.request.urlopen(url + "assets/icons/kod-i-klinok.svg") as resp:
            assert resp.status == 200
            assert "image/svg+xml" in resp.headers.get("Content-Type", "")
    finally:
        srv.stop()
    print("[OK] Встроенный HTTP-сервер отдаёт файлы и MIME-типы корректно.")

    # 2) Офлайн-режим (с временной копией + vendor/)
    with tempfile.TemporaryDirectory() as tmp:
        tmp_app = Path(tmp) / "app"
        shutil.copytree(ROOT, tmp_app)
        (tmp_app / "vendor" / "codemirror").mkdir(parents=True, exist_ok=True)
        (tmp_app / "vendor" / "phaser.min.js").write_text("// local phaser", encoding="utf-8")
        (tmp_app / "vendor" / "codemirror" / "codemirror.min.js").write_text("// local cm", encoding="utf-8")

        assert mod.has_offline_vendor(tmp_app) is True
        srv_off = mod.EmbeddedGameServer(tmp_app, preferred_port=0)
        url_off = srv_off.start()
        try:
            with urllib.request.urlopen(url_off) as resp:
                html_off = resp.read().decode("utf-8")
                assert "vendor/phaser.min.js" in html_off
                assert "vendor/codemirror/codemirror.min.js" in html_off
                assert "cdn.jsdelivr.net/npm/phaser" not in html_off
        finally:
            srv_off.stop()
    print("[OK] Автоматическая офлайн-подмена CDN -> vendor/ работает корректно.")


def test_desktop_and_scripts():
    desktop = (ROOT / "fedora" / "kod-i-klinok.desktop").read_text(encoding="utf-8")
    for req in ("[Desktop Entry]", "Type=Application", "Name=Код и Клинок", "Exec=", "Icon=kod-i-klinok", "StartupWMClass=kod-i-klinok"):
        assert req in desktop, f"В .desktop не хватает {req}"

    spec_text = (ROOT / "fedora" / "kod-i-klinok.spec").read_text(encoding="utf-8")
    for req in ("Name:", "BuildArch:", "webkit2gtk4.1", "%install", "%files"):
        assert req in spec_text, f"В .spec не хватает {req}"

    for sh in ("install-fedora.sh", "uninstall-fedora.sh", "build-rpm.sh", "scripts/download-offline-libs.sh"):
        res = subprocess.run(["bash", "-n", str(ROOT / sh)], capture_output=True, text=True)
        assert res.returncode == 0, f"Ошибка синтаксиса bash в {sh}:\n{res.stderr}"
    print("[OK] .desktop, .spec и синтаксис всех 4 bash-скриптов проверены.")


if __name__ == "__main__":
    test_cli_check()
    test_embedded_server_online_and_offline()
    test_desktop_and_scripts()
    print("\nВСЕ АВТОТЕСТЫ FEDORA-ПРИЛОЖЕНИЯ УСПЕШНО ПРОЙДЕНЫ!")
