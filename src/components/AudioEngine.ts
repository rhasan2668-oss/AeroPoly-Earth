/**
 * Web Audio API synthesizer for realistic procedurally generated drone motor hums.
 * Direct kinetic synthesis avoids bulky audio files and loads instantly.
 */
export class DroneAudioEngine {
  private ctx: AudioContext | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private isRunning = false;
  private isMuted = false;

  constructor() {
    // Lazy initialisation on first user interaction
  }

  public init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.setValueAtTime(320, this.ctx.currentTime); // filter annoying high squeals

      // Sub-harmonic oscillator 1 (Primary rotor hum - Sawtooth)
      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.setValueAtTime(55, this.ctx.currentTime); // low A

      // Twin-rotor oscillator 2 (Beating frequency offset - Triangle)
      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc2.frequency.setValueAtTime(57, this.ctx.currentTime); // slightly off-pitch for rotor beat

      // Connect nodes
      this.osc1.connect(this.filter);
      this.osc2.connect(this.filter);
      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.osc1.start();
      this.osc2.start();
      this.isRunning = true;
    } catch (e) {
      console.warn("Web Audio API not supported or blocked in this browser context:", e);
    }
  }

  public setMute(muted: boolean) {
    this.isMuted = muted;
    this.updateSoundValues(0, false);
  }

  /**
   * Modulates the synthetic motor hum parameters in real-time.
   * @param thrust Normalized level of drone acceleration (0.0 to 1.5)
   * @param isBoosting Active boost mode
   */
  public updateSoundValues(thrust: number, isBoosting: boolean) {
    if (!this.ctx || this.isMuted) {
      if (this.masterGain) {
        this.masterGain.gain.setValueAtTime(0, this.ctx ? this.ctx.currentTime : 0);
      }
      return;
    }

    // Keep audio context running
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const t = THREE_MathUtils_clamp(thrust, 0, 1.5);
    const targetFreqLeft = 52 + t * 45 + (isBoosting ? 25 : 0);
    const targetFreqRight = 54 + t * 47 + (isBoosting ? 28 : 0);
    const targetVolume = 0.08 + t * 0.12 + (isBoosting ? 0.05 : 0);

    const now = this.ctx.currentTime;
    
    if (this.osc1 && this.osc2 && this.masterGain && this.filter) {
      // Smooth frequency transitions
      this.osc1.frequency.setTargetAtTime(targetFreqLeft, now, 0.1);
      this.osc2.frequency.setTargetAtTime(targetFreqRight, now, 0.1);
      this.masterGain.gain.setTargetAtTime(targetVolume, now, 0.1);
      
      // Filter frequency widens at high speeds for airy noise profile
      this.filter.frequency.setTargetAtTime(280 + t * 240, now, 0.15);
    }
  }

  /**
   * Synthesizes an instantaneous scientific pulse sound upon clearing a checkpoint ring!
   */
  public playCheckpointBeep() {
    if (!this.ctx || this.isMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5 note
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12); // Sweep up to D6

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(now + 0.4);
    } catch {
      // fallback
    }
  }

  /**
   * Synthesizes an impact explosion crunch noise.
   */
  public playCrashImpact() {
    if (!this.ctx || this.isMuted) return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.4;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Fill with brown noise (low frequency rumbling)
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5; // Amplify
      }

      const noiseNode = this.ctx.createBufferSource();
      noiseNode.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.linearRampToValueAtTime(40, now + 0.3);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      noiseNode.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noiseNode.start();
    } catch {
      // fallback
    }
  }
}

// Simple Math clamp utility to avoid importing three standard libraries just for scalar filters
function THREE_MathUtils_clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
export const audioEngine = new DroneAudioEngine();
