import ast
import collections
import copy
import csv
import hashlib
import io
import json
import math
import random
import re
import string
import tokenize
import traceback

# ==============================================================================
# Код и Клинок — Полное ядро исполнения Python-кода (Главы 1–12, Мастерские 1–4, Эпилог)
# Используется как внутри Pyodide Web Worker в браузере, так и в автотестах.
# ==============================================================================

SAFE_MODULES = {
    "math": math,
    "random": random,
    "csv": csv,
    "json": json,
    "hashlib": hashlib,
    "re": re,
    "string": string,
    "collections": collections,
    "io": io,
}


def translate_python_error(exc_type_name: str, message: str, lineno: int | None, source_line: str = "") -> str:
    """Понятное объяснение настоящей ошибки Python на русском языке."""
    msg_low = (message or "").lower()
    line_hint = f" в строке {lineno}" if lineno else ""

    if exc_type_name == "SyntaxError":
        if "unterminated string literal" in msg_low or "eol while scanning string literal" in msg_low:
            return (
                f"Незакрытая строка{line_hint}: ты открыл кавычку, но забыл закрыть её такой же кавычкой "
                f'в конце строки (например, "текст" или \'текст\').'
            )
        if "was never closed" in msg_low or "unexpected eof" in msg_low:
            return (
                f"Незакрытая скобка{line_hint}: проверь, что у каждой открывающей скобки `(`, `[` или `{{` есть "
                f"парная закрывающая `)`, `]` или `}}`."
            )
        if "expected ':'" in msg_low:
            return (
                f"Забыто двоеточие `:`{line_hint}: после заголовка `if`, `elif`, `else`, `for`, `while`, `def`, `class`, `try`, `except` или `with` "
                f"в Python всегда ставится двоеточие `:`."
            )
        if "f-string" in msg_low:
            return (
                f"Ошибка в f-строке{line_hint}: проверь фигурные скобки `{{...}}` внутри f-строки "
                f"и убедись, что кавычки внутри не конфликтуют с внешними."
            )
        if "cannot assign to" in msg_low:
            return (
                f"Неверное присваивание{line_hint}: слева от знака `=` должно стоять имя переменной "
                f"(для сравнения на равенство используется двойной знак `==`)."
            )
        if "invalid syntax" in msg_low and source_line and "print" in source_line and "(" not in source_line:
            return (
                f"Ошибка синтаксиса{line_hint}: в Python 3 аргументы команды print нужно брать "
                f'в круглые скобки, например: print("Привет").'
            )
        return f"Синтаксическая ошибка{line_hint}: проверь двоеточия `:`, кавычки, скобки и знаки операций."

    if exc_type_name == "IndentationError":
        return (
            f"Ошибка отступа{line_hint}: в Python блоки кода внутри `if`, `for`, `while`, `def`, `class`, `with`, `try` "
            f"выделяются ровно 4 пробелами. Выровни отступы."
        )

    if exc_type_name == "NameError":
        m = re.search(r"name '([^']+)' is not defined", message or "")
        bad_name = m.group(1) if m else ""
        if bad_name:
            suggestions = {
                "Print": "print", "PRINT": "print", "prnt": "print", "pritn": "print",
                "Input": "input", "Int": "int", "Float": "float", "Str": "str",
                "true": "True (с большой буквы)", "false": "False (с большой буквы)",
                "none": "None (с большой буквы)", "Hero": "hero (с маленькой буквы)",
                "move_right": "hero.move_right()", "move_left": "hero.move_left()",
                "move_up": "hero.move_up()", "move_down": "hero.move_down()",
                "attack": "hero.attack()", "cast": "hero.cast(...)",
                "take": "hero.take()",
            }
            if bad_name in suggestions:
                return f"Неизвестное имя `{bad_name}`{line_hint}. Возможно, ты имел в виду `{suggestions[bad_name]}`?"
            return (
                f"Python не знает имени `{bad_name}`{line_hint}. Проверь опечатки, регистр букв, "
                f'создана ли переменная раньше или не забыты ли кавычки: "{bad_name}".'
            )
        return f"Неизвестное имя{line_hint}: проверь написание команд и переменных."

    if exc_type_name == "UnboundLocalError":
        return (
            f"Ошибка области видимости{line_hint}: переменная изменяется внутри функции до того, как ей присвоено "
            f"локальное значение. Передай её параметром или верни через `return`."
        )

    if exc_type_name == "AttributeError":
        m = re.search(r"has no attribute '([^']+)'", message or "")
        attr = m.group(1) if m else ""
        return (
            f"У объекта нет метода или свойства `{attr}`{line_hint}. Проверь написание имени "
            f"(например, у hero: move_right, move_left, move_up, move_down, attack, cast, build_bridge, can_move, open, take, look)."
        )

    if exc_type_name == "TypeError":
        if "can only concatenate str" in msg_low or "unsupported operand type(s) for +" in msg_low:
            return (
                f"Нельзя складывать строку и число напрямую{line_hint}! "
                f"Преобразуй строку через int()/float() или используй f-строку."
            )
        if "takes" in msg_low and "positional argument" in msg_low:
            return f"Неверное количество аргументов в скобках{line_hint}: проверь параметры функции или метода."
        if "not callable" in msg_low:
            return f"Попытка вызвать объект как функцию{line_hint}: возможно, поставлены лишние скобки `()`."
        if "not subscriptable" in msg_low:
            return f"Нельзя брать элемент по индексу `[...]` у этого типа данных{line_hint}."
        return f"Несовместимые типы данных{line_hint}: {message}"

    if exc_type_name == "ValueError":
        if "invalid literal for int()" in msg_low or "could not convert string to float" in msg_low:
            return f"Не удалось превратить текст в число{line_hint}: int()/float() получили нечисловую строку."
        return f"Неподходящее значение{line_hint}: {message}"

    if exc_type_name == "IndexError":
        return f"Выход за границы списка или строки{line_hint}: индекс больше, чем количество элементов (нумерация идёт с 0)."

    if exc_type_name == "KeyError":
        return f"Ключ {message} не найден в словаре{line_hint}: проверь написание ключа или используй метод `.get()`."

    if exc_type_name == "ZeroDivisionError":
        return f"Деление на ноль{line_hint}: в математике и Python на 0 делить нельзя."

    if exc_type_name == "AssertionError":
        return f"Проверка `assert` не прошла{line_hint}: условие оказалось ложным ({message or 'проверь логику'})."

    if exc_type_name == "FileNotFoundError":
        return f"Файл не найден{line_hint}: проверь точное имя файла (например, `names.txt`, `archive.csv`, `chronicle.json`)."

    if exc_type_name in ("ImportError", "ModuleNotFoundError"):
        return f"Модуль недоступен в песочнице{line_hint}: {message}. Разрешены: {', '.join(sorted(SAFE_MODULES))}."

    if exc_type_name == "EOFError":
        return f"Команда input() запросила больше строк, чем передано в этом задании{line_hint}."

    if exc_type_name == "RecursionError":
        return f"Слишком глубокая рекурсия{line_hint}: функция вызывает саму себя бесконечно — не хватает условия выхода."

    return f"Ошибка `{exc_type_name}`{line_hint}: {message}"


