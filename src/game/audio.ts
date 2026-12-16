import type { InteractableKind, ItemType } from '../shared/types';

export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private lastFootstepAt = 0;
  private lastHeartbeatAt = 0;
  private lastStingerAt = 0;

  // Dynamic horror soundtrack state
  private musicRunning = false;
  private musicNodes: AudioNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private tensionLevel = 0; // 0..1
  private berserkActive = false;
  private lowTimeActive = false;
  private nextNoteAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.46;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.52;
        this.musicGain.connect(this.masterGain);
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
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.46, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Start the procedural adaptive horror background score */
  public startMusic(): void {
    if (this.musicRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.musicRunning = true;
    const t = ctx.currentTime;

    // 1. Sub-bass & tritone drone (E1 + detuned E1 + Bb1)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(140, t);
    droneFilter.Q.value = 4.2;
    droneFilter.connect(this.musicGain);
    this.droneFilter = droneFilter;

    const droneMix = ctx.createGain();
    droneMix.gain.value = 0.24;
    droneMix.connect(droneFilter);

    const droneFreqs = [41.2, 42.1, 58.27]; // E1, beating E1, tritone Bb1
    droneFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.value = idx === 2 ? 0.35 : 0.5;
      osc.connect(g);
      g.connect(droneMix);
      osc.start(t);
      this.musicNodes.push(osc, g);
    });

    // Slow eerie LFO modulating drone cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.16;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 65;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start(t);
    this.musicNodes.push(lfo, lfoGain, droneMix, droneFilter);

    // 2. Cold haunted courtyard wind noise loop
    const bufLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 3.2;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(340, t);
    windFilter.Q.value = 2.6;
    this.windFilter = windFilter;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.14;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.musicGain);
    windSrc.start(t);
    this.musicNodes.push(windSrc, windFilter, windGain);

    // 3. Adaptive horror ostinato / chime / war-pulse scheduler
    this.nextNoteAt = performance.now();
    this.stepTimer = window.setInterval(() => {
      this.tickMusicSequencer();
    }, 60);
  }

  public stopMusic(): void {
    this.musicRunning = false;
    if (this.stepTimer !== null) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    for (const node of this.musicNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.musicNodes = [];
    this.droneFilter = null;
    this.windFilter = null;
  }

  public setMusicTension(dangerIntensity: number, anyBerserk: boolean, timeRemaining: number): void {
    this.tensionLevel = Math.max(0, Math.min(1, dangerIntensity));
    this.berserkActive = anyBerserk;
    this.lowTimeActive = timeRemaining > 0 && timeRemaining <= 45;

    if (!this.ctx || !this.musicRunning) return;
    const t = this.ctx.currentTime;
    const effective = Math.max(this.tensionLevel, this.berserkActive ? 0.85 : this.lowTimeActive ? 0.45 : 0);

    if (this.droneFilter) {
      this.droneFilter.frequency.setTargetAtTime(130 + effective * 260, t, 0.25);
    }
    if (this.windFilter) {
      this.windFilter.frequency.setTargetAtTime(320 + effective * 480, t, 0.35);
    }
  }

  private tickMusicSequencer(): void {
    if (!this.musicRunning || this.muted || !this.ctx || !this.musicGain) return;
    if (this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs < this.nextNoteAt) return;

    const effTension = Math.max(
      this.tensionLevel,
      this.berserkActive ? 0.9 : this.lowTimeActive ? 0.5 : 0.05,
    );
    // Tempo speeds up from ~420ms per step (calm) down to ~175ms (intense chase/berserk)
    const stepMs = 420 - effTension * 240;
    this.nextNoteAt = nowMs + stepMs;

    const t = this.ctx.currentTime;
    const step = this.stepIndex++;

    // E Phrygian / Diminished horror bass ostinato (E2, F2, G2, Bb2, B2, C3)
    const bassPattern = [82.41, 87.31, 82.41, 116.54, 82.41, 98.0, 87.31, 77.78];
    if (step % 2 === 0 || effTension > 0.45) {
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassG = this.ctx.createGain();
      const freq = bassPattern[step % bassPattern.length];
      bassOsc.type = effTension > 0.55 ? 'sawtooth' : 'triangle';
      bassOsc.frequency.setValueAtTime(freq, t);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(180 + effTension * 540, t);
      const amp = 0.07 + effTension * 0.14;
      bassG.gain.setValueAtTime(amp, t);
      bassG.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.32, stepMs / 1000));
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassG);
      bassG.connect(this.musicGain);
      bassOsc.start(t);
      bassOsc.stop(t + 0.35);
    }

    // Sparse eerie high metallic chimes (or urgent dissonant stabs during berserk/chase)
    const chimeNotes = [659.25, 698.46, 932.33, 1244.51, 587.33];
    if (step % 7 === 0 || (effTension > 0.6 && step % 3 === 0)) {
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = effTension > 0.65 ? 'triangle' : 'sine';
      const note = chimeNotes[(step * 3) % chimeNotes.length];
      chime.frequency.setValueAtTime(note, t);
      chime.frequency.exponentialRampToValueAtTime(note * 0.985, t + 0.45);
      cg.gain.setValueAtTime(0.035 + effTension * 0.055, t);
      cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);
      chime.connect(cg);
      cg.connect(this.musicGain);
      chime.start(t);
      chime.stop(t + 0.5);
    }

    // Urgent war-drum thump on intense chase / berserk / final 45s
    if (effTension > 0.42 && step % 2 === 0) {
      const drum = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(this.berserkActive ? 115 : 88, t);
      drum.frequency.exponentialRampToValueAtTime(34, t + 0.14);
      dg.gain.setValueAtTime(0.08 + effTension * 0.16, t);
      dg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      drum.connect(dg);
      dg.connect(this.musicGain);
      drum.start(t);
      drum.stop(t + 0.17);
    }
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
    const interval = Math.max(300, 920 - intensity * 600);
    if (now - this.lastHeartbeatAt < interval) return;
    this.lastHeartbeatAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const vol = Math.min(0.36, intensity * 0.34);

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

  public playGhostStinger(): void {
    const now = performance.now();
    if (now - this.lastStingerAt < 6500) return;
    this.lastStingerAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    [466.16, 493.88].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.38, t + 0.25);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, t);
    filter.connect(this.masterGain);

    // Soft, muted antique chime so picking up mystery items never startles ears
    [392.0, 493.88].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const start = t + i * 0.06;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.045, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.16);
      osc.connect(g);
      g.connect(filter);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playPropActivate(kind: InteractableKind): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    if (kind === 'barricade') {
      // Heavy timber gate slam
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(135, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.24);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    } else if (kind === 'brazier') {
      // Sacred oil flame whoosh
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.45);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(750, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    } else {
      // Deep resonant temple ward gong
      [146.83, 220.0, 293.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.98, t + 1.1);
        g.gain.setValueAtTime(i === 0 ? 0.24 : 0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 1.2);
      });
    }
  }

  public playDropItem(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.14);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playItemUse(kind: ItemType): void {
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
    } else if (kind === 'decoy') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(840, t + 0.5);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    } else if (kind === 'curse_bell') {
      // Sinister dissonant bell toll
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(311.13, t);
      osc.frequency.exponentialRampToValueAtTime(155.56, t + 0.48);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    } else if (kind === 'swap_talisman') {
      // Spatial warp sweep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(1320, t + 0.16);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.36);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    } else if (kind === 'snare_trap') {
      // Metallic trap clank
      osc.type = 'square';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(85, t + 0.18);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    } else {
      // mist_bomb hiss/thud
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.42);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    }
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playSabotageHit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    [330, 233.08, 174.61].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.06);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + i * 0.06 + 0.22);
      g.gain.setValueAtTime(0.2, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.25);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.26);
    });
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

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
