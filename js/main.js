import { PyodideBridge } from "./pyodide-bridge.js";
import { SoundEngine } from "./audio.js";
import { ChapelScene } from "./game-scene.js";
import { CodeEditor } from "./editor.js";
import { UIController } from "./ui.js";
import {
  loadState,
  saveState,
  migrateOrNormalizeState,
  resetChapterSlot,
  getActiveChapterSlot,
  getQuestMeta,
  addXp,
  exportSaveToFile,
  validateImportedSave
} from "./state.js";

const CHAPTER_FILES = [
  "./data/chapter1.json",
  "./data/chapter2.json",
  "./data/chapter3.json",
  "./data/workshop1.json",
  "./data/chapter4.json",
  "./data/chapter5.json",
  "./data/chapter6.json",
  "./data/workshop2.json",
  "./data/chapter7.json",
  "./data/chapter8.json",
  "./data/chapter9.json",
  "./data/workshop3.json",
  "./data/chapter10.json",
  "./data/chapter11.json",
  "./data/chapter12.json",
  "./data/workshop4.json",
  "./data/epilogue.json"
];

class GameApp {
  constructor() {
    this.chaptersList = [];
    this.chaptersMap = {};
    this.state = null;
    this.ui = new UIController();
    this.sound = new SoundEngine();
    this.pyodide = null;
    this.editor = null;
    this.phaserGame = null;
    this.scene = null;
    this.isBusy = false;
    this._pendingNextChapterId = null;
  }

  async init() {
    const loaded = await Promise.all(
      CHAPTER_FILES.map((url) => fetch(url, { cache: "no-store" }).then((r) => r.json()))
    );
    this.chaptersList = loaded;
    for (const ch of loaded) {
      this.chaptersMap[String(ch.id)] = ch;
    }

    this.state = loadState(this.chaptersMap);

    this.pyodide = new PyodideBridge((st, text) => {
      this.ui.setPyodideStatus(st, text);
    });

    this.editor = new CodeEditor(
      document.getElementById("code-editor-container"),
      document.getElementById("code-editor-fallback"),
      () => this.handleRun(),
      (val) => {
        const q = this.currentQuest();
        if (q) {
          const meta = getQuestMeta(this.state, q.id);
          meta.draftCode = val;
          saveState(this.state);
        }
      }
    );

    this._initPhaser();
    this._bindControls();
    this._renderAll(true);

    const unlockAudio = () => {
      this.sound.startMusic(this._musicModeForCurrent());
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);

    await this._maybePlayCutscene(this.currentQuest(), "intro");
  }

  _musicModeForCurrent() {
    const ch = this.currentChapter();
    const q = this.currentQuest();
    if (q?.is_boss) return "boss";
    if (ch?.is_workshop) return "workshop";
    const themes = {
      "1": "chapel", "2": "village", "3": "castle", "4": "forest",
      "5": "swamp", "6": "cave", "7": "library", "8": "market",
      "9": "forge", "10": "ruins", "11": "archive", "12": "citadel"
    };
    return themes[String(ch?.id)] || "chapel";
  }

  _initPhaser() {
    const container = document.getElementById("phaser-container");
    const sceneInstance = new ChapelScene();
    this.scene = sceneInstance;

    const config = {
      type: Phaser.AUTO,
      parent: container,
      width: container.clientWidth || 720,
      height: container.clientHeight || 540,
      backgroundColor: "#232724",
      pixelArt: true,
      roundPixels: true,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
      },
      scene: [sceneInstance]
    };

