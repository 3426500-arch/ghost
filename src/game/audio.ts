import type { GhostState, InteractableKind, ItemType } from '../shared/types';

interface SpatialGhostVoice {
  panner: PannerNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  oscMain: OscillatorNode;
  oscSub: OscillatorNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  noiseSrc: AudioBufferSourceNode;
  noiseGain: GainNode;
  ghostId: string | null;
}

export interface AudioPreferences {
  sfxVolume: number;            // 0..1
  bgmVolume: number;            // 0..1
  enableAmbient: boolean;       // 環境背景音（風聲、木頭聲、空間殘響）
  enableHeartbeat: boolean;     // 心跳與壓迫感音效
  enableFootsteps: boolean;     // 腳步聲與互動音效
  enableAlerts: boolean;        // 鬼魂警報與突襲音效
  disableLightFlicker: boolean; // 關閉燈光閃爍
}

export const DEFAULT_AUDIO_PREFS: AudioPreferences = {
  sfxVolume: 0.85,
  bgmVolume: 0.65,
  enableAmbient: true,
  enableHeartbeat: true,
  enableFootsteps: true,
  enableAlerts: true,
  disableLightFlicker: false,
};

const AUDIO_PREFS_STORAGE_KEY = 'xunji_audio_prefs_v1';

export function loadAudioPreferences(): AudioPreferences {
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    return {
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_AUDIO_PREFS.sfxVolume,
      bgmVolume:
        typeof parsed.bgmVolume === 'number' && Number.isFinite(parsed.bgmVolume)
          ? Math.max(0, Math.min(1, parsed.bgmVolume))
          : DEFAULT_AUDIO_PREFS.bgmVolume,
      enableAmbient:
        typeof parsed.enableAmbient === 'boolean'
          ? parsed.enableAmbient
          : DEFAULT_AUDIO_PREFS.enableAmbient,
      enableHeartbeat:
        typeof parsed.enableHeartbeat === 'boolean'
          ? parsed.enableHeartbeat
          : DEFAULT_AUDIO_PREFS.enableHeartbeat,
      enableFootsteps:
        typeof parsed.enableFootsteps === 'boolean'
          ? parsed.enableFootsteps
          : DEFAULT_AUDIO_PREFS.enableFootsteps,
      enableAlerts:
        typeof parsed.enableAlerts === 'boolean'
          ? parsed.enableAlerts
          : DEFAULT_AUDIO_PREFS.enableAlerts,
      disableLightFlicker:
        typeof parsed.disableLightFlicker === 'boolean'
          ? parsed.disableLightFlicker
          : DEFAULT_AUDIO_PREFS.disableLightFlicker,
    };
  } catch {
    return { ...DEFAULT_AUDIO_PREFS };
  }
}

export function saveAudioPreferences(prefs: AudioPreferences): void {
  try {
    localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage denial
  }
}

const MAX_SPATIAL_VOICES = 3;

