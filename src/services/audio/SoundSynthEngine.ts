/**
 * Ultra Steem Editor - SoundSynthEngine
 * High-performance procedural synthesizer using Web Audio API.
 * Supports specialized acoustic models (FM Crystal Bells, Organic Water Drops, Geiger Counter)
 * from reference physical synthesis alongside customizable mechanical switch presets.
 * Supports pre-rendering and caching of common key sounds into AudioBuffers via OfflineAudioContext
 * for perfect mobile and native-app port performance.
 */

import { audioContextManager } from './AudioContextManager';
import { voicePool } from './VoicePool';
import {
  SoundPreset,
  KeySoundModifier,
  KeySoundTriggerOptions,
} from './types';
import { loadAudioSettings } from './presets';
import { useEditorStore } from '../../store';
import {
  resolveSynthesisMode,
  resolveKeyParams,
  resolveEffectiveKey,
} from './keyParamResolver';
import { synthesizePresetSound } from './nodes/presetSynthDispatcher';

const CREATIVE_PRESET_IDS = [
  'crystal-bell',
  'cathedral-bell',
  'shchedryk',
  'water-drops',
  'bamboo-zen',
  'space-nebula',
  'forest-rain',
  'lofi-chill',
  'coffee-shop',
];

const KEYS_TO_PRE_RENDER = [
  ' ', 'Enter', 'Backspace', 'Delete', 'Tab',
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  'а', 'б', 'в', 'г', 'ґ', 'д', 'е', 'є', 'ж', 'з', 'и', 'і', 'ї', 'й', 'к', 'л', 'м', 'н', 'о', 'п', 'р', 'с', 'т', 'у', 'ф', 'х', 'ц', 'ч', 'ш', 'щ', 'ь', 'ю', 'я',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  ',', '.', '!', '?', "'", '’', '-', ':', ';', '(', ')', '"',
];

export class SoundSynthEngine {
  private static instance: SoundSynthEngine | null = null;

  private preRenderedCache: Map<string, Map<string, AudioBuffer>> = new Map();
  private isPreRendering: boolean = false;

  private keystrokeTimestamps: number[] = [];
  private wpmDecayInterval: ReturnType<typeof setInterval> | null = null;

  private constructor() {
    if (typeof window !== 'undefined') {
      this.startWpmDecayer();
    }
  }

  private startWpmDecayer(): void {
    if (this.wpmDecayInterval) return;
    this.wpmDecayInterval = setInterval(() => {
      this.updateWpm();
    }, 300);
  }

  public recordKeystroke(): void {
    const now = performance.now();
    this.keystrokeTimestamps.push(now);
    this.updateWpm();
  }

  public getTypingSpeedFactor(): number {
    try {
      const settings = loadAudioSettings();
      if (settings.speedScalingEnabled === false) {
        return 1.0;
      }
    } catch {
      // ignore fallback
    }
    const wpm = this.getCurrentWpm();
    if (wpm <= 40) return 1.0;
    if (wpm >= 160) return 0.28;
    const ratio = (wpm - 40) / (160 - 40);
    return 1.0 - ratio * (1.0 - 0.28);
  }

  private updateWpm(): void {
    const now = performance.now();
    const windowMs = 4000;
    this.keystrokeTimestamps = this.keystrokeTimestamps.filter((t) => t > now - windowMs);

    const calculatedWpm = Math.round((this.keystrokeTimestamps.length / 5) * (60000 / windowMs));

    try {
      const state = useEditorStore.getState();
      if (state && state.setWpm && state.wpm !== calculatedWpm) {
        state.setWpm(calculatedWpm);
      }
    } catch {
      // safe fallback
    }
  }

  public getCurrentWpm(): number {
    const now = performance.now();
    const windowMs = 4000;
    const active = this.keystrokeTimestamps.filter((t) => t > now - windowMs);
    return Math.round((active.length / 5) * (60000 / windowMs));
  }

  public static getInstance(): SoundSynthEngine {
    if (!SoundSynthEngine.instance) {
      SoundSynthEngine.instance = new SoundSynthEngine();
    }
    return SoundSynthEngine.instance;
  }

  public clearCache(): void {
    this.preRenderedCache.clear();
  }

