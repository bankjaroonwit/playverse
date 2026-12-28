import { audioContext, unlockAudio } from '@/core/services/audio';
import { mixDown, type Clip } from './logic';

/**
 * Recording and playing one voice clip. Everything stays in memory on this phone:
 * nothing is saved or sent anywhere.
 */
export type MicError = 'denied' | 'missing';

export interface Recording {
  /** Loudness right now, 0–1. */
  level(): number;
  /** Stop and return what was said. */
  stop(): Promise<Clip>;
  /** Throw it away. */
  cancel(): void;
}

export async function record(): Promise<Recording> {
  const c = audioContext();
  if (!c || typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia)
    throw new Error('missing' satisfies MicError);
  void unlockAudio();
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    const kind: MicError = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'missing';
    throw new Error(kind, { cause: e });
  }
  // Letting go of the microphone matters: while it is open, iPhones play sound through the earpiece.
  const release = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const source = c.createMediaStreamSource(stream);
    const meter = c.createAnalyser();
    meter.fftSize = 512;
    source.connect(meter);
    const wave = new Uint8Array(meter.fftSize);
    const parts: Blob[] = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => resolve();
    });
    recorder.start();
    const close = () => {
      if (recorder.state !== 'inactive') recorder.stop();
      source.disconnect();
    };
    return {
      level() {
        meter.getByteTimeDomainData(wave);
        let top = 0;
        for (const v of wave) top = Math.max(top, Math.abs(v - 128) / 128);
        return top;
      },
      async stop() {
        close();
        await stopped;
        release();
        const bytes = await new Blob(parts, { type: recorder.mimeType }).arrayBuffer();
        if (!bytes.byteLength) return { samples: new Float32Array(0), rate: c.sampleRate };
        const buffer = await c.decodeAudioData(bytes);
        return {
          samples: mixDown(
            Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)),
          ),
          rate: buffer.sampleRate,
        };
      },
      cancel() {
        close();
        release();
      },
    };
  } catch (e) {
    release();
    throw new Error('missing' satisfies MicError, { cause: e });
  }
}

/** Play a clip; returns its length in ms and a way to stop it. */
export function playClip(clip: Clip, rate: number, cave: boolean): { ms: number; stop(): void } {
  const c = audioContext();
  if (!c || !clip.samples.length) return { ms: 0, stop: () => {} };
  void unlockAudio();
  const buffer = c.createBuffer(1, clip.samples.length, clip.rate);
  buffer.getChannelData(0).set(clip.samples);
  const source = c.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const out = c.createGain();
  source.connect(out).connect(c.destination);
  if (cave) {
    const delay = c.createDelay(1);
    const again = c.createGain();
    delay.delayTime.value = 0.19;
    again.gain.value = 0.5;
    out.connect(delay).connect(again).connect(delay);
    again.connect(c.destination);
  }
  source.start();
  return {
    ms: (clip.samples.length / clip.rate / rate) * 1000 + (cave ? 700 : 80),
    stop() {
      try {
        source.stop();
      } catch {
        /* already over */
      }
      out.gain.value = 0;
    },
  };
}
