import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ActionAck, VoicePeerPublic } from '@yilbasi/shared';
import {
  applyAudioSenderBitrate,
  applyLowLatencyPlayout,
  tuneOpusSdp,
} from '../lib/voiceAudioUtils.js';

const BASE_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

const RELAY_SAMPLE_RATE = 24000;
const RELAY_FRAME_SAMPLES = 480; // 20ms @ 24kHz
const RELAY_FALLBACK_MS = 4500;
const VAD_HANGOVER_MS = 500;

type VoiceSignalIncoming =
  | { from: string; kind: 'offer'; sdp: { type: 'offer'; sdp: string } }
  | { from: string; kind: 'answer'; sdp: { type: 'answer'; sdp: string } }
  | { from: string; kind: 'ice'; candidate: RTCIceCandidateInit };

export type PeerTransportKind = 'connecting' | 'p2p' | 'relay';

export interface RemoteVoiceStream {
  peerId: string;
  stream: MediaStream;
}

export interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

interface PeerConnEntry {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  pendingIce: RTCIceCandidateInit[];
  usingRelay: boolean;
  fallbackTimer: ReturnType<typeof setTimeout> | null;
  iceRestartAttempted: boolean;
}

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: {
    type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
  };
}

function setIosAudioSession(
  type: 'auto' | 'playback' | 'play-and-record'
): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as NavigatorWithAudioSession;
  if (nav.audioSession) {
    try {
      nav.audioSession.type = type;
    } catch {
      // Desteklenmeyen platformlarda sessizce devam et
    }
  }
}

