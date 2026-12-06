export type AmbientPreset = "rain" | "brown" | "wind";

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private isPlaying = false;

  start(preset: AmbientPreset, volume = 0.35) {
    this.stop();
    if (typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Generate smooth brown/pink-filtered noise
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      if (preset === "brown") {
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      } else if (preset === "rain") {
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
        data[i] *= 1.8;
      } else {
        // soft wind
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.4;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = preset === "rain" ? "bandpass" : "lowpass";
    filter.frequency.value =
      preset === "brown" ? 320 : preset === "rain" ? 1100 : 520;
    filter.Q.value = preset === "rain" ? 0.6 : 0.7;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume)) * 0.45;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start();

    this.ctx = ctx;
    this.sourceNode = source;
    this.filterNode = filter;
    this.gainNode = gain;
    this.isPlaying = true;
  }

  setVolume(volume: number) {
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(
        Math.max(0, Math.min(1, volume)) * 0.45,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  stop() {
    try {
      this.sourceNode?.stop();
      this.sourceNode?.disconnect();
      this.filterNode?.disconnect();
      this.gainNode?.disconnect();
      if (this.ctx && this.ctx.state !== "closed") {
        void this.ctx.close();
      }
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.sourceNode = null;
    this.filterNode = null;
    this.gainNode = null;
    this.isPlaying = false;
  }

  getActive() {
    return this.isPlaying;
  }
}

export const ambientAudio = new AmbientAudioEngine();

let lastChimePlayedAt = 0;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
}

/**
 * Synthesizes a soothing, warm bell chime using the browser's Web Audio API
 * (zero external audio files).
 * - "study": gentle ascending harmonic triad (F5 -> A5 -> C6) signaling focus done
 * - "break": warm resolving two-note chime (A5 -> F5) signaling break done / session complete
 */
export function playPomodoroChime(phase: "study" | "break" = "study") {
  const nowMs = Date.now();
  if (nowMs - lastChimePlayedAt < 600) return;
  lastChimePlayedAt = nowMs;

  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.24, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // Warm, calming bell frequencies (Hz)
    const notes =
      phase === "study"
        ? [
            { freq: 523.25, delay: 0, duration: 1.35, gain: 0.7 }, // C5
            { freq: 659.25, delay: 0.18, duration: 1.45, gain: 0.65 }, // E5
            { freq: 783.99, delay: 0.36, duration: 1.75, gain: 0.6 }, // G5
          ]
        : [
            { freq: 659.25, delay: 0, duration: 1.3, gain: 0.65 }, // E5
            { freq: 587.33, delay: 0.2, duration: 1.35, gain: 0.6 }, // D5
            { freq: 523.25, delay: 0.4, duration: 1.85, gain: 0.7 }, // C5
          ];

    const startTime = ctx.currentTime + 0.02;

    for (const note of notes) {
      const t0 = startTime + note.delay;

      // Fundamental sine wave
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, t0);

      // Soft warm bell overtone (2x harmonic at low level)
      const overtone = ctx.createOscillator();
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(note.freq * 2, t0);

      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.0001, t0);
      noteGain.gain.linearRampToValueAtTime(note.gain, t0 + 0.025);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.duration);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.0001, t0);
      overtoneGain.gain.linearRampToValueAtTime(note.gain * 0.16, t0 + 0.015);
      overtoneGain.gain.exponentialRampToValueAtTime(
        0.0001,
        t0 + note.duration * 0.55
      );

      osc.connect(noteGain);
      overtone.connect(overtoneGain);
      noteGain.connect(masterGain);
      overtoneGain.connect(masterGain);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + note.duration + 0.05);
      overtone.stop(t0 + note.duration + 0.05);
    }

    // Automatically close context after chime finishes to avoid leaking audio resources
    window.setTimeout(() => {
      if (ctx.state !== "closed") {
        void ctx.close();
      }
    }, 2600);
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}
