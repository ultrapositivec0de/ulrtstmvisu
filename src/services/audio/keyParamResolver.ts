import {
  CARILLON_BELL_SCALE,
  CATHEDRAL_BELL_SCALE,
  SHCHEDRYK_BELL_SCALE,
  getUniqueKeyIndex,
} from './keyboardMap';
import {
  SoundPreset,
  KeySoundModifier,
  KeySoundTriggerOptions,
} from './types';

export function resolveSynthesisMode(preset: SoundPreset): string {
  if (preset.synthesisMode) return preset.synthesisMode;
  if (preset.id === 'crystal-bell') return 'bell';
  if (preset.id === 'cathedral-bell') return 'cathedral-bell';
  if (preset.id === 'shchedryk') return 'shchedryk';
  if (preset.id === 'water-drops' || preset.id === 'water-bubble') return 'bubbles';
  if (preset.id === 'geiger-counter') return 'geiger';
  return 'mechanical';
}

export function resolveKeyParams(
  preset: SoundPreset,
  key: string
): { pitchOffsetHz: number; modifier?: KeySoundModifier } {
  const code = key === ' ' ? 'Space' : '';
  let category: string = 'other';
  let specialKeyId: string | undefined;

  if (key === ' ') {
    category = 'space';
    specialKeyId = 'space';
  } else if (key === 'Enter') {
    category = 'enter';
    specialKeyId = 'enter';
  } else if (key === 'Backspace') {
    category = 'backspace';
    specialKeyId = 'backspace';
  } else if (key === 'Delete') {
    category = 'delete';
    specialKeyId = 'delete';
  } else if (key === 'Tab') {
    category = 'tab';
    specialKeyId = 'tab';
  } else if (/^[0-9]$/.test(key)) {
    category = 'number';
    specialKeyId = 'numbers';
  } else if (/[.,!?;:()[\]{}'"/\\@#$%^&*_\-+=<>~`]/.test(key)) {
    category = 'punctuation';
    specialKeyId = 'punctuation';
  }

  let modifier: KeySoundModifier | undefined;
  if (specialKeyId && preset.specialKeys && preset.specialKeys[specialKeyId]) {
    modifier = preset.specialKeys[specialKeyId];
  } else if (category === 'backspace') {
    modifier = { slideDown: true, decayMultiplier: 1.15, gainMultiplier: 0.85 };
  } else if (category === 'enter') {
    modifier = { gainMultiplier: 1.15 };
  }

  let pitchOffsetHz: number;
  const mode = resolveSynthesisMode(preset);

  if (mode === 'cathedral-bell') {
    const uniqueIdx = getUniqueKeyIndex(key, code);
    const targetFreq = CATHEDRAL_BELL_SCALE[uniqueIdx % CATHEDRAL_BELL_SCALE.length];
    pitchOffsetHz = targetFreq - (preset.oscillator?.baseFreq ?? 440.0);
  } else if (mode === 'shchedryk') {
    const uniqueIdx = getUniqueKeyIndex(key, code);
    const targetFreq = SHCHEDRYK_BELL_SCALE[uniqueIdx % SHCHEDRYK_BELL_SCALE.length];
    pitchOffsetHz = targetFreq - (preset.oscillator?.baseFreq ?? 493.88);
  } else if (preset.tuningScale === 'pentatonic' || mode === 'bell') {
    const uniqueIdx = getUniqueKeyIndex(key, code);
    const targetFreq = CARILLON_BELL_SCALE[uniqueIdx % CARILLON_BELL_SCALE.length];
    pitchOffsetHz = targetFreq - (preset.oscillator?.baseFreq ?? 523.25);
  } else {
    const maxVarianceHz = preset.oscillator?.pitchVariance ?? 45;
    const uniqueIdx = getUniqueKeyIndex(key, code);
    const normalized = (uniqueIdx / (54 - 1)) * 2 - 1;
    pitchOffsetHz = Math.round(normalized * maxVarianceHz * 10) / 10;

    if (key.length === 1 && key !== key.toLowerCase()) {
      pitchOffsetHz += 4.5;
    }
  }

  return { pitchOffsetHz, modifier };
}

export function resolveEffectiveKey(options: KeySoundTriggerOptions): string {
  const inputType = options.inputType;
  if (options.code === 'Space' || options.key === 'Space') {
    return ' ';
  }
  if (options.key && options.key.length > 0) {
    if (options.key === '\n' || options.key === '\r') return 'Enter';
    const namedSpecialKeys = new Set([
      'Enter', 'Backspace', 'Delete', 'Tab',
      'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape',
    ]);
    if (options.key.length > 1 && !namedSpecialKeys.has(options.key)) {
      return options.key.slice(-1);
    }
    return options.key;
  }
  if (inputType === 'insertLineBreak' || inputType === 'insertParagraph') {
    return 'Enter';
  }
  if (
    inputType === 'deleteContentBackward' ||
    inputType === 'deleteContent' ||
    inputType === 'deleteWordBackward' ||
    inputType === 'deleteSoftLineBackward' ||
    inputType === 'deleteHardLineBackward'
  ) {
    return 'Backspace';
  }
  if (
    inputType === 'deleteContentForward' ||
    inputType === 'deleteWordForward' ||
    inputType === 'deleteSoftLineForward' ||
    inputType === 'deleteHardLineForward'
  ) {
    return 'Delete';
  }
  return 'a';
}
