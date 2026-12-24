import { useSyncExternalStore } from 'react';

const STORAGE_SOUND_MUTED = 'yilbasi2027_sound_muted';

function readInitialMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_SOUND_MUTED) === '1';
  } catch {
    return false;
  }
}

interface ToneOptions {
  type?: OscillatorType;
  freq: number;
  endFreq?: number;
  startTime?: number;
  duration: number;
  attack?: number;
  peakGain: number;
  filterFreq?: number;
  shimmer?: number;
}

interface NoiseOptions {
  startTime?: number;
  duration: number;
  filterType?: BiquadFilterType;
  freqStart: number;
  freqEnd?: number;
  q?: number;
  peakGain: number;
  shimmer?: number;
}

const PENTATONIC_SCALE = [
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0, // A6
  2093.0, // C7
];

/**
 * Web Audio API ile efekt ve örnek ses çalma.
 * Toz Pembe Dreamhouse ses efekti motoru.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private shimmerSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = readInitialMuted();
  private listeners = new Set<() => void>();
  private unlockBound = false;

  constructor() {
    this.bindAutoplayUnlock();
  }

  private bindAutoplayUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const unlock = () => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.buildMasterBus(ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private buildMasterBus(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.14, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.92, ctx.currentTime);
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    // Tatlı rüya gibi kısa yankı / kristal parıltı hattı
    const shimmerIn = ctx.createGain();
    shimmerIn.gain.setValueAtTime(1, ctx.currentTime);

    const delay = ctx.createDelay(0.5);
    delay.delayTime.setValueAtTime(0.075, ctx.currentTime);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(3400, ctx.currentTime);

    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.24, ctx.currentTime);

    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.28, ctx.currentTime);

    shimmerIn.connect(delay);
    delay.connect(lpf);
    lpf.connect(feedback);
    feedback.connect(delay);
    lpf.connect(wet);
    wet.connect(master);

    this.shimmerSend = shimmerIn;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    return this.ensureContext();
  }

  private playTone(ctx: AudioContext, opts: ToneOptions): void {
    const master = this.masterGain;
    if (!master) return;

    const start = opts.startTime ?? ctx.currentTime;
    const attack = Math.min(opts.attack ?? 0.008, opts.duration * 0.4);
    const end = start + opts.duration;

    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), start);
    if (opts.endFreq !== undefined && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), end);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.peakGain, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    let tail: AudioNode = osc;
    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, start);
      osc.connect(filter);
      tail = filter;
    }

    tail.connect(gain);
    gain.connect(master);

    if (opts.shimmer && opts.shimmer > 0 && this.shimmerSend) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(opts.shimmer, start);
      gain.connect(sendGain);
      sendGain.connect(this.shimmerSend);
    }

    osc.start(start);
    osc.stop(end + 0.02);
  }

  private playNoise(ctx: AudioContext, opts: NoiseOptions): void {
    const master = this.masterGain;
    if (!master) return;

    const start = opts.startTime ?? ctx.currentTime;
    const end = start + opts.duration;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(opts.q ?? 1.4, start);
    filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), start);
    if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), end);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.peakGain, start + Math.min(0.015, opts.duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    if (opts.shimmer && opts.shimmer > 0 && this.shimmerSend) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(opts.shimmer, start);
      gain.connect(sendGain);
      sendGain.connect(this.shimmerSend);
    }

    src.start(start);
    src.stop(end + 0.02);
  }

  private cards?: Promise<AudioBuffer>;
  private cardSource?: AudioBufferSourceNode;
  public async playCard(cue: 'shuffle' | 'draw' | 'play') {
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;
    try {
      this.cards ??= fetch(import.meta.env.BASE_URL + 'sounds/onu.wav')
        .then((r) => r.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes));
      const buffer = await this.cards;
      if (this.muted || ctx.state !== 'running') return;
      const [offset, duration] = ({ shuffle: [0, 0.7], draw: [0.8, 0.45], play: [1.4, 0.3] } as const)[
        cue
      ];
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.masterGain);
      this.cardSource?.stop();
      this.cardSource = source;
      source.start(0, offset, duration);
    } catch {
      this.cards = undefined;
    }
  }

  public isMuted = (): boolean => this.muted;

  public setMuted = (next: boolean): void => {
    this.muted = next;
    if (next) this.cardSource?.stop();
    try {
      localStorage.setItem(STORAGE_SOUND_MUTED, next ? '1' : '0');
    } catch {
      // Storage erişimi yoksa sessizce geç
    }
    this.listeners.forEach((fn) => fn());
  };

  public toggleMute = (): boolean => {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) {
      this.playChime();
    }
    return next;
  };

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Şeker baloncuk "pop" sesi (butonlar ve seçimler) */
  public playPop(pitchSemitones = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const mult = Math.pow(2, pitchSemitones / 12);
    this.playTone(ctx, {
      type: 'sine',
      freq: 330 * mult,
      endFreq: 560 * mult,
      startTime: now,
      duration: 0.068,
      attack: 0.005,
      peakGain: 0.14,
      shimmer: 0.12,
    });
    this.playTone(ctx, {
      type: 'triangle',
      freq: 660 * mult,
      endFreq: 880 * mult,
      startTime: now + 0.008,
      duration: 0.045,
      attack: 0.004,
      peakGain: 0.04,
      filterFreq: 2200,
    });
  }

  /** Yumuşak makaron dokunuş sesi (sekmeler, ayarlar, filtreler) */
  public playTap(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      freq: 640,
      endFreq: 420,
      startTime: now,
      duration: 0.042,
      attack: 0.004,
      peakGain: 0.09,
      filterFreq: 1900,
    });
  }

  /** Emoji Şifresi klavyesi için tatlı ksilofon / oyuncak piyano notası */
  public playEmojiPick(slotIndex = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freq = PENTATONIC_SCALE[slotIndex % PENTATONIC_SCALE.length] ?? 1046.5;

    this.playTone(ctx, {
      type: 'sine',
      freq,
      startTime: now,
      duration: 0.16,
      attack: 0.005,
      peakGain: 0.11,
      shimmer: 0.35,
    });
    this.playTone(ctx, {
      type: 'triangle',
      freq: freq * 2,
      startTime: now,
      duration: 0.08,
      attack: 0.004,
      peakGain: 0.028,
      filterFreq: 4000,
    });
  }

  /** Emoji veya seçim çıkarma için tatlı geri "bloop" */
  public playRemove(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      freq: 490,
      endFreq: 250,
      startTime: now,
      duration: 0.075,
      attack: 0.005,
      peakGain: 0.11,
    });
  }

  /** Onay ve sahne aksiyonları için kristal Toz Pembe çan akoru */
  public playChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [698.46, 880.0, 1046.5, 1396.91]; // F5 - A5 - C6 - F6

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.048;
      this.playTone(ctx, {
        type: 'sine',
        freq,
        startTime: start,
        duration: 0.32,
        attack: 0.008,
        peakGain: 0.09,
        shimmer: 0.45,
      });
      this.playTone(ctx, {
        type: 'triangle',
        freq: freq * 2,
        startTime: start,
        duration: 0.14,
        attack: 0.006,
        peakGain: 0.02,
        filterFreq: 4200,
      });
    });
  }

  /** Doğru cevap ve puan kazanımı için neşeli peri tozu parıltısı */
  public playSuccess(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6 (Cmaj9)

    melody.forEach((freq, idx) => {
      const start = now + idx * 0.046;
      this.playTone(ctx, {
        type: 'sine',
        freq,
        startTime: start,
        duration: 0.36,
        attack: 0.006,
        peakGain: 0.095,
        shimmer: 0.55,
      });
      this.playTone(ctx, {
        type: 'triangle',
        freq: freq * 2,
        startTime: start,
        duration: 0.16,
        attack: 0.005,
        peakGain: 0.024,
        filterFreq: 4800,
      });
    });

    // Yumuşak peri tozu ışıltısı
    this.playNoise(ctx, {
      startTime: now + 0.06,
      duration: 0.24,
      filterType: 'highpass',
      freqStart: 3200,
      freqEnd: 6500,
      q: 1.0,
      peakGain: 0.025,
      shimmer: 0.45,
    });
  }

  /** Yanlış tahmin veya form uyarısı için nazik, tatlı "hı-ıh" tonu */
  public playWrong(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Yumuşak marimba inişi (E4 -> C#4)
    this.playTone(ctx, {
      type: 'triangle',
      freq: 329.63,
      endFreq: 311.13,
      startTime: now,
      duration: 0.11,
      attack: 0.006,
      peakGain: 0.11,
      filterFreq: 1300,
    });
    this.playTone(ctx, {
      type: 'triangle',
      freq: 277.18,
      endFreq: 246.94,
      startTime: now + 0.1,
      duration: 0.17,
      attack: 0.008,
      peakGain: 0.1,
      filterFreq: 1100,
    });
  }

  /** Geri sayım tik sesi: normalde ahşap marimba, son 5 saniyede sıcak kalp atışı + kristal tik */
  public playTick(urgent = false): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (urgent) {
      // Sıcak kalp atışı darbesi
      this.playTone(ctx, {
        type: 'sine',
        freq: 122,
        endFreq: 56,
        startTime: now,
        duration: 0.11,
        attack: 0.005,
        peakGain: 0.19,
      });
      // Tatlı kristal tik
      this.playTone(ctx, {
        type: 'sine',
        freq: 1046.5,
        startTime: now,
        duration: 0.055,
        attack: 0.004,
        peakGain: 0.065,
        shimmer: 0.25,
      });
    } else {
      this.playTone(ctx, {
        type: 'sine',
        freq: 820,
        endFreq: 680,
        startTime: now,
        duration: 0.032,
        attack: 0.003,
        peakGain: 0.05,
      });
    }
  }

  /** Gece Yarısı Paniği'nde bomba sana geldiğinde dikkat çekici çift zil */
  public playMyTurn(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      freq: 783.99, // G5
      startTime: now,
      duration: 0.12,
      attack: 0.005,
      peakGain: 0.12,
      shimmer: 0.3,
    });
    this.playTone(ctx, {
      type: 'sine',
      freq: 1174.66, // D6
      startTime: now + 0.075,
      duration: 0.22,
      attack: 0.005,
      peakGain: 0.13,
      shimmer: 0.4,
    });
  }

  /** Bomba başka oyuncuya devredildiğinde hafif tatlı vınlama */
  public playBombPass(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      freq: 380,
      endFreq: 760,
      startTime: now,
      duration: 0.1,
      attack: 0.006,
      peakGain: 0.085,
      shimmer: 0.25,
    });
    this.playNoise(ctx, {
      startTime: now,
      duration: 0.1,
      filterType: 'bandpass',
      freqStart: 900,
      freqEnd: 2600,
      q: 1.8,
      peakGain: 0.03,
    });
  }

  /** Faz veya sahne geçişi için rüya gibi perde esintisi */
  public playWhoosh(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playNoise(ctx, {
      startTime: now,
      duration: 0.18,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 1900,
      q: 1.5,
      peakGain: 0.04,
      shimmer: 0.3,
    });
    this.playTone(ctx, {
      type: 'sine',
      freq: 587.33, // D5
      startTime: now + 0.03,
      duration: 0.18,
      attack: 0.01,
      peakGain: 0.055,
      shimmer: 0.4,
    });
    this.playTone(ctx, {
      type: 'sine',
      freq: 880, // A5
      startTime: now + 0.08,
      duration: 0.2,
      attack: 0.01,
      peakGain: 0.05,
      shimmer: 0.45,
    });
  }

  /** Odaya kabul veya sahneye giriş için VIP hoş geldin arpeji */
  public playAdmitted(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 783.99, 1046.5, 1318.51]; // C5 G5 C6 E6
    notes.forEach((freq, idx) => {
      this.playTone(ctx, {
        type: 'sine',
        freq,
        startTime: now + idx * 0.06,
        duration: 0.34,
        attack: 0.008,
        peakGain: 0.09,
        shimmer: 0.5,
      });
    });
  }

  /** Yeni bildirim / onay kuyruğu öğesi için tatlı şeker zil */
  public playNotification(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, {
      type: 'sine',
      freq: 880, // A5
      startTime: now,
      duration: 0.15,
      attack: 0.006,
      peakGain: 0.08,
      shimmer: 0.35,
    });
    this.playTone(ctx, {
      type: 'sine',
      freq: 1318.51, // E6
      startTime: now + 0.065,
      duration: 0.22,
      attack: 0.006,
      peakGain: 0.085,
      shimmer: 0.4,
    });
  }

  /** Bomba patlaması / Panik butonu: eğlenceli çizgi-film "bonk-boom" (kulak tırmalamaz) */
  public playPanic(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Yumuşak bas patlama
    this.playTone(ctx, {
      type: 'sine',
      freq: 165,
      endFreq: 48,
      startTime: now,
      duration: 0.28,
      attack: 0.005,
      peakGain: 0.24,
    });
    // Eğlenceli düşen ıslık / boing
    this.playTone(ctx, {
      type: 'triangle',
      freq: 520,
      endFreq: 130,
      startTime: now + 0.015,
      duration: 0.26,
      attack: 0.006,
      peakGain: 0.11,
      filterFreq: 1600,
    });
    // Konfeti patlaması havası
    this.playNoise(ctx, {
      startTime: now,
      duration: 0.16,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 380,
      q: 0.9,
      peakGain: 0.075,
      shimmer: 0.2,
    });
  }

  /** 00:00 ve Podyum için 2027 Dreamhouse kutlama fanfarı + konfeti parıltısı */
  public playCelebration(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Sıcak podyum akoru (Cmaj7)
    const pad = [261.63, 329.63, 392.0, 493.88];
    pad.forEach((freq) => {
      this.playTone(ctx, {
        type: 'triangle',
        freq,
        startTime: now,
        duration: 0.85,
        attack: 0.04,
        peakGain: 0.045,
        filterFreq: 1400,
        shimmer: 0.45,
      });
    });

    // Yükselen çan / müzik kutusu arpeji
    const sparkle = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 2093.0];
    sparkle.forEach((freq, idx) => {
      const start = now + idx * 0.062;
      this.playTone(ctx, {
        type: 'sine',
        freq,
        startTime: start,
        duration: 0.55,
        attack: 0.007,
        peakGain: 0.095,
        shimmer: 0.65,
      });
      this.playTone(ctx, {
        type: 'triangle',
        freq: freq * 2,
        startTime: start,
        duration: 0.22,
        attack: 0.006,
        peakGain: 0.022,
        filterFreq: 5200,
      });
    });

    // Hafif şampanya / konfeti çıtırtısı
    [0.02, 0.22, 0.42].forEach((offset) => {
      this.playNoise(ctx, {
        startTime: now + offset,
        duration: 0.14,
        filterType: 'highpass',
        freqStart: 2600,
        freqEnd: 5800,
        q: 1.1,
        peakGain: 0.032,
        shimmer: 0.5,
      });
    });
  }
}

export const soundEngine = new SoundEngine();

export function useSoundMute(): [boolean, () => boolean] {
  const muted = useSyncExternalStore(
    soundEngine.subscribe,
    soundEngine.isMuted,
    () => false
  );
  return [muted, soundEngine.toggleMute];
}
