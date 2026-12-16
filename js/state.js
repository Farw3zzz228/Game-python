/**
 * Мульти-главное хранилище прогресса в localStorage + экспорт/импорт JSON.
 * Поддерживает автоматическую миграцию сохранений из версии v1 (только Глава 1) в v2 (Главы 1–3 + Мастерская).
 */
const SAVE_KEY = "kod_i_klinok_save_v2";
const LEGACY_SAVE_KEY_V1 = "kod_i_klinok_save_v1";

function buildChapterSlots(chaptersMap) {
  const slots = {};
  for (const [chId, chData] of Object.entries(chaptersMap)) {
    slots[chId] = {
      currentQuestIndex: 0,
      worldState: JSON.parse(JSON.stringify(chData.initial_world)),
      chapterCompleted: false
    };
  }
  return slots;
}

export function createInitialState(chaptersMap, activeChapterId = 1) {
  return {
    version: 2,
    activeChapterId,
    chapters: buildChapterSlots(chaptersMap),
    completedQuests: [],
    noHintQuests: [],
    seenCutscenes: [],
    xp: 0,
    level: 1,
    grimoire: [],
    questMeta: {}
  };
}

export function migrateOrNormalizeState(rawObj, chaptersMap) {
  const base = createInitialState(chaptersMap, 1);
  if (!rawObj || typeof rawObj !== "object") return base;

  // Миграция из v1 (Этап 1)
  if (rawObj.version === 1 && rawObj.worldState) {
    base.activeChapterId = rawObj.chapterId || 1;
    base.completedQuests = Array.isArray(rawObj.completedQuests) ? rawObj.completedQuests : [];
    base.noHintQuests = Array.isArray(rawObj.noHintQuests) ? rawObj.noHintQuests : [];
    base.seenCutscenes = Array.isArray(rawObj.seenCutscenes) ? rawObj.seenCutscenes : [];
    base.xp = typeof rawObj.xp === "number" ? rawObj.xp : 0;
    base.level = typeof rawObj.level === "number" ? rawObj.level : 1;
    base.grimoire = Array.isArray(rawObj.grimoire) ? rawObj.grimoire : [];
    base.questMeta = rawObj.questMeta && typeof rawObj.questMeta === "object" ? rawObj.questMeta : {};
    if (base.chapters["1"]) {
      base.chapters["1"].currentQuestIndex = rawObj.currentQuestIndex || 0;
      base.chapters["1"].worldState = rawObj.worldState;
      base.chapters["1"].chapterCompleted = Boolean(rawObj.chapterCompleted);
    }
    return base;
  }

  if (rawObj.version === 2 && rawObj.chapters) {
    base.activeChapterId = rawObj.activeChapterId in base.chapters ? rawObj.activeChapterId : 1;
    base.completedQuests = Array.isArray(rawObj.completedQuests) ? rawObj.completedQuests : [];
    base.noHintQuests = Array.isArray(rawObj.noHintQuests) ? rawObj.noHintQuests : [];
    base.seenCutscenes = Array.isArray(rawObj.seenCutscenes) ? rawObj.seenCutscenes : [];
    base.xp = typeof rawObj.xp === "number" ? rawObj.xp : 0;
    base.level = typeof rawObj.level === "number" ? rawObj.level : 1;
    base.grimoire = Array.isArray(rawObj.grimoire) ? rawObj.grimoire : [];
    base.questMeta = rawObj.questMeta && typeof rawObj.questMeta === "object" ? rawObj.questMeta : {};

    for (const [chId, slot] of Object.entries(rawObj.chapters)) {
      if (base.chapters[chId] && slot && slot.worldState) {
        base.chapters[chId] = {
          currentQuestIndex: typeof slot.currentQuestIndex === "number" ? slot.currentQuestIndex : 0,
          worldState: slot.worldState,
          chapterCompleted: Boolean(slot.chapterCompleted)
        };
      }
    }
    return base;
  }

  return base;
}

export function loadState(chaptersMap) {
  try {
    const rawV2 = localStorage.getItem(SAVE_KEY);
    if (rawV2) {
      return migrateOrNormalizeState(JSON.parse(rawV2), chaptersMap);
    }
    const rawV1 = localStorage.getItem(LEGACY_SAVE_KEY_V1);
    if (rawV1) {
      const migrated = migrateOrNormalizeState(JSON.parse(rawV1), chaptersMap);
      saveState(migrated);
      return migrated;
    }
  } catch (err) {
    console.warn("Не удалось прочитать сохранение:", err);
  }
  return createInitialState(chaptersMap, 1);
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Не удалось записать сохранение:", err);
  }
}

export function clearSavedState() {
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem(LEGACY_SAVE_KEY_V1);
}

export function getActiveChapterSlot(state) {
  return state.chapters[String(state.activeChapterId)];
}

export function resetChapterSlot(state, chapterData) {
  const key = String(chapterData.id);
  state.chapters[key] = {
    currentQuestIndex: 0,
    worldState: JSON.parse(JSON.stringify(chapterData.initial_world)),
    chapterCompleted: false
  };
  for (const q of chapterData.quests) {
    delete state.questMeta[q.id];
  }
}

export function getQuestMeta(state, questId) {
  if (!state.questMeta[questId]) {
    state.questMeta[questId] = {
      failedAttempts: 0,
      hintsRevealed: 0,
      solutionShown: false,
      inPractice: false,
      draftCode: null
    };
  }
  return state.questMeta[questId];
}

export function addXp(state, amount) {
  state.xp += amount;
  state.level = Math.floor(state.xp / 100) + 1;
}

export function exportSaveToFile(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kod-i-klinok-save-ch${state.activeChapterId}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function validateImportedSave(obj) {
  if (!obj || typeof obj !== "object") return false;
  if (obj.version === 1) {
    return Boolean(obj.worldState && typeof obj.currentQuestIndex === "number" && Array.isArray(obj.completedQuests));
  }
  if (obj.version === 2) {
    return Boolean(obj.chapters && typeof obj.chapters === "object" && Array.isArray(obj.completedQuests));
  }
  return false;
}