  public async preRenderPresetSounds(preset: SoundPreset): Promise<void> {
    if (this.isPreRendering) return;
    this.isPreRendering = true;

    const ctx = await audioContextManager.getContext();
    if (!ctx) {
      this.isPreRendering = false;
      return;
    }

    const presetId = preset.id;
    if (this.preRenderedCache.has(presetId)) {
      this.isPreRendering = false;
      return;
    }

    const keyCache = new Map<string, AudioBuffer>();
    this.preRenderedCache.set(presetId, keyCache);

    const batchSize = 10;
    for (let i = 0; i < KEYS_TO_PRE_RENDER.length; i += batchSize) {
      const batch = KEYS_TO_PRE_RENDER.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (key) => {
          try {
            const buffer = await this.renderSingleKeySound(preset, key, ctx);
            if (buffer) {
              keyCache.set(key, buffer);
            }
          } catch (err) {
            console.warn(`[SoundSynthEngine] Error pre-rendering key '${key}':`, err);
          }
        })
      );
      await new Promise((resolve) => setTimeout(resolve, 4));
    }

    this.isPreRendering = false;
    console.log(`[SoundSynthEngine] Successfully pre-rendered ${keyCache.size} sounds for preset: ${preset.name}`);
  }

  private async renderSingleKeySound(
    preset: SoundPreset,
    key: string,
    liveCtx: AudioContext
  ): Promise<AudioBuffer | null> {
    try {
      const mode = resolveSynthesisMode(preset);

      let durationSec = 0.25;
      if (mode === 'bell' || mode === 'cathedral-bell' || mode === 'shchedryk') {
        durationSec = 2.0;
      } else if (mode === 'bubbles') {
        durationSec = 0.12;
      } else if (mode === 'geiger') {
        durationSec = 0.03;
      } else {
        const { modifier } = resolveKeyParams(preset, key);
        const decayMult = modifier?.decayMultiplier ?? 1.0;
        const attack = preset.envelope.attack ?? 0.002;
        const decay = preset.envelope.decay ?? 0.04;
        const release = preset.envelope.release ?? 0.015;
        durationSec = attack + decay * decayMult + release + 0.08;
        if (modifier?.extraBell) {
          durationSec = Math.max(durationSec, 0.35);
        }
      }

      const sampleRate = liveCtx.sampleRate;
      const renderCtx = new OfflineAudioContext(1, Math.floor(sampleRate * durationSec), sampleRate);

      const filterNode = renderCtx.createBiquadFilter();
      const gainNode = renderCtx.createGain();

      filterNode.connect(gainNode);
      gainNode.connect(renderCtx.destination);

      const { pitchOffsetHz, modifier } = resolveKeyParams(preset, key);

      synthesizePresetSound(
        renderCtx,
        gainNode,
        filterNode,
        preset,
        mode,
        key,
        { key, code: key === ' ' ? 'Space' : '' },
        pitchOffsetHz,
        modifier,
        0.002,
        this.getTypingSpeedFactor(),
        () => {}
      );

      return await renderCtx.startRendering();
    } catch (err) {
      console.warn(`[SoundSynthEngine] Failed offline render for key '${key}':`, err);
      return null;
    }
  }

  public async playKeySound(
    preset: SoundPreset,
    options: KeySoundTriggerOptions = {},
    pitchOffsetHz: number = 0,
    modifier?: KeySoundModifier
  ): Promise<void> {
    const ctx = await audioContextManager.ensureRunning();
    const masterGain = audioContextManager.getMasterGain();
    if (!ctx || !masterGain) return;

    this.preRenderPresetSounds(preset).catch(() => {});

    const rawKey = resolveEffectiveKey(options);
    const normalizedKey = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;

    const presetCache = this.preRenderedCache.get(preset.id);
    const cachedBuffer = presetCache ? presetCache.get(normalizedKey) : null;

    if (cachedBuffer) {
      this.playPreRenderedBuffer(ctx, masterGain, cachedBuffer, preset, options, modifier);
      return;
    }

    const mode = resolveSynthesisMode(preset);

    try {
      let totalDuration = 0.25;
      if (mode === 'bell' || mode === 'cathedral-bell' || mode === 'shchedryk') {
        totalDuration = 2.1;
      } else if (mode === 'bubbles') {
        totalDuration = 0.12;
      } else if (mode === 'geiger') {
        totalDuration = 0.03;
      } else {
        const decayMult = modifier?.decayMultiplier ?? 1.0;
        totalDuration =
          (preset.envelope.attack ?? 0.002) +
          (preset.envelope.decay ?? 0.04) * decayMult +
          (preset.envelope.release ?? 0.015) +
          0.1;
      }

      const voice = voicePool.acquireVoice(ctx, masterGain, totalDuration + 0.05);

      const isCreative = CREATIVE_PRESET_IDS.includes(preset.id);
      const pitchJitterRange = isCreative ? 0.022 : 0.012;
      const volumeJitterRange = isCreative ? 0.09 : 0.05;

      const randomPitchFactor = 1.0 + (Math.random() * 2 - 1) * pitchJitterRange;
      const randomVolumeFactor = 1.0 + (Math.random() * 2 - 1) * volumeJitterRange;

      const livePitchOffsetHz = pitchOffsetHz + (randomPitchFactor - 1.0) * (preset.oscillator?.baseFreq ?? 220);

      const liveModifier: KeySoundModifier = {
        ...modifier,
        gainMultiplier: (modifier?.gainMultiplier ?? 1.0) * randomVolumeFactor,
      };

      synthesizePresetSound(
        ctx,
        voice.gainNode,
        voice.filterNode,
        preset,
        mode,
        rawKey,
        options,
        livePitchOffsetHz,
        liveModifier,
        voice.startTime,
        this.getTypingSpeedFactor(),
        (node) => voice.registerNode(node)
      );
    } catch (err) {
      console.warn('[SoundSynthEngine] Error during real-time synthesis fallback:', err);
    }
  }

  private playPreRenderedBuffer(
    ctx: AudioContext,
    masterGain: GainNode,
    buffer: AudioBuffer,
    preset: SoundPreset,
    options: KeySoundTriggerOptions,
    modifier?: KeySoundModifier
  ): void {
    const speedFactor = this.getTypingSpeedFactor();
    const duration = buffer.duration;
    const playDuration = duration * speedFactor;

    const voice = voicePool.acquireVoice(ctx, masterGain, playDuration + 0.02);
    const startTime = voice.startTime;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const voiceGain = voice.gainNode;
    const voiceFilter = voice.filterNode;

    if (speedFactor < 0.95) {
      const cutoff = 60 + ((1.0 - speedFactor) * (220 - 60)) / (1.0 - 0.28);
      voiceFilter.type = 'highpass';
      voiceFilter.frequency.setValueAtTime(cutoff, startTime);
      voiceFilter.Q.setValueAtTime(0.7, startTime);
    } else {
      voiceFilter.type = 'allpass';
    }

    const isCreative = CREATIVE_PRESET_IDS.includes(preset.id);
    const pitchJitterRange = isCreative ? 0.022 : 0.012;
    const volumeJitterRange = isCreative ? 0.09 : 0.05;

    const randomPitchFactor = 1.0 + (Math.random() * 2 - 1) * pitchJitterRange;
    const randomVolumeFactor = 1.0 + (Math.random() * 2 - 1) * volumeJitterRange;

    source.playbackRate.setValueAtTime(randomPitchFactor, startTime);

    let volume = 1.0;
    if (modifier?.gainMultiplier) {
      volume *= modifier.gainMultiplier;
    }
    if (options.isRepeat) {
      volume *= 0.72;
    }

    volume *= randomVolumeFactor;

    if (speedFactor < 1.0) {
      const volAtten = 1.0 - (1.0 - speedFactor) * 0.35;
      volume *= volAtten;
    }

    const releaseTime = Math.min(0.015, playDuration * 0.15);
    const attackTime = Math.min(0.002, playDuration * 0.05);

    voiceGain.gain.setValueAtTime(0.0001, startTime);
    voiceGain.gain.linearRampToValueAtTime(volume, startTime + attackTime);
    voiceGain.gain.setValueAtTime(volume, startTime + playDuration - releaseTime);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + playDuration);

    source.connect(voiceFilter);
    voice.registerNode(source);

    source.start(startTime);
    source.stop(startTime + playDuration);
  }
}

export const soundSynthEngine = SoundSynthEngine.getInstance();
