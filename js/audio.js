/**
 * Процедурный звук и музыка на Web Audio API (без внешних mp3).
 * Звуки: шаг, удар, магия, сундук, дверь, урон, победа, ошибка.
 * Музыка: своя мелодия для каждой главы (Часовня, Деревня, Замок, Мастерская) и тема Босса.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.volume = 0.45;
    this.muted = false;
    this.musicTimer = null;
    this.musicMode = "chapel"; // "chapel" | "village" | "castle" | "workshop" | "boss"
    this.noteIdx = 0;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(v01) {
    this.volume = Math.max(0, Math.min(1, v01));
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
    return this.muted;
  }

  _tone(freq, duration, type = "triangle", gainLevel = 0.22, delay = 0, slideTo = null) {
    const ctx = this._ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playStep() {
    this._tone(130 + Math.random() * 25, 0.07, "triangle", 0.14, 0, 85);
  }

  playBump() {
    this._tone(100, 0.11, "sawtooth", 0.16, 0, 62);
  }

  playSpeak() {
    this._tone(523.25, 0.1, "sine", 0.16, 0);
    this._tone(659.25, 0.14, "sine", 0.14, 0.06);
  }

  playAttack() {
    this._tone(320, 0.12, "sawtooth", 0.22, 0, 110);
    this._tone(180, 0.1, "square", 0.15, 0.04, 70);
  }

  playShieldBlock() {
    this._tone(780, 0.12, "square", 0.16, 0, 420);
  }

  playUnshield() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this._tone(f, 0.22, "triangle", 0.2, i * 0.07);
    });
  }

  playHurt() {
    this._tone(190, 0.18, "sawtooth", 0.2, 0, 80);
  }

  playPickup() {
    this._tone(587.33, 0.1, "triangle", 0.2, 0);
    this._tone(880, 0.18, "triangle", 0.2, 0.08);
  }

  playOpen() {
    this._tone(261.63, 0.12, "triangle", 0.18, 0);
    this._tone(329.63, 0.12, "triangle", 0.18, 0.08);
    this._tone(392.0, 0.2, "triangle", 0.2, 0.16);
  }

  playSuccess() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, 0.24, "triangle", 0.22, i * 0.09));
  }

  playBossVictory() {
    const notes = [392, 523.25, 659.25, 783.99, 659.25, 1046.5];
    notes.forEach((f, i) => this._tone(f, 0.3, "triangle", 0.25, i * 0.12));
  }

  playError() {
    this._tone(220, 0.16, "sawtooth", 0.16, 0, 150);
    this._tone(165, 0.22, "sawtooth", 0.16, 0.12, 120);
  }

  startMusic(mode = "chapel") {
    this.musicMode = mode;
    if (this.musicTimer) return;

    const scales = {
      chapel: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 293.66],
      village: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66],
      castle: [246.94, 293.66, 369.99, 440.0, 493.88, 440.0, 369.99, 329.63],
      forest: [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63],
      swamp: [220.0, 261.63, 311.13, 329.63, 293.66, 261.63, 233.08, 220.0],
      cave: [196.0, 233.08, 261.63, 293.66, 261.63, 233.08, 196.0, 174.61],
      library: [329.63, 392.0, 440.0, 493.88, 523.25, 493.88, 440.0, 392.0],
      market: [293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63],
      forge: [220.0, 293.66, 329.63, 440.0, 392.0, 329.63, 293.66, 220.0],
      ruins: [246.94, 261.63, 329.63, 349.23, 329.63, 261.63, 246.94, 220.0],
      archive: [261.63, 311.13, 392.0, 466.16, 392.0, 311.13, 293.66, 261.63],
      citadel: [220.0, 246.94, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94],
      workshop: [329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 349.23, 329.63],
      boss: [220.0, 261.63, 246.94, 196.0, 220.0, 293.66, 261.63, 196.0],
    };

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || this.muted || this.volume <= 0.01) return;
      const scale = scales[this.musicMode] || scales.chapel;
      const freq = scale[this.noteIdx % scale.length];
      this.noteIdx++;
      const gain = this.musicMode === "boss" ? 0.055 : 0.04;
      const wave = this.musicMode === "boss" ? "triangle" : "sine";
      this._tone(freq, 0.55, wave, gain, 0);
    }, 680);
  }

  setMusicMode(mode) {
    this.musicMode = mode;
  }
}
