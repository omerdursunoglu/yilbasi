import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ActionAck, VoicePeerPublic } from '@yilbasi/shared';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

type VoiceSignalIncoming =
  | { from: string; kind: 'offer'; sdp: { type: 'offer'; sdp: string } }
  | { from: string; kind: 'answer'; sdp: { type: 'answer'; sdp: string } }
  | { from: string; kind: 'ice'; candidate: RTCIceCandidateInit };

export interface RemoteVoiceStream {
  peerId: string;
  stream: MediaStream;
}

interface UseVoiceChatOptions {
  socket: Socket | null;
  connected: boolean;
  canAccessStage: boolean;
  onToast: (type: 'info' | 'error' | 'warning' | 'success', text: string) => void;
}

export function useVoiceChat({
  socket,
  connected,
  canAccessStage,
  onToast,
}: UseVoiceChatOptions) {
  const [voicePeers, setVoicePeers] = useState<VoicePeerPublic[]>([]);
  const [inVoice, setInVoice] = useState(false);
  const [selfPeerId, setSelfPeerId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isListenOnly, setIsListenOnly] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<RemoteVoiceStream[]>([]);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});
  const [localPeerMuteMap, setLocalPeerMuteMap] = useState<Record<string, boolean>>({});
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const inVoiceRef = useRef(false);
  const isMutedRef = useRef(false);
  const isListenOnlyRef = useRef(false);
  const selfPeerIdRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteStreamsMapRef = useRef<Map<string, MediaStream>>(new Map());

  const analyserCtxRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<
    Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; data: Uint8Array<ArrayBuffer> }>
  >(new Map());

  const syncRemoteStreamsState = useCallback(() => {
    setRemoteStreams(
      Array.from(remoteStreamsMapRef.current.entries()).map(([peerId, stream]) => ({
        peerId,
        stream,
      }))
    );
  }, []);

  const unregisterAnalyser = useCallback((peerKey: string) => {
    const entry = analysersRef.current.get(peerKey);
    if (entry) {
      try {
        entry.source.disconnect();
        entry.analyser.disconnect();
      } catch {
        // Ses düğümü zaten ayrılmış olabilir
      }
      analysersRef.current.delete(peerKey);
    }
    setSpeakingMap((prev) => {
      if (!(peerKey in prev)) return prev;
      const next = { ...prev };
      delete next[peerKey];
      return next;
    });
  }, []);

  const registerAnalyser = useCallback((peerKey: string, stream: MediaStream) => {
    if (typeof window === 'undefined') return;
    if (stream.getAudioTracks().length === 0) return;

    try {
      if (!analyserCtxRef.current || analyserCtxRef.current.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        analyserCtxRef.current = new AudioCtx();
      }
      const ctx = analyserCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      unregisterAnalyser(peerKey);
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      analysersRef.current.set(peerKey, { analyser, source, data });
    } catch {
      // Ses seviyesi analizi desteklenmiyorsa sesli iletişimi engelleme
    }
  }, [unregisterAnalyser]);

  const closePeerConnection = useCallback(
    (peerId: string) => {
      const pc = pcsRef.current.get(peerId);
      if (pc) {
        try {
          pc.onicecandidate = null;
          pc.ontrack = null;
          pc.onconnectionstatechange = null;
          pc.close();
        } catch {
          // Zaten kapalı
        }
        pcsRef.current.delete(peerId);
      }
      pendingIceRef.current.delete(peerId);
      if (remoteStreamsMapRef.current.delete(peerId)) {
        syncRemoteStreamsState();
      }
      unregisterAnalyser(peerId);
    },
    [syncRemoteStreamsState, unregisterAnalyser]
  );

  const cleanupAllVoice = useCallback(
    (notifyServer: boolean) => {
      if (notifyServer && socket && socket.connected && inVoiceRef.current) {
        socket.emit('voice:leave', {});
      }

      for (const peerId of Array.from(pcsRef.current.keys())) {
        closePeerConnection(peerId);
      }

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          track.stop();
        }
        localStreamRef.current = null;
      }

      unregisterAnalyser('__self__');
      if (analyserCtxRef.current && analyserCtxRef.current.state !== 'closed') {
        void analyserCtxRef.current.close().catch(() => {});
        analyserCtxRef.current = null;
      }

      inVoiceRef.current = false;
      isMutedRef.current = false;
      isListenOnlyRef.current = false;
      selfPeerIdRef.current = null;

      setInVoice(false);
      setIsMuted(false);
      setIsListenOnly(false);
      setSelfPeerId(null);
      setSpeakingMap({});
      setAutoplayBlocked(false);
    },
    [socket, closePeerConnection, unregisterAnalyser]
  );

  const createPeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(remotePeerId);
      if (existing) {
        return existing;
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcsRef.current.set(remotePeerId, pc);

      const localStream = localStreamRef.current;
      if (localStream) {
        for (const track of localStream.getAudioTracks()) {
          pc.addTrack(track, localStream);
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (!event.candidate || !socket || !socket.connected) return;
        const cand = event.candidate.toJSON();
        socket.emit('voice:signal', {
          kind: 'ice',
          to: remotePeerId,
          candidate: {
            candidate: cand.candidate ?? '',
            sdpMid: cand.sdpMid ?? null,
            sdpMLineIndex: cand.sdpMLineIndex ?? null,
            usernameFragment: cand.usernameFragment ?? null,
          },
        });
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        remoteStreamsMapRef.current.set(remotePeerId, stream);
        syncRemoteStreamsState();
        registerAnalyser(remotePeerId, stream);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerConnection(remotePeerId);
        }
      };

      return pc;
    },
    [socket, syncRemoteStreamsState, registerAnalyser, closePeerConnection]
  );

  // Ses seviyesi (kim konuşuyor) takip döngüsü
  useEffect(() => {
    if (!inVoice) return;
    const timer = setInterval(() => {
      const next: Record<string, boolean> = {};
      for (const [key, entry] of analysersRef.current.entries()) {
        if (key === '__self__' && (isMutedRef.current || isListenOnlyRef.current)) {
          if (selfPeerIdRef.current) next[selfPeerIdRef.current] = false;
          continue;
        }
        entry.analyser.getByteTimeDomainData(entry.data);
        let sumSq = 0;
        for (let i = 0; i < entry.data.length; i++) {
          const v = (entry.data[i]! - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / entry.data.length);
        const targetId = key === '__self__' ? selfPeerIdRef.current : key;
        if (targetId) {
          next[targetId] = rms > 0.025;
        }
      }
      setSpeakingMap(next);
    }, 140);
    return () => clearInterval(timer);
  }, [inVoice]);

  // Socket olaylarını dinle
  useEffect(() => {
    if (!socket) return;

    const onPeers = (payload: { peers?: VoicePeerPublic[] }) => {
      setVoicePeers(Array.isArray(payload?.peers) ? payload.peers : []);
    };

    const onPeerLeft = (payload: { peerId?: string }) => {
      if (payload?.peerId) {
        closePeerConnection(payload.peerId);
      }
    };

    const onKicked = (payload: { reason?: string }) => {
      cleanupAllVoice(false);
      onToast('warning', payload?.reason ?? 'Sesli sohbetten çıkarıldınız.');
    };

    const onSignal = async (payload: VoiceSignalIncoming) => {
      if (!inVoiceRef.current || !payload?.from) return;
      const from = payload.from;

      try {
        if (payload.kind === 'offer') {
          const pc = createPeerConnection(from);
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const queued = pendingIceRef.current.get(from) ?? [];
          pendingIceRef.current.delete(from);
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (answer.sdp) {
            socket.emit('voice:signal', {
              kind: 'answer',
              to: from,
              sdp: { type: 'answer', sdp: answer.sdp },
            });
          }
        } else if (payload.kind === 'answer') {
          const pc = pcsRef.current.get(from);
          if (!pc) return;
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const queued = pendingIceRef.current.get(from) ?? [];
          pendingIceRef.current.delete(from);
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
        } else if (payload.kind === 'ice') {
          const pc = pcsRef.current.get(from);
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
          } else {
            const list = pendingIceRef.current.get(from) ?? [];
            list.push(payload.candidate);
            pendingIceRef.current.set(from, list);
          }
        }
      } catch {
        // Sinyal çakışması olursa bağlantıyı koru
      }
    };

    socket.on('voice:peers', onPeers);
    socket.on('voice:peer-left', onPeerLeft);
    socket.on('voice:kicked', onKicked);
    socket.on('voice:signal', onSignal);

    return () => {
      socket.off('voice:peers', onPeers);
      socket.off('voice:peer-left', onPeerLeft);
      socket.off('voice:kicked', onKicked);
      socket.off('voice:signal', onSignal);
    };
  }, [socket, createPeerConnection, closePeerConnection, cleanupAllVoice, onToast]);

  // Bağlantı kesildiğinde veya sahneden çıkıldığında sesi temizle
  useEffect(() => {
    if (!connected || !canAccessStage) {
      if (inVoiceRef.current) {
        cleanupAllVoice(false);
      }
      if (!canAccessStage) {
        setVoicePeers([]);
      }
    }
  }, [connected, canAccessStage, cleanupAllVoice]);

  useEffect(() => {
    return () => {
      cleanupAllVoice(true);
    };
  }, [cleanupAllVoice]);

  const joinVoice = useCallback(
    async (options?: { listenOnly?: boolean }): Promise<{ ok: boolean; canListenOnly?: boolean }> => {
      const listenOnly = Boolean(options?.listenOnly);
      setVoiceError(null);

      if (!socket || !socket.connected) {
        const msg = 'Sunucu bağlantısı hazır değil.';
        setVoiceError(msg);
        return { ok: false };
      }

      if (typeof RTCPeerConnection === 'undefined') {
        const msg = 'Bu tarayıcı WebRTC sesli iletişimi desteklemiyor.';
        setVoiceError(msg);
        return { ok: false };
      }

      setIsJoining(true);
      try {
        // Kullanıcı dokunuşu sırasında ses oynatma bağlamını uyandır (iOS Safari için)
        if (typeof window !== 'undefined' && (!analyserCtxRef.current || analyserCtxRef.current.state === 'suspended')) {
          try {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              if (!analyserCtxRef.current || analyserCtxRef.current.state === 'closed') {
                analyserCtxRef.current = new AudioCtx();
              }
              if (analyserCtxRef.current.state === 'suspended') {
                void analyserCtxRef.current.resume().catch(() => {});
              }
            }
          } catch {
            // Yoksay
          }
        }

        if (!listenOnly) {
          if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
            const msg =
              'Mikrofon erişimi için güvenli HTTPS bağlantısı gerekiyor. "Sadece Dinle" ile katılabilirsin.';
            setVoiceError(msg);
            return { ok: false, canListenOnly: true };
          }
          try {
            const stream = await Promise.race([
              navigator.mediaDevices.getUserMedia({
                audio: {
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                },
                video: false,
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('MIC_TIMEOUT')), 12000)
              ),
            ]);
            localStreamRef.current = stream;
            registerAnalyser('__self__', stream);
          } catch (err) {
            const isTimeout = err instanceof Error && err.message === 'MIC_TIMEOUT';
            const msg = isTimeout
              ? 'Mikrofon erişimi zaman aşımına uğradı. Tarayıcı iznini kontrol et veya "Sadece Dinle" ile katıl.'
              : 'Mikrofon izni verilmedi veya mikrofon bulunamadı. "Sadece Dinle" ile katılabilirsin.';
            setVoiceError(msg);
            return { ok: false, canListenOnly: true };
          }
        }

        const ack = await new Promise<
          ActionAck & { selfPeerId?: string; peers?: VoicePeerPublic[] }
        >((resolve) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            resolve({
              ok: false,
              code: 'TIMEOUT',
              message:
                'Ses sunucusundan yanıt alınamadı. Sunucu güncelleniyor olabilir, birkaç saniye sonra tekrar dene.',
            });
          }, 8000);

          socket.emit('voice:join', { listenOnly, muted: listenOnly }, (res: ActionAck & { selfPeerId?: string; peers?: VoicePeerPublic[] }) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(res);
          });
        });

        if (!ack.ok || !ack.selfPeerId) {
          cleanupAllVoice(false);
          const msg = ack.message ?? 'Sesli sohbete katılınamadı.';
          setVoiceError(msg);
          onToast('error', msg);
          return { ok: false };
        }

        inVoiceRef.current = true;
        isListenOnlyRef.current = listenOnly;
        isMutedRef.current = listenOnly;
        selfPeerIdRef.current = ack.selfPeerId;

        setInVoice(true);
        setIsListenOnly(listenOnly);
        setIsMuted(listenOnly);
        setSelfPeerId(ack.selfPeerId);

        const existingPeers = Array.isArray(ack.peers) ? ack.peers : [];
        for (const peer of existingPeers) {
          const pc = createPeerConnection(peer.peerId);
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (offer.sdp) {
              socket.emit('voice:signal', {
                kind: 'offer',
                to: peer.peerId,
                sdp: { type: 'offer', sdp: offer.sdp },
              });
            }
          } catch {
            closePeerConnection(peer.peerId);
          }
        }

        return { ok: true };
      } finally {
        setIsJoining(false);
      }
    },
    [socket, registerAnalyser, cleanupAllVoice, onToast, createPeerConnection, closePeerConnection]
  );

  const leaveVoice = useCallback(() => {
    setVoiceError(null);
    cleanupAllVoice(true);
  }, [cleanupAllVoice]);

  const toggleMute = useCallback(() => {
    if (!inVoiceRef.current || isListenOnlyRef.current) return;
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
    if (socket && socket.connected) {
      socket.emit('voice:mute', { muted: nextMuted });
    }
  }, [socket]);

  const switchToMic = useCallback(async () => {
    cleanupAllVoice(true);
    await joinVoice({ listenOnly: false });
  }, [cleanupAllVoice, joinVoice]);

  const toggleLocalPeerMute = useCallback((peerId: string) => {
    setLocalPeerMuteMap((prev) => ({
      ...prev,
      [peerId]: !prev[peerId],
    }));
  }, []);

  const kickVoicePeer = useCallback(
    async (peerId: string): Promise<ActionAck> => {
      if (!socket || !socket.connected) return { ok: false };
      return new Promise((resolve) => {
        socket.emit('voice:mod-kick', { peerId }, resolve);
      });
    },
    [socket]
  );

  return {
    voicePeers,
    inVoice,
    selfPeerId,
    isMuted,
    isListenOnly,
    isJoining,
    voiceError,
    remoteStreams,
    speakingMap,
    localPeerMuteMap,
    autoplayBlocked,
    setAutoplayBlocked,
    joinVoice,
    leaveVoice,
    toggleMute,
    switchToMic,
    toggleLocalPeerMute,
    kickVoicePeer,
    clearVoiceError: () => setVoiceError(null),
  };
}
