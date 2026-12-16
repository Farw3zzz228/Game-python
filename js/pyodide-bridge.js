/**
 * Мост к Web Worker с Pyodide.
 * Обеспечивает защиту от бесконечных циклов: через 3 секунды перезапускает Worker,
 * не теряя игровой прогресс, и возвращает понятное объяснение причины.
 */
export class PyodideBridge {
  constructor(onStatusChange) {
    this.onStatusChange = onStatusChange || (() => {});
    this.worker = null;
    this.isReady = false;
    this.readyPromise = null;
    this.pendingRun = null;
    this.runCounter = 0;
    this.timeoutMs = 3000;
    this._spawnWorker();
  }

  _spawnWorker() {
    if (this.worker) {
      try { this.worker.terminate(); } catch (_) {}
    }
    this.isReady = false;
    this.worker = new Worker("./js/pyodide-worker.js");

    let resolveReady;
    this.readyPromise = new Promise((resolve) => {
      resolveReady = resolve;
    });

    this.worker.onmessage = (event) => {
      const msg = event.data;
      if (!msg) return;

      if (msg.type === "status") {
        this.onStatusChange(msg.state, msg.text);
        return;
      }

      if (msg.type === "ready") {
        this.isReady = true;
        resolveReady(true);
        return;
      }

      if (msg.type === "init_error") {
        this.isReady = false;
        resolveReady(false);
        return;
      }

      if (msg.type === "result" && this.pendingRun && msg.runId === this.pendingRun.runId) {
        clearTimeout(this.pendingRun.timer);
        const { resolve } = this.pendingRun;
        this.pendingRun = null;
        resolve(msg.payload);
      }
    };

    this.worker.onerror = (err) => {
      this.onStatusChange("error", "Сбой Worker: " + err.message);
      if (this.pendingRun) {
        clearTimeout(this.pendingRun.timer);
        const { resolve, worldState } = this.pendingRun;
        this.pendingRun = null;
        resolve({
          ok: false,
          passed: false,
          events: [],
          stdout: [],
          new_world: worldState,
          error: {
            type: "WorkerError",
            message: err.message,
            lineno: null,
            ru_explanation: "Исполнитель Python столкнулся со сбоем и был перезапущен."
          },
          check_feedback: []
        });
      }
      this._spawnWorker();
    };

    this.worker.postMessage({ type: "init" });
  }

  async waitUntilReady() {
    if (this.isReady) return true;
    return this.readyPromise;
  }

  async runCode(code, worldState, questSpec) {
    if (!this.isReady) {
      const ok = await this.waitUntilReady();
      if (!ok) {
        return {
          ok: false,
          passed: false,
          events: [],
          stdout: [],
          new_world: worldState,
          error: {
            type: "ConnectionError",
            message: "Pyodide unavailable",
            lineno: null,
            ru_explanation: "Не удалось загрузить Pyodide. Проверь подключение к интернету и обнови страницу."
          },
          check_feedback: []
        };
      }
    }

    const runId = ++this.runCounter;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        // Бесконечный цикл: перезапускаем Worker, прогресс не теряется!
        this.pendingRun = null;
        this.onStatusChange("loading", "Перезапуск Python после зависания...");
        this._spawnWorker();
        resolve({
          ok: false,
          passed: false,
          timedOut: true,
          events: [],
          stdout: [],
          new_world: worldState,
          error: {
            type: "TimeoutError",
            message: "Execution exceeded 3.0 seconds",
            lineno: null,
            ru_explanation:
              "Заклинание выполнялось дольше 3 секунд — скорее всего, в коде бесконечный цикл (например, while True). " +
              "Исполнитель Python безопасно перезапущен, твой прогресс и код сохранены!"
          },
          check_feedback: []
        });
      }, this.timeoutMs);

      this.pendingRun = { runId, resolve, timer, worldState };
      this.worker.postMessage({
        type: "run",
        runId,
        code,
        worldState,
        questSpec
      });
    });
  }
}
