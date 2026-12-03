type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export class SoundController {
  private context: AudioContext | null = null;
  private enabled = false;

  get isEnabled(): boolean {
    return this.enabled;
  }

  async toggle(): Promise<boolean> {
    this.enabled = !this.enabled;
    if (this.enabled) {
      const AudioCtor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
      if (AudioCtor) {
        try {
          this.context ??= new AudioCtor();
          await this.context.resume();
        } catch {
          this.enabled = false;
        }
      } else {
        this.enabled = false;
      }
    }
    if (this.enabled) {
      this.tone(568, 0.12, 0.035);
    }
    return this.enabled;
  }

  tone(frequency: number, length: number, volume: number, delay = 0): void {
    if (!this.enabled || !this.context || this.context.state !== 'running') return;
    const when = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, when);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(when);
    oscillator.stop(when + length + 0.01);
  }

  dispose(): void {
    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch(() => {});
    }
    this.context = null;
    this.enabled = false;
  }
}
