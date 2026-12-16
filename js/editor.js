/**
 * Редактор кода на базе CodeMirror 5 с подсветкой Python, номерами строк,
 * автоотступами, подсветкой строки ошибки и горячей клавишей Ctrl+Enter.
 * Если CDN недоступен, автоматически работает встроенный fallback textarea.
 */
export class CodeEditor {
  constructor(containerEl, fallbackTextarea, onRunShortcut, onChange) {
    this.containerEl = containerEl;
    this.fallback = fallbackTextarea;
    this.onRunShortcut = onRunShortcut || (() => {});
    this.onChange = onChange || (() => {});
    this.cm = null;
    this.errorLineHandle = null;

    if (window.CodeMirror) {
      this.cm = window.CodeMirror.fromTextArea(this.fallback, {
        mode: "python",
        lineNumbers: true,
        indentUnit: 4,
        tabSize: 4,
        indentWithTabs: false,
        smartIndent: true,
        autoCloseBrackets: true,
        matchBrackets: true,
        extraKeys: {
          "Ctrl-Enter": () => this.onRunShortcut(),
          "Cmd-Enter": () => this.onRunShortcut(),
          Tab: (cm) => {
            if (cm.somethingSelected()) {
              cm.indentSelection("add");
            } else {
              cm.replaceSelection("    ", "end");
            }
          }
        }
      });
      this.cm.on("change", () => {
        this.clearErrorHighlight();
        this.onChange(this.getValue());
      });
    } else {
      // Резервный редактор (офлайн)
      this.fallback.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          this.onRunShortcut();
        } else if (e.key === "Tab") {
          e.preventDefault();
          const start = this.fallback.selectionStart;
          const end = this.fallback.selectionEnd;
          this.fallback.value =
            this.fallback.value.substring(0, start) + "    " + this.fallback.value.substring(end);
          this.fallback.selectionStart = this.fallback.selectionEnd = start + 4;
        }
      });
      this.fallback.addEventListener("input", () => this.onChange(this.getValue()));
    }
  }

  getValue() {
    return this.cm ? this.cm.getValue() : this.fallback.value;
  }

  setValue(text) {
    this.clearErrorHighlight();
    if (this.cm) {
      this.cm.setValue(text || "");
      this.cm.setCursor(this.cm.lineCount(), 0);
      setTimeout(() => this.cm.refresh(), 20);
    } else {
      this.fallback.value = text || "";
    }
  }

  focus() {
    if (this.cm) this.cm.focus();
    else this.fallback.focus();
  }

  highlightErrorLine(lineno) {
    this.clearErrorHighlight();
    if (!this.cm || !lineno || lineno < 1) return;
    const idx = Math.min(lineno - 1, this.cm.lineCount() - 1);
    this.errorLineHandle = this.cm.addLineClass(idx, "background", "cm-error-line");
  }

  clearErrorHighlight() {
    if (this.cm && this.errorLineHandle) {
      this.cm.removeLineClass(this.errorLineHandle, "background", "cm-error-line");
      this.errorLineHandle = null;
    }
  }
}
