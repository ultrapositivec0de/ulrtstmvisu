import { audioContextManager } from '../AudioContextManager';
import { SoundPreset, KeySoundModifier } from '../types';

export function synthesizeMechanicalSound(
  ctx: BaseAudioContext,
  voiceGain: GainNode,
  filterNode: BiquadFilterNode,
  preset: SoundPreset,
  pitchOffsetHz: number,
  modifier: KeySoundModifier | undefined,
  startTime: number,
  speedFactor: number,
  registerNode: (node: AudioNode) => void
): void {
  const pitchMult = modifier?.pitchMultiplier ?? 1.0;
  const gainMult = modifier?.gainMultiplier ?? 1.0;
  const noiseGainMult = modifier?.noiseGainMultiplier ?? 1.0;
  const decayMult = modifier?.decayMultiplier ?? 1.0;
  const filterFreqMult = modifier?.filterFreqMultiplier ?? 1.0;

  const baseFreq = modifier?.fixedFreq
    ? modifier.fixedFreq
    : Math.max(
        40,
        (preset.oscillator.baseFreq + pitchOffsetHz + (modifier?.pitchOffset ?? 0)) * pitchMult
      );

  const attack = Math.max(0.003, preset.envelope.attack);
  const decay = Math.max(0.015, preset.envelope.decay * decayMult * speedFactor);
  const totalDuration = attack + decay + (preset.envelope.release || 0.02) * speedFactor;

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(0.35 * gainMult, startTime + attack);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay);

  if (preset.filter) {
    filterNode.type = preset.filter.type;
    const cutoff = Math.max(80, preset.filter.baseFrequency * filterFreqMult);
    filterNode.frequency.setValueAtTime(cutoff, startTime);
    filterNode.Q.setValueAtTime(preset.filter.q, startTime);
    if (preset.filter.gain) filterNode.gain.setValueAtTime(preset.filter.gain, startTime);

    if (preset.filter.freqSweep) {
      filterNode.frequency.exponentialRampToValueAtTime(
        Math.max(50, cutoff + preset.filter.freqSweep),
        startTime + decay
      );
    }
  } else {
    filterNode.type = 'allpass';
  }

  const osc = ctx.createOscillator();
  osc.type = preset.oscillator.type;

  if (modifier?.slideDown) {
    const startDrop = Math.max(180, baseFreq * 1.2);
    osc.frequency.setValueAtTime(startDrop, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(60, startDrop * 0.32),
      startTime + Math.min(decay, 0.12)
    );
  } else if (preset.oscillator.freqSweep) {
    osc.frequency.setValueAtTime(baseFreq, startTime);
    const sweepTarget = Math.max(40, baseFreq * preset.oscillator.freqSweep.targetRatio);
    osc.frequency.exponentialRampToValueAtTime(
      sweepTarget,
      startTime + preset.oscillator.freqSweep.durationSec
    );
  } else if (preset.oscillator.freqDecay && preset.oscillator.freqDecay > 0) {
    osc.frequency.setValueAtTime(baseFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(30, baseFreq * 0.45),
      startTime + preset.oscillator.freqDecay
    );
  } else {
    osc.frequency.setValueAtTime(baseFreq, startTime);
  }

  if (preset.fmModulation && preset.fmModulation.depthRatio > 0 && !modifier?.slideDown) {
    const modOsc = ctx.createOscillator();
    const modGain = ctx.createGain();
    const modFreq = baseFreq * preset.fmModulation.freqRatio;
    const modDepth = baseFreq * preset.fmModulation.depthRatio;

    modOsc.type = 'sine';
    modOsc.frequency.setValueAtTime(modFreq, startTime);
    modGain.gain.setValueAtTime(modDepth, startTime);

    modOsc.connect(modGain);
    modGain.connect(osc.frequency);

    modOsc.start(startTime);
    modOsc.stop(startTime + totalDuration);

    registerNode(modOsc);
    registerNode(modGain);
  }

  if (preset.oscillator.detune) {
    osc.detune.setValueAtTime(preset.oscillator.detune, startTime);
  }

  osc.connect(filterNode);
  registerNode(osc);

  osc.start(startTime);
  osc.stop(startTime + totalDuration);

  if (preset.oscillator.subOsc && preset.oscillator.subOsc.gain > 0) {
    const subOsc = ctx.createOscillator();
    subOsc.type = preset.oscillator.subOsc.type;
    subOsc.frequency.setValueAtTime(baseFreq * preset.oscillator.subOsc.freqRatio, startTime);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, startTime);
    subGain.gain.linearRampToValueAtTime(preset.oscillator.subOsc.gain * gainMult, startTime + 0.001);
    subGain.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay * 0.8);

    subOsc.connect(subGain);
    subGain.connect(filterNode);
    registerNode(subOsc);
    registerNode(subGain);

    subOsc.start(startTime);
    subOsc.stop(startTime + totalDuration);
  }

  if (preset.noise && preset.noise.gain > 0) {
    const noiseBuffer = audioContextManager.getNoiseBuffer(preset.noise.type);
    if (noiseBuffer) {
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.playbackRate.setValueAtTime(preset.noise.playbackRate ?? 1.0, startTime);

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(
        preset.filter ? preset.filter.baseFrequency * 1.5 : 1800,
        startTime
      );
      noiseFilter.Q.setValueAtTime(2.0, startTime);

      const noiseGain = ctx.createGain();
      const effectiveNoiseGain = preset.noise.gain * noiseGainMult;
      const noiseDurationSec = (preset.noise.durationMs || 30) / 1000;

      noiseGain.gain.setValueAtTime(0.0001, startTime);
      noiseGain.gain.linearRampToValueAtTime(effectiveNoiseGain, startTime + 0.001);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, startTime + noiseDurationSec);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(filterNode);
      registerNode(noiseSource);
      registerNode(noiseFilter);
      registerNode(noiseGain);

      noiseSource.start(startTime);
      noiseSource.stop(startTime + noiseDurationSec + 0.01);
    }
  }

  if (preset.transient?.enabled && (preset.transient.clickGain ?? 0) > 0) {
    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'sine';
    clickOsc.frequency.setValueAtTime(preset.transient.clickFrequency ?? 2800, startTime);

    const clickGain = ctx.createGain();
    const clickDurationSec = Math.max(0.006, (preset.transient.clickDurationMs ?? 6) / 1000);
    clickGain.gain.setValueAtTime(0.0001, startTime);
    clickGain.gain.linearRampToValueAtTime(
      (preset.transient.clickGain ?? 0.35) * gainMult,
      startTime + 0.0015
    );
    clickGain.gain.exponentialRampToValueAtTime(0.0001, startTime + clickDurationSec);

    clickOsc.connect(clickGain);
    clickGain.connect(filterNode);
    registerNode(clickOsc);
    registerNode(clickGain);

    clickOsc.start(startTime);
    clickOsc.stop(startTime + clickDurationSec + 0.005);

    if (
      preset.transient.secondaryClickDelayMs &&
      preset.transient.secondaryClickDelayMs > 0 &&
      (preset.transient.secondaryClickGain ?? 0) > 0
    ) {
      const secTime = startTime + preset.transient.secondaryClickDelayMs / 1000;
      const secOsc = ctx.createOscillator();
      secOsc.type = 'sine';
      secOsc.frequency.setValueAtTime((preset.transient.clickFrequency ?? 2800) * 1.15, secTime);

      const secGain = ctx.createGain();
      secGain.gain.setValueAtTime(0.0001, startTime);
      secGain.gain.setValueAtTime(0.0001, secTime);
      secGain.gain.linearRampToValueAtTime(
        (preset.transient.secondaryClickGain ?? 0.22) * gainMult,
        secTime + 0.0015
      );
      secGain.gain.exponentialRampToValueAtTime(0.0001, secTime + clickDurationSec * 1.2);

      secOsc.connect(secGain);
      secGain.connect(filterNode);
      registerNode(secOsc);
      registerNode(secGain);

      secOsc.start(secTime);
      secOsc.stop(secTime + clickDurationSec * 1.2 + 0.005);
    }
  }

  if (modifier?.extraBell) {
    const bellTime = startTime + 0.02;
    const bellOsc = ctx.createOscillator();
    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(1864, bellTime);

    const bellGain = ctx.createGain();
    bellGain.gain.setValueAtTime(0.0001, startTime);
    bellGain.gain.setValueAtTime(0.0001, bellTime);
    bellGain.gain.linearRampToValueAtTime(0.18 * gainMult, bellTime + 0.002);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, bellTime + 0.22);

    bellOsc.connect(bellGain);
    bellGain.connect(filterNode);
    registerNode(bellOsc);
    registerNode(bellGain);

    bellOsc.start(bellTime);
    bellOsc.stop(bellTime + 0.25);
  }
}
