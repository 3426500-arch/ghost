export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;
  private lastFootstepAt = 0;
  private lastHeartbeatAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.42;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playFootstep(sprinting: boolean): void {
    const now = performance.now();
    const interval = sprinting ? 290 : 440;
    if (now - this.lastFootstepAt < interval) return;
    this.lastFootstepAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pitch = (sprinting ? 115 : 88) * (0.92 + Math.random() * 0.16);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.07);
    gain.gain.setValueAtTime(sprinting ? 0.16 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playHeartbeat(intensity: number): void {
    if (intensity <= 0.12) return;
    const now = performance.now();
    const interval = Math.max(320, 950 - intensity * 600);
    if (now - this.lastHeartbeatAt < interval) return;
    this.lastHeartbeatAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const vol = Math.min(0.32, intensity * 0.3);

    const thump = (delay: number, freq: number, amp: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + delay);
      osc.frequency.exponentialRampToValueAtTime(32, t + delay + 0.11);
      g.gain.setValueAtTime(amp, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.13);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + delay);
      osc.stop(t + delay + 0.14);
    };

    thump(0, 68, vol);
    thump(0.14, 54, vol * 0.72);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.16, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.18);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.2);
    });
  }

  public playItemUse(kind: 'speed' | 'stealth' | 'flash' | 'decoy'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'speed') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.26);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    } else if (kind === 'stealth') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.35);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    } else if (kind === 'flash') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.35);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    } else {
      // Decoy bronze bell
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(840, t + 0.5);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    }
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playBerserkAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.linearRampToValueAtTime(420, t + 0.3);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.72);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.8);
  }

  public playCaught(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    [195, 138, 86].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.07);
      osc.frequency.exponentialRampToValueAtTime(42, t + i * 0.07 + 0.25);
      g.gain.setValueAtTime(0.24, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.3);
    });
  }

  public playMatchEnd(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [293.66, 261.63, 220, 174.61];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = victory ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.14);
      g.gain.setValueAtTime(0.22, t + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + i * 0.14);
      osc.stop(t + i * 0.14 + 0.5);
    });
  }
}