function buildAudioConstraints(deviceId?: string | null): MediaTrackConstraints {
  const base: MediaTrackConstraints & { voiceIsolation?: boolean } = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    voiceIsolation: true,
    channelCount: 1,
    sampleRate: { ideal: 48000 },
  };
  if (deviceId && deviceId !== 'default') {
    base.deviceId = { ideal: deviceId };
  }
  return base;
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
  const [peerTransportMap, setPeerTransportMap] = useState<Record<string, PeerTransportKind>>({});
  const [activeSpeaker, setActiveSpeaker] = useState<{ peerId: string; nickname: string } | null>(null);
  const [floorWarning, setFloorWarning] = useState<string | null>(null);
  const [audioInputs, setAudioInputs] = useState<AudioDeviceOption[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<AudioDeviceOption[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>('default');
  const [selectedOutputId, setSelectedOutputId] = useState<string>('default');
  const [audioRefreshSignal, setAudioRefreshSignal] = useState(0);

  const inVoiceRef = useRef(false);
  const isMutedRef = useRef(false);
  const isListenOnlyRef = useRef(false);
  const selfPeerIdRef = useRef<string | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>(BASE_ICE_SERVERS);

  // Ham mikrofon akışı & otomatik gürültü engellemeli işlenmiş akış
  const rawLocalStreamRef = useRef<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const micDspCleanupRef = useRef<(() => void) | null>(null);
  const micInputNodeRef = useRef<AudioNode | null>(null);

  const selectedInputIdRef = useRef<string>('default');
  const selectedOutputIdRef = useRef<string>('default');
  const localPeerMuteMapRef = useRef<Record<string, boolean>>({});
  const autoRejoinRef = useRef<{ listenOnly: boolean } | null>(null);
  const activeSpeakerRef = useRef<{ peerId: string; nickname: string } | null>(null);
  const pttHeldRef = useRef(false);
  const floorWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const peersRef = useRef<Map<string, PeerConnEntry>>(new Map());
  const remoteStreamsMapRef = useRef<Map<string, MediaStream>>(new Map());

  const audioCtxRef = useRef<AudioContext | null>(null);
  const loadedCaptureWorkletCtxRef = useRef<AudioContext | null>(null);
  const loadedPlayerWorkletCtxRef = useRef<AudioContext | null>(null);
  const playerWorkletNodeRef = useRef<AudioWorkletNode | null>(null);
  const playerWorkletPromiseRef = useRef<Promise<AudioWorkletNode | null> | null>(null);

  const analysersRef = useRef<
    Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; data: Uint8Array<ArrayBuffer> }>
  >(new Map());

  const relayTargetsRef = useRef<string[]>([]);
  const relayCaptureSourceRef = useRef<AudioNode | null>(null);
  const relayWorkletNodeRef = useRef<AudioWorkletNode | null>(null);
  const relayScriptNodeRef = useRef<ScriptProcessorNode | null>(null);
  const relayMuteGainRef = useRef<GainNode | null>(null);
  const lastVoiceActiveAtRef = useRef<number>(0);
  const relayNextPlayTimeRef = useRef<Map<string, number>>(new Map());
  const lastSpokeAtRef = useRef<Map<string, number>>(new Map());

  const supportsOutputSelect =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype;

  useEffect(() => {
    localPeerMuteMapRef.current = localPeerMuteMap;
  }, [localPeerMuteMap]);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        audioCtxRef.current = new AudioCtx({ latencyHint: 'interactive' });
        loadedCaptureWorkletCtxRef.current = null;
        loadedPlayerWorkletCtxRef.current = null;
        playerWorkletNodeRef.current = null;
        playerWorkletPromiseRef.current = null;
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      const ctxWithSink = audioCtxRef.current as AudioContext & {
        setSinkId?: (sinkId: string) => Promise<void>;
      };
      if (
        typeof ctxWithSink.setSinkId === 'function' &&
        selectedOutputIdRef.current &&
        selectedOutputIdRef.current !== 'default'
      ) {
        void ctxWithSink.setSinkId(selectedOutputIdRef.current).catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const ensurePlayerWorklet = useCallback(async (): Promise<AudioWorkletNode | null> => {
    const ctx = ensureAudioContext();
    if (!ctx || !ctx.audioWorklet) return null;
    if (playerWorkletNodeRef.current && loadedPlayerWorkletCtxRef.current === ctx) {
      return playerWorkletNodeRef.current;
    }
    if (playerWorkletPromiseRef.current) {
      return playerWorkletPromiseRef.current;
    }

    const promise = (async () => {
      try {
        if (loadedPlayerWorkletCtxRef.current !== ctx) {
          const url = `${import.meta.env.BASE_URL}pcm-player-worklet.js`;
          await ctx.audioWorklet.addModule(url);
          loadedPlayerWorkletCtxRef.current = ctx;
        }
        if (audioCtxRef.current !== ctx || ctx.state === 'closed') return null;
        const node = new AudioWorkletNode(ctx, 'pcm-player-processor', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        node.connect(ctx.destination);
        playerWorkletNodeRef.current = node;
        return node;
      } catch {
        return null;
      } finally {
        playerWorkletPromiseRef.current = null;
      }
    })();

    playerWorkletPromiseRef.current = promise;
    return promise;
  }, [ensureAudioContext]);

  const syncRemoteStreamsState = useCallback(() => {
    setRemoteStreams(
      Array.from(remoteStreamsMapRef.current.entries()).map(([peerId, stream]) => ({
        peerId,
        stream,
      }))
    );
  }, []);

  const refreshAudioDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs: AudioDeviceOption[] = [];
      const outputs: AudioDeviceOption[] = [];
      let inIdx = 1;
      let outIdx = 1;

      for (const dev of list) {
        if (dev.kind === 'audioinput') {
          inputs.push({
            deviceId: dev.deviceId || 'default',
            label: dev.label?.trim() || `Mikrofon ${inIdx++}`,
          });
        } else if (dev.kind === 'audiooutput') {
          outputs.push({
            deviceId: dev.deviceId || 'default',
            label: dev.label?.trim() || `Hoparlör / Kulaklık ${outIdx++}`,
          });
        }
      }

      setAudioInputs(inputs);
      setAudioOutputs(outputs);
    } catch {
      // Cihaz listesi alınamazsa varsayılanla devam et
    }
  }, []);

  const unregisterAnalyser = useCallback((peerKey: string) => {
    const entry = analysersRef.current.get(peerKey);
    if (entry) {
      try {
        entry.source.disconnect();
        entry.analyser.disconnect();
      } catch {
        // Zaten ayrılmış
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

  const registerAnalyser = useCallback(
    (peerKey: string, stream: MediaStream) => {
      if (stream.getAudioTracks().length === 0) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;

      try {
        unregisterAnalyser(peerKey);
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.5;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        analysersRef.current.set(peerKey, { analyser, source, data });
      } catch {
        // Yoksay
      }
    },
    [ensureAudioContext, unregisterAnalyser]
  );

  // WebRTC'ye ham (donanım AEC/NS/AGC'li) 48kHz akışı doğrudan ver; WebAudio ara tamponu gecikme ve yankı bozulması yaratır.
  const buildProcessedMicStream = useCallback((rawStream: MediaStream): MediaStream => {
    micDspCleanupRef.current?.();
    micDspCleanupRef.current = null;
    micInputNodeRef.current = null;
    return rawStream;
  }, []);

  const stopRelayCapture = useCallback(() => {
    try {
      relayCaptureSourceRef.current?.disconnect();
      relayWorkletNodeRef.current?.disconnect();
      relayScriptNodeRef.current?.disconnect();
      relayMuteGainRef.current?.disconnect();
    } catch {
      // Yoksay
    }
    if (relayWorkletNodeRef.current) {
      relayWorkletNodeRef.current.port.onmessage = null;
    }
    if (relayScriptNodeRef.current) {
      relayScriptNodeRef.current.onaudioprocess = null;
    }
    relayCaptureSourceRef.current = null;
    relayWorkletNodeRef.current = null;
    relayScriptNodeRef.current = null;
    relayMuteGainRef.current = null;
  }, []);

  const startRelayCaptureIfNeeded = useCallback(async () => {
    stopRelayCapture();
    if (
      !inVoiceRef.current ||
      isListenOnlyRef.current ||
      isMutedRef.current ||
      !localStreamRef.current ||
      relayTargetsRef.current.length === 0 ||
      !socket ||
      !socket.connected
    ) {
      return;
    }

    const ctx = ensureAudioContext();
    if (!ctx) return;

    const stream = localStreamRef.current;
    if (stream.getAudioTracks().length === 0) return;

    const sendFrameIfActive = (buffer: ArrayBuffer, rms: number) => {
      if (!inVoiceRef.current || isListenOnlyRef.current || isMutedRef.current) return;
      if (relayTargetsRef.current.length === 0 || !socket.connected) return;
      const now = performance.now();
      if (rms > 0.005) {
        lastVoiceActiveAtRef.current = now;
      }
      if (now - lastVoiceActiveAtRef.current > VAD_HANGOVER_MS) return;
      socket.emit('voice:pcm', buffer);
    };

    try {
      const source = micInputNodeRef.current ?? ctx.createMediaStreamSource(stream);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      silentGain.connect(ctx.destination);

      if (!micInputNodeRef.current) {
        relayCaptureSourceRef.current = source;
      }
      relayMuteGainRef.current = silentGain;

      if (ctx.audioWorklet) {
        try {
          if (loadedCaptureWorkletCtxRef.current !== ctx) {
            const workletUrl = `${import.meta.env.BASE_URL}pcm-worklet.js`;
            await ctx.audioWorklet.addModule(workletUrl);
            loadedCaptureWorkletCtxRef.current = ctx;
          }
          if (!inVoiceRef.current || localStreamRef.current !== stream) return;
          const workletNode = new AudioWorkletNode(ctx, 'pcm-downsample-processor');
          workletNode.port.onmessage = (ev: MessageEvent<{ buffer: ArrayBuffer; rms: number }>) => {
            if (ev.data?.buffer) {
              sendFrameIfActive(ev.data.buffer, ev.data.rms ?? 0);
            }
          };
          source.connect(workletNode);
          workletNode.connect(silentGain);
          relayWorkletNodeRef.current = workletNode;
          return;
        } catch {
          // Worklet yüklenemezse ScriptProcessor fallback'ine geç
        }
      }

      const scriptNode = ctx.createScriptProcessor(2048, 1, 1);
      const ratio = ctx.sampleRate / RELAY_SAMPLE_RATE;
      let phase = 0;
      const outBuf = new Int16Array(RELAY_FRAME_SAMPLES);
      let outIdx = 0;

      scriptNode.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        while (phase < input.length) {
          const idx = Math.floor(phase);
          const frac = phase - idx;
          const s0 = input[idx] ?? 0;
          const s1 = idx + 1 < input.length ? (input[idx + 1] ?? s0) : s0;
          const sample = Math.max(-0.98, Math.min(0.98, s0 + (s1 - s0) * frac));
          outBuf[outIdx++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;

          if (outIdx >= RELAY_FRAME_SAMPLES) {
            let sumSq = 0;
            for (let i = 0; i < RELAY_FRAME_SAMPLES; i++) {
              const n = outBuf[i]! / 32768;
              sumSq += n * n;
            }
            const rms = Math.sqrt(sumSq / RELAY_FRAME_SAMPLES);
            const copy = new Int16Array(outBuf);
            sendFrameIfActive(copy.buffer, rms);
            outIdx = 0;
          }
          phase += ratio;
        }
        phase -= input.length;
      };

      source.connect(scriptNode);
      scriptNode.connect(silentGain);
      relayScriptNodeRef.current = scriptNode;
    } catch {
      // Ses yakalama kurulumu başarısız olursa sessizce geç
    }
  }, [ensureAudioContext, socket, stopRelayCapture]);

  const syncRelayTargets = useCallback(() => {
    const relayPeers: string[] = [];
    const nextTransport: Record<string, PeerTransportKind> = {};

    for (const [peerId, entry] of peersRef.current.entries()) {
      const ice = entry.pc.iceConnectionState;
      if (ice === 'connected' || ice === 'completed') {
        nextTransport[peerId] = 'p2p';
      } else if (entry.usingRelay) {
        nextTransport[peerId] = 'relay';
        relayPeers.push(peerId);
      } else {
        nextTransport[peerId] = 'connecting';
      }
    }

    setPeerTransportMap(nextTransport);
    const prevKey = relayTargetsRef.current.join(',');
    const nextKey = relayPeers.join(',');
    relayTargetsRef.current = relayPeers;

    if (prevKey !== nextKey && socket && socket.connected && inVoiceRef.current) {
      socket.emit('voice:relay-targets', { peerIds: relayPeers });
      if (relayPeers.length > 0 && !relayWorkletNodeRef.current && !relayScriptNodeRef.current) {
        void startRelayCaptureIfNeeded();
      } else if (relayPeers.length === 0) {
        stopRelayCapture();
      }
    }
  }, [socket, startRelayCaptureIfNeeded, stopRelayCapture]);

  const closePeerConnection = useCallback(
    (peerId: string) => {
      const entry = peersRef.current.get(peerId);
      if (entry) {
        if (entry.fallbackTimer) {
          clearTimeout(entry.fallbackTimer);
        }
        try {
          entry.pc.onicecandidate = null;
          entry.pc.ontrack = null;
          entry.pc.onnegotiationneeded = null;
          entry.pc.oniceconnectionstatechange = null;
          entry.pc.onconnectionstatechange = null;
          entry.pc.close();
        } catch {
          // Zaten kapalı
        }
        peersRef.current.delete(peerId);
      }
      playerWorkletNodeRef.current?.port.postMessage({ type: 'remove', peerId });
      relayNextPlayTimeRef.current.delete(peerId);
      lastSpokeAtRef.current.delete(peerId);
      if (remoteStreamsMapRef.current.delete(peerId)) {
        syncRemoteStreamsState();
      }
      unregisterAnalyser(peerId);
      syncRelayTargets();
    },
    [syncRemoteStreamsState, unregisterAnalyser, syncRelayTargets]
  );

  const cleanupAllVoice = useCallback(
    (notifyServer: boolean) => {
      stopRelayCapture();
      relayTargetsRef.current = [];

      if (notifyServer && socket && socket.connected && inVoiceRef.current) {
        socket.emit('voice:leave', {});
      }

      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeerConnection(peerId);
      }

      if (playerWorkletNodeRef.current) {
        try {
          playerWorkletNodeRef.current.port.postMessage({ type: 'clear' });
          playerWorkletNodeRef.current.disconnect();
        } catch {
          // Yoksay
        }
        playerWorkletNodeRef.current = null;
      }

      micDspCleanupRef.current?.();
      micDspCleanupRef.current = null;
      micInputNodeRef.current = null;

      if (rawLocalStreamRef.current) {
        for (const track of rawLocalStreamRef.current.getTracks()) {
          track.onended = null;
          track.stop();
        }
        rawLocalStreamRef.current = null;
      }
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          track.stop();
        }
        localStreamRef.current = null;
      }

      unregisterAnalyser('__self__');
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      loadedCaptureWorkletCtxRef.current = null;
      loadedPlayerWorkletCtxRef.current = null;

      setIosAudioSession('auto');

      inVoiceRef.current = false;
      isMutedRef.current = false;
      isListenOnlyRef.current = false;
      selfPeerIdRef.current = null;
      pttHeldRef.current = false;
      activeSpeakerRef.current = null;
      if (floorWarningTimerRef.current) {
        clearTimeout(floorWarningTimerRef.current);
        floorWarningTimerRef.current = null;
      }

      setInVoice(false);
      setIsMuted(false);
      setIsListenOnly(false);
      setSelfPeerId(null);
      setActiveSpeaker(null);
      setFloorWarning(null);
      lastSpokeAtRef.current.clear();
      setSpeakingMap({});
      setPeerTransportMap({});
      setAutoplayBlocked(false);
    },
    [socket, stopRelayCapture, closePeerConnection, unregisterAnalyser]
  );

  const createPeerConnection = useCallback(
    (remotePeerId: string, options?: { deferNegotiation?: boolean }): PeerConnEntry => {
      const existing = peersRef.current.get(remotePeerId);
      if (existing && existing.pc.signalingState !== 'closed' && existing.pc.connectionState !== 'closed') {
        return existing;
      }
      if (existing) {
        closePeerConnection(remotePeerId);
      }

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current,
        iceCandidatePoolSize: 4,
      });
      const entry: PeerConnEntry = {
        pc,
        makingOffer: false,
        ignoreOffer: false,
        isSettingRemoteAnswerPending: false,
        pendingIce: [],
        usingRelay: false,
        fallbackTimer: null,
        iceRestartAttempted: false,
      };
      peersRef.current.set(remotePeerId, entry);

      let suppressInitialNegotiation = Boolean(options?.deferNegotiation);

      entry.fallbackTimer = setTimeout(() => {
        const cur = peersRef.current.get(remotePeerId);
        if (!cur) return;
        const ice = cur.pc.iceConnectionState;
        if (ice !== 'connected' && ice !== 'completed') {
          cur.usingRelay = true;
          syncRelayTargets();
        }
      }, RELAY_FALLBACK_MS);

      const localStream = localStreamRef.current;
      if (localStream && !isListenOnlyRef.current) {
        for (const track of localStream.getAudioTracks()) {
          const sender = pc.addTrack(track, localStream);
          void applyAudioSenderBitrate(sender, 64000);
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onnegotiationneeded = async () => {
        if (suppressInitialNegotiation) {
          suppressInitialNegotiation = false;
          return;
        }
        if (!socket || !socket.connected || !inVoiceRef.current) return;
        if (entry.makingOffer || pc.signalingState !== 'stable') return;
        try {
          entry.makingOffer = true;
          await pc.setLocalDescription();
          if (pc.localDescription?.sdp && pc.localDescription.type === 'offer') {
            socket.emit('voice:signal', {
              kind: 'offer',
              to: remotePeerId,
              sdp: { type: 'offer', sdp: tuneOpusSdp(pc.localDescription.sdp) },
            });
          }
        } catch {
          // Yoksay
        } finally {
          entry.makingOffer = false;
        }
      };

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
        applyLowLatencyPlayout(event.receiver);
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        remoteStreamsMapRef.current.set(remotePeerId, stream);
        syncRemoteStreamsState();
        registerAnalyser(remotePeerId, stream);
        event.track.onunmute = () => {
          applyLowLatencyPlayout(event.receiver);
          setAudioRefreshSignal((n) => n + 1);
        };
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        if (state === 'connected' || state === 'completed') {
          if (entry.fallbackTimer) {
            clearTimeout(entry.fallbackTimer);
            entry.fallbackTimer = null;
          }
          entry.usingRelay = false;
          entry.iceRestartAttempted = false;
          syncRelayTargets();
        } else if (state === 'failed') {
          entry.usingRelay = true;
          syncRelayTargets();
          if (!entry.iceRestartAttempted && typeof pc.restartIce === 'function') {
            entry.iceRestartAttempted = true;
            try {
              pc.restartIce();
            } catch {
              // Yoksay
            }
          }
        } else if (state === 'disconnected') {
          setTimeout(() => {
            const cur = peersRef.current.get(remotePeerId);
            if (!cur) return;
            if (cur.pc.iceConnectionState === 'disconnected' || cur.pc.iceConnectionState === 'failed') {
              cur.usingRelay = true;
              syncRelayTargets();
              if (!cur.iceRestartAttempted && typeof cur.pc.restartIce === 'function') {
                cur.iceRestartAttempted = true;
                try {
                  cur.pc.restartIce();
                } catch {
                  // Yoksay
                }
              }
            }
          }, 1200);
        } else if (state === 'closed') {
          closePeerConnection(remotePeerId);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'closed') {
          closePeerConnection(remotePeerId);
        }
      };

      syncRelayTargets();
      return entry;
    },
    [socket, closePeerConnection, syncRemoteStreamsState, registerAnalyser, syncRelayTargets]
  );

  const acquireAndHotSwapMicrophone = useCallback(
    async (preferredDeviceId?: string | null): Promise<MediaStream | null> => {
      if (!navigator.mediaDevices?.getUserMedia) return null;

      setIosAudioSession('auto');
      let rawStream: MediaStream | null = null;
      const targetId = preferredDeviceId ?? selectedInputIdRef.current;

      try {
        rawStream = await Promise.race([
          navigator.mediaDevices.getUserMedia({
            audio: buildAudioConstraints(targetId),
            video: false,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('MIC_TIMEOUT')), 12000)
          ),
        ]);
      } catch {
        if (targetId && targetId !== 'default') {
          try {
            rawStream = await navigator.mediaDevices.getUserMedia({
              audio: buildAudioConstraints('default'),
              video: false,
            });
            selectedInputIdRef.current = 'default';
            setSelectedInputId('default');
          } catch {
            return null;
          }
        } else {
          return null;
        }
      }

      setIosAudioSession('play-and-record');

      const oldRaw = rawLocalStreamRef.current;
      const oldProcessed = localStreamRef.current;
      rawLocalStreamRef.current = rawStream;

      const rawTrack = rawStream.getAudioTracks()[0] ?? null;
      if (rawTrack) {
        rawTrack.enabled = !isMutedRef.current;
        const actualDeviceId = rawTrack.getSettings?.().deviceId;
        if (actualDeviceId) {
          selectedInputIdRef.current = actualDeviceId;
          setSelectedInputId(actualDeviceId);
        }
        rawTrack.onended = () => {
          if (inVoiceRef.current && !isListenOnlyRef.current) {
            setTimeout(() => {
              void acquireAndHotSwapMicrophone(null);
            }, 350);
          }
        };
      }

      const processedStream = buildProcessedMicStream(rawStream);
      localStreamRef.current = processedStream;

      const newTrack = processedStream.getAudioTracks()[0] ?? rawTrack;
      if (newTrack) {
        newTrack.enabled = !isMutedRef.current;

        for (const entry of peersRef.current.values()) {
          const sender =
            entry.pc.getSenders().find((s) => s.track?.kind === 'audio') ??
            entry.pc.getTransceivers().find((t) => t.receiver.track?.kind === 'audio')?.sender;

          if (sender) {
            await sender.replaceTrack(newTrack).catch(() => {});
            void applyAudioSenderBitrate(sender, 64000);
          } else {
            const added = entry.pc.addTrack(newTrack, processedStream);
            void applyAudioSenderBitrate(added, 64000);
          }

          for (const transceiver of entry.pc.getTransceivers()) {
            if (transceiver.receiver.track?.kind === 'audio' && transceiver.direction === 'recvonly') {
              transceiver.direction = 'sendrecv';
            }
          }
        }
      }

      if (oldRaw) {
        for (const t of oldRaw.getTracks()) {
          t.onended = null;
          t.stop();
        }
      }
      if (oldProcessed && oldProcessed !== oldRaw) {
        for (const t of oldProcessed.getTracks()) {
          t.stop();
        }
      }

      registerAnalyser('__self__', processedStream);
      if (relayTargetsRef.current.length > 0 && !isMutedRef.current) {
        void startRelayCaptureIfNeeded();
      }
      await refreshAudioDevices();
      setAudioRefreshSignal((n) => n + 1);
      return processedStream;
    },
    [buildProcessedMicStream, registerAnalyser, startRelayCaptureIfNeeded, refreshAudioDevices]
  );

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;
    void refreshAudioDevices();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const handleDeviceChange = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void refreshAudioDevices();
        if (inVoiceRef.current) {
          ensureAudioContext();
          if (!isListenOnlyRef.current) {
            void acquireAndHotSwapMicrophone(null);
          } else {
            setIosAudioSession('playback');
            setAudioRefreshSignal((n) => n + 1);
          }
        }
      }, 350);
    };

    navigator.mediaDevices.addEventListener?.('devicechange', handleDeviceChange);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && inVoiceRef.current) {
        ensureAudioContext();
        setAudioRefreshSignal((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      navigator.mediaDevices.removeEventListener?.('devicechange', handleDeviceChange);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshAudioDevices, acquireAndHotSwapMicrophone, ensureAudioContext]);

  useEffect(() => {
    if (!inVoice) return;
    const SPEAK_HOLD_MS = 850;
    const SPEAK_RMS_THRESHOLD = 0.014;

    const timer = setInterval(() => {
      const now = Date.now();

      for (const [key, entry] of analysersRef.current.entries()) {
        if (key === '__self__' && (isMutedRef.current || isListenOnlyRef.current)) {
          if (selfPeerIdRef.current) {
            lastSpokeAtRef.current.delete(selfPeerIdRef.current);
          }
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
        if (targetId && rms > SPEAK_RMS_THRESHOLD) {
          lastSpokeAtRef.current.set(targetId, now);
        }
      }

      // iOS Safari ve mobil tarayıcılarda WebRTC inbound audioLevel yedek okuması
      for (const [peerId, peerEntry] of peersRef.current.entries()) {
        for (const receiver of peerEntry.pc.getReceivers()) {
          if (receiver.track?.kind === 'audio' && typeof receiver.getSynchronizationSources === 'function') {
            try {
              const sources = receiver.getSynchronizationSources();
              for (const src of sources) {
                if (typeof src.audioLevel === 'number' && src.audioLevel > 0.015) {
                  lastSpokeAtRef.current.set(peerId, now);
                  break;
                }
              }
            } catch {
              // Yoksay
            }
          }
        }
      }

      setSpeakingMap((prev) => {
        let changed = false;
        const next: Record<string, boolean> = {};
        const candidateIds = new Set<string>([
          ...Object.keys(prev),
          ...Array.from(lastSpokeAtRef.current.keys()),
        ]);

        for (const id of candidateIds) {
          const spokeAt = lastSpokeAtRef.current.get(id) ?? 0;
          const active = spokeAt > 0 && now - spokeAt < SPEAK_HOLD_MS;
          if (!active && spokeAt > 0) {
            lastSpokeAtRef.current.delete(id);
          }
          if (active) {
            next[id] = true;
          }
          if (Boolean(prev[id]) !== active) {
            changed = true;
          }
        }

        return changed ? next : prev;
      });
    }, 120);
    return () => clearInterval(timer);
  }, [inVoice]);

  useEffect(() => {
    if (!socket) return;

    const onPeers = (payload: { peers?: VoicePeerPublic[] }) => {
      const nextPeers = Array.isArray(payload?.peers) ? payload.peers : [];
      setVoicePeers(nextPeers);

      if (inVoiceRef.current) {
        const activeIds = new Set(nextPeers.map((p) => p.peerId));
        for (const p of nextPeers) {
          if (p.isMuted || p.isListenOnly) {
            lastSpokeAtRef.current.delete(p.peerId);
          }
        }
        for (const existingId of Array.from(peersRef.current.keys())) {
          if (!activeIds.has(existingId)) {
            lastSpokeAtRef.current.delete(existingId);
            closePeerConnection(existingId);
          }
        }
      }
    };

    const onPeerLeft = (payload: { peerId?: string }) => {
      if (payload?.peerId) {
        closePeerConnection(payload.peerId);
      }
    };

    const onKicked = (payload: { reason?: string }) => {
      autoRejoinRef.current = null;
      cleanupAllVoice(false);
      onToast('warning', payload?.reason ?? 'Sesli sohbetten çıkarıldınız.');
    };

    const onSignal = async (payload: VoiceSignalIncoming) => {
      if (!inVoiceRef.current || !payload?.from) return;
      const from = payload.from;
      const entry = createPeerConnection(from);
      const { pc } = entry;
      const polite = (selfPeerIdRef.current ?? '') < from;

      try {
        if (payload.kind === 'offer' || payload.kind === 'answer') {
          const readyForOffer =
            !entry.makingOffer &&
            (pc.signalingState === 'stable' || entry.isSettingRemoteAnswerPending);
          const offerCollision = payload.kind === 'offer' && !readyForOffer;

          entry.ignoreOffer = !polite && offerCollision;
          if (entry.ignoreOffer) {
            return;
          }

          entry.isSettingRemoteAnswerPending = payload.kind === 'answer';
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          entry.isSettingRemoteAnswerPending = false;

          const queued = entry.pendingIce.splice(0, entry.pendingIce.length);
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }

          if (payload.kind === 'offer') {
            await pc.setLocalDescription();
            if (pc.localDescription?.sdp && pc.localDescription.type === 'answer') {
              socket.emit('voice:signal', {
                kind: 'answer',
                to: from,
                sdp: { type: 'answer', sdp: tuneOpusSdp(pc.localDescription.sdp) },
              });
            }
          }
        } else if (payload.kind === 'ice') {
          try {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
            } else {
              entry.pendingIce.push(payload.candidate);
            }
          } catch {
            // Yoksay
          }
        }
      } catch {
        entry.isSettingRemoteAnswerPending = false;
      }
    };

    const onRelayPcm = async (payload: { from?: string; pcm?: ArrayBuffer | Uint8Array }) => {
      if (!inVoiceRef.current || !payload?.from || !payload?.pcm) return;
      const from = payload.from;
      if (localPeerMuteMapRef.current[from]) return;

      const peerEntry = peersRef.current.get(from);
      if (
        peerEntry &&
        (peerEntry.pc.iceConnectionState === 'connected' ||
          peerEntry.pc.iceConnectionState === 'completed')
      ) {
        return;
      }

      let bytes: Uint8Array;
      if (payload.pcm instanceof ArrayBuffer) {
        bytes = new Uint8Array(payload.pcm);
      } else if (ArrayBuffer.isView(payload.pcm)) {
        bytes = new Uint8Array(payload.pcm.buffer, payload.pcm.byteOffset, payload.pcm.byteLength);
      } else {
        return;
      }

      const sampleCount = Math.floor(bytes.byteLength / 2);
      if (sampleCount === 0) return;

      const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
      const floats = new Float32Array(sampleCount);
      let sumSq = 0;

      for (let i = 0; i < sampleCount; i++) {
        const s = view.getInt16(i * 2, true) / 32768;
        floats[i] = s;
        sumSq += s * s;
      }

      const rms = Math.sqrt(sumSq / sampleCount);
      if (rms > 0.014) {
        lastSpokeAtRef.current.set(from, Date.now());
        setSpeakingMap((prev) => (prev[from] ? prev : { ...prev, [from]: true }));
      }

      const playerNode = await ensurePlayerWorklet();
      if (playerNode) {
        playerNode.port.postMessage(
          { type: 'push', peerId: from, samples: floats.buffer },
          [floats.buffer]
        );
        return;
      }

      // Eski tarayıcılar için yumuşak geçişli AudioBufferSource yedeği
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const audioBuffer = ctx.createBuffer(1, sampleCount, RELAY_SAMPLE_RATE);
      audioBuffer.getChannelData(0).set(floats);

      // Başlangıç/bitişte 3ms yumuşak rampa ile çıtırtıyı önle
      const fadeSamples = Math.min(72, Math.floor(sampleCount / 4));
      const ch = audioBuffer.getChannelData(0);
      for (let i = 0; i < fadeSamples; i++) {
        const g = i / fadeSamples;
        ch[i] = ch[i]! * g;
        ch[sampleCount - 1 - i] = ch[sampleCount - 1 - i]! * g;
      }

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      const now = ctx.currentTime;
      const prevNext = relayNextPlayTimeRef.current.get(from) ?? 0;
      const startAt = prevNext < now || prevNext > now + 0.35 ? now + 0.08 : prevNext;
      src.start(startAt);
      relayNextPlayTimeRef.current.set(from, startAt + audioBuffer.duration);
    };

    const onSpeaker = (payload: { speaker?: { peerId: string; nickname: string } | null }) => {
      const nextSpeaker = payload?.speaker ?? null;
      activeSpeakerRef.current = nextSpeaker;
      setActiveSpeaker(nextSpeaker);

      if (nextSpeaker && nextSpeaker.peerId === selfPeerIdRef.current) {
        setFloorWarning(null);
      } else if (!isMutedRef.current && nextSpeaker?.peerId !== selfPeerIdRef.current) {
        pttHeldRef.current = false;
        isMutedRef.current = true;
        setIsMuted(true);
        if (rawLocalStreamRef.current) {
          for (const track of rawLocalStreamRef.current.getAudioTracks()) {
            track.enabled = false;
          }
        }
        if (localStreamRef.current) {
          for (const track of localStreamRef.current.getAudioTracks()) {
            track.enabled = false;
          }
        }
        stopRelayCapture();
      }
    };

    socket.on('voice:peers', onPeers);
    socket.on('voice:peer-left', onPeerLeft);
    socket.on('voice:kicked', onKicked);
    socket.on('voice:signal', onSignal);
    socket.on('voice:pcm', onRelayPcm);
    socket.on('voice:speaker', onSpeaker);

    return () => {
      socket.off('voice:peers', onPeers);
      socket.off('voice:peer-left', onPeerLeft);
      socket.off('voice:kicked', onKicked);
      socket.off('voice:signal', onSignal);
      socket.off('voice:pcm', onRelayPcm);
      socket.off('voice:speaker', onSpeaker);
    };
  }, [
    socket,
    createPeerConnection,
    closePeerConnection,
    cleanupAllVoice,
    ensureAudioContext,
    ensurePlayerWorklet,
    onToast,
  ]);

  useEffect(() => {
    if (!connected || !canAccessStage) {
      if (inVoiceRef.current) {
        if (!connected && canAccessStage) {
          autoRejoinRef.current = { listenOnly: isListenOnlyRef.current };
        } else {
          autoRejoinRef.current = null;
        }
        cleanupAllVoice(false);
      }
      if (!canAccessStage) {
        autoRejoinRef.current = null;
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
        ensureAudioContext();
        void ensurePlayerWorklet();
        setIosAudioSession(listenOnly ? 'playback' : 'auto');

        if (!listenOnly) {
          if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
            const msg =
              'Mikrofon erişimi için güvenli HTTPS bağlantısı gerekiyor. "Sadece Dinle" ile katılabilirsin.';
            setVoiceError(msg);
            return { ok: false, canListenOnly: true };
          }
          try {
            const rawStream = await Promise.race([
              navigator.mediaDevices.getUserMedia({
                audio: buildAudioConstraints(selectedInputIdRef.current),
                video: false,
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('MIC_TIMEOUT')), 12000)
              ),
            ]);
            setIosAudioSession('play-and-record');
            rawLocalStreamRef.current = rawStream;

            const rawTrack = rawStream.getAudioTracks()[0];
            if (rawTrack) {
              // Bas-Konuş: katılımda mikrofon kapalı başlar
              rawTrack.enabled = false;
              const actualId = rawTrack.getSettings?.().deviceId;
              if (actualId) {
                selectedInputIdRef.current = actualId;
                setSelectedInputId(actualId);
              }
              rawTrack.onended = () => {
                if (inVoiceRef.current && !isListenOnlyRef.current) {
                  setTimeout(() => {
                    void acquireAndHotSwapMicrophone(null);
                  }, 350);
                }
              };
            }

            const processedStream = buildProcessedMicStream(rawStream);
            localStreamRef.current = processedStream;
            registerAnalyser('__self__', processedStream);
            void refreshAudioDevices();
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
          ActionAck & {
            selfPeerId?: string;
            peers?: VoicePeerPublic[];
            iceServers?: RTCIceServer[];
            activeSpeaker?: { peerId: string; nickname: string } | null;
          }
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

          socket.emit(
            'voice:join',
            { listenOnly, muted: true },
            (
              res: ActionAck & {
                selfPeerId?: string;
                peers?: VoicePeerPublic[];
                iceServers?: RTCIceServer[];
              }
            ) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              resolve(res);
            }
          );
        });

        if (!ack.ok || !ack.selfPeerId) {
          cleanupAllVoice(false);
          const msg = ack.message ?? 'Sesli sohbete katılınamadı.';
          setVoiceError(msg);
          onToast('error', msg);
          return { ok: false };
        }

        if (Array.isArray(ack.iceServers) && ack.iceServers.length > 0) {
          iceServersRef.current = [...BASE_ICE_SERVERS, ...ack.iceServers];
        } else {
          iceServersRef.current = BASE_ICE_SERVERS;
        }

        inVoiceRef.current = true;
        isListenOnlyRef.current = listenOnly;
        isMutedRef.current = true;
        selfPeerIdRef.current = ack.selfPeerId;

        setInVoice(true);
        setIsListenOnly(listenOnly);
        setIsMuted(true);
        setSelfPeerId(ack.selfPeerId);
        activeSpeakerRef.current = ack.activeSpeaker ?? null;
        setActiveSpeaker(ack.activeSpeaker ?? null);

        const existingPeers = Array.isArray(ack.peers) ? ack.peers : [];
        for (const peer of existingPeers) {
          const entry = createPeerConnection(peer.peerId, { deferNegotiation: true });
          try {
            entry.makingOffer = true;
            const offer = await entry.pc.createOffer();
            await entry.pc.setLocalDescription(offer);
            if (entry.pc.localDescription?.sdp) {
              socket.emit('voice:signal', {
                kind: 'offer',
                to: peer.peerId,
                sdp: { type: 'offer', sdp: tuneOpusSdp(entry.pc.localDescription.sdp) },
              });
            }
          } catch {
            closePeerConnection(peer.peerId);
          } finally {
            entry.makingOffer = false;
          }
        }

        return { ok: true };
      } finally {
        setIsJoining(false);
      }
    },
    [
      socket,
      ensureAudioContext,
      ensurePlayerWorklet,
      buildProcessedMicStream,
      registerAnalyser,
      refreshAudioDevices,
      acquireAndHotSwapMicrophone,
      cleanupAllVoice,
      onToast,
      createPeerConnection,
      closePeerConnection,
    ]
  );

  const leaveVoice = useCallback(() => {
    autoRejoinRef.current = null;
    setVoiceError(null);
    cleanupAllVoice(true);
  }, [cleanupAllVoice]);

  useEffect(() => {
    if (!connected || !canAccessStage || inVoice || isJoining) return;
    const pending = autoRejoinRef.current;
    if (!pending) return;
    autoRejoinRef.current = null;
    void joinVoice({ listenOnly: pending.listenOnly });
  }, [connected, canAccessStage, inVoice, isJoining, joinVoice]);

  const showFloorWarning = useCallback((msg: string) => {
    setFloorWarning(msg);
    if (floorWarningTimerRef.current) {
      clearTimeout(floorWarningTimerRef.current);
    }
    floorWarningTimerRef.current = setTimeout(() => {
      floorWarningTimerRef.current = null;
      setFloorWarning(null);
    }, 2400);
  }, []);

  const applyLocalMuteState = useCallback(
    (muted: boolean) => {
      isMutedRef.current = muted;
      setIsMuted(muted);

      if (rawLocalStreamRef.current) {
        for (const track of rawLocalStreamRef.current.getAudioTracks()) {
          track.enabled = !muted;
        }
      }
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          track.enabled = !muted;
        }
      }
      if (muted) {
        stopRelayCapture();
        if (selfPeerIdRef.current) {
          lastSpokeAtRef.current.delete(selfPeerIdRef.current);
          const selfId = selfPeerIdRef.current;
          setSpeakingMap((prev) => (prev[selfId] ? { ...prev, [selfId]: false } : prev));
        }
      } else if (relayTargetsRef.current.length > 0) {
        void startRelayCaptureIfNeeded();
      }
    },
    [stopRelayCapture, startRelayCaptureIfNeeded]
  );

  const setTalking = useCallback(
    (active: boolean) => {
      if (!inVoiceRef.current || isListenOnlyRef.current) return;

      if (!active) {
        const wasHeld = pttHeldRef.current;
        const wasUnmuted = !isMutedRef.current;
        pttHeldRef.current = false;
        if (wasUnmuted) {
          applyLocalMuteState(true);
        }
        if ((wasHeld || wasUnmuted) && socket && socket.connected) {
          socket.emit('voice:talk-stop', {});
        }
        return;
      }

      if (pttHeldRef.current) return;

      const curSpeaker = activeSpeakerRef.current;
      if (curSpeaker && curSpeaker.peerId !== selfPeerIdRef.current) {
        showFloorWarning(`${curSpeaker.nickname} konuşuyor, susmasını bekle`);
        return;
      }

      if (!socket || !socket.connected) return;

      pttHeldRef.current = true;
      ensureAudioContext();

      socket.emit(
        'voice:talk-start',
        {},
        (res?: ActionAck & { speaker?: { peerId: string; nickname: string } | null }) => {
          if (!pttHeldRef.current || !inVoiceRef.current || isListenOnlyRef.current) {
            if (res?.ok) {
              socket.emit('voice:talk-stop', {});
            }
            return;
          }
          if (res?.ok) {
            const nextSpeaker = res.speaker ?? {
              peerId: selfPeerIdRef.current ?? '',
              nickname: 'Sen',
            };
            activeSpeakerRef.current = nextSpeaker;
            setActiveSpeaker(nextSpeaker);
            setFloorWarning(null);
            applyLocalMuteState(false);
          } else {
            pttHeldRef.current = false;
            applyLocalMuteState(true);
            if (res?.speaker !== undefined) {
              activeSpeakerRef.current = res.speaker;
              setActiveSpeaker(res.speaker);
            }
            showFloorWarning(res?.message ?? 'Diğerinin susmasını bekle');
          }
        }
      );
    },
    [socket, ensureAudioContext, applyLocalMuteState, showFloorWarning]
  );

  const startTalking = useCallback(() => {
    setTalking(true);
  }, [setTalking]);

  const stopTalking = useCallback(() => {
    setTalking(false);
  }, [setTalking]);

  const toggleMute = useCallback(() => {
    setTalking(isMutedRef.current);
  }, [setTalking]);

  // Bas-Konuş (Space tuşu) & pencere odağı kaybında otomatik susturma
  useEffect(() => {
    if (!inVoice || isListenOnly) return;

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      setTalking(true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (isEditableTarget(e.target) && isMutedRef.current) return;
      e.preventDefault();
      setTalking(false);
    };

    const handleBlur = () => {
      setTalking(false);
    };

    const handleVisChange = () => {
      if (document.visibilityState !== 'visible') {
        setTalking(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisChange);
    };
  }, [inVoice, isListenOnly, setTalking]);

  const switchToMic = useCallback(async () => {
    if (!inVoiceRef.current || !socket || !socket.connected) return;
    setVoiceError(null);
    setIsJoining(true);
    try {
      ensureAudioContext();
      const stream = await acquireAndHotSwapMicrophone(selectedInputIdRef.current);
      if (!stream) {
        setVoiceError('Mikrofon izni verilmedi veya mikrofon bulunamadı.');
        return;
      }
      isListenOnlyRef.current = false;
      isMutedRef.current = true;
      setIsListenOnly(false);
      setIsMuted(true);

      if (rawLocalStreamRef.current) {
        for (const track of rawLocalStreamRef.current.getAudioTracks()) {
          track.enabled = false;
        }
      }
      for (const track of stream.getAudioTracks()) {
        track.enabled = false;
      }

      for (const [peerId, entry] of peersRef.current.entries()) {
        if (entry.makingOffer || entry.pc.signalingState !== 'stable') continue;
        try {
          entry.makingOffer = true;
          const offer = await entry.pc.createOffer();
          await entry.pc.setLocalDescription(offer);
          if (entry.pc.localDescription?.sdp) {
            socket.emit('voice:signal', {
              kind: 'offer',
              to: peerId,
              sdp: { type: 'offer', sdp: tuneOpusSdp(entry.pc.localDescription.sdp) },
            });
          }
        } catch {
          // Yoksay
        } finally {
          entry.makingOffer = false;
        }
      }

      socket.emit('voice:mode', { isListenOnly: false, isMuted: true });
      if (relayTargetsRef.current.length > 0) {
        void startRelayCaptureIfNeeded();
      }
    } finally {
      setIsJoining(false);
    }
  }, [socket, ensureAudioContext, acquireAndHotSwapMicrophone, startRelayCaptureIfNeeded]);

  const selectInputDevice = useCallback(
    async (deviceId: string) => {
      selectedInputIdRef.current = deviceId;
      setSelectedInputId(deviceId);
      if (inVoiceRef.current && !isListenOnlyRef.current) {
        const okStream = await acquireAndHotSwapMicrophone(deviceId);
        if (!okStream) {
          onToast('warning', 'Seçilen mikrofona geçilemedi.');
        } else {
          onToast('success', 'Mikrofon güncellendi 🎙️');
        }
      }
    },
    [acquireAndHotSwapMicrophone, onToast]
  );

  const selectOutputDevice = useCallback((deviceId: string) => {
    selectedOutputIdRef.current = deviceId;
    setSelectedOutputId(deviceId);
    const ctx = audioCtxRef.current as (AudioContext & {
      setSinkId?: (sinkId: string) => Promise<void>;
    }) | null;
    if (ctx && typeof ctx.setSinkId === 'function') {
      void ctx.setSinkId(deviceId === 'default' ? '' : deviceId).catch(() => {});
    }
    setAudioRefreshSignal((n) => n + 1);
  }, []);

  const refreshAudioPipeline = useCallback(async () => {
    ensureAudioContext();
    await refreshAudioDevices();
    if (inVoiceRef.current) {
      if (!isListenOnlyRef.current) {
        await acquireAndHotSwapMicrophone(null);
      } else {
        setIosAudioSession('playback');
      }
    }
    setAudioRefreshSignal((n) => n + 1);
    onToast('info', 'Ses ve kulaklık aygıtları yenilendi 🎧');
  }, [ensureAudioContext, refreshAudioDevices, acquireAndHotSwapMicrophone, onToast]);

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
    peerTransportMap,
    activeSpeaker,
    floorWarning,
    audioInputs,
    audioOutputs,
    selectedInputId,
    selectedOutputId,
    supportsOutputSelect,
    audioRefreshSignal,
    joinVoice,
    leaveVoice,
    toggleMute,
    startTalking,
    stopTalking,
    switchToMic,
    selectInputDevice,
    selectOutputDevice,
    refreshAudioPipeline,
    toggleLocalPeerMute,
    kickVoicePeer,
    clearVoiceError: () => setVoiceError(null),
  };
}
