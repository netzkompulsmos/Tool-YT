/**
 * Real OfflineAudioContext Beat Synthesizer & Waveform Analyzer.
 * Renders punchy bass-heavy musical backing tracks to standard WAV Blobs
 * so users can immediately test real Bop-Bop audio reactivity and real MediaRecorder exports.
 */

export function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

interface SynthStyleParams {
  bpm: number;
  duration: number;
  chords: number[][];
  bassNotes: number[];
  hatDensity: number;
  kickPattern: number[];
}

const STYLE_MAP: Record<string, SynthStyleParams> = {
  "golden-pulse": {
    bpm: 108,
    duration: 18,
    chords: [
      [220, 261.63, 329.63, 392.0], // Am7
      [174.61, 220, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ],
    bassNotes: [55.0, 43.65, 49.0, 41.2],
    hatDensity: 2,
    kickPattern: [0, 0.75, 1.5, 2, 3, 3.5],
  },
  "midnight-lofi": {
    bpm: 84,
    duration: 20,
    chords: [
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [246.94, 293.66, 349.23, 440.0], // Bm7b5
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
    ],
    bassNotes: [73.42, 61.74, 65.41, 55.0],
    hatDensity: 2,
    kickPattern: [0, 1.75, 2.5],
  },
  "obsidian-trap": {
    bpm: 128,
    duration: 16,
    chords: [
      [146.83, 220.0, 261.63, 349.23],
      [130.81, 196.0, 233.08, 311.13],
      [116.54, 174.61, 220.0, 293.66],
      [130.81, 196.0, 246.94, 329.63],
    ],
    bassNotes: [48.99, 43.65, 38.89, 43.65],
    hatDensity: 4,
    kickPattern: [0, 0.5, 1.5, 2, 2.75, 3.25],
  },
  "velvet-ambient": {
    bpm: 92,
    duration: 20,
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 196.0, 246.94, 329.63], // Cmaj9
      [146.83, 220.0, 293.66, 369.99], // Dadd9
    ],
    bassNotes: [49.0, 41.2, 65.41, 73.42],
    hatDensity: 1,
    kickPattern: [0, 1.5, 2, 3.5],
  },
};

export async function generateBeatTrack(styleId: string): Promise<{
  blob: Blob;
  url: string;
  duration: number;
  peaks: number[];
}> {
  const params = STYLE_MAP[styleId] ?? STYLE_MAP["golden-pulse"];
  const sampleRate = 44100;
  const totalSamples = Math.floor(sampleRate * params.duration);
  const ctx = new OfflineAudioContext(2, totalSamples, sampleRate);

  // Master compressor to keep bass punchy without clipping
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 18;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.16;
  compressor.connect(ctx.destination);

  const beatDur = 60 / params.bpm;
  const barDur = beatDur * 4;
  const numBars = Math.ceil(params.duration / barDur);

  // Reusable noise buffer for hats and snare
  const noiseBuffer = ctx.createBuffer(1, sampleRate * 0.4, sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = Math.random() * 2 - 1;
  }

  for (let bar = 0; bar < numBars; bar++) {
    const barStart = bar * barDur;
    const chord = params.chords[bar % params.chords.length];
    const bassFreq = params.bassNotes[bar % params.bassNotes.length];

    // 1. Warm dark atmospheric pad chord
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, barStart);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(950, barStart);
      filter.frequency.linearRampToValueAtTime(1400, barStart + barDur * 0.5);
      filter.frequency.linearRampToValueAtTime(780, barStart + barDur);

      gain.gain.setValueAtTime(0.0001, barStart);
      gain.gain.linearRampToValueAtTime(0.085, barStart + 0.25);
      gain.gain.setValueAtTime(0.075, Math.min(params.duration, barStart + barDur - 0.15));
      gain.gain.exponentialRampToValueAtTime(0.0001, Math.min(params.duration, barStart + barDur));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(compressor);

      osc.start(barStart);
      osc.stop(Math.min(params.duration, barStart + barDur + 0.05));
    });

    // 2. Sub-bass 808 kicks (drives the Bop-Bop analyzer strongly!)
    params.kickPattern.forEach((beatOffset) => {
      const t = barStart + beatOffset * beatDur;
      if (t >= params.duration) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(138, t);
      osc.frequency.exponentialRampToValueAtTime(bassFreq, t + 0.085);
      osc.frequency.exponentialRampToValueAtTime(Math.max(34, bassFreq * 0.85), t + 0.42);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.95, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.46);

      osc.connect(gain);
      gain.connect(compressor);
      osc.start(t);
      osc.stop(Math.min(params.duration, t + 0.48));
    });

    // 3. Crisp snare/clap on beats 2 & 4 (offsets 1 & 3)
    [1, 3].forEach((snareBeat) => {
      const t = barStart + snareBeat * beatDur;
      if (t >= params.duration) return;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 1850;
      bandpass.Q.value = 1.1;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      src.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(compressor);
      src.start(t);
      src.stop(Math.min(params.duration, t + 0.18));
    });

    // 4. Hi-hats
    const steps = 4 * params.hatDensity;
    for (let s = 0; s < steps; s++) {
      const t = barStart + (s / params.hatDensity) * beatDur;
      if (t >= params.duration) break;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 7200;

      const gain = ctx.createGain();
      const accent = s % 2 === 0 ? 0.08 : 0.04;
      gain.gain.setValueAtTime(accent, t);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(compressor);
      src.start(t);
      src.stop(Math.min(params.duration, t + 0.05));
    }

    // 5. Shimmering pluck arpeggio accent
    [0, 1.5, 2.5, 3.25].forEach((offset, idx) => {
      const t = barStart + offset * beatDur;
      if (t >= params.duration) return;
      const noteFreq = chord[(idx + bar) % chord.length] * 2;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(noteFreq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.32);
      osc.connect(gain);
      gain.connect(compressor);
      osc.start(t);
      osc.stop(Math.min(params.duration, t + 0.34));
    });
  }

  const rendered = await ctx.startRendering();
  const blob = encodeWavFromAudioBuffer(rendered);
  const url = URL.createObjectURL(blob);
  const peaks = extractPeaksFromBuffer(rendered, 96);

  return { blob, url, duration: rendered.duration, peaks };
}

export function extractPeaksFromBuffer(buffer: AudioBuffer, bars = 96): number[] {
  const data = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(data.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    let sumSq = 0;
    const step = Math.max(1, Math.floor(blockSize / 64));
    let count = 0;
    for (let j = 0; j < blockSize && start + j < data.length; j += step) {
      const v = data[start + j];
      sumSq += v * v;
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    peaks.push(rms);
    if (rms > maxPeak) maxPeak = rms;
  }

  return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}

export async function extractPeaksFromBlob(blob: Blob, bars = 96): Promise<{
  peaks: number[];
  duration: number;
}> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const peaks = extractPeaksFromBuffer(decoded, bars);
    return { peaks, duration: decoded.duration };
  } finally {
    await ctx.close();
  }
}
