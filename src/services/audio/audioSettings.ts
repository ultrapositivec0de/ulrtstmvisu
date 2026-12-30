import { AudioTypingSettings, SoundPreset } from './types';
import { getTranslation, TranslationKey } from '../../locales';
import { useEditorStore } from '../../store';

export const DEFAULT_PRESET_ID = 'cherry-blue';

export const DEFAULT_AUDIO_SETTINGS: AudioTypingSettings = {
  enabled: false,
  activePresetId: DEFAULT_PRESET_ID,
  volume: 0.5,
  favoritePresetIds: ['cherry-blue', 'crystal-bell', 'water-drops', 'deep-thock', 'lofi-chill', 'coffee-shop'],
  customPresets: [],
  playOnVirtualKeys: true,
  speedScalingEnabled: true,
};

export const SETTINGS_STORAGE_KEY = 'steem_editor_audio_synth_config_v1';

export const MINIMAL_FALLBACK_PRESET: SoundPreset = {
  id: DEFAULT_PRESET_ID,
  name: 'Cherry MX Blue',
  description: '',
  author: 'Ultra Steem Editor',
  version: '1.0.0',
  tags: ['mechanical'],
  isBuiltin: true,
  oscillator: {
    type: 'triangle',
    baseFreq: 260,
    pitchVariance: 40,
  },
  envelope: {
    attack: 0.002,
    decay: 0.04,
    sustain: 0,
    release: 0.02,
  },
};

export function loadAudioSettings(): AudioTypingSettings {
  if (typeof window === 'undefined') return DEFAULT_AUDIO_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AudioTypingSettings>;
    return {
      ...DEFAULT_AUDIO_SETTINGS,
      ...parsed,
      enabled: Boolean(parsed.enabled),
      volume: Number.isFinite(Number(parsed.volume))
        ? Math.min(1, Math.max(0.05, Number(parsed.volume)))
        : DEFAULT_AUDIO_SETTINGS.volume,
      playOnVirtualKeys:
        typeof parsed.playOnVirtualKeys === 'boolean'
          ? parsed.playOnVirtualKeys
          : DEFAULT_AUDIO_SETTINGS.playOnVirtualKeys,
      speedScalingEnabled:
        typeof parsed.speedScalingEnabled === 'boolean'
          ? parsed.speedScalingEnabled
          : DEFAULT_AUDIO_SETTINGS.speedScalingEnabled,
      favoritePresetIds: Array.isArray(parsed.favoritePresetIds)
        ? parsed.favoritePresetIds
        : DEFAULT_AUDIO_SETTINGS.favoritePresetIds,
      customPresets: Array.isArray(parsed.customPresets) ? parsed.customPresets : [],
    };
  } catch (e) {
    console.warn('[AudioPresets] Error loading audio settings, using defaults', e);
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function saveAudioSettings(settings: AudioTypingSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn('[AudioPresets] Error saving audio settings', e);
  }
}

export function getPresetDisplayName(preset: SoundPreset, lang?: string): string {
  if (!preset.isBuiltin) return preset.name;
  const activeLang = lang || useEditorStore.getState().currentLang || 'uk';
  const key = `audioPreset_${preset.id}_name` as TranslationKey;
  const translated = getTranslation(activeLang, key);
  return translated && translated !== key ? translated : preset.name;
}

export function getPresetDisplayDescription(preset: SoundPreset, lang?: string): string {
  if (!preset.isBuiltin) return preset.description;
  const activeLang = lang || useEditorStore.getState().currentLang || 'uk';
  const key = `audioPreset_${preset.id}_desc` as TranslationKey;
  const translated = getTranslation(activeLang, key);
  return translated && translated !== key ? translated : preset.description;
}

