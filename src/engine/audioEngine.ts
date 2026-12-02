/**
 * Real-time Web Audio API Analysis & MediaRecorder Stream Routing Engine.
 * Connects an HTMLAudioElement once to AudioContext -> AnalyserNode -> speakers + MediaStreamDestination
 * so both live canvas animation and exported WebM video share the exact synchronized audio track.
 */

export interface AudioMetrics {
  bass: number; // 0..1 smoothed sub-bass + kick energy
  beatImpulse: number; // 0..1 sharp transient punch on beat hits
  mid: number; // 0..1 vocal/mid energy
  treble: number; // 0..1 hi-hat/sparkle energy
  spectrum: number[]; // 48 normalized bars 0..1
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private monitorGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256));
  private connectedEl: HTMLAudioElement | null = null;

  private smoothedBass = 0;
  private prevBass = 0;
  private beatImpulse = 0;

  ensureConnected(audioEl: HTMLAudioElement): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.monitorGain = this.ctx.createGain();
      this.monitorGain.gain.value = 1;

      this.streamDest = this.ctx.createMediaStreamDestination();

      this.analyser.connect(this.monitorGain);
      this.monitorGain.connect(this.ctx.destination);
      this.analyser.connect(this.streamDest);
    }

    if (this.connectedEl !== audioEl && this.ctx && this.analyser) {
      if (this.sourceNode) {
        try {
          this.sourceNode.disconnect();
        } catch {
          // ignore disconnect errors
        }
      }
      this.sourceNode = this.ctx.createMediaElementSource(audioEl);
      this.sourceNode.connect(this.analyser);
      this.connectedEl = audioEl;
    }
  }

  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
  }

  setMonitorMuted(muted: boolean): void {
    if (this.monitorGain && this.ctx) {
      this.monitorGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  getCaptureAudioStream(): MediaStream | null {
    return this.streamDest ? this.streamDest.stream : null;
  }

  sample(isPlaying: boolean): AudioMetrics {
    const spectrum: number[] = new Array(48).fill(0);

    if (!this.analyser || !isPlaying) {
      this.smoothedBass *= 0.88;
      this.beatImpulse *= 0.85;
      return {
        bass: this.smoothedBass,
        beatImpulse: this.beatImpulse,
        mid: 0,
        treble: 0,
        spectrum,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);

    // Sub-bass & kick bins (roughly 20Hz - 180Hz for 44.1kHz / 512 FFT -> bins 0..4)
    let bassSum = 0;
    const bassBins = 5;
    for (let i = 0; i < bassBins; i++) {
      bassSum += this.freqData[i] / 255;
    }
    const rawBass = Math.min(1, (bassSum / bassBins) * 1.15);

    // Mid bins (5..26)
    let midSum = 0;
    for (let i = 5; i < 26; i++) {
      midSum += this.freqData[i] / 255;
    }
    const mid = Math.min(1, midSum / 21);

    // Treble bins (26..70)
    let trebleSum = 0;
    for (let i = 26; i < 70; i++) {
      trebleSum += this.freqData[i] / 255;
    }
    const treble = Math.min(1, trebleSum / 44);

    // Detect sharp upward kick transient for snappy "Bop-Bop" pop
    const delta = rawBass - this.prevBass;
    if (delta > 0.06 && rawBass > 0.32) {
      this.beatImpulse = Math.min(1, this.beatImpulse + delta * 3.1);
    } else {
      this.beatImpulse *= 0.82;
    }
    this.prevBass = rawBass;

    this.smoothedBass = this.smoothedBass * 0.62 + rawBass * 0.38;

    for (let i = 0; i < 48; i++) {
      const binIdx = Math.min(this.freqData.length - 1, Math.floor(i * 1.8));
      spectrum[i] = this.freqData[binIdx] / 255;
    }

    return {
      bass: this.smoothedBass,
      beatImpulse: this.beatImpulse,
      mid,
      treble,
      spectrum,
    };
  }
}
