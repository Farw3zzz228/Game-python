#!/usr/bin/env python3
"""
Автоматический тест Этапа 1 («Код и Клинок» — Глава 1: Часовня Безмолвия).
Проверяет:
1. Непрерывное прохождение всех 12 заданий эталонными решениями без сброса позиции рыцаря.
2. Неверный код и синтаксические ошибки не ломают движок и не меняют состояние мира.
3. Альтернативные верные решения засчитываются (не сравнение текста с эталоном).
4. Печать Безмолвия босса блокирует урон до произнесения слов силы.
5. Все закрепительные задания (practice_variant) корректно проверяются.
"""
import copy
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "python"))

import game_runtime  # noqa: E402


def load_chapter1():
    with open(os.path.join(ROOT, "data", "chapter1.json"), "r", encoding="utf-8") as f:
        return json.load(f)


def run(code, world, quest):
    res_json = game_runtime.run_player_code(
        code,
        json.dumps(world, ensure_ascii=False),
        json.dumps(quest, ensure_ascii=False),
    )
    return json.loads(res_json)


def test_continuous_walkthrough():
    ch1 = load_chapter1()
    world = copy.deepcopy(ch1["initial_world"])
    quests = ch1["quests"]
    assert len(quests) == 12, f"Ожидалось 12 заданий, получено {len(quests)}"

    for q in quests:
        before_snapshot = copy.deepcopy(world)

        # 1) Проверяем, что ошибочный код не меняет мир
        bad_res = run('print("незакрытая строка', world, q)
        assert bad_res["ok"] is False
        assert bad_res["passed"] is False
        assert bad_res["error"]["ru_explanation"], "Должно быть русское объяснение ошибки"
        assert bad_res["new_world"] == before_snapshot, f"Ошибочный код изменил мир на {q['id']}"

        # 2) Проверяем, что пустой код не проходит задание и не меняет мир
        empty_res = run("# ничего не делаю\n", world, q)
        assert empty_res["passed"] is False, f"Пустой код прошёл {q['id']}!"
        assert empty_res["new_world"] == before_snapshot

        # 3) Проходим эталонным решением (без телепортации героя!)
        ok_res = run(q["solution_code"], world, q)
        assert ok_res["ok"] is True, f"Ошибка выполнения эталона на {q['id']}: {ok_res['error']}"
        assert ok_res["passed"] is True, (
            f"Эталон не прошёл {q['id']}!\n"
            f"Hero: ({world['hero']['x']}, {world['hero']['y']})\n"
            f"Feedback: {ok_res['check_feedback']}\n"
            f"Stdout: {ok_res['stdout']}\n"
            f"Events: {ok_res['events']}"
        )
        world = ok_res["new_world"]
        print(f"  [OK] {q['id']} ({q['title']}): hero at ({world['hero']['x']}, {world['hero']['y']}), hp={world['hero']['hp']}")

    # Финальные проверки после победы над боссом
    assert world["color_restored"] is True, "После победы над боссом земля должна стать цветной!"
    assert world["hero"]["outfit"] == "awakened", "После победы над боссом должен обновиться облик рыцаря!"
    inv_ids = {i["id"] for i in world["hero"]["inventory"]}
    for must_have in ("name_scroll", "arden_blade", "temple_key", "healing_potion", "grimoire_shard_1"):
        assert must_have in inv_ids, f"В инвентаре не хватает {must_have}"
    print("[PASS] Сквозное непрерывное прохождение всех 12 заданий Главы 1!")


def test_alternative_solutions_and_boss_shield():
    ch1 = load_chapter1()
    quests_by_id = {q["id"]: q for q in ch1["quests"]}

    # Альтернативное решение для q4 (экранирование \" вместо одинарных кавычек)
    w = copy.deepcopy(ch1["initial_world"])
    w["hero"]["x"], w["hero"]["y"] = 6, 7
    res = run('print("Рыцарь сказал: \\"Откройся!\\"")', w, quests_by_id["ch1_q4"])
    assert res["passed"] is True, "Альтернативное решение с экранированием кавычек должно засчитываться!"

    # Альтернативное решение для q1 (одинарные кавычки)
    w = copy.deepcopy(ch1["initial_world"])
    res = run("print('Hello, world!')", w, quests_by_id["ch1_q1"])
    assert res["passed"] is True, "Альтернативное решение с одинарными кавычками должно засчитываться!"

    # Альтернативное решение для q12 (два отдельных print вместо \n)
    w = copy.deepcopy(ch1["initial_world"])
    w["hero"]["x"], w["hero"]["y"] = 19, 7
    for e in w["enemies"]:
        if e["id"] != "mute_warden":
            e["hp"] = 0
    alt_boss = (
        "# Другой способ победить босса\n"
        "hero.move_right(2)\n"
        "print('Я говорю: \"Безмолвие, пади!\"')\n"
        'print("Осколок Гримуара мой!")\n'
        "hero.attack()\nhero.attack()\nhero.attack()\nhero.attack()\n"
        "hero.take()\n"
    )
    res = run(alt_boss, w, quests_by_id["ch1_q12"])
    assert res["passed"] is True, f"Альтернативное решение босса должно засчитываться: {res['check_feedback']}"

    # Проверка: атака босса БЕЗ снятия Печати Безмолвия блокируется и не наносит урона
    w2 = copy.deepcopy(w)
    blocked_code = "# Бьём без слов\nhero.move_right(2)\nhero.attack()\nhero.attack()\n"
    res_block = run(blocked_code, w2, quests_by_id["ch1_q12"])
    assert res_block["passed"] is False
    assert any(ev.get("type") == "attack" and ev.get("blocked") for ev in res_block["events"]), "Печать должна блокировать атаку!"
    print("[PASS] Альтернативные решения и механика Печати Безмолвия босса!")


def test_practice_variants():
    ch1 = load_chapter1()
    practice_solutions = {
        "ch1_q1": 'print("Я вернулся!")',
        "ch1_q2": 'print("Тьма отступит")\nprint("Дорога открыта")',
        "ch1_q3": 'hero.look()\nprint("Я — Арден")',
        "ch1_q4": 'print(\'Искра прошептала: "Вперёд!"\')',
        "ch1_q5": 'print("Клинок готов!")\nhero.look()',
        "ch1_q6": '# Моя заметка\nprint("Факелы горят")',
        "ch1_q7": 'print("Путь открыт")',
        "ch1_q8": 'print("Тень повержена!")\nhero.look()',
        "ch1_q9": 'print("Шаг первый")\nprint("Шаг второй")',
        "ch1_q10": 'print("Щит крепок\\nМеч остр")',
        "ch1_q11": 'print("Страж падёт!")\n# print("Сдаюсь")',
        "ch1_q12": '# Клятва\nprint(\'Элдория поёт: "Голос жив!"\')',
    }
    w = copy.deepcopy(ch1["initial_world"])
    for q in ch1["quests"]:
        pv = q["practice_variant"]
        res = run(practice_solutions[q["id"]], w, pv)
        assert res["passed"] is True, f"Practice variant failed for {q['id']}: {res['check_feedback']}"
    print("[PASS] Все 12 закрепительных заданий (после просмотра решения) проходят корректно!")


if __name__ == "__main__":
    test_continuous_walkthrough()
    test_alternative_solutions_and_boss_shield()
    test_practice_variants()
    print("\nВСЕ АВТОТЕСТЫ ЭТАПА 1 УСПЕШНО ПРОЙДЕНЫ!")