class VirtualFile:
    """Виртуальный текстовый файл в памяти для глав 11–12 (поддерживает with, csv, json)."""
    def __init__(self, vfs: dict, filename: str, mode: str = "r"):
        self._vfs = vfs
        self._filename = filename
        self._mode = mode
        self._closed = False
        if "r" in mode and "+" not in mode:
            if filename not in vfs:
                raise FileNotFoundError(f"Файл '{filename}' не найден")
            self._buf = io.StringIO(vfs[filename])
        elif "w" in mode:
            self._buf = io.StringIO("")
        elif "a" in mode:
            existing = vfs.get(filename, "")
            self._buf = io.StringIO(existing)
            self._buf.seek(0, io.SEEK_END)
        else:
            existing = vfs.get(filename, "")
            self._buf = io.StringIO(existing)

    def read(self, size=-1):
        return self._buf.read(size)

    def readline(self, size=-1):
        return self._buf.readline(size)

    def readlines(self, hint=-1):
        return self._buf.readlines(hint)

    def write(self, s):
        if "r" in self._mode and "+" not in self._mode:
            raise io.UnsupportedOperation("Файл открыт только для чтения")
        return self._buf.write(str(s))

    def writelines(self, lines):
        for line in lines:
            self.write(line)

    def flush(self):
        if "w" in self._mode or "a" in self._mode or "+" in self._mode:
            self._vfs[self._filename] = self._buf.getvalue()

    def close(self):
        if not self._closed:
            self.flush()
            self._buf.close()
            self._closed = True

    def __iter__(self):
        return self._buf.__iter__()

    def __next__(self):
        return next(self._buf)

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()
        return False


class GameEntityProxy:
    """Обёртка для врага/сундука/предмета в Python-коде игрока."""
    def __init__(self, data: dict):
        self._data = data

    @property
    def id(self):
        return self._data.get("id")

    @property
    def name(self):
        return self._data.get("name", "")

    @property
    def type(self):
        return self._data.get("type", "")

    @property
    def hp(self):
        return self._data.get("hp", 0)

    @property
    def max_hp(self):
        return self._data.get("max_hp", self._data.get("hp", 0))

    @property
    def weakness(self):
        return self._data.get("weakness", "")

    @property
    def x(self):
        return self._data.get("x", 0)

    @property
    def y(self):
        return self._data.get("y", 0)

    @property
    def alive(self):
        return self._data.get("hp", 0) > 0

    @property
    def shielded(self):
        return bool(self._data.get("shielded", False))

    @property
    def opened(self):
        return bool(self._data.get("opened", False))

    def __repr__(self):
        return f"<{self.name} (type={self.type}, hp={self.hp})>"


