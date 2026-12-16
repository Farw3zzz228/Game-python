/* Web Worker с настоящим Pyodide для изолированного исполнения Python-кода игрока.
 * Поддерживает автоматический офлайн-режим (если библиотеки скачаны в vendor/pyodide/)
 * и прозрачный fallback на CDN.
 */
const PYODIDE_LOCAL = "../vendor/pyodide/";
const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
let pyodide = null;
let ready = false;

async function resolvePyodideBase() {
  try {
    const check = await fetch(PYODIDE_LOCAL + "pyodide.js", { method: "HEAD", cache: "no-store" });
    if (check.ok) {
      return { base: PYODIDE_LOCAL, offline: true };
    }
  } catch (_) {}
  return { base: PYODIDE_CDN, offline: false };
}

async function initPyodide() {
  try {
    const { base, offline } = await resolvePyodideBase();
    self.postMessage({
      type: "status",
      state: "loading",
      text: offline ? "Загрузка локального Python (офлайн)..." : "Загрузка Pyodide (Python в браузере)..."
    });

    importScripts(base + "pyodide.js");
    pyodide = await loadPyodide({ indexURL: base });

    const resp = await fetch("../python/game_runtime.py", { cache: "no-store" });
    if (!resp.ok) {
      throw new Error("Не удалось загрузить python/game_runtime.py (" + resp.status + ")");
    }
    const runtimeSource = await resp.text();
    await pyodide.runPythonAsync(runtimeSource);

    ready = true;
    self.postMessage({
      type: "status",
      state: "ready",
      text: offline ? "Python готов (локальный)" : "Python готов (Pyodide)"
    });
    self.postMessage({ type: "ready" });
  } catch (err) {
    self.postMessage({
      type: "status",
      state: "error",
      text: "Ошибка загрузки Python: " + (err && err.message ? err.message : String(err))
    });
    self.postMessage({ type: "init_error", error: String(err) });
  }
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === "init") {
    initPyodide();
    return;
  }

  if (msg.type === "run") {
    if (!ready || !pyodide) {
      self.postMessage({
        type: "result",
        runId: msg.runId,
        payload: {
          ok: false,
          passed: false,
          events: [],
          stdout: [],
          new_world: msg.worldState,
          error: {
            type: "RuntimeError",
            message: "Pyodide ещё загружается",
            lineno: null,
            ru_explanation: "Магия Python ещё пробуждается. Подожди пару секунд и попробуй снова."
          },
          check_feedback: []
        }
      });
      return;
    }

    try {
      const fn = pyodide.globals.get("run_player_code");
      const rawJson = fn(
        msg.code,
        JSON.stringify(msg.worldState),
        JSON.stringify(msg.questSpec)
      );
      fn.destroy();
      const parsed = JSON.parse(rawJson);
      self.postMessage({ type: "result", runId: msg.runId, payload: parsed });
    } catch (err) {
      self.postMessage({
        type: "result",
        runId: msg.runId,
        payload: {
          ok: false,
          passed: false,
          events: [],
          stdout: [],
          new_world: msg.worldState,
          error: {
            type: "WorkerError",
            message: String(err),
            lineno: null,
            ru_explanation: "Внутренняя ошибка исполнителя Python: " + String(err)
          },
          check_feedback: []
        }
      });
    }
  }
};
