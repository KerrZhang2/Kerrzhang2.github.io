// Gentle Web Audio API crystalline celesta music box + custom MP3/M4A BGM support.
// Zero external audio URLs; works 100% offline on iOS Safari & Android Chrome.

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
  C6: 1046.50,
  G3: 196.00, A3: 220.00, B3: 246.94, F3: 174.61, C3: 130.81
};

// Tender music-box arrangement of Silent Night (3/4 lullaby tempo)
const MELODY = [
  { n: 'G4', b: 'C4', d: 1.5 }, { n: 'A4', d: 0.5 }, { n: 'G4', d: 1.0 },
  { n: 'E4', b: 'C4', d: 3.0 },
  { n: 'G4', b: 'C4', d: 1.5 }, { n: 'A4', d: 0.5 }, { n: 'G4', d: 1.0 },
  { n: 'E4', b: 'C4', d: 3.0 },
  { n: 'D5', b: 'G3', d: 2.0 }, { n: 'D5', d: 1.0 },
  { n: 'B4', b: 'G3', d: 3.0 },
  { n: 'C5', b: 'C4', d: 2.0 }, { n: 'C5', d: 1.0 },
  { n: 'G4', b: 'C4', d: 3.0 },
  { n: 'A4', b: 'F3', d: 2.0 }, { n: 'A4', d: 1.0 },
  { n: 'C5', b: 'F3', d: 1.5 }, { n: 'B4', d: 0.5 }, { n: 'A4', d: 1.0 },
  { n: 'G4', b: 'C4', d: 1.5 }, { n: 'A4', d: 0.5 }, { n: 'G4', d: 1.0 },
  { n: 'E4', b: 'C4', d: 3.0 },
  { n: 'A4', b: 'F3', d: 2.0 }, { n: 'A4', d: 1.0 },
  { n: 'C5', b: 'F3', d: 1.5 }, { n: 'B4', d: 0.5 }, { n: 'A4', d: 1.0 },
  { n: 'G4', b: 'C4', d: 1.5 }, { n: 'A4', d: 0.5 }, { n: 'G4', d: 1.0 },
  { n: 'E4', b: 'C4', d: 3.0 },
  { n: 'D5', b: 'G3', d: 2.0 }, { n: 'D5', d: 1.0 },
  { n: 'F5', b: 'G3', d: 1.5 }, { n: 'D5', d: 0.5 }, { n: 'B4', d: 1.0 },
  { n: 'C5', b: 'C4', d: 3.0 },
  { n: 'E5', b: 'C4', d: 3.0 },
  { n: 'C5', b: 'G3', d: 1.5 }, { n: 'G4', d: 0.5 }, { n: 'E4', d: 1.0 },
  { n: 'G4', b: 'G3', d: 1.5 }, { n: 'F4', d: 0.5 }, { n: 'D4', d: 1.0 },
  { n: 'C4', b: 'C3', d: 4.5 }
];

export class ChristmasAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.stepIdx = 0;
    this.timerId = null;
    this.customAudio = null;
    this.customUrl = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
  }

  playBellNote(freq, durationSec, volume = 0.22) {
    if (!this.ctx || !freq) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.14;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(1.2, durationSec * 1.45));

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    const stopTime = now + Math.max(1.3, durationSec * 1.5);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
  }

  scheduleNext() {
    if (!this.isPlaying || this.customAudio) return;
    const beatSec = 0.56;
    const item = MELODY[this.stepIdx % MELODY.length];
    this.stepIdx = (this.stepIdx + 1) % MELODY.length;

    const dur = item.d * beatSec;
    this.playBellNote(NOTE_FREQ[item.n], dur, 0.24);
    if (item.b) {
      this.playBellNote(NOTE_FREQ[item.b], dur * 1.35, 0.13);
    }

    this.timerId = window.setTimeout(() => this.scheduleNext(), dur * 1000);
  }

  setCustomAudioBlob(blob) {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
      this.customUrl = null;
    }
    if (blob) {
      this.customUrl = URL.createObjectURL(blob);
      const audio = new Audio(this.customUrl);
      audio.loop = true;
      audio.volume = 0.65;
      audio.playsInline = true;
      audio.setAttribute('playsinline', '');
      this.customAudio = audio;
      if (this.isPlaying) {
        clearTimeout(this.timerId);
        audio.play().catch(() => {});
      }
    } else if (this.isPlaying) {
      this.ensureContext();
      this.scheduleNext();
    }
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    if (this.customAudio) {
      this.customAudio.play().catch(() => {});
    } else {
      this.ensureContext();
      this.scheduleNext();
    }
  }

  stop() {
    this.isPlaying = false;
    clearTimeout(this.timerId);
    if (this.customAudio) {
      this.customAudio.pause();
    }
  }
}
