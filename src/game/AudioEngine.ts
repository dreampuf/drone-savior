export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private rotorGain: GainNode | null = null;
  private rotorA: OscillatorNode | null = null;
  private rotorB: OscillatorNode | null = null;
  private muted = false;
  private paused = false;

  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.18;
    this.master.connect(this.context.destination);

    this.rotorGain = this.context.createGain();
    this.rotorGain.gain.value = 0.075;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    this.rotorGain.connect(filter);
    filter.connect(this.master);

    this.rotorA = this.context.createOscillator();
    this.rotorA.type = 'sawtooth';
    this.rotorA.frequency.value = 72;
    this.rotorA.connect(this.rotorGain);
    this.rotorA.start();

    this.rotorB = this.context.createOscillator();
    this.rotorB.type = 'square';
    this.rotorB.frequency.value = 144;
    const upperGain = this.context.createGain();
    upperGain.gain.value = 0.055;
    this.rotorB.connect(upperGain);
    upperGain.connect(this.rotorGain);
    this.rotorB.start();
  }

  setFlightLoad(load: number): void {
    if (!this.context || !this.rotorA || !this.rotorB || !this.rotorGain) return;
    const now = this.context.currentTime;
    const normalized = Math.max(0, Math.min(1, load));
    this.rotorA.frequency.setTargetAtTime(68 + normalized * 38, now, 0.08);
    this.rotorB.frequency.setTargetAtTime(136 + normalized * 76, now, 0.08);
    this.rotorGain.gain.setTargetAtTime(0.055 + normalized * 0.055, now, 0.12);
  }

  cue(kind: 'checkpoint' | 'rescue' | 'warning' | 'complete'): void {
    if (!this.context || !this.master || this.muted || this.paused) return;
    const now = this.context.currentTime;
    const notes = kind === 'rescue'
      ? [523, 659, 784]
      : kind === 'checkpoint'
        ? [660, 880]
        : kind === 'complete'
          ? [392, 523, 659, 784]
          : [180, 150];
    notes.forEach((frequency, index) => {
      const oscillator = this.context!.createOscillator();
      const gain = this.context!.createGain();
      oscillator.type = kind === 'warning' ? 'square' : 'sine';
      oscillator.frequency.value = frequency;
      const start = now + index * 0.09;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(kind === 'warning' ? 0.14 : 0.1, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      oscillator.connect(gain);
      gain.connect(this.master!);
      oscillator.start(start);
      oscillator.stop(start + 0.18);
    });
  }

  rescueVoice(subject: 'human' | 'dog' | 'cow', mood: 'happy' | 'angry' | 'thanks'): void {
    if (this.muted || this.paused) return;
    if (subject === 'human') {
      if (!('speechSynthesis' in window)) return;
      const phrases = {
        happy: '太好了，得救了！',
        angry: '哎呀！小心一点！',
        thanks: '谢谢你救了我！',
      } as const;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(phrases[mood]);
      utterance.lang = 'zh-CN';
      utterance.rate = mood === 'angry' ? 1.18 : 1.02;
      utterance.pitch = mood === 'happy' ? 1.14 : mood === 'angry' ? 0.9 : 1.04;
      utterance.volume = 0.82;
      window.speechSynthesis.speak(utterance);
      return;
    }
    this.animalVoice(subject, mood);
  }

  private animalVoice(subject: 'dog' | 'cow', mood: 'happy' | 'angry' | 'thanks'): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const cow = subject === 'cow';
    const patterns = mood === 'happy'
      ? cow ? [1, 1.16] : [1.15, 1.42, 1.25]
      : mood === 'angry'
        ? cow ? [1.2, 0.82] : [0.82, 0.68, 0.76]
        : cow ? [1, 0.92, 1.08] : [1.08, 1.32];
    const baseFrequency = cow ? 82 : 165;
    const noteDuration = cow ? 0.42 : mood === 'angry' ? 0.18 : 0.12;
    const gap = cow ? 0.3 : mood === 'angry' ? 0.16 : 0.2;

    patterns.forEach((ratio, index) => {
      const start = now + index * gap;
      const oscillator = this.context!.createOscillator();
      const overtone = this.context!.createOscillator();
      const filter = this.context!.createBiquadFilter();
      const gain = this.context!.createGain();
      oscillator.type = 'sawtooth';
      overtone.type = 'sine';
      oscillator.frequency.setValueAtTime(baseFrequency * ratio, start);
      oscillator.frequency.exponentialRampToValueAtTime(
        baseFrequency * ratio * (mood === 'angry' ? 0.72 : 0.9),
        start + noteDuration,
      );
      overtone.frequency.value = baseFrequency * ratio * (cow ? 2.05 : 3.2);
      filter.type = 'bandpass';
      filter.frequency.value = cow ? 240 : mood === 'angry' ? 420 : 720;
      filter.Q.value = cow ? 1.4 : 1.8;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(mood === 'angry' ? 0.18 : 0.12, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + noteDuration);
      oscillator.connect(filter);
      overtone.connect(filter);
      filter.connect(gain);
      gain.connect(this.master!);
      oscillator.start(start);
      overtone.start(start);
      oscillator.stop(start + noteDuration + 0.02);
      overtone.stop(start + noteDuration + 0.02);
    });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.18, this.context.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.context) return;
    if (paused) {
      void this.context.suspend();
      if ('speechSynthesis' in window) window.speechSynthesis.pause();
    } else {
      void this.context.resume();
      if ('speechSynthesis' in window) window.speechSynthesis.resume();
    }
  }

  stop(): void {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.rotorA?.stop();
    this.rotorB?.stop();
    void this.context?.close();
    this.context = null;
    this.master = null;
    this.rotorGain = null;
    this.rotorA = null;
    this.rotorB = null;
  }
}
