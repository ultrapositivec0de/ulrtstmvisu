/**
 * Ultra Steem Editor - useTypingSound Hook
 * Manages active sound preset, volume, preset persistence, lazy preset loading,
 * pre-rendering, and attaches typing listeners via useTypingListeners.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  SoundPreset,
  AudioTypingSettings,
  KeySoundTriggerOptions,
} from './types';
import {
  MINIMAL_FALLBACK_PRESET,
  loadAudioSettings,
  saveAudioSettings,
  validateSoundPreset,
} from './audioSettings';
import { useTypingListeners } from './useTypingListeners';

type AudioEngineBundle = {
  audioContextManager: typeof import('./AudioContextManager').audioContextManager;
  keyHashDispatcher: typeof import('./KeyHashDispatcher').keyHashDispatcher;
  soundSynthEngine: typeof import('./SoundSynthEngine').soundSynthEngine;
};

let cachedBuiltinPresets: SoundPreset[] | null = null;
let inflightPresetsPromise: Promise<SoundPreset[]> | null = null;
let cachedAudioEngine: AudioEngineBundle | null = null;
let inflightAudioEnginePromise: Promise<AudioEngineBundle> | null = null;

function loadAudioEngine(): Promise<AudioEngineBundle> {
  if (cachedAudioEngine) {
    return Promise.resolve(cachedAudioEngine);
  }
  if (!inflightAudioEnginePromise) {
    inflightAudioEnginePromise = Promise.all([
      import('./AudioContextManager'),
      import('./KeyHashDispatcher'),
      import('./SoundSynthEngine'),
    ])
      .then(([ctxMod, keyMod, synthMod]) => {
        cachedAudioEngine = {
          audioContextManager: ctxMod.audioContextManager,
          keyHashDispatcher: keyMod.keyHashDispatcher,
          soundSynthEngine: synthMod.soundSynthEngine,
        };
        inflightAudioEnginePromise = null;
        return cachedAudioEngine;
      })
      .catch((err) => {
        inflightAudioEnginePromise = null;
        throw err;
      });
  }
  return inflightAudioEnginePromise;
}

function loadBuiltinPresets(): Promise<SoundPreset[]> {
  if (cachedBuiltinPresets) {
    return Promise.resolve(cachedBuiltinPresets);
  }
  if (!inflightPresetsPromise) {
    inflightPresetsPromise = import('./presets')
      .then((mod) => {
        cachedBuiltinPresets = mod.BUILTIN_PRESETS;
        inflightPresetsPromise = null;
        return cachedBuiltinPresets;
      })
      .catch((err) => {
        inflightPresetsPromise = null;
        throw err;
      });
  }
  return inflightPresetsPromise;
}

export function useTypingSound() {
  const [settings, setSettings] = useState<AudioTypingSettings>(() => loadAudioSettings());
  const [builtinPresets, setBuiltinPresets] = useState<SoundPreset[]>(
    () => cachedBuiltinPresets || [MINIMAL_FALLBACK_PRESET],
  );
  const settingsRef = useRef<AudioTypingSettings>(settings);
  settingsRef.current = settings;
  const presetsRef = useRef<SoundPreset[]>(builtinPresets);
  presetsRef.current = builtinPresets;

  const ensurePresetsLoaded = useCallback((): Promise<SoundPreset[]> => {
    if (cachedBuiltinPresets) {
      if (presetsRef.current !== cachedBuiltinPresets) {
        setBuiltinPresets(cachedBuiltinPresets);
      }
      return Promise.resolve(cachedBuiltinPresets);
    }
    return loadBuiltinPresets()
      .then((loaded) => {
        setBuiltinPresets(loaded);
        return loaded;
      })
      .catch(() => presetsRef.current);
  }, []);

  useEffect(() => {
    if (!settings.enabled && !cachedAudioEngine) return;
    void loadAudioEngine()
      .then(({ audioContextManager }) => {
        audioContextManager.setMuted(!settings.enabled);
        audioContextManager.setVolume(settings.volume);
      })
      .catch(() => {});
  }, [settings.enabled, settings.volume]);

  const updateSettings = useCallback((updater: (prev: AudioTypingSettings) => AudioTypingSettings) => {
    setSettings((prev) => {
      const next = updater(prev);
      saveAudioSettings(next);
      return next;
    });
  }, []);

  const toggleEnabled = useCallback(() => {
    updateSettings((prev) => {
      const nextState = !prev.enabled;
      if (nextState) {
        void ensurePresetsLoaded();
        void loadAudioEngine()
          .then(({ audioContextManager }) => audioContextManager.ensureRunning())
          .catch(() => {});
      } else if (cachedAudioEngine) {
        cachedAudioEngine.audioContextManager.setMuted(true);
      }
      return { ...prev, enabled: nextState };
    });
  }, [updateSettings, ensurePresetsLoaded]);

  const setVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    updateSettings((prev) => ({ ...prev, volume: clamped }));
  }, [updateSettings]);

  const setActivePreset = useCallback((presetId: string) => {
    void ensurePresetsLoaded();
    updateSettings((prev) => ({ ...prev, activePresetId: presetId }));
  }, [updateSettings, ensurePresetsLoaded]);

  const toggleFavoritePreset = useCallback((presetId: string) => {
    updateSettings((prev) => {
      const exists = prev.favoritePresetIds.includes(presetId);
      const nextFavorites = exists
        ? prev.favoritePresetIds.filter((id) => id !== presetId)
        : [...prev.favoritePresetIds, presetId];
      return { ...prev, favoritePresetIds: nextFavorites };
    });
  }, [updateSettings]);

  const addCustomPreset = useCallback((rawJson: unknown): { success: boolean; error?: string; preset?: SoundPreset } => {
    const res = validateSoundPreset(rawJson);
    if (!res.valid || !res.preset) {
      return { success: false, error: res.error || 'Invalid preset' };
    }
    const newPreset = res.preset;
    updateSettings((prev) => {
      const filtered = prev.customPresets.filter((p) => p.id !== newPreset.id);
      return {
        ...prev,
        customPresets: [...filtered, newPreset],
        activePresetId: newPreset.id,
      };
    });
    return { success: true, preset: newPreset };
  }, [updateSettings]);

  const deleteCustomPreset = useCallback((presetId: string) => {
    updateSettings((prev) => ({
      ...prev,
      customPresets: prev.customPresets.filter((p) => p.id !== presetId),
      activePresetId: prev.activePresetId === presetId ? 'cherry-blue' : prev.activePresetId,
      favoritePresetIds: prev.favoritePresetIds.filter((id) => id !== presetId),
    }));
  }, [updateSettings]);

  const allPresets = [...builtinPresets, ...settings.customPresets];
  const activePreset = allPresets.find((p) => p.id === settings.activePresetId) || builtinPresets[0];

  useEffect(() => {
    if (!settings.enabled) return;
    let cancelled = false;
    void Promise.all([ensurePresetsLoaded(), loadAudioEngine()]).then(([loaded, engine]) => {
      if (cancelled) return;
      const merged = [...loaded, ...settingsRef.current.customPresets];
      const chosen = merged.find((p) => p.id === settingsRef.current.activePresetId) || loaded[0] || MINIMAL_FALLBACK_PRESET;
      engine.audioContextManager.setMuted(!settingsRef.current.enabled);
      engine.audioContextManager.setVolume(settingsRef.current.volume);
      engine.audioContextManager.ensureRunning().then(() => {
        engine.soundSynthEngine.preRenderPresetSounds(chosen).catch(() => {});
      }).catch(() => {});
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [settings.enabled, settings.activePresetId, ensurePresetsLoaded]);

  const triggerSound = useCallback((options: KeySoundTriggerOptions = {}) => {
    const current = settingsRef.current;
    if (!current.enabled) return;
    if (options.isVirtual && !current.playOnVirtualKeys) return;

    const currentAllPresets = [...presetsRef.current, ...current.customPresets];
    const currentActivePreset = currentAllPresets.find((p) => p.id === current.activePresetId) || presetsRef.current[0];

    if (cachedAudioEngine) {
      cachedAudioEngine.soundSynthEngine.recordKeystroke();
      cachedAudioEngine.keyHashDispatcher.dispatch(currentActivePreset, options).catch(() => {});
    } else {
      void loadAudioEngine()
        .then((engine) => {
          engine.soundSynthEngine.recordKeystroke();
          return engine.keyHashDispatcher.dispatch(currentActivePreset, options);
        })
        .catch(() => {});
    }
  }, []);

  const previewPreset = useCallback((preset: SoundPreset) => {
    void loadAudioEngine()
      .then((engine) =>
        engine.audioContextManager.ensureRunning().then(() => {
          return engine.keyHashDispatcher.preview(preset, 'A');
        }),
      )
      .catch(() => {});
  }, []);

  useTypingListeners({
    enabled: settings.enabled,
    triggerSound,
  });

  return {
    settings,
    enabled: settings.enabled,
    activePreset,
    allPresets,
    volume: settings.volume,
    favoritePresetIds: settings.favoritePresetIds,
    toggleEnabled,
    setVolume,
    setActivePreset,
    toggleFavoritePreset,
    addCustomPreset,
    deleteCustomPreset,
    triggerSound,
    previewPreset,
    updateSettings,
    ensurePresetsLoaded,
  };
}
