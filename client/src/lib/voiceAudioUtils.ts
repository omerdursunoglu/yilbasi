/**
 * WebRTC Opus SDP & düşük gecikme ses yardımcı fonksiyonları.
 * Discord benzeri 48kHz / 64kbps / 20ms / In-Band FEC / DTX yapılandırması uygular.
 */

const OPUS_PARAMS: Record<string, string> = {
  maxaveragebitrate: '64000',
  useinbandfec: '1',
  usedtx: '1',
  ptime: '20',
  minptime: '10',
  maxptime: '20',
  stereo: '0',
  'sprop-stereo': '0',
};

/**
 * SDP içindeki Opus fmtp satırını düşük gecikmeli ve yüksek kaliteli ses için optimize eder.
 */
export function tuneOpusSdp(sdp: string): string {
  if (!sdp) return sdp;

  const lines = sdp.split(/\r?\n/);
  const opusPayloads = new Set<string>();

  for (const line of lines) {
    const match = /^a=rtpmap:(\d+)\s+opus\/48000/i.exec(line);
    if (match?.[1]) {
      opusPayloads.add(match[1]);
    }
  }

  if (opusPayloads.size === 0) return sdp;

  const updated = lines.map((line) => {
    const fmtpMatch = /^a=fmtp:(\d+)\s+(.*)$/i.exec(line);
    if (!fmtpMatch?.[1] || !opusPayloads.has(fmtpMatch[1])) {
      return line;
    }

    const payloadType = fmtpMatch[1];
    const existingParams = new Map<string, string>();
    for (const part of (fmtpMatch[2] ?? '').split(';')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) {
        existingParams.set(trimmed, '');
      } else {
        existingParams.set(trimmed.slice(0, eqIdx).trim(), trimmed.slice(eqIdx + 1).trim());
      }
    }

    for (const [key, val] of Object.entries(OPUS_PARAMS)) {
      existingParams.set(key, val);
    }

    const serialized = Array.from(existingParams.entries())
      .map(([k, v]) => (v === '' ? k : `${k}=${v}`))
      .join(';');

    return `a=fmtp:${payloadType} ${serialized}`;
  });

  // Opus codec bulunup fmtp satırı yoksa ilk rtpmap:opus satırının altına ekle
  const hasFmtpForAll = Array.from(opusPayloads).every((pt) =>
    updated.some((l) => l.startsWith(`a=fmtp:${pt} `))
  );

  if (!hasFmtpForAll) {
    const result: string[] = [];
    for (const line of updated) {
      result.push(line);
      const rtpmapMatch = /^a=rtpmap:(\d+)\s+opus\/48000/i.exec(line);
      if (rtpmapMatch?.[1] && opusPayloads.has(rtpmapMatch[1])) {
        const pt = rtpmapMatch[1];
        if (!updated.some((l) => l.startsWith(`a=fmtp:${pt} `))) {
          const serialized = Object.entries(OPUS_PARAMS)
            .map(([k, v]) => `${k}=${v}`)
            .join(';');
          result.push(`a=fmtp:${pt} ${serialized}`);
        }
      }
    }
    return result.join('\r\n');
  }

  return updated.join('\r\n');
}

/**
 * RTCRtpReceiver üzerinde desteklenen en düşük gecikmeli playout hedefini ayarlar.
 */
export function applyLowLatencyPlayout(receiver: RTCRtpReceiver): void {
  const rec = receiver as RTCRtpReceiver & {
    playoutDelayHint?: number;
    jitterBufferTarget?: number;
  };
  try {
    if ('playoutDelayHint' in rec) {
      rec.playoutDelayHint = 0.02; // 20ms
    }
  } catch {
    // Desteklenmeyen tarayıcılarda sessizce geç
  }
  try {
    if ('jitterBufferTarget' in rec) {
      rec.jitterBufferTarget = 20; // 20ms
    }
  } catch {
    // Desteklenmeyen tarayıcılarda sessizce geç
  }
}

/**
 * RTCRtpSender üzerinden Opus ses bit hızını (64 kbps) ayarlar.
 */
export async function applyAudioSenderBitrate(sender: RTCRtpSender, maxBitrate = 64000): Promise<void> {
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    let changed = false;
    for (const enc of params.encodings) {
      if (enc.maxBitrate !== maxBitrate) {
        enc.maxBitrate = maxBitrate;
        changed = true;
      }
    }
    if (changed) {
      await sender.setParameters(params);
    }
  } catch {
    // Bazı tarayıcılarda setParameters kısıtlı olabilir
  }
}
