class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 24000;
    this.frameSize = 480; // 20ms @ 24kHz (düşük gecikme)
    this.outBuffer = new Int16Array(this.frameSize);
    this.outIndex = 0;
    this.phase = 0;

    // Hafif arka plan gürültü azaltma (tarayıcı NS ile uyumlu, kelime başını kesmez)
    this.noiseFloor = 0.004;
    this.gateGain = 1.0;
    this.hangoverFrames = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }

    const channel = input[0];

    // Blok RMS hesapla ve arka plan gürültü kapısını yumuşak uygula
    let blockSq = 0;
    for (let i = 0; i < channel.length; i++) {
      const s = channel[i];
      blockSq += s * s;
    }
    const blockRms = Math.sqrt(blockSq / channel.length);

    if (blockRms < this.noiseFloor * 1.45) {
      this.noiseFloor = this.noiseFloor * 0.992 + blockRms * 0.008;
      if (this.noiseFloor < 0.002) this.noiseFloor = 0.002;
      if (this.noiseFloor > 0.035) this.noiseFloor = 0.035;
    }

    const speechThreshold = Math.max(0.009, this.noiseFloor * 2.2);
    if (blockRms >= speechThreshold) {
      this.hangoverFrames = 140; // ~380ms yumuşak kuyruk
    } else if (this.hangoverFrames > 0) {
      this.hangoverFrames--;
    }

    const targetGate = this.hangoverFrames > 0 ? 1.0 : 0.02;
    const ratio = sampleRate / this.targetRate;

    while (this.phase < channel.length) {
      const idx = Math.floor(this.phase);
      const frac = this.phase - idx;
      const s0 = channel[idx] || 0;
      const s1 = idx + 1 < channel.length ? channel[idx + 1] : s0;
      const rawSample = s0 + (s1 - s0) * frac;

      // Çıtırtısız yumuşak kazanç geçişi
      this.gateGain += (targetGate - this.gateGain) * 0.012;
      const gated = rawSample * this.gateGain;
      const clamped = Math.max(-0.98, Math.min(0.98, gated));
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

registerProcessor('pcm-downsample-processor', PcmCaptureProcessor);
