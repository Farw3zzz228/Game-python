#!/usr/bin/env python3
"""
Полный автотест «Код и Клинок» v3.0 (Все 12 глав + 4 Мастерские + Эпилог):
- Сквозное непрерывное прохождение всех 134 заданий (126 сюжетных + 8 Мастерских/Эпилога).
- Ошибочный код не ломает игру и не меняет мир.
- Проверка всех скрытых тестов (input, variables, virtual_files).
- Проверка всех 16x16 спрайтов в js/pixel-art.js и спрайтшита hero_sheet.png.
- Проверка всех DOM IDs и ES-модулей JS.
"""
import copy
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "python"))

import game_runtime  # noqa: E402

ALL_CHAPTER_FILES = [
    "chapter1.json", "chapter2.json", "chapter3.json", "workshop1.json",
    "chapter4.json", "chapter5.json", "chapter6.json", "workshop2.json",
    "chapter7.json", "chapter8.json", "chapter9.json", "workshop3.json",
    "chapter10.json", "chapter11.json", "chapter12.json", "workshop4.json",
    "epilogue.json",
]


def verify_all_chapters():
    total_story = 0
    total_all = 0
    for fn in ALL_CHAPTER_FILES:
        with open(ROOT / "data" / fn, "r", encoding="utf-8") as f:
            ch = json.load(f)
        world = copy.deepcopy(ch["initial_world"])
        is_ws = bool(ch.get("is_workshop"))
        for q in ch["quests"]:
            total_all += 1
            if not is_ws:
                total_story += 1
            before = copy.deepcopy(world)
            bad = json.loads(game_runtime.run_player_code('print("broken', json.dumps(world), json.dumps(q)))
            assert bad["ok"] is False and bad["passed"] is False and bad["new_world"] == before

            ok = json.loads(game_runtime.run_player_code(q["solution_code"], json.dumps(world), json.dumps(q)))
            assert ok["ok"] is True, f"Runtime error on {q['id']}: {ok['error']}"
            assert ok["passed"] is True, f"Failed {q['id']}: {ok['check_feedback']}"
            world = ok["new_world"]
        if not is_ws:
            assert world["color_restored"] is True, f"Color not restored in {fn}"
        print(f"  [OK] {fn:16s} | {ch['title']} ({len(ch['quests'])} заданий)")
    assert total_story >= 120, f"По ТЗ должно быть >= 120 сюжетных заданий, получено {total_story}"
    print(f"[PASS] Все {total_story} сюжетных заданий в 12 главах + {total_all - total_story} заданий Мастерских/Эпилога = {total_all} заданий!")


def verify_pixel_art_and_spritesheet():
    pa = (ROOT / "js" / "pixel-art.js").read_text(encoding="utf-8")
    palette_block = re.search(r"const PALETTE = \{([\s\S]*?)\};", pa).group(1)
    palette_chars = set(re.findall(r'"(.)":', palette_block))
    grids = re.findall(r"const ([A-Z0-9_]+) = \[\s*((?:\s*\"[^\"]+\",?\s*)+)\];", pa)
    assert len(grids) >= 50, f"Ожидалось >= 50 спрайтов, найдено {len(grids)}"
    for name, body in grids:
        rows = re.findall(r'"([^"]+)"', body)
        assert len(rows) == 16, f"Спрайт {name}: {len(rows)} строк вместо 16!"
        for idx, r in enumerate(rows):
            assert len(r) == 16, f"Спрайт {name}, строка {idx}: длина {len(r)} != 16"
            unknown = set(r) - palette_chars
            assert not unknown, f"Спрайт {name}, строка {idx}: неизвестные символы {unknown}"
    print(f"[OK] Все {len(grids)} пиксель-арт спрайтов строго 16x16 и все цвета есть в PALETTE!")

    try:
        from PIL import Image
    except ImportError:
        return
    sheet = Image.open(ROOT / "assets" / "sprites" / "hero_sheet.png")
    assert sheet.size == (256, 192) and sheet.mode == "RGBA"
    for r in range(3):
        for c in range(4):
            assert sheet.crop((c * 64, r * 64, (c + 1) * 64, (r + 1) * 64)).getbbox() is not None
    print("[OK] Спрайтшит главного героя hero_sheet.png (256x192 RGBA, 12 кадров) валиден!")


def verify_dom_and_js():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html_ids = set(re.findall(r'id="([^"]+)"', html))
    js_dir = ROOT / "js"
    exports_map = {}
    for p in sorted(js_dir.glob("*.js")):
        src = p.read_text(encoding="utf-8")
        exports_map[p.name] = set(re.findall(r"export\s+(?:class|function|const|let|var)\s+([A-Za-z0-9_]+)", src))
        for found_id in re.findall(r'getElementById\("([^"]+)"\)', src):
            assert found_id in html_ids, f"{p.name}: отсутствует id='{found_id}' в index.html"
    for p in sorted(js_dir.glob("*.js")):
        src = p.read_text(encoding="utf-8")
        for names_str, target in re.findall(r"import\s*\{([^}]+)\}\s*from\s*['\"]\.\/([^'\"]+)['\"]", src):
            assert target in exports_map, f"{p.name}: файл {target} не найден"
            for n in [x.strip().split(" as ")[0].strip() for x in names_str.split(",") if x.strip()]:
                assert n in exports_map[target], f"{p.name}: символ {n} не экспортируется из {target}"
    print("[OK] Все DOM IDs и ES-модули JS полностью согласованы!")


if __name__ == "__main__":
    verify_all_chapters()
    verify_pixel_art_and_spritesheet()
    verify_dom_and_js()
    print("\nВСЕ АВТОТЕСТЫ «КОД И КЛИНОК» v3.0 (ВСЕ 12 ГЛАВ) УСПЕШНО ПРОЙДЕНЫ!")