export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private prefs: AudioPreferences = loadAudioPreferences();
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private oppressionFilter: BiquadFilterNode | null = null;
  private sharedNoiseBuf: AudioBuffer | null = null;

  private lastFootstepAt = 0;
  private lastHeartbeatAt = 0;
  private lastStingerAt = 0;
  private lastBellAt = 0;
  private lastErhuAt = 0;

  // Dynamic horror soundtrack state
  private musicRunning = false;
  private musicNodes: AudioNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private windFilterA: BiquadFilterNode | null = null;
  private windFilterB: BiquadFilterNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private tensionLevel = 0; // 0..1
  private berserkActive = false;
  private lowTimeActive = false;
  private nextNoteAt = 0;

  // Spatial 3D ghost proximity voices
  private spatialVoices: SpatialGhostVoice[] = [];
  private smoothedTension = 0;

  private buildImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        const env = Math.pow(1 - progress, decay);
        // Subtle early courtyard wall slap echoes
        const earlyEcho =
          (i > Math.floor(rate * 0.085) && i < Math.floor(rate * 0.095)) ||
          (i > Math.floor(rate * 0.19) && i < Math.floor(rate * 0.205))
            ? 1.65
            : 1.0;
        const white = Math.random() * 2 - 1;
        // Darken tail smoothly like damp stone corridors
        lp = lp + (0.28 - progress * 0.18) * (white - lp);
        data[i] = lp * env * earlyEcho * 0.9;
      }
    }
    return impulse;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.sharedNoiseBuf && this.sharedNoiseBuf.sampleRate === ctx.sampleRate) {
      return this.sharedNoiseBuf;
    }
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.035 * white) / 1.035;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.1));
    }
    this.sharedNoiseBuf = buf;
    return buf;
  }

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
        this.masterGain.gain.value = 0.5;
        this.masterGain.connect(this.ctx.destination);

        // Oppression filter subtly muffles ambient clarity when a ghost closes in
        this.oppressionFilter = this.ctx.createBiquadFilter();
        this.oppressionFilter.type = 'lowpass';
        this.oppressionFilter.frequency.value = 18000;
        this.oppressionFilter.Q.value = 0.7;
        this.oppressionFilter.connect(this.masterGain);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.prefs.sfxVolume * 0.95;
        this.sfxBus.connect(this.masterGain);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.prefs.enableAmbient ? this.prefs.bgmVolume * 0.56 : 0;
        this.musicGain.connect(this.oppressionFilter);

        // Procedural dark stone courtyard convolution reverb
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this.buildImpulseResponse(this.ctx, 2.7, 2.6);
        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.value = this.prefs.enableAmbient ? this.prefs.bgmVolume * 0.44 : 0;
        this.reverbSend.connect(this.reverbNode);
        this.reverbNode.connect(this.oppressionFilter);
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

  public getPreferences(): AudioPreferences {
    return { ...this.prefs };
  }

  public setPreferences(next: AudioPreferences): void {
    this.prefs = {
      sfxVolume: Math.max(0, Math.min(1, next.sfxVolume)),
      bgmVolume: Math.max(0, Math.min(1, next.bgmVolume)),
      enableAmbient: Boolean(next.enableAmbient),
      enableHeartbeat: Boolean(next.enableHeartbeat),
      enableFootsteps: Boolean(next.enableFootsteps),
      enableAlerts: Boolean(next.enableAlerts),
      disableLightFlicker: Boolean(next.disableLightFlicker),
    };
    saveAudioPreferences(this.prefs);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.prefs.sfxVolume * 0.95, t, 0.04);
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        this.prefs.enableAmbient ? this.prefs.bgmVolume * 0.56 : 0,
        t,
        0.06,
      );
    }
    if (this.reverbSend) {
      this.reverbSend.gain.setTargetAtTime(
        this.prefs.enableAmbient ? this.prefs.bgmVolume * 0.44 : 0,
        t,
        0.06,
      );
    }
    if (!this.prefs.enableHeartbeat && this.oppressionFilter) {
      this.oppressionFilter.frequency.setTargetAtTime(18000, t, 0.08);
    }
    if (!this.prefs.enableAlerts) {
      this.silenceSpatialVoices();
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Build reusable HRTF spatial voices so approaching ghosts localize accurately in 3D */
  private ensureSpatialVoices(ctx: AudioContext): void {
    if (this.spatialVoices.length > 0 || !this.sfxBus) return;
    const noiseBuf = this.getNoiseBuffer(ctx);
    const t = ctx.currentTime;

    for (let i = 0; i < MAX_SPATIAL_VOICES; i++) {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 2.6;
      panner.maxDistance = 32;
      panner.rolloffFactor = 1.45;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(360, t);
      filter.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.setValueAtTime(110, t);
      const oscMainGain = ctx.createGain();
      oscMainGain.gain.value = 0.28;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.setValueAtTime(55, t);
      const oscSubGain = ctx.createGain();
      oscSubGain.gain.value = 0.42;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(1.4 + i * 0.35, t);
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 18;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.45;

      oscMain.connect(oscMainGain);
      oscMainGain.connect(filter);
      oscSub.connect(oscSubGain);
      oscSubGain.connect(filter);
      noiseSrc.connect(noiseGain);
      noiseGain.connect(filter);

      filter.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxBus);
      if (this.reverbSend) {
        const wet = ctx.createGain();
        wet.gain.value = 0.3;
        panner.connect(wet);
        wet.connect(this.reverbSend);
      }

      oscMain.start(t);
      oscSub.start(t);
      lfo.start(t);
      noiseSrc.start(t);

      this.spatialVoices.push({
        panner,
        gain,
        filter,
        oscMain,
        oscSub,
        lfo,
        lfoGain,
        noiseSrc,
        noiseGain,
        ghostId: null,
      });
    }
  }

  private silenceSpatialVoices(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.spatialVoices) {
      v.ghostId = null;
      v.gain.gain.setTargetAtTime(0.0001, t, 0.14);
    }
  }

  private disposeSpatialVoices(): void {
    for (const v of this.spatialVoices) {
      try {
        v.oscMain.stop();
        v.oscSub.stop();
        v.lfo.stop();
        v.noiseSrc.stop();
        v.panner.disconnect();
        v.gain.disconnect();
        v.filter.disconnect();
      } catch {
        // Ignore stopped nodes
      }
    }
    this.spatialVoices = [];
  }

  /** Update Web Audio listener orientation & 3D positional audio beds for nearby ghosts */
  public updateSpatialGhosts(
    listenerX: number,
    listenerZ: number,
    listenerYaw: number,
    ghosts: GhostState[],
    isLocalGhost: boolean,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (isLocalGhost || ghosts.length === 0 || !this.prefs.enableAlerts) {
      this.silenceSpatialVoices();
      return;
    }

    this.ensureSpatialVoices(this.ctx);
    const t = this.ctx.currentTime;
    const listener = this.ctx.listener;

    // Facing direction matching Three.js camera yaw (-sin(yaw), 0, -cos(yaw))
    const fx = -Math.sin(listenerYaw);
    const fz = -Math.cos(listenerYaw);
    if (typeof listener.positionX !== 'undefined') {
      listener.positionX.setTargetAtTime(listenerX, t, 0.04);
      listener.positionY.setTargetAtTime(1.6, t, 0.04);
      listener.positionZ.setTargetAtTime(listenerZ, t, 0.04);
      listener.forwardX.setTargetAtTime(fx, t, 0.04);
      listener.forwardY.setTargetAtTime(0, t, 0.04);
      listener.forwardZ.setTargetAtTime(fz, t, 0.04);
      listener.upX.setTargetAtTime(0, t, 0.04);
      listener.upY.setTargetAtTime(1, t, 0.04);
      listener.upZ.setTargetAtTime(0, t, 0.04);
    } else if (listener.setPosition && listener.setOrientation) {
      listener.setPosition(listenerX, 1.6, listenerZ);
      listener.setOrientation(fx, 0, fz, 0, 1, 0);
    }

    // Sort active ghosts by proximity
    const ranked = ghosts
      .map((g) => ({ ghost: g, dist: Math.hypot(g.x - listenerX, g.z - listenerZ) }))
      .filter((entry) => entry.dist < 30 && entry.ghost.stunTimer <= 0)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, MAX_SPATIAL_VOICES);

    for (let i = 0; i < this.spatialVoices.length; i++) {
      const voice = this.spatialVoices[i];
      const match = ranked[i];
      if (!match) {
        voice.ghostId = null;
        voice.gain.gain.setTargetAtTime(0.0001, t, 0.16);
        continue;
      }

      const { ghost, dist } = match;
      voice.ghostId = ghost.id;
      const prox = Math.max(0, Math.min(1, 1 - dist / 28));
      const curved = prox * prox;

      if (typeof voice.panner.positionX !== 'undefined') {
        voice.panner.positionX.setTargetAtTime(ghost.x, t, 0.05);
        voice.panner.positionY.setTargetAtTime(1.5, t, 0.05);
        voice.panner.positionZ.setTargetAtTime(ghost.z, t, 0.05);
      } else if (voice.panner.setPosition) {
        voice.panner.setPosition(ghost.x, 1.5, ghost.z);
      }

      if (ghost.type === 'A') {
        // 聽音鬼: shivering whisper breath & cold hollow flutter
        voice.oscMain.type = 'triangle';
        voice.oscMain.frequency.setTargetAtTime(185 + curved * 62, t, 0.12);
        voice.oscSub.frequency.setTargetAtTime(64 + curved * 18, t, 0.12);
        voice.filter.type = 'bandpass';
        voice.filter.frequency.setTargetAtTime(520 + curved * 720, t, 0.12);
        voice.filter.Q.setTargetAtTime(3.2, t, 0.1);
        voice.noiseGain.gain.setTargetAtTime(0.75 + curved * 0.55, t, 0.1);
        voice.lfo.frequency.setTargetAtTime(2.6 + curved * 4.2, t, 0.1);
        voice.lfoGain.gain.setTargetAtTime(90 + curved * 180, t, 0.1);
        voice.gain.gain.setTargetAtTime(0.015 + curved * 0.38, t, 0.09);
      } else if (ghost.type === 'B') {
        // 凝視鬼: dissonant metallic gaze whine
        const chasing = ghost.state === 'chasing';
        voice.oscMain.type = 'sawtooth';
        voice.oscMain.frequency.setTargetAtTime(chasing ? 311.13 + curved * 145 : 233.08, t, 0.12);
        voice.oscSub.frequency.setTargetAtTime(chasing ? 92.5 : 73.4, t, 0.12);
        voice.filter.type = 'bandpass';
        voice.filter.frequency.setTargetAtTime(chasing ? 980 + curved * 620 : 620, t, 0.12);
        voice.filter.Q.setTargetAtTime(chasing ? 5.2 : 3.4, t, 0.1);
        voice.noiseGain.gain.setTargetAtTime(chasing ? 0.5 : 0.25, t, 0.1);
        voice.lfo.frequency.setTargetAtTime(chasing ? 5.4 : 1.7, t, 0.1);
        voice.lfoGain.gain.setTargetAtTime(chasing ? 160 : 55, t, 0.1);
        voice.gain.gain.setTargetAtTime(0.012 + curved * (chasing ? 0.34 : 0.2), t, 0.09);
      } else {
        // 穿牆狂暴鬼: subterranean phase rumble -> berserk roaring pressure
        const isBerserk = ghost.berserk;
        voice.oscMain.type = isBerserk ? 'sawtooth' : 'sine';
        voice.oscMain.frequency.setTargetAtTime(isBerserk ? 118 + curved * 58 : 76, t, 0.1);
        voice.oscSub.frequency.setTargetAtTime(isBerserk ? 48 + curved * 14 : 38, t, 0.1);
        voice.filter.type = 'lowpass';
        voice.filter.frequency.setTargetAtTime(isBerserk ? 680 + curved * 720 : 210 + curved * 140, t, 0.1);
        voice.filter.Q.setTargetAtTime(isBerserk ? 3.8 : 1.5, t, 0.1);
        voice.noiseGain.gain.setTargetAtTime(isBerserk ? 0.95 : 0.32, t, 0.1);
        voice.lfo.frequency.setTargetAtTime(isBerserk ? 6.5 : 0.9, t, 0.1);
        voice.lfoGain.gain.setTargetAtTime(isBerserk ? 220 : 40, t, 0.1);
        voice.gain.gain.setTargetAtTime(
          isBerserk ? 0.04 + curved * 0.48 : 0.01 + curved * 0.16,
          t,
          0.08,
        );
      }
    }
  }

  /** Start the redesigned East-Asian haunted courtyard horror soundtrack */
  public startMusic(): void {
    if (this.musicRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.musicRunning = true;
    const t = ctx.currentTime;
    this.lastBellAt = performance.now() - 4500;
    this.lastErhuAt = performance.now() - 2500;

    // 1. Deep subterranean beating drone (C#1 / D1 / G1 tritone horror cluster)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(118, t);
    droneFilter.Q.value = 3.6;
    droneFilter.connect(this.musicGain);
    if (this.reverbSend) {
      const wet = ctx.createGain();
      wet.gain.value = 0.28;
      droneFilter.connect(wet);
      wet.connect(this.reverbSend);
    }
    this.droneFilter = droneFilter;

    const droneMix = ctx.createGain();
    droneMix.gain.value = 0.26;
    droneMix.connect(droneFilter);

    const droneFreqs = [34.65, 35.42, 48.99, 73.42]; // C#1 beating cluster + G1 + D2
    droneFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 2 ? 'sawtooth' : idx === 3 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.value = idx === 0 || idx === 1 ? 0.42 : idx === 2 ? 0.24 : 0.18;
      osc.connect(g);
      g.connect(droneMix);
      osc.start(t);
      this.musicNodes.push(osc, g);
    });

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 46;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start(t);
    this.musicNodes.push(lfo, lfoGain, droneMix, droneFilter);

    // 2. Dual-band hollow midnight corridor wind (stereo feel through reverb)
    const noiseBuf = this.getNoiseBuffer(ctx);
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilterA = ctx.createBiquadFilter();
    windFilterA.type = 'bandpass';
    windFilterA.frequency.setValueAtTime(240, t);
    windFilterA.Q.value = 3.2;
    this.windFilterA = windFilterA;

    const windFilterB = ctx.createBiquadFilter();
    windFilterB.type = 'bandpass';
    windFilterB.frequency.setValueAtTime(610, t);
    windFilterB.Q.value = 5.4;
    this.windFilterB = windFilterB;

    const windGainA = ctx.createGain();
    windGainA.gain.value = 0.16;
    const windGainB = ctx.createGain();
    windGainB.gain.value = 0.065;

    windSrc.connect(windFilterA);
    windSrc.connect(windFilterB);
    windFilterA.connect(windGainA);
    windFilterB.connect(windGainB);
    windGainA.connect(this.musicGain);
    windGainB.connect(this.musicGain);
    if (this.reverbSend) {
      windGainB.connect(this.reverbSend);
    }

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.07;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 140;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilterA.frequency);
    windLfo.start(t);
    windSrc.start(t);
    this.musicNodes.push(windSrc, windFilterA, windFilterB, windGainA, windGainB, windLfo, windLfoGain);

    // 3. Adaptive temple-bell / erhu / wooden clapper / taiko sequencer
    this.nextNoteAt = performance.now();
    this.stepTimer = window.setInterval(() => {
      this.tickMusicSequencer();
    }, 65);
  }

  public stopMusic(): void {
    this.musicRunning = false;
    if (this.stepTimer !== null) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    this.silenceSpatialVoices();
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
    this.windFilterA = null;
    this.windFilterB = null;
  }

  public setMusicTension(dangerIntensity: number, anyBerserk: boolean, timeRemaining: number): void {
    this.tensionLevel = Math.max(0, Math.min(1, dangerIntensity));
    this.berserkActive = anyBerserk;
    this.lowTimeActive = timeRemaining > 0 && timeRemaining <= 45;
    this.smoothedTension = this.smoothedTension * 0.8 + this.tensionLevel * 0.2;

    if (!this.ctx || !this.musicRunning) return;
    const t = this.ctx.currentTime;
    const effective = Math.max(this.smoothedTension, this.berserkActive ? 0.88 : this.lowTimeActive ? 0.48 : 0);

    if (this.droneFilter) {
      this.droneFilter.frequency.setTargetAtTime(110 + effective * 290, t, 0.22);
    }
    if (this.windFilterA) {
      this.windFilterA.frequency.setTargetAtTime(220 + effective * 380, t, 0.3);
    }
    if (this.windFilterB) {
      this.windFilterB.frequency.setTargetAtTime(580 + effective * 540, t, 0.3);
    }
    // Subtle oppressive muffled ear-tunneling when a ghost is extremely close
    if (this.oppressionFilter) {
      if (this.prefs.enableHeartbeat) {
        const targetHz = 18000 - Math.pow(effective, 1.8) * 14200;
        this.oppressionFilter.frequency.setTargetAtTime(Math.max(1800, targetHz), t, 0.28);
      } else {
        this.oppressionFilter.frequency.setTargetAtTime(18000, t, 0.16);
      }
    }
  }

  /** Ancient bronze temple bell with authentic inharmonic beating partials */
  private triggerTempleBell(baseFreq: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const partials: Array<{ ratio: number; amp: number; decay: number }> = [
      { ratio: 0.5, amp: 0.28, decay: 5.2 },
      { ratio: 1.0, amp: 0.48, decay: 4.6 },
      { ratio: 1.007, amp: 0.32, decay: 4.4 }, // beating shimmer
      { ratio: 2.0, amp: 0.2, decay: 3.1 },
      { ratio: 2.756, amp: 0.14, decay: 2.3 },
      { ratio: 4.07, amp: 0.08, decay: 1.6 },
    ];

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(volume, t);
    bus.connect(this.musicGain);
    if (this.reverbSend) bus.connect(this.reverbSend);

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.ratio, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * p.ratio * 0.992, t + p.decay);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + p.decay + 0.08);
    }
  }

  /** Bowed metallic / eerie erhu-inspired dissonant harmonic swell */
  private triggerErhuSwell(freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibG = this.ctx.createGain();
    const bp = this.ctx.createBiquadFilter();
    const pan = this.ctx.createStereoPanner();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    // Slow mournful upward glide into dissonant pitch
    osc.frequency.setValueAtTime(freq * 0.94, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + duration * 0.45);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.97, t + duration);

    osc2.frequency.setValueAtTime(freq * 1.498, t); // eerie detuned fifth

    vib.type = 'sine';
    vib.frequency.value = 5.2;
    vibG.gain.value = freq * 0.016;
    vib.connect(vibG);
    vibG.connect(osc.frequency);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq * 2.1, t);
    bp.Q.value = 4.6;

    pan.pan.value = Math.random() * 1.5 - 0.75;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + duration * 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(bp);
    osc2.connect(bp);
    bp.connect(g);
    g.connect(pan);
    pan.connect(this.musicGain);
    if (this.reverbSend) pan.connect(this.reverbSend);

    osc.start(t);
    osc2.start(t);
    vib.start(t);
    osc.stop(t + duration + 0.08);
    osc2.stop(t + duration + 0.08);
    vib.stop(t + duration + 0.08);
  }

  /** Dry ritual wooden clapper (梆子) echoing across the dark courtyard */
  private triggerWoodenClapper(volume: number, panVal: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const pan = this.ctx.createStereoPanner();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 740 + Math.random() * 160;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, t + 0.055);
    bp.type = 'bandpass';
    bp.frequency.value = base * 1.5;
    bp.Q.value = 5.5;
    pan.pan.value = panVal;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
    osc.connect(bp);
    bp.connect(g);
    g.connect(pan);
    pan.connect(this.musicGain);
    if (this.reverbSend) pan.connect(this.reverbSend);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  private tickMusicSequencer(): void {
    if (!this.musicRunning || this.muted || !this.ctx || !this.musicGain) return;
    if (this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs < this.nextNoteAt) return;

    const effTension = Math.max(
      this.smoothedTension,
      this.berserkActive ? 0.92 : this.lowTimeActive ? 0.52 : 0.04,
    );
    const stepMs = 560 - effTension * 355;
    this.nextNoteAt = nowMs + stepMs;

    const t = this.ctx.currentTime;
    const step = this.stepIndex++;

    // Periodic deep ancient temple bell toll (more urgent during berserk/high tension)
    const bellGap = this.berserkActive ? 5400 : 10800 - effTension * 4200;
    if (nowMs - this.lastBellAt > bellGap) {
      this.lastBellAt = nowMs;
      const bellNotes = [110, 103.83, 123.47, 98.0];
      this.triggerTempleBell(bellNotes[step % bellNotes.length], 0.16 + effTension * 0.08);
    }

    // Haunting bowed erhu / metal harmonic swell
    const erhuGap = 7200 - effTension * 3600;
    if (nowMs - this.lastErhuAt > erhuGap && (effTension > 0.18 || Math.random() < 0.45)) {
      this.lastErhuAt = nowMs;
      const erhuScale = [293.66, 311.13, 392.0, 415.3, 466.16, 277.18];
      const f = erhuScale[Math.floor(Math.random() * erhuScale.length)];
      this.triggerErhuSwell(f, 2.2 + Math.random() * 1.4, 0.075 + effTension * 0.07);
    }

    // Distant ritual wooden clapper (梆子) — stereo echoing left/right
    if ((effTension < 0.45 && step % 9 === 0) || (effTension >= 0.45 && step % 5 === 0)) {
      this.triggerWoodenClapper(0.065 + effTension * 0.055, step % 2 === 0 ? -0.68 : 0.68);
    }

    // Ceremonial deep taiko thump (slow ominous dread -> urgent pursuit)
    if (step % 4 === 0 || (effTension > 0.48 && step % 2 === 0)) {
      const drum = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drum.type = 'sine';
      const startF = this.berserkActive ? 112 : 84 + effTension * 22;
      drum.frequency.setValueAtTime(startF, t);
      drum.frequency.exponentialRampToValueAtTime(28, t + 0.24);
      dg.gain.setValueAtTime(0.09 + effTension * 0.22, t);
      dg.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
      drum.connect(dg);
      dg.connect(this.musicGain);
      if (this.reverbSend) dg.connect(this.reverbSend);
      drum.start(t);
      drum.stop(t + 0.28);
    }

    // Subtle dark pentatonic/Phrygian bass pulse (D2, Eb2, F2, G#2, A2)
    if (effTension > 0.25 && (step % 2 === 0 || effTension > 0.65)) {
      const bassNotes = [73.42, 77.78, 73.42, 103.83, 87.31, 73.42, 69.3, 65.41];
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const bg = this.ctx.createGain();
      osc.type = effTension > 0.6 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(bassNotes[step % bassNotes.length], t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(140 + effTension * 420, t);
      bg.gain.setValueAtTime(0.05 + effTension * 0.11, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.36, stepMs / 1000));
      osc.connect(lp);
      lp.connect(bg);
      bg.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.38);
    }
  }

  /** Lantern extinguishing transition SFX (flame snuff + wind drop + distant muffled bell) */
  public playLanternExtinguish(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    // Soft flame puff & sizzle
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(180, t + 0.55);
    bp.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.28, t + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.62);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxBus);
    if (this.reverbSend) ng.connect(this.reverbSend);
    src.start(t);
    src.stop(t + 0.66);

    // Muffled dark wind drop + eerie low bronze resonance
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, t + 0.05);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.95);
    sg.gain.setValueAtTime(0.001, t + 0.05);
    sg.gain.linearRampToValueAtTime(0.22, t + 0.14);
    sg.gain.exponentialRampToValueAtTime(0.0008, t + 1.05);
    sub.connect(sg);
    sg.connect(this.sfxBus);
    if (this.reverbSend) sg.connect(this.reverbSend);
    sub.start(t + 0.05);
    sub.stop(t + 1.1);
  }

  /** Muffled iron service-bell knock when receiving a friend room invite */
  public playInviteChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Short dull bronze tap + low resonance (no bright arcade ping)
    [293.66, 415.3, 622.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.985, t + 0.52);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, t);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.085 : 0.032, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.55);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxBus!);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playFootstep(sprinting: boolean): void {
    if (!this.prefs.enableFootsteps) return;
    const now = performance.now();
    const interval = sprinting ? 290 : 440;
    if (now - this.lastFootstepAt < interval) return;
    this.lastFootstepAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pitch = (sprinting ? 112 : 84) * (0.9 + Math.random() * 0.2);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.08);
    gain.gain.setValueAtTime(sprinting ? 0.17 : 0.095, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    if (this.reverbSend) {
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      gain.connect(wet);
      wet.connect(this.reverbSend);
    }
    osc.start(t);
    osc.stop(t + 0.09);
  }

  /** Smooth dual-thump heartbeat transitioning fluidly from distant dread to frantic terror */
  public playHeartbeat(intensity: number): void {
    if (!this.prefs.enableHeartbeat) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    if (clamped <= 0.08) return;
    const now = performance.now();
    const interval = Math.max(275, 1080 - Math.pow(clamped, 0.82) * 805);
    if (now - this.lastHeartbeatAt < interval) return;
    this.lastHeartbeatAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const vol = Math.min(0.46, Math.pow(clamped, 1.15) * 0.44);

    const thump = (delay: number, freq: number, amp: number, dur: number) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + delay);
      osc.frequency.exponentialRampToValueAtTime(28, t + delay + dur);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(115 + clamped * 95, t + delay);
      g.gain.setValueAtTime(0.001, t + delay);
      g.gain.linearRampToValueAtTime(amp, t + delay + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0008, t + delay + dur + 0.04);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxBus!);
      osc.start(t + delay);
      osc.stop(t + delay + dur + 0.06);
    };

    const lubDur = 0.14 - clamped * 0.03;
    const dubDelay = 0.17 - clamped * 0.055;
    thump(0, 62 + clamped * 16, vol, lubDur);
    thump(dubDelay, 50 + clamped * 12, vol * 0.74, lubDur * 0.9);
  }

  public playGhostStinger(): void {
    if (!this.prefs.enableAlerts) return;
    const now = performance.now();
    if (now - this.lastStingerAt < 6500) return;
    this.lastStingerAt = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    [466.16, 493.88, 698.46].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * (i === 2 ? 0.86 : 1.32), t + 0.34);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, t);
      bp.Q.value = 1.6;
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.56);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus!);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  /** Helper: filtered noise burst for physical foley (ripping, slams, glass, hiss, chains) */
  private playNoiseBurst(
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    volume: number,
    wetAmt = 0.25,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, startTime);
    g.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.025, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0006, startTime + duration);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxBus);
    if (this.reverbSend && wetAmt > 0) {
      const wet = ctx.createGain();
      wet.gain.value = wetAmt;
      g.connect(wet);
      wet.connect(this.reverbSend);
    }
    src.start(startTime);
    src.stop(startTime + duration + 0.04);
  }

  /** Dry parchment rustle + muted iron clink on picking up talismans/items */
  public playPickup(): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.14, 'bandpass', 2400, 1100, 2.2, 0.13, 0.16);
    const clink = ctx.createOscillator();
    const g = ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(640, t + 0.03);
    clink.frequency.exponentialRampToValueAtTime(390, t + 0.11);
    g.gain.setValueAtTime(0.055, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
    clink.connect(g);
    g.connect(this.sfxBus);
    clink.start(t + 0.03);
    clink.stop(t + 0.14);
  }

  /** Heavy industrial/ritual physical props (blast shutter, oil fire, cracked bronze gong) */
  public playPropActivate(kind: InteractableKind): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    if (kind === 'barricade') {
      // Heavy steel factory shutter slam + rattling chains
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(98, t);
      sub.frequency.exponentialRampToValueAtTime(26, t + 0.34);
      sg.gain.setValueAtTime(0.36, t);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
      sub.connect(sg);
      sg.connect(this.sfxBus);
      if (this.reverbSend) sg.connect(this.reverbSend);
      sub.start(t);
      sub.stop(t + 0.4);
      this.playNoiseBurst(t, 0.28, 'lowpass', 1800, 320, 1.4, 0.3, 0.55);
      // Secondary metallic rattle
      this.playNoiseBurst(t + 0.09, 0.22, 'bandpass', 2600, 950, 4.0, 0.16, 0.4);
    } else if (kind === 'brazier') {
      // Pressurized oil ignition whoomph + fierce ember crackle
      this.playNoiseBurst(t, 0.65, 'bandpass', 280, 1300, 1.0, 0.28, 0.45);
      this.playNoiseBurst(t + 0.18, 0.85, 'highpass', 1600, 2900, 1.8, 0.1, 0.3);
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(88, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.42);
      sg.gain.setValueAtTime(0.24, t);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.46);
      sub.connect(sg);
      sg.connect(this.sfxBus);
      sub.start(t);
      sub.stop(t + 0.48);
    } else {
      // Massive cracked bronze industrial gong with beating inharmonic partials & mallet strike
      this.playNoiseBurst(t, 0.18, 'bandpass', 950, 340, 1.5, 0.32, 0.6);
      const gongPartials: Array<{ f: number; amp: number; dec: number }> = [
        { f: 73.4, amp: 0.34, dec: 3.4 },
        { f: 112.0, amp: 0.22, dec: 3.1 },
        { f: 116.5, amp: 0.18, dec: 2.9 }, // gritty beating shimmer
        { f: 174.2, amp: 0.14, dec: 2.4 },
        { f: 248.6, amp: 0.1, dec: 1.9 },
        { f: 349.8, amp: 0.06, dec: 1.3 },
      ];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, t);
      lp.frequency.exponentialRampToValueAtTime(380, t + 2.8);
      lp.connect(this.sfxBus);
      if (this.reverbSend) lp.connect(this.reverbSend);

      for (const p of gongPartials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.f < 120 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(p.f, t);
        osc.frequency.exponentialRampToValueAtTime(p.f * 0.968, t + p.dec);
        g.gain.setValueAtTime(0.0008, t);
        g.gain.linearRampToValueAtTime(p.amp, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0006, t + p.dec);
        osc.connect(g);
        g.connect(lp);
        osc.start(t);
        osc.stop(t + p.dec + 0.08);
      }
    }
  }

  /** Dull concrete clatter when discarding an item */
  public playDropItem(): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.09, 'bandpass', 620, 260, 2.0, 0.14, 0.22);
    const thud = ctx.createOscillator();
    const g = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
    thud.connect(g);
    g.connect(this.sfxBus);
    thud.start(t);
    thud.stop(t + 0.14);
  }

  /** Raw physical & ritual item-use foley (no arcade synth sweeps!) */
  public playItemUse(kind: ItemType): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;

    if (kind === 'speed') {
      // Paper talisman rip + rushing cold air
      this.playNoiseBurst(t, 0.18, 'highpass', 1800, 4200, 1.4, 0.24, 0.25);
      this.playNoiseBurst(t + 0.06, 0.48, 'bandpass', 380, 1450, 1.8, 0.2, 0.4);
    } else if (kind === 'stealth') {
      // Cold hush intake + damped muffled sub
      this.playNoiseBurst(t, 0.55, 'bandpass', 1400, 260, 2.5, 0.18, 0.45);
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.35);
      sg.gain.setValueAtTime(0.14, t);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.4);
      sub.connect(sg);
      sg.connect(this.sfxBus);
      sub.start(t);
      sub.stop(t + 0.42);
    } else if (kind === 'flash') {
      // Magnesium flash-powder bang + subtle high tinnitus ring
      this.playNoiseBurst(t, 0.26, 'lowpass', 5200, 420, 0.8, 0.4, 0.5);
      const ring = ctx.createOscillator();
      const rg = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(2860, t + 0.02);
      ring.frequency.exponentialRampToValueAtTime(2640, t + 0.78);
      rg.gain.setValueAtTime(0.0006, t + 0.02);
      rg.gain.linearRampToValueAtTime(0.065, t + 0.06);
      rg.gain.exponentialRampToValueAtTime(0.0005, t + 0.82);
      ring.connect(rg);
      rg.connect(this.sfxBus);
      ring.start(t + 0.02);
      ring.stop(t + 0.85);
    } else if (kind === 'decoy') {
      // Tarnished copper handbell ring (beating metallic partials)
      [518, 526, 1084, 1590].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.992, t + 0.9);
        g.gain.setValueAtTime(idx < 2 ? 0.1 : 0.045, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.95);
        osc.connect(g);
        g.connect(this.sfxBus!);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 1.0);
      });
    } else if (kind === 'curse_bell') {
      // Cracked funeral bell + eerie scraping static
      this.playNoiseBurst(t, 0.42, 'bandpass', 2200, 680, 4.0, 0.18, 0.5);
      [184.99, 201.4, 311.13].forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.85);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.9);
        osc.connect(g);
        g.connect(this.sfxBus!);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.94);
      });
    } else if (kind === 'swap_talisman') {
      // Vacuum air suction implosion + chest thump
      this.playNoiseBurst(t, 0.34, 'bandpass', 220, 2600, 2.2, 0.25, 0.45);
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(140, t + 0.12);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.42);
      sg.gain.setValueAtTime(0.28, t + 0.12);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.46);
      sub.connect(sg);
      sg.connect(this.sfxBus);
      sub.start(t + 0.12);
      sub.stop(t + 0.48);
    } else if (kind === 'snare_trap') {
      // Rusted iron bear-trap snap & clank
      this.playNoiseBurst(t, 0.08, 'highpass', 1800, 3800, 2.5, 0.28, 0.35);
      const snap = ctx.createOscillator();
      const sg = ctx.createGain();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(240, t);
      snap.frequency.exponentialRampToValueAtTime(62, t + 0.13);
      sg.gain.setValueAtTime(0.24, t);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
      snap.connect(sg);
      sg.connect(this.sfxBus);
      snap.start(t);
      snap.stop(t + 0.18);
    } else {
      // mist_bomb: glass flask shatter + pressurized toxic hiss
      this.playNoiseBurst(t, 0.12, 'highpass', 3200, 5800, 2.0, 0.24, 0.4);
      this.playNoiseBurst(t + 0.05, 0.72, 'bandpass', 1900, 620, 1.4, 0.22, 0.55);
    }
  }

  /** Visceral iron scrape + dull chest impact when sabotaged by a teammate */
  public playSabotageHit(): void {
    if (!this.prefs.enableAlerts) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.28, 'bandpass', 1750, 460, 3.8, 0.28, 0.45);
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(108, t);
    sub.frequency.exponentialRampToValueAtTime(30, t + 0.32);
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
    sub.connect(sg);
    sg.connect(this.sfxBus);
    sub.start(t);
    sub.stop(t + 0.38);
  }

  /** Abandoned factory air-raid klaxon / tearing metal groan when Ghost C enters berserk */
  public playBerserkAlert(): void {
    if (!this.prefs.enableAlerts) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.linearRampToValueAtTime(680, t + 0.35);
    lp.frequency.exponentialRampToValueAtTime(220, t + 1.2);
    lp.Q.value = 1.9;
    lp.connect(this.sfxBus);
    if (this.reverbSend) lp.connect(this.reverbSend);

    [92.5, 97.9].forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 1.48, t + 0.38);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 1.25);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 1.28);
      osc.connect(g);
      g.connect(lp);
      osc.start(t);
      osc.stop(t + 1.32);
    });
    this.playNoiseBurst(t, 0.95, 'lowpass', 920, 240, 1.2, 0.22, 0.55);
  }

  /** Brutal visceral impact when caught/damaged by a ghost (no cheesy sawtooth descend!) */
  public playCaught(): void {
    if (!this.prefs.enableAlerts) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Heavy sub body slam
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.48);
    sg.gain.setValueAtTime(0.45, t);
    sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.52);
    sub.connect(sg);
    sg.connect(this.sfxBus);
    sub.start(t);
    sub.stop(t + 0.55);
    // Raw crunching scrape & shockwave roar
    this.playNoiseBurst(t, 0.36, 'lowpass', 2400, 190, 1.1, 0.38, 0.6);
    this.playNoiseBurst(t + 0.04, 0.55, 'bandpass', 1400, 320, 3.2, 0.22, 0.55);
    // Muffled dizzy ear-ringing aftermath
    const ring = ctx.createOscillator();
    const rg = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(1920, t + 0.06);
    ring.frequency.exponentialRampToValueAtTime(1580, t + 0.9);
    rg.gain.setValueAtTime(0.0005, t + 0.06);
    rg.gain.linearRampToValueAtTime(0.055, t + 0.14);
    rg.gain.exponentialRampToValueAtTime(0.0004, t + 0.95);
    ring.connect(rg);
    rg.connect(this.sfxBus);
    ring.start(t + 0.06);
    ring.stop(t + 0.98);
  }

  /** Match end atmospheric sting: distant relief foghorn vs heavy vault seal slam */
  public playMatchEnd(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    if (victory) {
      // Solemn distant dawn temple bell & warm air relief
      [146.83, 220.0, 293.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t + i * 0.14);
        g.gain.setValueAtTime(0.0008, t + i * 0.14);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.18 : 0.1, t + i * 0.14 + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0005, t + i * 0.14 + 2.4);
        osc.connect(g);
        g.connect(this.sfxBus!);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t + i * 0.14);
        osc.stop(t + i * 0.14 + 2.5);
      });
    } else {
      // Heavy iron vault slam + dying sub horn
      this.playNoiseBurst(t, 0.52, 'lowpass', 1100, 140, 1.3, 0.36, 0.65);
      [82.41, 77.78].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(340, t);
        lp.frequency.exponentialRampToValueAtTime(85, t + 1.8);
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 1.85);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 1.9);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.sfxBus!);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 1.95);
      });
    }
  }

  /** Mechanical vintage camera shutter click + flash capacitor whine */
  public playCameraShutter(success: boolean): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    // Crisp double mechanical shutter snap
    this.playNoiseBurst(t, 0.045, 'highpass', 2400, 5200, 2.4, 0.28, 0.18);
    this.playNoiseBurst(t + 0.055, 0.055, 'bandpass', 1900, 900, 2.0, 0.22, 0.2);
    if (success) {
      // High capacitor flash discharge + eerie remnant capture chord
      const cap = ctx.createOscillator();
      const cg = ctx.createGain();
      cap.type = 'sine';
      cap.frequency.setValueAtTime(1680, t + 0.04);
      cap.frequency.exponentialRampToValueAtTime(3420, t + 0.42);
      cg.gain.setValueAtTime(0.0005, t + 0.04);
      cg.gain.linearRampToValueAtTime(0.055, t + 0.1);
      cg.gain.exponentialRampToValueAtTime(0.0005, t + 0.46);
      cap.connect(cg);
      cg.connect(this.sfxBus);
      cap.start(t + 0.04);
      cap.stop(t + 0.48);

      [329.63, 493.88, 659.25].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + 0.06 + idx * 0.045);
        g.gain.setValueAtTime(0.0005, t + 0.06 + idx * 0.045);
        g.gain.linearRampToValueAtTime(0.08, t + 0.1 + idx * 0.045);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.65 + idx * 0.05);
        osc.connect(g);
        g.connect(this.sfxBus!);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(t + 0.06 + idx * 0.045);
        osc.stop(t + 0.72 + idx * 0.05);
      });
    }
  }

  /** Spatial rift seal resonance: dark malice tearing shut into a clear chime */
  public playBreachSealed(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.48, 'bandpass', 1200, 260, 2.2, 0.24, 0.55);
    [196.0, 293.66, 392.0, 587.33].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.06);
      g.gain.setValueAtTime(0.0006, t + idx * 0.06);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.085, t + idx * 0.06 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.45);
      osc.connect(g);
      g.connect(this.sfxBus!);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t + idx * 0.06);
      osc.stop(t + 1.5);
    });
  }

  /** Act 4 climax: reality crack shattering open at Central Plaza */
  public playEscapeRiftOpened(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.9, 'bandpass', 320, 2400, 1.4, 0.3, 0.65);
    [146.83, 220.0, 293.66, 440.0, 587.33].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 0.96, t + idx * 0.08);
      osc.frequency.exponentialRampToValueAtTime(f, t + idx * 0.08 + 0.4);
      g.gain.setValueAtTime(0.0006, t + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.11, t + idx * 0.08 + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 2.6);
      osc.connect(g);
      g.connect(this.sfxBus!);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t + idx * 0.08);
      osc.stop(t + 2.7);
    });
  }

  /** Subtle tactile lantern click when clicking on the antique desk menu */
  public playLanternClick(): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.045, 'bandpass', 1100, 420, 2.2, 0.12, 0.18);
  }

  /** Crisp parchment/folder rustle when selecting desk documents */
  public playPaperRustle(): void {
    if (!this.prefs.enableFootsteps) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(t, 0.12, 'bandpass', 2200, 950, 1.1, 0.09, 0.22);
  }

  /** Short test chime for the audio mixer preview button */
  public playTestSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, t);
    osc.frequency.exponentialRampToValueAtTime(659.25, t + 0.12);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.26);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public dispose(): void {
    this.stopMusic();
    this.disposeSpatialVoices();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