class WorldEngine:
    """Игровая модель мира: выполняет команды, ведёт журнал событий и виртуальную ФС."""

    MAX_EVENTS = 600
    WALKABLE_TILES = {0, 2, 5, 6, 7, 8, 9, 12, 14, 16, 17, 19, 21, 23, 25, 27, 29}
    BRIDGEABLE_TILES = {3, 15, 24}  # вода, болото, лава

    def __init__(self, world_state: dict, quest_spec: dict, override_inputs=None, override_vfs=None):
        self.world = copy.deepcopy(world_state)
        self.quest = quest_spec or {}
        self.is_workshop = bool(self.world.get("workshop_mode", False))
        self.events = []
        self.stdout = []
        self.actions_log = []
        raw_inputs = override_inputs if override_inputs is not None else self.quest.get("inputs", [])
        self.input_queue = list(raw_inputs)
        self.input_prompts = list(self.quest.get("input_prompts", []))
        raw_vfs = override_vfs if override_vfs is not None else self.quest.get("virtual_files", {})
        self.vfs = copy.deepcopy(raw_vfs)
        self.width = self.world.get("map", {}).get("width", 1)
        self.height = self.world.get("map", {}).get("height", 1)
        self.tiles = self.world.get("map", {}).get("tiles", [[0]])

    def emit(self, event_type: str, **payload):
        if len(self.events) >= self.MAX_EVENTS:
            raise RuntimeError("Слишком много действий за один запуск (превышен лимит 600 событий).")
        ev = {"type": event_type}
        ev.update(payload)
        self.events.append(ev)

    def _is_walkable(self, x: int, y: int) -> tuple[bool, str]:
        if x < 0 or y < 0 or x >= self.width or y >= self.height:
            return False, "край карты"
        tile = self.tiles[y][x]
        if tile not in self.WALKABLE_TILES:
            if tile in self.BRIDGEABLE_TILES:
                return False, "трясина или вода (нужен мост)"
            return False, "стена или препятствие"
        for door in self.world.get("doors", []):
            if door["x"] == x and door["y"] == y and not door.get("opened", False):
                return False, f"запертые ворота ({door.get('name', 'врата')})"
        for chest in self.world.get("chests", []):
            if chest["x"] == x and chest["y"] == y:
                return False, f"сундук ({chest.get('name', 'сундук')})"
        for enemy in self.world.get("enemies", []):
            if enemy["x"] == x and enemy["y"] == y and enemy.get("hp", 0) > 0:
                return False, f"враг ({enemy.get('name', 'противник')})"
        return True, ""

    def can_move_dir(self, direction: str) -> bool:
        if self.is_workshop:
            return False
        hero = self.world["hero"]
        deltas = {"right": (1, 0), "left": (-1, 0), "up": (0, -1), "down": (0, 1)}
        if direction not in deltas:
            raise ValueError("Направление должно быть 'right', 'left', 'up' или 'down'.")
        dx, dy = deltas[direction]
        ok, _ = self._is_walkable(hero["x"] + dx, hero["y"] + dy)
        return ok

    def _manhattan(self, x1, y1, x2, y2):
        return abs(x1 - x2) + abs(y1 - y2)

    def _check_speech_triggers(self):
        """Проверяет, сняла ли речь рыцаря Печать с босса."""
        full_out = "\n".join(self.stdout)
        for enemy in self.world.get("enemies", []):
            if enemy.get("hp", 0) > 0 and enemy.get("shielded", False):
                phrases = enemy.get("unshield_phrases", [])
                if phrases and all(p in full_out for p in phrases):
                    enemy["shielded"] = False
                    self.emit(
                        "unshield",
                        enemy_id=enemy["id"],
                        name=enemy["name"],
                        x=enemy["x"],
                        y=enemy["y"],
                        text=enemy.get("unshield_message", "Печать разрушена силой верного заклинания!")
                    )

    def handle_print(self, *args, sep=" ", end="\n"):
        text = sep.join(str(a) for a in args)
        if text == "":
            self.stdout.append("")
        else:
            for part in text.split("\n"):
                self.stdout.append(part)
        self.actions_log.append(("print", text))
        if not self.is_workshop and "hero" in self.world:
            self.emit("speak", text=text, x=self.world["hero"]["x"], y=self.world["hero"]["y"])
            self._check_speech_triggers()

    def handle_input(self, prompt=""):
        speaker_hint = self.input_prompts.pop(0) if self.input_prompts else ""
        if prompt:
            self.emit("console", text=str(prompt))
        if not self.input_queue:
            raise EOFError("Нет доступного ответа для input().")
        val = str(self.input_queue.pop(0))
        self.actions_log.append(("input", val))
        label = f"📥 {speaker_hint}: «{val}»" if speaker_hint else f"📥 input() получил: «{val}»"
        self.emit("console", text=label)
        self.emit("input_reply", prompt=str(prompt), value=val)
        return val

    def handle_open_file(self, filename, mode="r", encoding=None, newline=None):
        if not isinstance(filename, str):
            raise TypeError("Имя файла должно быть строкой, например: open('names.txt', 'r')")
        self.actions_log.append(("open_file", filename, mode))
        return VirtualFile(self.vfs, filename, mode)

    def move_hero(self, dx: int, dy: int, steps: int = 1, direction: str = "down"):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря — используй чистый Python!")
        if not isinstance(steps, int) or isinstance(steps, bool):
            raise TypeError("Количество шагов должно быть целым числом, например: hero.move_right(3)")
        if steps < 0:
            raise ValueError("Количество шагов не может быть отрицательным.")
        if steps > 40:
            raise ValueError("За одну команду рыцарь может пройти не больше 40 клеток.")
        hero = self.world["hero"]
        for _ in range(steps):
            nx, ny = hero["x"] + dx, hero["y"] + dy
            ok, reason = self._is_walkable(nx, ny)
            if not ok:
                self.emit("bump", x=hero["x"], y=hero["y"], target_x=nx, target_y=ny, direction=direction, reason=reason)
                self.emit("console", text=f"Путь преграждает {reason} в ({nx}, {ny}). Арден в ({hero['x']}, {hero['y']}).")
                break
            hero["x"] = nx
            hero["y"] = ny
            hero["facing"] = direction
            self.actions_log.append(("move", direction, nx, ny))
            self.emit("move", x=nx, y=ny, direction=direction)

    def build_bridge(self, direction: str = "right"):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря!")
        deltas = {"right": (1, 0), "left": (-1, 0), "up": (0, -1), "down": (0, 1)}
        if direction not in deltas:
            raise ValueError("Направление моста: 'right', 'left', 'up' или 'down'.")
        hero = self.world["hero"]
        dx, dy = deltas[direction]
        tx, ty = hero["x"] + dx, hero["y"] + dy
        if not (0 <= tx < self.width and 0 <= ty < self.height):
            self.emit("console", text="Здесь край карты — мост не положить.")
            return False
        if self.tiles[ty][tx] in self.BRIDGEABLE_TILES:
            self.tiles[ty][tx] = 9  # деревянный мост
            self.actions_log.append(("build_bridge", tx, ty))
            self.emit("build_bridge", x=tx, y=ty, direction=direction)
            return True
        self.emit("console", text=f"В клетке ({tx}, {ty}) уже твёрдая земля — мост не требуется.")
        return False

    def cast_spell(self, spell: str, target_arg=None):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря!")
        if not isinstance(spell, str) or not spell.strip():
            raise ValueError("Укажи название заклинания строкой, например: hero.cast('light')")
        spell_key = spell.strip().lower()
        hero = self.world["hero"]
        self.actions_log.append(("cast", spell_key))

        if spell_key == "heal":
            old_hp = hero["hp"]
            hero["hp"] = min(hero["max_hp"], hero["hp"] + 35)
            self.emit("cast", spell="heal", x=hero["x"], y=hero["y"], target_x=hero["x"], target_y=hero["y"])
            self.emit("heal", amount=hero["hp"] - old_hp, hp=hero["hp"], x=hero["x"], y=hero["y"])
            return True

        if spell_key == "shield":
            hero["magic_shield"] = True
            self.emit("cast", spell="shield", x=hero["x"], y=hero["y"], target_x=hero["x"], target_y=hero["y"])
            self.emit("console", text="🛡️ Магический щит окружил Ардена!")
            return True

        # Боевое заклинание по ближайшему врагу (в радиусе до 4 клеток!)
        target_id = None
        if isinstance(target_arg, GameEntityProxy):
            target_id = target_arg.id
        elif isinstance(target_arg, str):
            target_id = target_arg.lower()

        target = None
        for enemy in self.world.get("enemies", []):
            if enemy.get("hp", 0) <= 0:
                continue
            if target_id is not None and target_id not in (enemy["id"].lower(), enemy["name"].lower()):
                continue
            if self._manhattan(hero["x"], hero["y"], enemy["x"], enemy["y"]) <= 4:
                target = enemy
                break

        if not target:
            self.emit("cast", spell=spell_key, x=hero["x"], y=hero["y"], target_x=hero["x"], target_y=hero["y"])
            self.emit("console", text=f"Заклинание '{spell_key}' вспыхнуло в воздухе, но рядом нет врага.")
            return False

        self.emit("cast", spell=spell_key, x=hero["x"], y=hero["y"], target_x=target["x"], target_y=target["y"])

        if target.get("shielded", False):
            weak = (target.get("weakness") or "").lower()
            if weak and spell_key == weak:
                target["shielded"] = False
                self.emit("unshield", enemy_id=target["id"], name=target["name"], x=target["x"], y=target["y"],
                          text=f"Заклинание '{spell_key}' разбивает защиту врага {target['name']}!")
            else:
                self.emit("console", text=f"Щит врага {target['name']} поглотил заклинание '{spell_key}'!")
                return False

        weak = (target.get("weakness") or "").lower()
        base_dmg = hero.get("attack", 15)
        dmg = base_dmg * 2 if (weak and spell_key == weak) else base_dmg
        target["hp"] = max(0, target["hp"] - dmg)
        self.emit(
            "attack",
            x=hero["x"], y=hero["y"], target_x=target["x"], target_y=target["y"],
            enemy_id=target["id"], enemy_name=target["name"],
            damage=dmg, enemy_hp=target["hp"], enemy_max_hp=target["max_hp"], blocked=False
        )
        if target["hp"] <= 0:
            self._handle_enemy_defeat(target)
        return True

    def _handle_enemy_defeat(self, target):
        self.emit(
            "defeat",
            enemy_id=target["id"], enemy_name=target["name"],
            x=target["x"], y=target["y"], is_boss=bool(target.get("is_boss", False))
        )
        drop_id = target.get("drops_item_id")
        if drop_id:
            for item in self.world.get("items", []):
                if item["id"] == drop_id:
                    item["hidden"] = False
                    self.emit("reveal_item", item_id=item["id"], name=item["name"], x=item["x"], y=item["y"])

    def take_item(self, item_arg=None):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря!")
        hero = self.world["hero"]
        target_name = None
        if isinstance(item_arg, GameEntityProxy):
            target_name = item_arg.id
        elif isinstance(item_arg, str):
            target_name = item_arg.lower()

        chosen = None
        for item in self.world.get("items", []):
            if item.get("taken", False) or item.get("hidden", False):
                continue
            if self._manhattan(hero["x"], hero["y"], item["x"], item["y"]) <= 1:
                if target_name is None or target_name in (item["id"].lower(), item["name"].lower()):
                    chosen = item
                    break

        if not chosen:
            self.emit("console", text=f"Рядом с ({hero['x']}, {hero['y']}) нет предмета.")
            return None

        chosen["taken"] = True
        inv_entry = {"id": chosen["id"], "name": chosen["name"], "icon": chosen.get("icon", "scroll")}
        if not any(i["id"] == chosen["id"] for i in hero["inventory"]):
            hero["inventory"].append(inv_entry)
        self.actions_log.append(("take", chosen["id"]))
        self.emit("take", item_id=chosen["id"], name=chosen["name"], x=chosen["x"], y=chosen["y"])
        if chosen.get("heal"):
            old_hp = hero["hp"]
            hero["hp"] = min(hero["max_hp"], hero["hp"] + chosen["heal"])
            self.emit("heal", amount=hero["hp"] - old_hp, hp=hero["hp"], x=hero["x"], y=hero["y"])
        return chosen["name"]

    def open_target(self, target_arg=None):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря!")
        hero = self.world["hero"]
        target_key = None
        if isinstance(target_arg, GameEntityProxy):
            target_key = target_arg.id
        elif isinstance(target_arg, str):
            target_key = target_arg.lower()

        for chest in self.world.get("chests", []):
            if chest.get("opened", False):
                continue
            if self._manhattan(hero["x"], hero["y"], chest["x"], chest["y"]) <= 1:
                if target_key is None or target_key in (chest["id"].lower(), chest["name"].lower()):
                    chest["opened"] = True
                    loot = chest.get("loot")
                    if loot and not any(i["id"] == loot["id"] for i in hero["inventory"]):
                        hero["inventory"].append(copy.deepcopy(loot))
                        if loot.get("attack_bonus"):
                            hero["attack"] = hero.get("attack", 10) + loot["attack_bonus"]
                    self.actions_log.append(("open", chest["id"]))
                    self.emit("open_chest", chest_id=chest["id"], name=chest["name"],
                              loot_name=loot["name"] if loot else None, x=chest["x"], y=chest["y"])
                    return True

        for door in self.world.get("doors", []):
            if door.get("opened", False):
                continue
            if self._manhattan(hero["x"], hero["y"], door["x"], door["y"]) <= 1:
                if target_key is None or target_key in (door["id"].lower(), door["name"].lower()):
                    req_key = door.get("requires_item")
                    if req_key and not any(i["id"] == req_key for i in hero["inventory"]):
                        self.emit("console", text=f"Врата «{door['name']}» заперты! Нужен ключ.")
                        return False
                    door["opened"] = True
                    self.actions_log.append(("open", door["id"]))
                    self.emit("open_door", door_id=door["id"], name=door["name"], x=door["x"], y=door["y"])
                    return True

        self.emit("console", text=f"Рядом с ({hero['x']}, {hero['y']}) нет закрытого сундука или ворот.")
        return False

    def attack_target(self, target_arg=None):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря!")
        hero = self.world["hero"]
        target_id = None
        if isinstance(target_arg, GameEntityProxy):
            target_id = target_arg.id
        elif isinstance(target_arg, str):
            target_id = target_arg.lower()

        target = None
        for enemy in self.world.get("enemies", []):
            if enemy.get("hp", 0) <= 0:
                continue
            if target_id is not None and target_id not in (enemy["id"].lower(), enemy["name"].lower()):
                continue
            if self._manhattan(hero["x"], hero["y"], enemy["x"], enemy["y"]) <= 1:
                target = enemy
                break

        if not target:
            self.emit("console", text=f"Рядом с Арденом ({hero['x']}, {hero['y']}) нет врага для удара.")
            return False

        if target.get("immune_to_steel", False):
            self.emit("attack", x=hero["x"], y=hero["y"], target_x=target["x"], target_y=target["y"],
                      enemy_id=target["id"], damage=0, blocked=True)
            weak = target.get("weakness", "light")
            self.emit("console", text=f"Сталь не берёт врага {target['name']}! Используй магию: hero.cast('{weak}').")
            return False

        if target.get("shielded", False):
            self.emit("attack", x=hero["x"], y=hero["y"], target_x=target["x"], target_y=target["y"],
                      enemy_id=target["id"], damage=0, blocked=True)
            self.emit("console", text=f"{target['name']} защищён Печатью! Сначала сними её заклинанием или расчётом.")
            return False

        dmg = hero.get("attack", 10)
        target["hp"] = max(0, target["hp"] - dmg)
        self.actions_log.append(("attack", target["id"], dmg))
        self.emit(
            "attack",
            x=hero["x"], y=hero["y"], target_x=target["x"], target_y=target["y"],
            enemy_id=target["id"], enemy_name=target["name"],
            damage=dmg, enemy_hp=target["hp"], enemy_max_hp=target["max_hp"], blocked=False
        )

        if target["hp"] <= 0:
            self._handle_enemy_defeat(target)
        else:
            enemy_dmg = target.get("damage", 5)
            if hero.get("magic_shield"):
                enemy_dmg = max(1, enemy_dmg // 2)
            if enemy_dmg > 0:
                hero["hp"] = max(1, hero["hp"] - enemy_dmg)
                self.emit(
                    "enemy_attack",
                    enemy_id=target["id"], enemy_name=target["name"],
                    x=target["x"], y=target["y"], target_x=hero["x"], target_y=hero["y"],
                    damage=enemy_dmg, hero_hp=hero["hp"]
                )
        return True

    def look_around(self):
        if self.is_workshop:
            raise RuntimeError("В Мастерской нет команд рыцаря!")
        hero = self.world["hero"]
        findings = []
        for enemy in self.world.get("enemies", []):
            if enemy.get("hp", 0) > 0 and self._manhattan(hero["x"], hero["y"], enemy["x"], enemy["y"]) <= 8:
                findings.append(f"Враг: {enemy['name']} (type={enemy['type']}, HP {enemy['hp']}) в ({enemy['x']}, {enemy['y']})")
        for item in self.world.get("items", []):
            if not item.get("taken", False) and not item.get("hidden", False) and self._manhattan(hero["x"], hero["y"], item["x"], item["y"]) <= 8:
                findings.append(f"Предмет: {item['name']} в ({item['x']}, {item['y']})")
        for chest in self.world.get("chests", []):
            if not chest.get("opened", False) and self._manhattan(hero["x"], hero["y"], chest["x"], chest["y"]) <= 8:
                findings.append(f"Сундук: {chest['name']} в ({chest['x']}, {chest['y']})")
        for door in self.world.get("doors", []):
            if not door.get("opened", False) and self._manhattan(hero["x"], hero["y"], door["x"], door["y"]) <= 8:
                findings.append(f"Врата: {door['name']} в ({door['x']}, {door['y']})")
        summary = "; ".join(findings) if findings else "Вокруг тихо."
        self.actions_log.append(("look", summary))
        self.emit("look", x=hero["x"], y=hero["y"], text=summary)
        return summary


class HeroProxy:
    """Объект hero, доступный игроку в Python."""
    def __init__(self, engine: WorldEngine):
        self._engine = engine

    @property
    def hp(self):
        return self._engine.world["hero"]["hp"]

    @property
    def max_hp(self):
        return self._engine.world["hero"]["max_hp"]

    @property
    def attack_power(self):
        return self._engine.world["hero"].get("attack", 10)

    @property
    def x(self):
        return self._engine.world["hero"]["x"]

    @property
    def y(self):
        return self._engine.world["hero"]["y"]

    @property
    def inventory(self):
        return [i["name"] for i in self._engine.world["hero"]["inventory"]]

    def move_right(self, steps=1):
        self._engine.move_hero(1, 0, steps, "right")

    def move_left(self, steps=1):
        self._engine.move_hero(-1, 0, steps, "left")

    def move_up(self, steps=1):
        self._engine.move_hero(0, -1, steps, "up")

    def move_down(self, steps=1):
        self._engine.move_hero(0, 1, steps, "down")

    def can_move(self, direction="right"):
        return self._engine.can_move_dir(direction)

    def build_bridge(self, direction="right"):
        return self._engine.build_bridge(direction)

    def cast(self, spell, target=None):
        return self._engine.cast_spell(spell, target)

    def take(self, item=None):
        return self._engine.take_item(item)

    def open(self, target=None):
        return self._engine.open_target(target)

    def attack(self, target=None):
        return self._engine.attack_target(target)

    def look(self):
        return self._engine.look_around()

    def say(self, text):
        self._engine.handle_print(text)


def analyze_code_ast_and_tokens(code: str) -> dict:
    """Анализ кода через ast и tokenize для честной проверки изученных конструкций."""
    info = {
        "print_calls": 0,
        "input_calls": 0,
        "comment_count": 0,
        "comments": [],
        "assigned_vars": set(),
        "used_vars": set(),
        "has_arithmetic": False,
        "has_comparison": False,
        "has_bool_op": False,
        "type_conversions": set(),
        "has_fstring": False,
        "has_if": False,
        "has_elif": False,
        "has_else": False,
        "has_for": False,
        "has_range": False,
        "has_while": False,
        "has_break": False,
        "has_continue": False,
        "has_list": False,
        "has_tuple": False,
        "has_set": False,
        "has_slice": False,
        "has_dict": False,
        "has_sorted": False,
        "has_def": False,
        "has_return": False,
        "imports": set(),
        "has_try": False,
        "has_assert": False,
        "has_with": False,
        "has_class": False,
        "has_inheritance": False,
        "has_newline_escape": False,
        "string_literals": [],
        "call_names": [],
    }
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return info

    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                fname = node.func.id
                info["call_names"].append(fname)
                if fname == "print":
                    info["print_calls"] += 1
                elif fname == "input":
                    info["input_calls"] += 1
                elif fname == "range":
                    info["has_range"] = True
                elif fname == "sorted":
                    info["has_sorted"] = True
                elif fname == "set":
                    info["has_set"] = True
                elif fname == "tuple":
                    info["has_tuple"] = True
                elif fname == "list":
                    info["has_list"] = True
                elif fname == "dict":
                    info["has_dict"] = True
                elif fname in ("int", "float", "str", "bool"):
                    info["type_conversions"].add(fname)
            elif isinstance(node.func, ast.Attribute):
                info["call_names"].append(node.func.attr)
        elif isinstance(node, ast.Assign):
            for tgt in node.targets:
                if isinstance(tgt, ast.Name):
                    info["assigned_vars"].add(tgt.id)
        elif isinstance(node, ast.AugAssign):
            if isinstance(node.target, ast.Name):
                info["assigned_vars"].add(node.target.id)
            info["has_arithmetic"] = True
        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
            info["used_vars"].add(node.id)
        elif isinstance(node, ast.BinOp):
            if isinstance(node.op, (ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod, ast.Pow)):
                info["has_arithmetic"] = True
        elif isinstance(node, ast.Compare):
            info["has_comparison"] = True
        elif isinstance(node, ast.BoolOp):
            info["has_bool_op"] = True
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            info["has_bool_op"] = True
        elif isinstance(node, ast.JoinedStr):
            info["has_fstring"] = True
        elif isinstance(node, ast.If):
            info["has_if"] = True
            if node.orelse:
                if len(node.orelse) == 1 and isinstance(node.orelse[0], ast.If):
                    info["has_elif"] = True
                else:
                    info["has_else"] = True
        elif isinstance(node, ast.For):
            info["has_for"] = True
        elif isinstance(node, ast.While):
            info["has_while"] = True
        elif isinstance(node, ast.Break):
            info["has_break"] = True
        elif isinstance(node, ast.Continue):
            info["has_continue"] = True
        elif isinstance(node, (ast.List, ast.ListComp)):
            info["has_list"] = True
        elif isinstance(node, ast.Tuple):
            info["has_tuple"] = True
        elif isinstance(node, (ast.Set, ast.SetComp)):
            info["has_set"] = True
        elif isinstance(node, ast.Slice):
            info["has_slice"] = True
        elif isinstance(node, (ast.Dict, ast.DictComp)):
            info["has_dict"] = True
        elif isinstance(node, ast.FunctionDef):
            info["has_def"] = True
        elif isinstance(node, ast.Return):
            info["has_return"] = True
        elif isinstance(node, ast.Import):
            for alias in node.names:
                info["imports"].add(alias.name.split(".")[0])
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                info["imports"].add(node.module.split(".")[0])
        elif isinstance(node, ast.Try):
            info["has_try"] = True
        elif isinstance(node, ast.Assert):
            info["has_assert"] = True
        elif isinstance(node, ast.With):
            info["has_with"] = True
        elif isinstance(node, ast.ClassDef):
            info["has_class"] = True
            if node.bases:
                info["has_inheritance"] = True
        elif isinstance(node, ast.Constant) and isinstance(node.value, str):
            info["string_literals"].append(node.value)
            if "\n" in node.value:
                info["has_newline_escape"] = True

    try:
        tokens = tokenize.generate_tokens(io.StringIO(code).readline)
        for tok in tokens:
            if tok.type == tokenize.COMMENT:
                info["comment_count"] += 1
                info["comments"].append(tok.string.lstrip("#").strip())
    except tokenize.TokenError:
        pass

    return info


def evaluate_checks(checks: list, engine: WorldEngine, code_info: dict) -> tuple[bool, list]:
    """Проверяет все условия задания по результату в мире, выводу, файлам и AST."""
    results = []
    all_passed = True
    stdout_lines = engine.stdout
    full_stdout = "\n".join(stdout_lines)
    hero = engine.world.get("hero", {"x": 0, "y": 0, "inventory": []})

    for chk in checks:
        ctype = chk["type"]
        label = chk.get("label", ctype)
        passed = False

        if ctype == "stdout_contains":
            needle = chk["value"]
            passed = (needle.lower() in full_stdout.lower()) if chk.get("case_insensitive") else (needle in full_stdout)
        elif ctype == "stdout_not_contains":
            passed = chk["value"] not in full_stdout
        elif ctype == "stdout_exact_lines":
            actual = [line.strip() for line in stdout_lines if line.strip() != ""]
            passed = actual == chk["lines"]
        elif ctype == "stdout_min_lines":
            passed = len([line for line in stdout_lines if line.strip() != ""]) >= chk["count"]
        elif ctype == "ast_min_prints":
            passed = code_info["print_calls"] >= chk["count"]
        elif ctype == "ast_exact_prints":
            passed = code_info["print_calls"] == chk["count"]
        elif ctype == "ast_min_comments":
            passed = code_info["comment_count"] >= chk["count"]
        elif ctype == "ast_uses_newline_in_string":
            passed = code_info["has_newline_escape"]
        elif ctype == "ast_uses_variable":
            req_name = chk.get("name")
            passed = (req_name in code_info["assigned_vars"]) if req_name else (len(code_info["assigned_vars"]) >= chk.get("count", 1))
        elif ctype == "ast_uses_arithmetic":
            passed = code_info["has_arithmetic"]
        elif ctype == "ast_uses_comparison":
            passed = code_info["has_comparison"]
        elif ctype == "ast_requires_bool_op":
            passed = code_info["has_bool_op"]
        elif ctype == "ast_uses_type_conversion":
            req_fn = chk.get("func")
            passed = (req_fn in code_info["type_conversions"]) if req_fn else (len(code_info["type_conversions"]) >= 1)
        elif ctype == "ast_uses_input":
            passed = code_info["input_calls"] >= chk.get("count", 1)
        elif ctype == "ast_uses_fstring":
            passed = code_info["has_fstring"]
        elif ctype == "ast_requires_if":
            passed = code_info["has_if"]
        elif ctype == "ast_requires_elif":
            passed = code_info["has_elif"]
        elif ctype == "ast_requires_else":
            passed = code_info["has_else"]
        elif ctype == "ast_requires_for":
            passed = code_info["has_for"]
        elif ctype == "ast_requires_range":
            passed = code_info["has_range"]
        elif ctype == "ast_requires_while":
            passed = code_info["has_while"]
        elif ctype == "ast_requires_break":
            passed = code_info["has_break"]
        elif ctype == "ast_requires_continue":
            passed = code_info["has_continue"]
        elif ctype == "ast_requires_list":
            passed = code_info["has_list"]
        elif ctype == "ast_requires_tuple":
            passed = code_info["has_tuple"]
        elif ctype == "ast_requires_set":
            passed = code_info["has_set"]
        elif ctype == "ast_requires_slice":
            passed = code_info["has_slice"]
        elif ctype == "ast_requires_dict":
            passed = code_info["has_dict"]
        elif ctype == "ast_requires_sorted":
            passed = code_info["has_sorted"]
        elif ctype == "ast_requires_def":
            passed = code_info["has_def"]
        elif ctype == "ast_requires_return":
            passed = code_info["has_return"]
        elif ctype == "ast_requires_import":
            mod_name = chk.get("module")
            passed = (mod_name in code_info["imports"]) if mod_name else (len(code_info["imports"]) >= 1)
        elif ctype == "ast_requires_try":
            passed = code_info["has_try"]
        elif ctype == "ast_requires_assert":
            passed = code_info["has_assert"]
        elif ctype == "ast_requires_with":
            passed = code_info["has_with"]
        elif ctype == "ast_requires_class":
            passed = code_info["has_class"]
        elif ctype == "ast_requires_inheritance":
            passed = code_info["has_inheritance"]
        elif ctype == "hero_has_item":
            passed = any(i["id"] == chk["item_id"] for i in hero.get("inventory", []))
        elif ctype == "chest_opened":
            passed = any(c["id"] == chk["chest_id"] and c.get("opened") for c in engine.world.get("chests", []))
        elif ctype == "door_opened":
            passed = any(d["id"] == chk["door_id"] and d.get("opened") for d in engine.world.get("doors", []))
        elif ctype == "enemy_defeated":
            passed = any(e["id"] == chk["enemy_id"] and e.get("hp", 0) <= 0 for e in engine.world.get("enemies", []))
        elif ctype == "hero_at":
            passed = (hero["x"] == chk["x"] and hero["y"] == chk["y"])
        elif ctype == "hero_min_x":
            passed = hero["x"] >= chk["x"]
        elif ctype == "action_used":
            passed = any(a[0] == chk["action"] for a in engine.actions_log)
        elif ctype == "cast_used":
            req_spell = chk.get("spell")
            if req_spell:
                passed = any(a[0] == "cast" and a[1] == req_spell.lower() for a in engine.actions_log)
            else:
                passed = any(a[0] == "cast" for a in engine.actions_log)
        elif ctype == "bridge_built":
            cnt = sum(1 for a in engine.actions_log if a[0] == "build_bridge")
            passed = cnt >= chk.get("count", 1)
        elif ctype == "file_contains":
            fname = chk["filename"]
            passed = fname in engine.vfs and chk["value"] in engine.vfs[fname]
        elif ctype == "file_exists":
            passed = chk["filename"] in engine.vfs

        if not passed:
            all_passed = False
        results.append({"label": label, "passed": passed})

    return all_passed, results


def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split(".")[0]
    if root not in SAFE_MODULES:
        raise ModuleNotFoundError(f"Модуль '{name}' запрещён в учебной песочнице")
    return SAFE_MODULES[root]


def _execute_single_run(compiled, world_state: dict, quest_spec: dict, code_info: dict,
                        override_inputs=None, override_vars=None, override_vfs=None):
    """Запускает скомпилированный код на одном состоянии мира, input(), переменных и виртуальной ФС."""
    engine = WorldEngine(world_state, quest_spec, override_inputs=override_inputs, override_vfs=override_vfs)
    hero = HeroProxy(engine)

    if "random_seed" in quest_spec:
        random.seed(quest_spec["random_seed"])

    safe_builtins = {
        "__build_class__": __build_class__,
        "__import__": _safe_import,
        "print": engine.handle_print,
        "input": engine.handle_input,
        "open": engine.handle_open_file,
        "len": len, "range": range, "int": int, "float": float, "str": str, "bool": bool,
        "list": list, "dict": dict, "tuple": tuple, "set": set, "frozenset": frozenset,
        "abs": abs, "min": min, "max": max, "sum": sum, "round": round, "pow": pow,
        "divmod": divmod, "sorted": sorted, "reversed": reversed, "enumerate": enumerate,
        "zip": zip, "map": map, "filter": filter, "any": any, "all": all,
        "chr": chr, "ord": ord, "hex": hex, "bin": bin, "repr": repr, "format": format,
        "type": type, "isinstance": isinstance, "issubclass": issubclass,
        "super": super, "object": object, "property": property, "staticmethod": staticmethod,
        "classmethod": classmethod, "hasattr": hasattr, "getattr": getattr, "setattr": setattr,
        "True": True, "False": False, "None": None,
        "Exception": Exception, "BaseException": BaseException,
        "ValueError": ValueError, "TypeError": TypeError, "ZeroDivisionError": ZeroDivisionError,
        "IndexError": IndexError, "KeyError": KeyError, "AttributeError": AttributeError,
        "RuntimeError": RuntimeError, "AssertionError": AssertionError,
        "FileNotFoundError": FileNotFoundError, "NameError": NameError, "EOFError": EOFError,
    }

    exec_globals = {
        "__builtins__": safe_builtins,
        "__name__": "__main__",
    }

    if not engine.is_workshop and "hero" in engine.world:
        exec_globals["hero"] = hero
        alive_enemies = [e for e in engine.world.get("enemies", []) if e.get("hp", 0) > 0]
        if alive_enemies:
            alive_enemies.sort(key=lambda e: engine._manhattan(hero.x, hero.y, e["x"], e["y"]))
            exec_globals["enemy"] = GameEntityProxy(alive_enemies[0])
            exec_globals["enemies"] = [GameEntityProxy(e) for e in alive_enemies]
        else:
            exec_globals["enemy"] = None
            exec_globals["enemies"] = []

        closed_chests = [c for c in engine.world.get("chests", []) if not c.get("opened", False)]
        if closed_chests:
            closed_chests.sort(key=lambda c: engine._manhattan(hero.x, hero.y, c["x"], c["y"]))
            exec_globals["chest"] = GameEntityProxy(closed_chests[0])

    vars_to_inject = copy.deepcopy(quest_spec.get("variables", {}))
    if override_vars:
        vars_to_inject.update(copy.deepcopy(override_vars))
    for var_name, var_val in vars_to_inject.items():
        exec_globals[var_name] = var_val

    try:
        exec(compiled, exec_globals, exec_globals)
    except Exception as e:
        tb = traceback.extract_tb(e.__traceback__)
        lineno = None
        for frame in reversed(tb):
            if frame.filename == "<заклинание>":
                lineno = frame.lineno
                break
        return engine, e, lineno

    return engine, None, None


def run_player_code(code: str, world_state_json: str, quest_spec_json: str) -> str:
    """Главная точка входа: исполняет код игрока в песочнице и проверяет цель + скрытые тесты."""
    world_state = json.loads(world_state_json)
    quest_spec = json.loads(quest_spec_json)

    try:
        compiled = compile(code, "<заклинание>", "exec")
    except SyntaxError as e:
        lines = code.splitlines()
        src_line = lines[e.lineno - 1] if (e.lineno and 1 <= e.lineno <= len(lines)) else ""
        err_obj = {
            "type": type(e).__name__,
            "message": e.msg or str(e),
            "lineno": e.lineno,
            "col": e.offset,
            "source_line": src_line,
            "ru_explanation": translate_python_error(type(e).__name__, e.msg or str(e), e.lineno, src_line),
        }
        return json.dumps({
            "ok": False, "passed": False, "events": [], "stdout": [],
            "new_world": world_state, "error": err_obj, "check_feedback": [], "hidden_test_results": [],
        }, ensure_ascii=False)

    code_info = analyze_code_ast_and_tokens(code)

    # 1. Основной запуск
    engine, exc, lineno = _execute_single_run(compiled, world_state, quest_spec, code_info)
    if exc is not None:
        lines = code.splitlines()
        src_line = lines[lineno - 1] if (lineno and 1 <= lineno <= len(lines)) else ""
        err_obj = {
            "type": type(exc).__name__,
            "message": str(exc),
            "lineno": lineno,
            "col": None,
            "source_line": src_line,
            "ru_explanation": translate_python_error(type(exc).__name__, str(exc), lineno, src_line),
        }
        return json.dumps({
            "ok": False, "passed": False, "events": engine.events, "stdout": engine.stdout,
            "new_world": world_state, "error": err_obj, "check_feedback": [], "hidden_test_results": [],
        }, ensure_ascii=False)

    checks = quest_spec.get("checks", [])
    passed, feedback = evaluate_checks(checks, engine, code_info)

    # 2. Скрытые тесты (с другими inputs, variables или virtual_files)
    hidden_results = []
    hidden_tests = quest_spec.get("hidden_tests", [])
    if passed and hidden_tests:
        for idx, htest in enumerate(hidden_tests, start=1):
            h_inputs = htest.get("inputs")
            h_vars = htest.get("variables")
            h_vfs = htest.get("virtual_files")
            h_checks = htest.get("checks", [])
            h_label = htest.get("label", f"Скрытый тест #{idx}")
            h_engine, h_exc, _ = _execute_single_run(
                compiled, world_state, quest_spec, code_info,
                override_inputs=h_inputs, override_vars=h_vars, override_vfs=h_vfs
            )
            if h_exc is not None:
                passed = False
                hidden_results.append({
                    "label": f"{h_label} — ошибка {type(h_exc).__name__}: {h_exc}",
                    "passed": False,
                    "stdout": h_engine.stdout,
                })
                feedback.append({"label": f"{h_label} (ошибка при других данных)", "passed": False})
                break
            h_ok, _ = evaluate_checks(h_checks, h_engine, code_info)
            hidden_results.append({"label": h_label, "passed": h_ok, "stdout": h_engine.stdout})
            feedback.append({"label": h_label, "passed": h_ok})
            if not h_ok:
                passed = False

    # При успехе применяем сюжетные эффекты задания
    if passed and not engine.is_workshop:
        for effect in quest_spec.get("on_complete_world_effects", []):
            etype = effect.get("type")
            if etype == "open_door":
                for door in engine.world.get("doors", []):
                    if door["id"] == effect["door_id"] and not door.get("opened"):
                        door["opened"] = True
                        engine.emit("open_door", door_id=door["id"], name=door["name"], x=door["x"], y=door["y"])
            elif etype == "restore_color":
                engine.world["color_restored"] = True
                engine.emit("restore_color")
            elif etype == "upgrade_hero_outfit":
                engine.world["hero"]["outfit"] = effect.get("outfit", "awakened")
                engine.emit("upgrade_outfit", outfit=engine.world["hero"]["outfit"])
            elif etype == "upgrade_attack":
                bonus = int(effect.get("bonus", 5))
                engine.world["hero"]["attack"] = engine.world["hero"].get("attack", 10) + bonus
                engine.emit("upgrade_attack", bonus=bonus, new_attack=engine.world["hero"]["attack"],
                            x=engine.world["hero"]["x"], y=engine.world["hero"]["y"])

    return json.dumps({
        "ok": True,
        "passed": passed,
        "events": engine.events,
        "stdout": engine.stdout,
        "new_world": engine.world if passed else world_state,
        "error": None,
        "check_feedback": feedback,
        "hidden_test_results": hidden_results,
    }, ensure_ascii=False)
