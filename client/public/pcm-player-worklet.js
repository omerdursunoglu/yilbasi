class PcmPlayerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.inputRate = 24000;
    this.capacity = 24000; // 1 saniye ring buffer
    this.peers = new Map();

    this.port.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg) return;

      if (msg.type === 'push' && msg.peerId && msg.samples) {
        let state = this.peers.get(msg.peerId);
        if (!state) {
          state = {
            ring: new Float32Array(this.capacity),
            writePos: 0,
            readPos: 0,
            available: 0,
            started: false,
            phase: 0,
            lastSample: 0,
            prevSample: 0,
            curSample: 0,
          };
          this.peers.set(msg.peerId, state);
        }

        const samples = new Float32Array(msg.samples);
        // Gecikme 140ms'yi aşarsa eski paketleri atlayarak düşük gecikmeli senkronu koru
        const maxBuffered = Math.floor(this.inputRate * 0.14);
        if (state.available + samples.length > maxBuffered) {
          const drop = state.available + samples.length - Math.floor(this.inputRate * 0.06);
          if (drop > 0 && drop <= state.available) {
            state.readPos = (state.readPos + drop) % this.capacity;
            state.available -= drop;
          }
        }

        for (let i = 0; i < samples.length; i++) {
          if (state.available >= this.capacity) {
            state.readPos = (state.readPos + 1) % this.capacity;
            state.available--;
          }
          state.ring[state.writePos] = samples[i];
          state.writePos = (state.writePos + 1) % this.capacity;
          state.available++;
        }
      } else if (msg.type === 'remove' && msg.peerId) {
        this.peers.delete(msg.peerId);
      } else if (msg.type === 'clear') {
        this.peers.clear();
      }
    };
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || !output[0]) return true;

    const outL = output[0];
    const outR = output[1];
    outL.fill(0);
    if (outR) outR.fill(0);

    const step = this.inputRate / sampleRate;
    const minStartSamples = Math.floor(this.inputRate * 0.04); // 40ms düşük gecikmeli jitter tamponu

    for (const state of this.peers.values()) {
      if (!state.started) {
        if (state.available < minStartSamples) {
          continue;
        }
        state.started = true;
        state.prevSample = state.ring[state.readPos];
        state.readPos = (state.readPos + 1) % this.capacity;
        state.available--;
        state.curSample = state.ring[state.readPos];
        state.readPos = (state.readPos + 1) % this.capacity;
        state.available--;
        state.phase = 0;
      }

      for (let i = 0; i < outL.length; i++) {
        if (state.available <= 0) {
          // Tampon boşaldıysa çıtırtısız yumuşak sönümleme uygula ve yeniden doldurmayı bekle
          state.lastSample *= 0.92;
          outL[i] += state.lastSample;
          state.started = false;
          continue;
        }

        state.phase += step;
        while (state.phase >= 1.0) {
          state.phase -= 1.0;
          state.prevSample = state.curSample;
          if (state.available > 0) {
            state.curSample = state.ring[state.readPos];
            state.readPos = (state.readPos + 1) % this.capacity;
            state.available--;
          } else {
            state.curSample *= 0.92;
          }
        }

        const sample = state.prevSample + (state.curSample - state.prevSample) * state.phase;
        state.lastSample = sample;
        outL[i] += sample;
      }
    }

    // Soft limiter ile çoklu konuşmacıda dijital kırpma (çıtırtı) önle
    for (let i = 0; i < outL.length; i++) {
      let s = outL[i];
      if (s > 0.95 || s < -0.95) {
        s = Math.tanh(s);
      }
      outL[i] = s;
      if (outR) outR[i] = s;
    }

    return true;
  }
}

registerProcessor('pcm-player-processor', PcmPlayerProcessor);
