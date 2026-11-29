import { xorshift32 } from '../AudioContextManager';
import {
  CARILLON_BELL_SCALE,
  CATHEDRAL_BELL_SCALE,
  SHCHEDRYK_BELL_SCALE,
  getUniqueKeyIndex,
} from '../keyboardMap';
import {
  SoundPreset,
  KeySoundModifier,
  KeySoundTriggerOptions,
} from '../types';
import {
  synthesizeBellTone,
  synthesizeCathedralBellTone,
  synthesizeShchedrykChime,
  synthesizeSingleBubbleDrop,
  synthesizeSingleGeigerTick,
} from './acousticSynthNodes';
import { synthesizeMechanicalSound } from './mechanicalSynthNodes';

export function synthesizePresetSound(
  ctx: BaseAudioContext,
  targetGainNode: GainNode,
  targetFilterNode: BiquadFilterNode,
  preset: SoundPreset,
  mode: string,
  key: string,
  options: KeySoundTriggerOptions,
  pitchOffsetHz: number,
  modifier: KeySoundModifier | undefined,
  startTime: number,
  speedFactor: number,
  registerNode: (node: AudioNode) => void
): void {
  const rawCode = options.code || '';

  if (mode === 'bell') {
    if (key === 'Backspace' || key === 'Delete') {
      synthesizeBellTone(ctx, targetGainNode, targetFilterNode, 659.25, 0.36, 1.4 * speedFactor, startTime, registerNode);
      return;
    }
    if (key === 'Enter') {
      synthesizeBellTone(ctx, targetGainNode, targetFilterNode, 523.25, 0.36, 2.0 * speedFactor, startTime, registerNode);
      return;
    }
    if (key === ' ' || rawCode === 'Space') {
      synthesizeBellTone(ctx, targetGainNode, targetFilterNode, 523.25, 0.40, 2.0 * speedFactor, startTime, registerNode);
      return;
    }

    const uniqueIndex = getUniqueKeyIndex(key, rawCode);
    const freq = CARILLON_BELL_SCALE[uniqueIndex % CARILLON_BELL_SCALE.length];
    const baseVol = 0.40 - (uniqueIndex / CARILLON_BELL_SCALE.length) * 0.08;
    let vol = baseVol * (modifier?.gainMultiplier ?? 1.0);
    let decayTime = freq < 450 ? 2.0 : freq > 1000 ? 1.4 : 1.7;
    decayTime *= speedFactor;

    if (options.isRepeat) {
      vol *= 0.75;
      decayTime = Math.min(decayTime * 0.45, 0.6);
    }

    synthesizeBellTone(ctx, targetGainNode, targetFilterNode, freq, vol, decayTime, startTime, registerNode);
    return;
  }

  if (mode === 'cathedral-bell') {
    if (key === 'Enter') {
      synthesizeCathedralBellTone(ctx, targetGainNode, targetFilterNode, 349.23, 0.38, 2.4 * speedFactor, startTime, registerNode);
      return;
    }
    if (key === ' ' || rawCode === 'Space') {
      synthesizeCathedralBellTone(ctx, targetGainNode, targetFilterNode, 293.66, 0.42, 2.4 * speedFactor, startTime, registerNode);
      return;
    }
    if (key === 'Backspace' || key === 'Delete') {
      synthesizeCathedralBellTone(ctx, targetGainNode, targetFilterNode, 440.00, 0.36, 1.6 * speedFactor, startTime, registerNode);
      return;
    }

    const uniqueIndex = getUniqueKeyIndex(key, rawCode);
    const freq = CATHEDRAL_BELL_SCALE[uniqueIndex % CATHEDRAL_BELL_SCALE.length];
    let vol = 0.38 * (modifier?.gainMultiplier ?? 1.0);
    let decayTime = freq < 500 ? 2.2 : freq > 650 ? 1.7 : 1.9;
    decayTime *= speedFactor;

    if (options.isRepeat) {
      vol *= 0.75;
      decayTime = Math.min(decayTime * 0.45, 0.6);
    }

    synthesizeCathedralBellTone(ctx, targetGainNode, targetFilterNode, freq, vol, decayTime, startTime, registerNode);
    return;
  }

  if (mode === 'shchedryk') {
    if (key === 'Enter') {
      synthesizeShchedrykChime(ctx, targetGainNode, targetFilterNode, 493.88, 0.38, 2.0 * speedFactor, startTime, registerNode);
      return;
    }
    if (key === ' ' || rawCode === 'Space') {
      synthesizeShchedrykChime(ctx, targetGainNode, targetFilterNode, 329.63, 0.40, 2.0 * speedFactor, startTime, registerNode);
      return;
    }
    if (key === 'Backspace' || key === 'Delete') {
      synthesizeShchedrykChime(ctx, targetGainNode, targetFilterNode, 415.30, 0.36, 1.4 * speedFactor, startTime, registerNode);
      return;
    }

    const uniqueIndex = getUniqueKeyIndex(key, rawCode);
    const freq = SHCHEDRYK_BELL_SCALE[uniqueIndex % SHCHEDRYK_BELL_SCALE.length];
    let vol = 0.38 * (modifier?.gainMultiplier ?? 1.0);
    let decayTime = freq < 500 ? 1.8 : freq > 800 ? 1.3 : 1.5;
    decayTime *= speedFactor;

    if (options.isRepeat) {
      vol *= 0.75;
      decayTime = Math.min(decayTime * 0.45, 0.6);
    }

    synthesizeShchedrykChime(ctx, targetGainNode, targetFilterNode, freq, vol, decayTime, startTime, registerNode);
    return;
  }

  if (mode === 'bubbles') {
    if (key === 'Backspace' || key === 'Delete') {
      synthesizeSingleBubbleDrop(ctx, targetGainNode, targetFilterNode, 640, 360, 0.48, startTime, registerNode);
      return;
    }
    if (key === 'Enter') {
      synthesizeSingleBubbleDrop(ctx, targetGainNode, targetFilterNode, 520, 920, 0.48, startTime, registerNode);
      return;
    }
    if (key === ' ' || rawCode === 'Space') {
      synthesizeSingleBubbleDrop(ctx, targetGainNode, targetFilterNode, 480, 840, 0.52, startTime, registerNode);
      return;
    }

    const uniqueIndex = getUniqueKeyIndex(key, rawCode);
    const baseFreq = 480 + (uniqueIndex % CARILLON_BELL_SCALE.length) * 14;
    const targetFreq = baseFreq * 1.72;
    const vol = 0.50 * (modifier?.gainMultiplier ?? 1.0);

    synthesizeSingleBubbleDrop(ctx, targetGainNode, targetFilterNode, baseFreq, targetFreq, vol, startTime, registerNode);
    return;
  }

  if (mode === 'geiger') {
    const gainMult = modifier?.gainMultiplier ?? 1.0;
    if (key === 'Enter') {
      synthesizeSingleGeigerTick(ctx, targetGainNode, targetFilterNode, 0.68 * gainMult, startTime, registerNode);
      return;
    }
    if (key === ' ' || rawCode === 'Space') {
      synthesizeSingleGeigerTick(ctx, targetGainNode, targetFilterNode, 0.72 * gainMult, startTime, registerNode);
      return;
    }

    const primaryVol = 0.65 * gainMult;
    synthesizeSingleGeigerTick(ctx, targetGainNode, targetFilterNode, primaryVol, startTime, registerNode);

    const charCode = key.length > 0 ? key.charCodeAt(0) : 65;
    const isDoublet = ((charCode * 17 + Math.floor(startTime * 100)) % 100) < 28;
    if (isDoublet) {
      const doubletDelay = 0.005 + xorshift32() * 0.007;
      synthesizeSingleGeigerTick(ctx, targetGainNode, targetFilterNode, primaryVol * 0.58, startTime + doubletDelay, registerNode);
    }
    return;
  }

  synthesizeMechanicalSound(
    ctx,
    targetGainNode,
    targetFilterNode,
    preset,
    pitchOffsetHz,
    modifier,
    startTime,
    speedFactor,
    registerNode
  );
}
