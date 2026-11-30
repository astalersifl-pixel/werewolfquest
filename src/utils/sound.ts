class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(520, 0.06, 'triangle', 0.05);
  }

  playCoin() {
    this.playTone(987, 0.09, 'sine', 0.07, 0);
    this.playTone(1318, 0.16, 'sine', 0.08, 0.07);
  }

  playCardFlip() {
    this.playTone(340, 0.08, 'triangle', 0.06, 0, 580);
  }

  playAttack() {
    this.playTone(180, 0.18, 'sawtooth', 0.09, 0, 75);
    this.playTone(120, 0.22, 'square', 0.05, 0.04, 55);
  }

  playHeal() {
    this.playTone(523, 0.14, 'sine', 0.06, 0);
    this.playTone(659, 0.14, 'sine', 0.06, 0.08);
    this.playTone(784, 0.22, 'sine', 0.07, 0.16);
  }

  playPhaseShift() {
    this.playTone(293.66, 0.25, 'triangle', 0.06, 0);
    this.playTone(440, 0.35, 'triangle', 0.07, 0.12);
  }

  playVictory() {
    this.playTone(523.25, 0.15, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.15, 'triangle', 0.08, 0.11);
    this.playTone(783.99, 0.15, 'triangle', 0.08, 0.22);
    this.playTone(1046.5, 0.4, 'triangle', 0.09, 0.34);
  }

  playDeath() {
    this.playTone(392.0, 0.2, 'sawtooth', 0.07, 0, 349.23);
    this.playTone(311.13, 0.22, 'sawtooth', 0.07, 0.16, 277.18);
    this.playTone(220.0, 0.45, 'triangle', 0.09, 0.34, 146.83);
  }
}

export const sound = new SoundManager();
