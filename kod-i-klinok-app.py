#!/usr/bin/env python3
"""
Код и Клинок — Десктопная программа для Fedora Linux (GTK3 + WebKit2GTK).

Особенности:
- Поднимает локальный многопоточный HTTP-сервер на 127.0.0.1:18432 (с fallback на свободный порт),
  чтобы localStorage сохранений был привязан к стабильному origin.
- Автоматически использует локальные библиотеки из vendor/, если они скачаны для офлайн-режима.
- Открывает игру в собственном нативном окне GTK3 + WebKit2GTK (4.1 или 4.0) без рамок браузера,
  нативно работает на Wayland и X11.
- Хранит данные WebView (localStorage и кеш Pyodide) в ~/.local/share/kod-i-klinok/webdata.
- Поддерживает нативные диалоги сохранения/открытия файлов Fedora (Экспорт/Импорт сохранений JSON).
- Горячие клавиши: F11 (полный экран), Ctrl+Q (выход), Ctrl+Shift+I (инспектор).
- Если WebKit2GTK ещё не установлен, автоматически открывает окно в Chromium/Chrome --app или браузере.
"""
import argparse
import functools
import http.server
import mimetypes
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser
from pathlib import Path

APP_ID = "kod-i-klinok"
APP_TITLE = "Код и Клинок — Python RPG"
DEFAULT_PORT = 18432

# Подмена CDN -> локальные файлы при наличии папки vendor/ (офлайн-режим)
OFFLINE_REWRITES = [
    (
        "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/lib/codemirror.min.css",
        "vendor/codemirror/codemirror.min.css",
    ),
    (
        "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/lib/codemirror.min.js",
        "vendor/codemirror/codemirror.min.js",
    ),
    (
        "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/mode/python/python.min.js",
        "vendor/codemirror/python.min.js",
    ),
    (
        "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/addon/edit/closebrackets.min.js",
        "vendor/codemirror/closebrackets.min.js",
    ),
    (
        "https://cdn.jsdelivr.net/npm/codemirror@5.65.16/addon/edit/matchbrackets.min.js",
        "vendor/codemirror/matchbrackets.min.js",
    ),
    (
        "https://cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js",
        "vendor/phaser.min.js",
    ),
]


def resolve_app_dir() -> Path:
    """Определяет каталог с файлами игры (рядом со скриптом, ~/.local/share или /usr/share)."""
    env_dir = os.environ.get("KOD_I_KLINOK_DIR")
    candidates = []
    if env_dir:
        candidates.append(Path(env_dir))
    candidates.extend([
        Path(__file__).resolve().parent,
        Path.home() / ".local" / "share" / APP_ID / "app",
        Path("/usr/share") / APP_ID,
    ])
    for path in candidates:
        if (path / "index.html").is_file() and (path / "data" / "chapter1.json").is_file():
            return path
    raise FileNotFoundError(
        "Не найдены файлы игры (index.html и data/chapter1.json). "
        "Проверьте установку или задайте переменную KOD_I_KLINOK_DIR."
    )


def resolve_data_dir() -> Path:
    """Каталог для хранения данных WebView (localStorage, кеш Pyodide) по стандарту XDG."""
    xdg_data = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local" / "share"))
    data_dir = xdg_data / APP_ID / "webdata"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir


def has_offline_vendor(app_dir: Path) -> bool:
    """Проверяет, скачаны ли локальные библиотеки Phaser и CodeMirror в vendor/."""
    return (
        (app_dir / "vendor" / "phaser.min.js").is_file()
        and (app_dir / "vendor" / "codemirror" / "codemirror.min.js").is_file()
    )


def make_http_handler(app_dir: Path):
    """Фабрика HTTP-обработчика с корректными MIME-типами и поддержкой офлайн vendor/."""
    mimetypes.init()
    extra_types = {
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".wasm": "application/wasm",
        ".svg": "image/svg+xml",
        ".py": "text/plain; charset=utf-8",
        ".png": "image/png",
        ".whl": "application/octet-stream",
    }

    class GameRequestHandler(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **extra_types}

        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(app_dir), **kwargs)

        def log_message(self, format_str, *args):
            # Тихий лог (включается через KOD_I_KLINOK_DEBUG=1)
            if os.environ.get("KOD_I_KLINOK_DEBUG") == "1":
                super().log_message(format_str, *args)

        def end_headers(self):
            # Кешируем тяжёлые файлы vendor/, но всегда обновляем код самой игры
            if self.path.startswith("/vendor/"):
                self.send_header("Cache-Control", "public, max-age=86400")
            else:
                self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            super().end_headers()

        def do_GET(self):
            parsed = urllib.parse.urlsplit(self.path)
            if parsed.path in ("/", "/index.html") and has_offline_vendor(app_dir):
                html_path = app_dir / "index.html"
                content = html_path.read_text(encoding="utf-8")
                for cdn_url, local_rel in OFFLINE_REWRITES:
                    content = content.replace(cdn_url, local_rel)
                raw = content.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return
            super().do_GET()

    return GameRequestHandler