    const slot = getActiveChapterSlot(this.state);
    this.phaserGame = new Phaser.Game(config);
    this.phaserGame.scene.start("ChapelScene", {
      worldState: JSON.parse(JSON.stringify(slot.worldState)),
      soundEngine: this.sound,
      onHeroMoved: (x, y) => this.ui.updateHeroCoords(x, y)
    });
  }

  async switchChapter(targetChapterId) {
    const key = String(targetChapterId);
    if (!this.chaptersMap[key]) return;
    this.state.activeChapterId = this.chaptersMap[key].id;
    saveState(this.state);

    const slot = getActiveChapterSlot(this.state);
    if (this.scene) {
      this.scene.loadChapterWorld(slot.worldState);
    }
    this._renderAll(true);
    this.ui.clearConsole();
    this.ui.logConsole(`Переход: ${this.currentChapter().title}`, "info");
    this.sound.setMusicMode(this._musicModeForCurrent());
    await this._maybePlayCutscene(this.currentQuest(), "intro");
  }

  _bindControls() {
    document.getElementById("btn-run").addEventListener("click", () => this.handleRun());
    document.getElementById("btn-hint").addEventListener("click", () => this.handleHint());
    document.getElementById("btn-solution").addEventListener("click", () => this.handleShowSolution());
    document.getElementById("btn-reset-code").addEventListener("click", () => this.handleResetCode());
    document.getElementById("btn-grimoire").addEventListener("click", () => {
      this.ui.openGrimoire(this.state.grimoire);
    });

    document.getElementById("btn-copy-code").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(this.editor.getValue());
        this.ui.logConsole("📋 Код скопирован в буфер обмена.", "info");
      } catch (_) {
        this.ui.logConsole("Выдели код в редакторе и нажми Ctrl+C для копирования.", "muted");
      }
    });

    document.getElementById("btn-toggle-grid").addEventListener("click", (e) => {
      if (!this.scene) return;
      const visible = this.scene.toggleGrid();
      e.currentTarget.style.borderColor = visible ? "#788a72" : "";
      e.currentTarget.style.background = visible ? "#e4eae2" : "";
    });

    document.getElementById("btn-mute").addEventListener("click", (e) => {
      const muted = this.sound.toggleMute();
      e.currentTarget.textContent = muted ? "🔇" : "🔊";
    });

    document.getElementById("volume-slider").addEventListener("input", (e) => {
      this.sound.setVolume(Number(e.target.value) / 100);
    });

    document.getElementById("chapter-selector").addEventListener("change", async (e) => {
      await this.switchChapter(e.target.value);
    });

    document.getElementById("quest-selector").addEventListener("change", async (e) => {
      const idx = Number(e.target.value);
      const ch = this.currentChapter();
      const slot = getActiveChapterSlot(this.state);
      if (Number.isNaN(idx) || idx < 0 || idx >= ch.quests.length) return;
      slot.currentQuestIndex = idx;
      saveState(this.state);
      this._renderAll(true);
      this.sound.setMusicMode(this._musicModeForCurrent());
      await this._maybePlayCutscene(this.currentQuest(), "intro");
    });

    document.getElementById("btn-next-chapter").addEventListener("click", async () => {
      this.ui.closeVictoryModal();
      if (this._pendingNextChapterId !== null) {
        await this.switchChapter(this._pendingNextChapterId);
      }
    });

    document.getElementById("btn-export-save").addEventListener("click", () => {
      exportSaveToFile(this.state);
      this.ui.logConsole("💾 Файл сохранения экспортирован.", "info");
    });

    const importInput = document.getElementById("input-import-file");
    document.getElementById("btn-import-save").addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!validateImportedSave(parsed)) {
          alert("Файл не является корректным сохранением «Код и Клинок».");
          return;
        }
        this.state = migrateOrNormalizeState(parsed, this.chaptersMap);
        saveState(this.state);
        const slot = getActiveChapterSlot(this.state);
        if (this.scene) this.scene.loadChapterWorld(slot.worldState);
        this._renderAll(true);
        this.ui.logConsole("📂 Сохранение успешно загружено без перезагрузки сцены!", "success");
      } catch (err) {
        alert("Ошибка чтения файла сохранения: " + err.message);
      } finally {
        importInput.value = "";
      }
    });

    document.getElementById("btn-reset-progress").addEventListener("click", async () => {
      const ch = this.currentChapter();
      if (!confirm(`Сбросить прогресс текущей главы («${ch.title}») и начать её заново?`)) return;
      resetChapterSlot(this.state, ch);
      saveState(this.state);
      const slot = getActiveChapterSlot(this.state);
      if (this.scene) this.scene.loadChapterWorld(slot.worldState);
      this._renderAll(true);
      this.ui.clearConsole();
      this.ui.logConsole(`Глава «${ch.title}» сброшена к началу.`, "info");
      await this._maybePlayCutscene(this.currentQuest(), "intro");
    });
  }

  currentChapter() {
    return this.chaptersMap[String(this.state.activeChapterId)];
  }

  currentQuest() {
    const ch = this.currentChapter();
    const slot = getActiveChapterSlot(this.state);
    return ch.quests[slot.currentQuestIndex];
  }

  _renderAll(loadCodeIntoEditor = false) {
    const ch = this.currentChapter();
    const slot = getActiveChapterSlot(this.state);
    const q = this.currentQuest();
    const meta = getQuestMeta(this.state, q.id);

    this.ui.renderChapterSelector(this.chaptersList, this.state);
    this.ui.renderQuestSelector(ch.quests, slot, this.state);
    this.ui.renderQuest(ch, q, slot, meta);
    this.ui.renderHud(this.state, slot);

    if (loadCodeIntoEditor) {
      if (meta.draftCode !== null && meta.draftCode !== undefined) {
        this.editor.setValue(meta.draftCode);
      } else {
        const starter = meta.inPractice && q.practice_variant ? q.practice_variant.starter_code : q.starter_code;
        this.editor.setValue(starter || "");
      }
    }
  }

  async _maybePlayCutscene(quest, kind = "intro") {
    if (!quest) return;
    const key = `${quest.id}_${kind}`;
    const lines = kind === "victory" ? quest.victory_cutscene : quest.cutscene;
    if (!lines || lines.length === 0) return;
    if (this.state.seenCutscenes.includes(key)) return;

    this.state.seenCutscenes.push(key);
    saveState(this.state);
    await this.ui.playCutscene(lines);
  }

  handleHint() {
    const q = this.currentQuest();
    const meta = getQuestMeta(this.state, q.id);
    if (meta.inPractice) return;
    if (meta.hintsRevealed < (q.hints || []).length) {
      meta.hintsRevealed++;
      saveState(this.state);
      this.ui.renderHintsAndSolution(q, meta);
    }
  }

  handleShowSolution() {
    const q = this.currentQuest();
    const meta = getQuestMeta(this.state, q.id);
    if (meta.inPractice) return;
    meta.solutionShown = true;
    saveState(this.state);
    this.ui.renderHintsAndSolution(q, meta);
  }

  handleResetCode() {
    const q = this.currentQuest();
    const meta = getQuestMeta(this.state, q.id);
    const starter = meta.inPractice && q.practice_variant ? q.practice_variant.starter_code : q.starter_code;
    meta.draftCode = starter || "";
    this.editor.setValue(starter || "");
    saveState(this.state);
  }

  async handleRun() {
    if (this.isBusy) return;
    const ch = this.currentChapter();
    const slot = getActiveChapterSlot(this.state);
    const q = this.currentQuest();
    const meta = getQuestMeta(this.state, q.id);
    const code = this.editor.getValue();

    this.isBusy = true;
    this.ui.setRunning(true);
    this.editor.clearErrorHighlight();

    const snapshotBefore = JSON.parse(JSON.stringify(slot.worldState));
    const activeSpec = meta.inPractice && q.practice_variant ? q.practice_variant : q;

    try {
      const result = await this.pyodide.runCode(code, snapshotBefore, activeSpec);

      if (!ch.is_workshop && this.scene && result.events && result.events.length > 0) {
        await this.scene.playEventLog(result.events);
      }

      this.ui.renderExecutionResult(result, meta.inPractice ? `${q.title} (Закрепление)` : q.title);

      if (ch.is_workshop) {
        const mainPassed = Boolean(
          result.ok &&
            !result.error &&
            (result.check_feedback || []).slice(0, (activeSpec.checks || []).length).every((c) => c.passed)
        );
        this.ui.renderWorkshopTests(activeSpec, {
          mainPassed,
          hidden: result.hidden_test_results || []
        });
      }

      if (result.error && result.error.lineno) {
        this.editor.highlightErrorLine(result.error.lineno);
      }

      if (result.passed) {
        this.sound.playSuccess();
        slot.worldState = result.new_world;
        if (!ch.is_workshop && this.scene) {
          this.scene.syncWorldState(slot.worldState);
        }

        if (!meta.inPractice && meta.solutionShown && q.practice_variant) {
          meta.inPractice = true;
          meta.draftCode = q.practice_variant.starter_code || "";
          saveState(this.state);
          this._renderAll(true);
          this.ui.logConsole(
            "🔁 Ты использовал разбор решения — теперь пройди короткое закрепительное задание самостоятельно!",
            "info"
          );
          return;
        }

        meta.inPractice = false;
        const firstTime = !this.state.completedQuests.includes(q.id);
        if (firstTime) {
          this.state.completedQuests.push(q.id);
          addXp(this.state, q.xp_reward || 30);
          if (meta.hintsRevealed === 0 && !meta.solutionShown) {
            this.state.noHintQuests.push(q.id);
            this.ui.logConsole("🏅 Бонус: задание пройдено без подсказок!", "success");
          }
          if (q.grimoire_entry && !this.state.grimoire.some((g) => g.id === q.grimoire_entry.id)) {
            this.state.grimoire.push(q.grimoire_entry);
            this.ui.logConsole(`📖 Новая страница в Гримуаре: «${q.grimoire_entry.title}»`, "info");
          }
        }

        await this._maybePlayCutscene(q, "victory");

        if (slot.currentQuestIndex < ch.quests.length - 1) {
          slot.currentQuestIndex++;
          const nextQ = this.currentQuest();
          const nextMeta = getQuestMeta(this.state, nextQ.id);
          if (nextMeta.draftCode === null) {
            nextMeta.draftCode = nextQ.starter_code || "";
          }
          saveState(this.state);
          this._renderAll(true);
          this.sound.setMusicMode(this._musicModeForCurrent());
          await this._maybePlayCutscene(nextQ, "intro");
        } else {
          slot.chapterCompleted = true;
          saveState(this.state);
          this._renderAll(false);
          const curIdx = this.chaptersList.findIndex((c) => String(c.id) === String(ch.id));
          const nextCh = curIdx >= 0 && curIdx < this.chaptersList.length - 1 ? this.chaptersList[curIdx + 1] : null;
          this._pendingNextChapterId = nextCh ? nextCh.id : null;
          this.ui.openVictoryModal(ch, this.state, nextCh ? nextCh.title : null);
        }
      } else {
        this.sound.playError();
        if (!meta.inPractice) {
          meta.failedAttempts = (meta.failedAttempts || 0) + 1;
        }
        slot.worldState = snapshotBefore;
        if (!ch.is_workshop && this.scene) {
          this.scene.syncWorldState(snapshotBefore);
        }
        saveState(this.state);
        this.ui.renderHintsAndSolution(q, meta);
        this.ui.renderHud(this.state, slot);
      }
    } finally {
      this.isBusy = false;
      this.ui.setRunning(false);
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new GameApp();
  app.init().catch((err) => {
    console.error("Ошибка инициализации игры:", err);
    const out = document.getElementById("console-output");
    if (out) {
      out.innerHTML = `<div class="console-line error-raw">Ошибка запуска: ${err.message}</div>`;
    }
  });
});