export function validateSoundPreset(obj: unknown): { valid: boolean; error?: string; preset?: SoundPreset } {
  const currentLang = useEditorStore.getState().currentLang || 'uk';
  const t = (key: TranslationKey) => getTranslation(currentLang, key);

  if (!obj || typeof obj !== 'object') {
    return { valid: false, error: t('audioPresetInvalidObj') };
  }

  const p = obj as Record<string, unknown>;
  const osc = p.oscillator as Record<string, unknown> | undefined;
  const env = p.envelope as Record<string, unknown> | undefined;

  if (!p.id || typeof p.id !== 'string') {
    return { valid: false, error: t('audioPresetMissingId') };
  }
  if (!p.name || typeof p.name !== 'string') {
    return { valid: false, error: t('audioPresetMissingName') };
  }
  if (!osc || typeof osc.baseFreq !== 'number') {
    return { valid: false, error: t('audioPresetMissingBaseFreq') };
  }
  if (!env || typeof env.decay !== 'number') {
    return { valid: false, error: t('audioPresetMissingDecay') };
  }

  const fm = p.fmModulation as Record<string, unknown> | undefined;
  const freqSweep = osc.freqSweep as Record<string, unknown> | undefined;
  const subOsc = osc.subOsc as Record<string, unknown> | undefined;
  const noise = p.noise as Record<string, unknown> | undefined;
  const filter = p.filter as Record<string, unknown> | undefined;
  const transient = p.transient as Record<string, unknown> | undefined;

  const validatedPreset: SoundPreset = {
    id: p.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
    name: p.name.trim(),
    description: p.description ? String(p.description) : t('audioCustomDefaultDesc'),
    author: p.author ? String(p.author) : t('audioCustomDefaultAuthor'),
    version: p.version ? String(p.version) : '1.0.0',
    tags: Array.isArray(p.tags) ? p.tags.map(String) : ['custom'],
    isBuiltin: false,
    synthesisMode:
      typeof p.synthesisMode === 'string' && ['mechanical', 'bell', 'bubbles', 'geiger'].includes(p.synthesisMode)
        ? (p.synthesisMode as SoundPreset['synthesisMode'])
        : undefined,
    tuningScale:
      typeof p.tuningScale === 'string' && ['pentatonic', 'chromatic', 'linear'].includes(p.tuningScale)
        ? (p.tuningScale as SoundPreset['tuningScale'])
        : undefined,
    fmModulation: fm
      ? {
          freqRatio: Math.max(0.1, Math.min(16, Number(fm.freqRatio) || 1.5)),
          depthRatio: Math.max(0.01, Math.min(10, Number(fm.depthRatio) || 0.5)),
          decaySec: fm.decaySec ? Math.max(0.01, Math.min(4, Number(fm.decaySec))) : undefined,
        }
      : undefined,
    oscillator: {
      type:
        typeof osc.type === 'string' && ['sine', 'square', 'sawtooth', 'triangle'].includes(osc.type)
          ? (osc.type as SoundPreset['oscillator']['type'])
          : 'triangle',
      baseFreq: Math.max(20, Math.min(2000, Number(osc.baseFreq))),
      freqDecay: osc.freqDecay ? Math.max(0, Number(osc.freqDecay)) : undefined,
      freqSweep: freqSweep
        ? {
            targetRatio: Math.max(0.1, Math.min(10, Number(freqSweep.targetRatio) || 1.8)),
            durationSec: Math.max(0.005, Math.min(0.5, Number(freqSweep.durationSec) || 0.05)),
          }
        : undefined,
      pitchVariance: osc.pitchVariance ? Math.max(0, Number(osc.pitchVariance)) : 40,
      detune: osc.detune ? Number(osc.detune) : undefined,
      subOsc: subOsc
        ? {
            type: (subOsc.type as OscillatorType) || 'sine',
            freqRatio: Number(subOsc.freqRatio) || 0.5,
            gain: Math.max(0, Math.min(1, Number(subOsc.gain) || 0.2)),
          }
        : undefined,
    },
    noise: noise
      ? {
          type:
            typeof noise.type === 'string' && ['white', 'pink', 'brown'].includes(noise.type)
              ? (noise.type as NonNullable<SoundPreset['noise']>['type'])
              : 'pink',
          gain: Math.max(0, Math.min(1, Number(noise.gain) || 0.2)),
          durationMs: Math.max(5, Math.min(300, Number(noise.durationMs) || 30)),
          playbackRate: noise.playbackRate ? Number(noise.playbackRate) : undefined,
        }
      : undefined,
    filter: filter
      ? {
          type: (filter.type as BiquadFilterType) || 'bandpass',
          baseFrequency: Math.max(40, Math.min(15000, Number(filter.baseFrequency) || 1200)),
          q: Math.max(0.1, Math.min(20, Number(filter.q) || 2)),
          freqSweep: filter.freqSweep ? Number(filter.freqSweep) : undefined,
        }
      : undefined,
    envelope: {
      attack: Math.max(0.0005, Math.min(0.2, Number(env.attack) || 0.002)),
      decay: Math.max(0.005, Math.min(0.5, Number(env.decay) || 0.04)),
      sustain: 0,
      release: Math.max(0.005, Math.min(0.2, Number(env.release) || 0.02)),
    },
    transient: transient
      ? {
          enabled: Boolean(transient.enabled),
          clickFrequency: Number(transient.clickFrequency) || 3200,
          clickGain: Math.max(0, Math.min(1, Number(transient.clickGain) || 0.3)),
          clickDurationMs: Math.max(1, Math.min(20, Number(transient.clickDurationMs) || 4)),
          secondaryClickDelayMs: transient.secondaryClickDelayMs ? Number(transient.secondaryClickDelayMs) : undefined,
          secondaryClickGain: transient.secondaryClickGain ? Number(transient.secondaryClickGain) : undefined,
        }
      : undefined,
    specialKeys: (p.specialKeys as SoundPreset['specialKeys']) || {},
  };

  return { valid: true, preset: validatedPreset };
}

export const PRESET_JSON_TEMPLATE = JSON.stringify(
  {
    $schema: 'https://steemeditor.app/schemas/sound-preset.v1.json',
    id: 'my-custom-switch',
    name: 'My Custom Mechanical Switch',
    description: 'Опис власного звукового профілю для набору тексту',
    author: 'Автор',
    version: '1.0.0',
    tags: ['custom', 'mechanical'],
    oscillator: {
      type: 'triangle',
      baseFreq: 260,
      freqDecay: 0.02,
      pitchVariance: 45,
      subOsc: {
        type: 'sine',
        freqRatio: 0.5,
        gain: 0.2,
      },
    },
    noise: {
      type: 'pink',
      gain: 0.25,
      durationMs: 25,
    },
    filter: {
      type: 'bandpass',
      baseFrequency: 1500,
      q: 3.0,
      freqSweep: -300,
    },
    envelope: {
      attack: 0.001,
      decay: 0.04,
      sustain: 0.0,
      release: 0.015,
    },
    transient: {
      enabled: true,
      clickFrequency: 3400,
      clickGain: 0.4,
      clickDurationMs: 4,
      secondaryClickDelayMs: 6,
      secondaryClickGain: 0.2,
    },
    specialKeys: {
      space: { pitchMultiplier: 0.7, gainMultiplier: 1.25 },
      enter: { pitchMultiplier: 1.2, extraBell: false },
      backspace: { pitchMultiplier: 1.1, decayMultiplier: 0.8 },
    },
  },
  null,
  2,
);
