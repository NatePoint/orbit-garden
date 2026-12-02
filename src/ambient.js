/** A soft, locally synthesized drone. Nothing is loaded or played until requested. */
export class AmbientSound {
  constructor(AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext) {
    this.AudioContextClass = AudioContextClass;
    this.context = null;
    this.nodes = [];
    this.master = null;
  }

  async start() {
    if (this.context) return;
    if (!this.AudioContextClass) throw new Error('Web Audio is unavailable');
    const context = new this.AudioContextClass();
    try {
      const master = context.createGain();
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      master.gain.setValueAtTime(0, context.currentTime);
      master.gain.linearRampToValueAtTime(0.035, context.currentTime + 1.2);
      filter.connect(master);
      master.connect(context.destination);
      const nodes = [];
      for (const [frequency, level] of [[110, 0.20], [164.8138, 0.13], [220, 0.07]]) {
        const oscillator = context.createOscillator();
        const voice = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        voice.gain.value = level;
        oscillator.connect(voice);
        voice.connect(filter);
        oscillator.start();
        nodes.push(oscillator);
      }
      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 0.004;
      lfo.connect(lfoGain);
      lfoGain.connect(master.gain);
      lfo.start();
      nodes.push(lfo);
      await context.resume();
      this.context = context;
      this.nodes = nodes;
      this.master = master;
    } catch (error) {
      await context.close().catch(() => {});
      throw error;
    }
  }

  stop() {
    if (!this.context) return;
    const context = this.context;
    const now = context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 0.25);
    for (const node of this.nodes) node.stop(now + 0.3);
    setTimeout(() => context.close().catch(() => {}), 400);
    this.context = null;
    this.nodes = [];
    this.master = null;
  }
}
