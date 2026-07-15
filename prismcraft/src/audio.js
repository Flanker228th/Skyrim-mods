// Tiny procedural sound effects via WebAudio oscillators - no audio files
// shipped with the game, everything is synthesized on demand.

export class Audio {
  constructor() {
    this.ctx = null;
  }

  #ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  #tone(freq, duration, type = 'sine', gain = 0.2, glideTo = null) {
    const ctx = this.#ensure();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, ctx.currentTime + duration);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playBreak() {
    this.#tone(180, 0.12, 'square', 0.15, 90);
  }

  playPlace() {
    this.#tone(320, 0.1, 'triangle', 0.15, 420);
  }

  playChime() {
    this.#tone(660, 0.35, 'sine', 0.18, 990);
    setTimeout(() => this.#tone(880, 0.3, 'sine', 0.12, 1320), 80);
  }

  playMoo() {
    this.#tone(140, 0.55, 'sawtooth', 0.1, 95);
    setTimeout(() => this.#tone(110, 0.4, 'triangle', 0.08, 80), 120);
  }
}
