/**
 * Ultra Steem Editor - useTypingSound Hook
 * Manages active sound preset, volume, preset persistence, pre-rendering,
 * and attaches typing listeners via useTypingListeners.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  SoundPreset,
  AudioTypingSettings,
  KeySoundTriggerOptions,
} from './types';
import {
  BUILTIN_PRESETS,
  loadAudioSettings,
  saveAudioSettings,
  validateSoundPreset,
} from './presets';
import { audioContextManager } from './AudioContextManager';
import { keyHashDispatcher } from './KeyHashDispatcher';
import { soundSynthEngine } from './SoundSynthEngine';
import { useTypingListeners } from './useTypingListeners';

export function useTypingSound() {
  const [settings, setSettings] = useState<AudioTypingSettings>(() => loadAudioSettings());
  const settingsRef = useRef<AudioTypingSettings>(settings);
  settingsRef.current = settings;

  useEffect(() => {
    audioContextManager.setMuted(!settings.enabled);
    audioContextManager.setVolume(settings.volume);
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
        audioContextManager.ensureRunning().catch(() => {});
      } else {
        audioContextManager.setMuted(true);
      }
      return { ...prev, enabled: nextState };
    });
  }, [updateSettings]);

  const setVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    updateSettings((prev) => ({ ...prev, volume: clamped }));
  }, [updateSettings]);

  const setActivePreset = useCallback((presetId: string) => {
    updateSettings((prev) => ({ ...prev, activePresetId: presetId }));
  }, [updateSettings]);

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
      return { success: false, error: res.error || 'Невалідний пресет' };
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

  const allPresets = [...BUILTIN_PRESETS, ...settings.customPresets];
  const activePreset = allPresets.find((p) => p.id === settings.activePresetId) || BUILTIN_PRESETS[0];

  useEffect(() => {
    if (settings.enabled) {
      audioContextManager.ensureRunning().then(() => {
        soundSynthEngine.preRenderPresetSounds(activePreset).catch(() => {});
      });
    }
  }, [settings.enabled, activePreset]);

  const triggerSound = useCallback((options: KeySoundTriggerOptions = {}) => {
    const current = settingsRef.current;
    if (!current.enabled) return;
    if (options.isVirtual && !current.playOnVirtualKeys) return;

    const currentAllPresets = [...BUILTIN_PRESETS, ...current.customPresets];
    const currentActivePreset = currentAllPresets.find((p) => p.id === current.activePresetId) || BUILTIN_PRESETS[0];

    soundSynthEngine.recordKeystroke();

    keyHashDispatcher.dispatch(currentActivePreset, options).catch(() => {});
  }, []);

  const previewPreset = useCallback((preset: SoundPreset) => {
    audioContextManager.ensureRunning().then(() => {
      keyHashDispatcher.preview(preset, 'A').catch(() => {});
    });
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
  };
}
