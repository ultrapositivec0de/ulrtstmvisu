import { audioContextManager, xorshift32 } from '../AudioContextManager';

export function synthesizeBellTone(
  ctx: BaseAudioContext,
  voiceGain: GainNode,
  filter: BiquadFilterNode,
  freq: number,
  vol: number,
  decayTime: number,
  startTime: number,
  registerNode: (node: AudioNode) => void
): void {
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(100, startTime);
  filter.Q.setValueAtTime(0.7, startTime);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 2.756, startTime);

  modGain.gain.setValueAtTime(0.0001, startTime);
  modGain.gain.linearRampToValueAtTime(freq * 0.52, startTime + 0.001);
  modGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.45);

  mod.connect(modGain);
  modGain.connect(osc.frequency);

  const shimmerOsc = ctx.createOscillator();
  const shimmerGain = ctx.createGain();
  shimmerOsc.type = 'sine';
  shimmerOsc.frequency.setValueAtTime(freq * 4.12, startTime);

  shimmerGain.gain.setValueAtTime(0.0001, startTime);
  shimmerGain.gain.linearRampToValueAtTime(vol * 0.28, startTime + 0.001);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.22);

  shimmerOsc.connect(shimmerGain);
  shimmerGain.connect(filter);

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(vol * 0.85, startTime + 0.001);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime);

  osc.connect(filter);

  registerNode(osc);
  registerNode(mod);
  registerNode(modGain);
  registerNode(shimmerOsc);
  registerNode(shimmerGain);

  const stopTime = startTime + decayTime + 0.05;
  osc.start(startTime);
  mod.start(startTime);
  shimmerOsc.start(startTime);

  osc.stop(stopTime);
  mod.stop(stopTime);
  shimmerOsc.stop(stopTime);
}

export function synthesizeCathedralBellTone(
  ctx: BaseAudioContext,
  voiceGain: GainNode,
  filter: BiquadFilterNode,
  freq: number,
  vol: number,
  decayTime: number,
  startTime: number,
  registerNode: (node: AudioNode) => void
): void {
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(80, startTime);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 2.756, startTime);
  modGain.gain.setValueAtTime(0.0001, startTime);
  modGain.gain.linearRampToValueAtTime(freq * 0.35, startTime + 0.002);
  modGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.55);

  mod.connect(modGain);
  modGain.connect(osc.frequency);

  const strikeOsc = ctx.createOscillator();
  const strikeGain = ctx.createGain();
  strikeOsc.type = 'sine';
  strikeOsc.frequency.setValueAtTime(freq * 5.42, startTime);
  strikeGain.gain.setValueAtTime(0.0001, startTime);
  strikeGain.gain.linearRampToValueAtTime(vol * 0.22, startTime + 0.001);
  strikeGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.18);

  strikeOsc.connect(strikeGain);
  strikeGain.connect(filter);

  const humOsc = ctx.createOscillator();
  const humGain = ctx.createGain();
  humOsc.type = 'sine';
  humOsc.frequency.setValueAtTime(Math.max(80, freq * 0.5), startTime);
  humGain.gain.setValueAtTime(0.0001, startTime);
  humGain.gain.linearRampToValueAtTime(vol * 0.12, startTime + 0.004);
  humGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.85);

  humOsc.connect(humGain);
  humGain.connect(filter);

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(vol * 0.85, startTime + 0.002);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime);

  osc.connect(filter);
  registerNode(osc);
  registerNode(mod);
  registerNode(modGain);
  registerNode(strikeOsc);
  registerNode(strikeGain);
  registerNode(humOsc);
  registerNode(humGain);

  const stopTime = startTime + decayTime + 0.05;
  osc.start(startTime);
  mod.start(startTime);
  strikeOsc.start(startTime);
  humOsc.start(startTime);

  osc.stop(stopTime);
  mod.stop(stopTime);
  strikeOsc.stop(stopTime);
  humOsc.stop(stopTime);
}

export function synthesizeShchedrykChime(
  ctx: BaseAudioContext,
  voiceGain: GainNode,
  filter: BiquadFilterNode,
  freq: number,
  vol: number,
  decayTime: number,
  startTime: number,
  registerNode: (node: AudioNode) => void
): void {
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(90, startTime);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 3.1415, startTime);
  modGain.gain.setValueAtTime(0.0001, startTime);
  modGain.gain.linearRampToValueAtTime(freq * 0.42, startTime + 0.001);
  modGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.40);

  mod.connect(modGain);
  modGain.connect(osc.frequency);

  const silverOsc = ctx.createOscillator();
  const silverGain = ctx.createGain();
  silverOsc.type = 'sine';
  silverOsc.frequency.setValueAtTime(freq * 4.85, startTime);
  silverGain.gain.setValueAtTime(0.0001, startTime);
  silverGain.gain.linearRampToValueAtTime(vol * 0.25, startTime + 0.001);
  silverGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime * 0.20);

  silverOsc.connect(silverGain);
  silverGain.connect(filter);

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(vol * 0.82, startTime + 0.002);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayTime);

  osc.connect(filter);
  registerNode(osc);
  registerNode(mod);
  registerNode(modGain);
  registerNode(silverOsc);
  registerNode(silverGain);

  const stopTime = startTime + decayTime + 0.05;
  osc.start(startTime);
  mod.start(startTime);
  silverOsc.start(startTime);

  osc.stop(stopTime);
  mod.stop(stopTime);
  silverOsc.stop(stopTime);
}

export function synthesizeSingleBubbleDrop(
  ctx: BaseAudioContext,
  voiceGain: GainNode,
  filter: BiquadFilterNode,
  startFreq: number,
  endFreq: number,
  vol: number,
  startTime: number,
  registerNode: (node: AudioNode) => void
): void {
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(3200, startTime);
  filter.Q.setValueAtTime(0.8, startTime);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + 0.038);
  osc.frequency.exponentialRampToValueAtTime(endFreq * 0.95, startTime + 0.055);

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(vol, startTime + 0.003);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.060);

  osc.connect(filter);
  registerNode(osc);

  osc.start(startTime);
  osc.stop(startTime + 0.070);
}

export function synthesizeSingleGeigerTick(
  ctx: BaseAudioContext,
  voiceGain: GainNode,
  highpass: BiquadFilterNode,
  vol: number,
  startTime: number,
  registerNode: (node: AudioNode) => void
): void {
  const buffer = audioContextManager.getGeigerBuffer();
  if (!buffer) return;

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const jitter = 0.92 + xorshift32() * 0.20;
  source.playbackRate.setValueAtTime(jitter, startTime);

  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(2200, startTime);
  highpass.Q.setValueAtTime(0.707, startTime);

  const piezoPeak = ctx.createBiquadFilter();
  piezoPeak.type = 'peaking';
  piezoPeak.frequency.setValueAtTime(4100 + (xorshift32() * 300 - 150), startTime);
  piezoPeak.Q.setValueAtTime(2.8, startTime);
  piezoPeak.gain.setValueAtTime(3.5, startTime);

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(vol, startTime + 0.0001);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.0024);

  source.connect(piezoPeak);
  piezoPeak.connect(highpass);
  registerNode(source);
  registerNode(piezoPeak);

  source.start(startTime);
  source.stop(startTime + 0.003);
}
