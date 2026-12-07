class PcmDownsampleProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.frameSize = 640; // 40ms @ 16kHz
    this.outBuffer = new Int16Array(this.frameSize);
    this.outIndex = 0;
    this.phase = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }

    const channel = input[0];
    const ratio = sampleRate / this.targetRate;

    while (this.phase < channel.length) {
      const idx = Math.floor(this.phase);
      const frac = this.phase - idx;
      const s0 = channel[idx] || 0;
      const s1 = idx + 1 < channel.length ? channel[idx + 1] : s0;
      const sample = s0 + (s1 - s0) * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      this.outBuffer[this.outIndex++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;

      if (this.outIndex >= this.frameSize) {
        let sumSq = 0;
        for (let i = 0; i < this.frameSize; i++) {
          const norm = this.outBuffer[i] / 32768;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / this.frameSize);
        const copy = new Int16Array(this.outBuffer);
        this.port.postMessage({ buffer: copy.buffer, rms }, [copy.buffer]);
        this.outIndex = 0;
      }

      this.phase += ratio;
    }

    this.phase -= channel.length;
    return true;
  }
}

registerProcessor('pcm-downsample-processor', PcmDownsampleProcessor);
