/**
 * Управление интерфейсом (светлый стиль по макету), HUD, консолью, подсказками, Гримуаром и кат-сценами.
 */
export class UIController {
  constructor() {
    this.el = {
      chapterSubtitle: document.getElementById("chapter-subtitle"),
      pyodideDot: document.getElementById("pyodide-dot"),
      pyodideText: document.getElementById("pyodide-text"),
      chapterSelector: document.getElementById("chapter-selector"),
      questSelector: document.getElementById("quest-selector"),
      questBadge: document.getElementById("quest-badge"),
      questStageTag: document.getElementById("quest-stage-tag"),
      practiceTag: document.getElementById("practice-tag"),
      questTitle: document.getElementById("quest-title"),
      questStory: document.getElementById("quest-story"),
      questGoal: document.getElementById("quest-goal"),
      lessonTitle: document.getElementById("lesson-title"),
      lessonText: document.getElementById("lesson-text"),
      lessonExampleCaption: document.getElementById("lesson-example-caption"),
      lessonExampleCode: document.getElementById("lesson-example-code"),
      hintsArea: document.getElementById("hints-area"),
      hintCounter: document.getElementById("hint-counter"),
      btnRun: document.getElementById("btn-run"),
      btnHint: document.getElementById("btn-hint"),
      btnSolution: document.getElementById("btn-solution"),
      btnResetCode: document.getElementById("btn-reset-code"),
      btnGrimoire: document.getElementById("btn-grimoire"),
      grimoireCount: document.getElementById("grimoire-count"),
      consoleOutput: document.getElementById("console-output"),
      attemptIndicator: document.getElementById("attempt-indicator"),
      hudHpBar: document.getElementById("hud-hp-bar"),
      hudHpText: document.getElementById("hud-hp-text"),
      hudLevel: document.getElementById("hud-level"),
      hudXpBar: document.getElementById("hud-xp-bar"),
      hudXpText: document.getElementById("hud-xp-text"),
      hudAttack: document.getElementById("hud-attack"),
      hudCoords: document.getElementById("hud-coords"),
      hudNoHintCount: document.getElementById("hud-nohint-count"),
      hudTargetText: document.getElementById("hud-target-text"),
      hudInventoryList: document.getElementById("hud-inventory-list"),
      workshopPanel: document.getElementById("workshop-panel"),
      workshopTestsList: document.getElementById("workshop-tests-list"),
      playbackBanner: document.getElementById("playback-banner"),
      cutsceneOverlay: document.getElementById("cutscene-overlay"),
      cutsceneSpeaker: document.getElementById("cutscene-speaker"),
      cutsceneText: document.getElementById("cutscene-text"),
      btnCutsceneNext: document.getElementById("btn-cutscene-next"),
      btnCutsceneSkip: document.getElementById("btn-cutscene-skip"),
      grimoireModal: document.getElementById("grimoire-modal"),
      grimoireEntries: document.getElementById("grimoire-entries"),
      btnCloseGrimoire: document.getElementById("btn-close-grimoire"),
      victoryModal: document.getElementById("chapter-complete-modal"),
      victoryTitle: document.getElementById("victory-title"),
      victorySummary: document.getElementById("victory-summary"),
      btnCloseVictory: document.getElementById("btn-close-victory"),
      btnVictoryContinue: document.getElementById("btn-victory-continue"),
      btnNextChapter: document.getElementById("btn-next-chapter")
    };

    this._cutsceneActive = false;
    this._cutsceneResolve = null;
    this._cutsceneLines = [];
    this._cutsceneIdx = 0;

    this.el.btnCutsceneNext.addEventListener("click", () => this._advanceCutscene());
    this.el.btnCutsceneSkip.addEventListener("click", () => this._finishCutscene());
    this.el.btnCloseGrimoire.addEventListener("click", () => this.closeGrimoire());
    this.el.btnCloseVictory.addEventListener("click", () => this.closeVictoryModal());
    this.el.btnVictoryContinue.addEventListener("click", () => this.closeVictoryModal());

    window.addEventListener("keydown", (e) => {
      if (this._cutsceneActive) {
        if (e.key === "Escape") {
          e.preventDefault();
          this._finishCutscene();
        } else if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          this._advanceCutscene();
        }
      } else if (e.key === "Escape") {
        this.closeGrimoire();
        this.closeVictoryModal();
      }
    });
  }

  setPyodideStatus(state, text) {
    this.el.pyodideDot.className = "status-dot " + state;
    this.el.pyodideText.textContent = text;
  }

  setRunning(isRunning) {
    this.el.btnRun.disabled = isRunning;
    this.el.playbackBanner.classList.toggle("hidden", !isRunning);
  }

  renderChapterSelector(chaptersList, state) {
    const sel = this.el.chapterSelector;
    sel.innerHTML = "";
    for (const ch of chaptersList) {
      const opt = document.createElement("option");
      const slot = state.chapters[String(ch.id)];
      const done = slot && slot.chapterCompleted;
      const prefix = done ? "✅ " : String(ch.id) === String(state.activeChapterId) ? "▶ " : "";
      opt.value = String(ch.id);
      opt.textContent = `${prefix}${ch.title}`;
      if (String(ch.id) === String(state.activeChapterId)) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  renderQuestSelector(quests, slot, state) {
    const sel = this.el.questSelector;
    sel.innerHTML = "";
    let unlockedCount = 0;
    for (const q of quests) {
      if (state.completedQuests.includes(q.id)) unlockedCount++;
      else break;
    }
    const maxUnlocked = Math.min(quests.length - 1, unlockedCount);
    quests.forEach((q, idx) => {
      const opt = document.createElement("option");
      const done = state.completedQuests.includes(q.id);
      const noHint = state.noHintQuests.includes(q.id);
      const locked = idx > maxUnlocked;
      const prefix = done ? (noHint ? "🏅 " : "✅ ") : idx === slot.currentQuestIndex ? "▶ " : locked ? "🔒 " : "• ";
      opt.value = String(idx);
      opt.textContent = `${prefix}${q.number}. ${q.title}`;
      opt.disabled = locked;
      if (idx === slot.currentQuestIndex) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  renderQuest(chapterData, quest, slot, meta) {
    this.el.chapterSubtitle.textContent = `${chapterData.title} — ${chapterData.subtitle}`;
    const inPractice = Boolean(meta.inPractice && quest.practice_variant);
    this.el.questBadge.textContent = `${quest.number} / ${chapterData.quests.length}`;
    this.el.questStageTag.textContent = quest.stage_type;
    this.el.practiceTag.classList.toggle("hidden", !inPractice);
    this.el.questTitle.textContent = inPractice ? `${quest.title} — Закрепление` : quest.title;

    if (inPractice) {
      this.el.questStory.innerHTML = quest.practice_variant.story;
      this.el.questGoal.innerHTML = quest.practice_variant.goal;
    } else {
      this.el.questStory.innerHTML = quest.story;
      this.el.questGoal.innerHTML = quest.goal;
    }

    this.el.lessonTitle.textContent = `📜 Мини-урок: ${quest.lesson.title}`;
    this.el.lessonText.innerHTML = quest.lesson.text;
    this.el.lessonExampleCaption.textContent = quest.lesson.example_caption;
    this.el.lessonExampleCode.textContent = quest.lesson.example_code;

    this.el.hudTargetText.textContent = inPractice ? "Закрепление темы (без решения)" : quest.target_hint;
    this.el.workshopPanel.classList.toggle("hidden", !chapterData.is_workshop);
    if (chapterData.is_workshop) {
      this.renderWorkshopTests(quest, null);
    }
    this.renderHintsAndSolution(quest, meta);
  }

  renderWorkshopTests(quest, hiddenResults) {
    const list = this.el.workshopTestsList;
    list.innerHTML = "";
    const cases = [
      { label: `Тест 1 (основной): ввод [${(quest.inputs || []).join(", ")}]`, passed: hiddenResults ? hiddenResults.mainPassed : null },
      ...(quest.hidden_tests || []).map((t, i) => ({
        label: t.label,
        passed: hiddenResults && hiddenResults.hidden[i] ? hiddenResults.hidden[i].passed : null
      }))
    ];
    for (const c of cases) {
      const div = document.createElement("div");
      div.className = "workshop-test-row" + (c.passed === true ? " pass" : c.passed === false ? " fail" : "");
      const icon = c.passed === true ? "✅ " : c.passed === false ? "❌ " : "⏳ ";
      div.textContent = icon + c.label;
      list.appendChild(div);
    }
  }

  renderHintsAndSolution(quest, meta) {
    const inPractice = Boolean(meta.inPractice && quest.practice_variant);
    const totalHints = (quest.hints || []).length;
    const revealed = Math.min(meta.hintsRevealed || 0, totalHints);

    this.el.btnHint.disabled = inPractice || revealed >= totalHints;
    this.el.hintCounter.textContent = inPractice ? "выкл" : `${revealed}/${totalHints}`;

    const canShowSolution = !inPractice && (meta.failedAttempts >= 5 || meta.solutionShown);
    this.el.btnSolution.classList.toggle("hidden", !canShowSolution);

    if (!inPractice && meta.failedAttempts > 0 && meta.failedAttempts < 5) {
      this.el.attemptIndicator.textContent = `Попыток: ${meta.failedAttempts}/5 (после 5 откроется разбор)`;
    } else if (!inPractice && meta.failedAttempts >= 5 && !meta.solutionShown) {
      this.el.attemptIndicator.textContent = "Доступно полное решение с разбором!";
    } else if (inPractice) {
      this.el.attemptIndicator.textContent = "Режим закрепления — без подсказок";
    } else {
      this.el.attemptIndicator.textContent = "";
    }

    const area = this.el.hintsArea;
    area.innerHTML = "";
    if (!inPractice && revealed > 0) {
      for (let i = 0; i < revealed; i++) {
        const div = document.createElement("div");
        div.className = "hint-card";
        div.textContent = `💡 Подсказка ${i + 1}: ${quest.hints[i]}`;
        area.appendChild(div);
      }
    }

    if (!inPractice && meta.solutionShown) {
      const sol = document.createElement("div");
      sol.className = "hint-card solution-card";
      sol.innerHTML = `<strong>🔓 Разбор решения:</strong> ${this._escape(quest.solution_explanation)}<pre></pre><small>После сдачи задания откроется похожее закрепительное испытание без решения.</small>`;
      sol.querySelector("pre").textContent = quest.solution_code;
      area.appendChild(sol);
    }

    area.classList.toggle("hidden", area.children.length === 0);
  }

  renderHud(state, slot) {
    const hero = slot.worldState.hero || { hp: 100, max_hp: 100, attack: 15, x: 0, y: 0, inventory: [] };
    const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.max_hp) * 100));
    if (this.el.hudHpBar) this.el.hudHpBar.style.width = `${hpPct}%`;
    this.el.hudHpText.textContent = String(hero.hp);

    const xpInLevel = state.xp % 100;
    this.el.hudLevel.textContent = String(state.level);
    this.el.hudXpBar.style.width = `${xpInLevel}%`;
    this.el.hudXpText.textContent = `${state.xp} XP`;

    this.el.hudAttack.textContent = String(hero.attack || 10);
    this.el.hudCoords.textContent = slot.worldState.workshop_mode ? "Мастерская" : `(${hero.x}, ${hero.y})`;
    this.el.hudNoHintCount.textContent = String(state.noHintQuests.length);
    this.el.grimoireCount.textContent = String(state.grimoire.length);

    const inv = this.el.hudInventoryList;
    inv.innerHTML = "";
    if (!hero.inventory || hero.inventory.length === 0) {
      const span = document.createElement("span");
      span.className = "inv-empty";
      span.textContent = "пусто";
      inv.appendChild(span);
    } else {
      const icons = { scroll: "📜", sword: "⚔️", key: "🗝️", potion: "🧪", shard: "💎", coins: "🪙" };
      for (const item of hero.inventory) {
        const chip = document.createElement("span");
        chip.className = "inv-chip";
        chip.textContent = `${icons[item.icon] || "✨"} ${item.name}`;
        inv.appendChild(chip);
      }
    }
  }

  updateHeroCoords(x, y) {
    this.el.hudCoords.textContent = `(${x}, ${y})`;
  }

  clearConsole() {
    this.el.consoleOutput.innerHTML = "";
  }

  logConsole(text, kind = "info") {
    const div = document.createElement("div");
    div.className = `console-line ${kind}`;
    div.textContent = text;
    this.el.consoleOutput.appendChild(div);
    this.el.consoleOutput.scrollTop = this.el.consoleOutput.scrollHeight;
  }

  renderExecutionResult(result, questTitle) {
    this.clearConsole();

    for (const ev of result.events || []) {
      if (ev.type === "console" || ev.type === "unshield") {
        this.logConsole(ev.text, "info");
      } else if (ev.type === "look") {
        this.logConsole("Осмотр: " + ev.text, "info");
      }
    }

    if (result.stdout && result.stdout.length > 0) {
      for (const line of result.stdout) {
        this.logConsole(line, "stdout");
      }
    }

    if (result.error) {
      const err = result.error;
      const lineStr = err.lineno ? ` (строка ${err.lineno})` : "";
      this.logConsole(`${err.type}${lineStr}: ${err.message}`, "error-raw");
      if (err.source_line) {
        this.logConsole(`→ ${err.source_line.trim()}`, "muted");
      }
      this.logConsole("Пояснение: " + err.ru_explanation, "error-ru");
      this.logConsole("Мир возвращён к состоянию до запуска. Исправь код и попробуй снова!", "muted");
      return;
    }

    if (result.check_feedback && result.check_feedback.length > 0) {
      for (const chk of result.check_feedback) {
        this.logConsole((chk.passed ? "✅ " : "❌ ") + chk.label, chk.passed ? "check-ok" : "check-fail");
      }
    }

    if (result.passed) {
      this.logConsole(`✨ Задание «${questTitle}» выполнено!`, "success");
    } else {
      this.logConsole("Цель пока не достигнута — мир возвращён к состоянию до запуска, а твой код остался в редакторе.", "muted");
    }
  }

  openGrimoire(entries) {
    const box = this.el.grimoireEntries;
    box.innerHTML = "";
    if (!entries || entries.length === 0) {
      box.innerHTML = "<p>Пока страницы пусты. Пройди первое задание, чтобы записать заклинание в Гримуар!</p>";
    } else {
      for (const item of entries) {
        const card = document.createElement("div");
        card.className = "grimoire-item";
        card.innerHTML = `<h3>${this._escape(item.title)}</h3><p>${this._escape(item.summary)}</p><pre></pre>`;
        card.querySelector("pre").textContent = item.example;
        box.appendChild(card);
      }
    }
    this.el.grimoireModal.classList.remove("hidden");
  }

  closeGrimoire() {
    this.el.grimoireModal.classList.add("hidden");
  }

  openVictoryModal(chapterData, state, nextChapterTitle) {
    this.el.victoryTitle.textContent = `🏆 ${chapterData.title} пройдена!`;
    this.el.victorySummary.innerHTML =
      `<p><strong>${this._escape(chapterData.boss_name)} повержен!</strong> Земля снова обрела краски, а прогресс сохранён.</p>` +
      `<ul>` +
      `<li>Всего пройдено заданий: <strong>${state.completedQuests.length}</strong></li>` +
      `<li>Значков «Без подсказок»: <strong>🏅 ${state.noHintQuests.length}</strong></li>` +
      `<li>Уровень рыцаря: <strong>${state.level}</strong> (${state.xp} XP)</li>` +
      `<li>Открыто страниц Гримуара: <strong>${state.grimoire.length}</strong></li>` +
      `</ul>`;

    if (nextChapterTitle) {
      this.el.btnNextChapter.textContent = `Перейти: ${nextChapterTitle} →`;
      this.el.btnNextChapter.classList.remove("hidden");
    } else {
      this.el.btnNextChapter.classList.add("hidden");
    }
    this.el.victoryModal.classList.remove("hidden");
  }

  closeVictoryModal() {
    this.el.victoryModal.classList.add("hidden");
  }

  playCutscene(lines) {
    if (!lines || lines.length === 0) return Promise.resolve();
    this._cutsceneLines = lines;
    this._cutsceneIdx = 0;
    this._cutsceneActive = true;
    this._renderCutsceneLine();
    this.el.cutsceneOverlay.classList.remove("hidden");
    return new Promise((resolve) => {
      this._cutsceneResolve = resolve;
    });
  }

  _renderCutsceneLine() {
    const line = this._cutsceneLines[this._cutsceneIdx];
    this.el.cutsceneSpeaker.textContent = line.speaker;
    this.el.cutsceneText.textContent = line.text;
    const isLast = this._cutsceneIdx >= this._cutsceneLines.length - 1;
    this.el.btnCutsceneNext.textContent = isLast ? "В путь! →" : "Далее →";
  }

  _advanceCutscene() {
    if (!this._cutsceneActive) return;
    if (this._cutsceneIdx < this._cutsceneLines.length - 1) {
      this._cutsceneIdx++;
      this._renderCutsceneLine();
    } else {
      this._finishCutscene();
    }
  }

  _finishCutscene() {
    if (!this._cutsceneActive) return;
    this._cutsceneActive = false;
    this.el.cutsceneOverlay.classList.add("hidden");
    if (this._cutsceneResolve) {
      const r = this._cutsceneResolve;
      this._cutsceneResolve = null;
      r();
    }
  }

  _escape(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
}