class EmbeddedGameServer:
    """Локальный фоновый HTTP-сервер, доступный только с 127.0.0.1."""

    def __init__(self, app_dir: Path, preferred_port: int = DEFAULT_PORT):
        self.app_dir = app_dir
        self.preferred_port = preferred_port
        self.server = None
        self.thread = None
        self.port = None

    def start(self) -> str:
        handler_cls = make_http_handler(self.app_dir)

        class ReusableThreadingServer(http.server.ThreadingHTTPServer):
            allow_reuse_address = True
            daemon_threads = True

        try:
            self.server = ReusableThreadingServer(("127.0.0.1", self.preferred_port), handler_cls)
        except OSError:
            # Если порт 18432 занят, берём любой свободный порт
            self.server = ReusableThreadingServer(("127.0.0.1", 0), handler_cls)

        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        return f"http://127.0.0.1:{self.port}/"

    def stop(self):
        if self.server:
            try:
                self.server.shutdown()
                self.server.server_close()
            except Exception:
                pass
            self.server = None


def check_webkit_available() -> tuple[bool, str]:
    """Проверяет наличие GTK3 и WebKit2GTK (4.1 для современных Fedora или 4.0)."""
    try:
        import gi  # type: ignore
    except ImportError:
        return False, "Не установлен пакет python3-gobject."

    try:
        gi.require_version("Gtk", "3.0")
        from gi.repository import Gtk  # noqa: F401
    except (ValueError, ImportError) as e:
        return False, f"Не установлен GTK 3 (gtk3): {e}"

    for ver in ("4.1", "4.0"):
        try:
            gi.require_version("WebKit2", ver)
            from gi.repository import WebKit2  # noqa: F401
            return True, f"GTK 3 + WebKit2GTK {ver}"
        except (ValueError, ImportError):
            continue

    return False, "Не установлен WebKit2GTK (webkit2gtk4.1)."


def launch_webkit_window(url: str, app_dir: Path, data_dir: Path, start_fullscreen: bool = False) -> int:
    """Запускает нативное окно Fedora на базе GTK3 + WebKit2GTK."""
    import gi  # type: ignore

    gi.require_version("Gtk", "3.0")
    webkit_ver = None
    for ver in ("4.1", "4.0"):
        try:
            gi.require_version("WebKit2", ver)
            webkit_ver = ver
            break
        except ValueError:
            continue
    if not webkit_ver:
        raise RuntimeError("WebKit2GTK недоступен")

    from gi.repository import Gdk, Gio, GLib, Gtk, WebKit2  # type: ignore

    GLib.set_prgname(APP_ID)
    GLib.set_application_name("Код и Клинок")

    # Постоянное хранилище для localStorage, IndexedDB и кеша Pyodide
    base_data = str(data_dir / "data")
    base_cache = str(data_dir / "cache")
    os.makedirs(base_data, exist_ok=True)
    os.makedirs(base_cache, exist_ok=True)

    data_manager = WebKit2.WebsiteDataManager(
        base_data_directory=base_data,
        base_cache_directory=base_cache,
    )
    web_context = WebKit2.WebContext.new_with_website_data_manager(data_manager)

    window = Gtk.Window(title=APP_TITLE)
    window.set_wmclass(APP_ID, "Код и Клинок")
    window.set_role(APP_ID)
    window.set_default_size(1380, 840)
    window.set_position(Gtk.WindowPosition.CENTER)

    # Иконка окна
    icon_png = app_dir / "assets" / "icons" / "kod-i-klinok.png"
    icon_svg = app_dir / "assets" / "icons" / "kod-i-klinok.svg"
    for icon_path in (icon_png, icon_svg):
        if icon_path.is_file():
            try:
                window.set_icon_from_file(str(icon_path))
                break
            except Exception:
                pass

    webview = WebKit2.WebView.new_with_context(web_context)
    settings = webview.get_settings()
    settings.set_enable_developer_extras(True)
    settings.set_enable_javascript(True)
    settings.set_enable_html5_local_storage(True)
    settings.set_enable_html5_database(True)
    settings.set_enable_webaudio(True)
    settings.set_enable_webgl(True)
    if hasattr(settings, "set_enable_write_console_messages_to_stdout"):
        settings.set_enable_write_console_messages_to_stdout(
            os.environ.get("KOD_I_KLINOK_DEBUG") == "1"
        )

    # Нативный диалог Fedora для скачивания файла сохранения («💾 Экспорт»)
    def on_download_started(_ctx, download):
        def on_decide_destination(dl, suggested_filename):
            dialog = Gtk.FileChooserDialog(
                title="Сохранить файл прогресса — Код и Клинок",
                parent=window,
                action=Gtk.FileChooserAction.SAVE,
            )
            dialog.add_buttons(
                Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL,
                Gtk.STOCK_SAVE, Gtk.ResponseType.OK,
            )
            dialog.set_do_overwrite_confirmation(True)
            dialog.set_current_name(suggested_filename or "kod-i-klinok-save.json")
            downloads_dir = Path.home() / "Downloads"
            if not downloads_dir.is_dir():
                downloads_dir = Path.home() / "Загрузки"
            if downloads_dir.is_dir():
                dialog.set_current_folder(str(downloads_dir))

            response = dialog.run()
            chosen_uri = dialog.get_uri() if response == Gtk.ResponseType.OK else None
            dialog.destroy()

            if chosen_uri:
                dl.set_destination(chosen_uri)
                return True
            dl.cancel()
            return True

        download.connect("decide-destination", on_decide_destination)

    web_context.connect("download-started", on_download_started)

    # Горячие клавиши окна: F11 (полный экран), Ctrl+Q (выход), Ctrl+Shift+I (DevTools)
    is_fullscreen = [start_fullscreen]

    def on_key_press(_win, event):
        keyval = event.keyval
        ctrl = bool(event.state & Gdk.ModifierType.CONTROL_MASK)
        shift = bool(event.state & Gdk.ModifierType.SHIFT_MASK)

        if keyval == Gdk.KEY_F11:
            if is_fullscreen[0]:
                window.unfullscreen()
                is_fullscreen[0] = False
            else:
                window.fullscreen()
                is_fullscreen[0] = True
            return True
        if ctrl and keyval in (Gdk.KEY_q, Gdk.KEY_Q):
            Gtk.main_quit()
            return True
        if ctrl and shift and keyval in (Gdk.KEY_i, Gdk.KEY_I):
            inspector = webview.get_inspector()
            if inspector:
                inspector.show()
            return True
        return False

    window.connect("key-press-event", on_key_press)
    window.connect("destroy", Gtk.main_quit)

    # Корректный выход по Ctrl+C из терминала
    signal.signal(signal.SIGINT, lambda *_: GLib.idle_add(Gtk.main_quit))

    window.add(webview)
    webview.load_uri(url)
    window.show_all()

    if start_fullscreen:
        window.fullscreen()

    Gtk.main()
    return 0


def launch_browser_fallback(url: str) -> int:
    """Резервный запуск в отдельном окне Chromium/Chrome (--app) или системном браузере."""
    print(
        "[Код и Клинок] Для нативного GTK-окна установите пакеты Fedora:\n"
        "  sudo dnf install python3-gobject gtk3 webkit2gtk4.1\n"
        f"[Код и Клинок] Открываю игру через браузер по адресу {url}",
        file=sys.stderr,
    )
    for browser_bin in ("chromium", "chromium-browser", "google-chrome", "brave-browser", "microsoft-edge"):
        exe = shutil.which(browser_bin)
        if exe:
            proc = subprocess.Popen([exe, f"--app={url}", "--window-size=1380,840"])
            try:
                return proc.wait()
            except KeyboardInterrupt:
                proc.terminate()
                return 0

    webbrowser.open(url)
    print("[Код и Клинок] Игра открыта в браузере. Нажмите Ctrl+C в этом терминале, чтобы остановить сервер.")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        return 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Код и Клинок — Python RPG для Fedora Linux")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help=f"Локальный порт (по умолчанию {DEFAULT_PORT})")
    parser.add_argument("--fullscreen", action="store_true", help="Запустить сразу в полноэкранном режиме")
    parser.add_argument("--browser", action="store_true", help="Принудительно открыть в браузере вместо окна GTK")
    parser.add_argument("--check", action="store_true", help="Проверить окружение Fedora и выйти")
    args = parser.parse_args(argv)

    app_dir = resolve_app_dir()
    data_dir = resolve_data_dir()
    wk_ok, wk_info = check_webkit_available()

    if args.check:
        print(f"Каталог игры:    {app_dir}")
        print(f"Данные WebView:  {data_dir}")
        print(f"Офлайн-библ.:    {'ДА (vendor/)' if has_offline_vendor(app_dir) else 'НЕТ (используется CDN)'}")
        print(f"Нативное окно:   {'ДА (' + wk_info + ')' if wk_ok else 'НЕТ (' + wk_info + ')'}")
        return 0

    server = EmbeddedGameServer(app_dir, preferred_port=args.port)
    url = server.start()
    try:
        if not args.browser and wk_ok:
            return launch_webkit_window(url, app_dir, data_dir, start_fullscreen=args.fullscreen)
        return launch_browser_fallback(url)
    finally:
        server.stop()


if __name__ == "__main__":
    raise SystemExit(main())
