import { useEffect, useRef, useState } from 'react';
import {
  Crown,
  Headphones,
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  Trash2,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ActionAck, ChatMessagePublic, ModActionInput, VoicePeerPublic } from '@yilbasi/shared';
import { resolveAvatarUrl } from '../lib/avatarUpload.js';
import { Select } from './ui/Select.js';
import type {
  AudioDeviceOption,
  PeerTransportKind,
  RemoteVoiceStream,
} from '../hooks/useVoiceChat.js';

interface RemoteAudioPlayerProps {
  stream: MediaStream;
  muted: boolean;
  outputDeviceId: string;
  unlockSignal: number;
  onAutoplayBlocked: () => void;
}

function RemoteAudioPlayer({
  stream,
  muted,
  outputDeviceId,
  unlockSignal,
  onAutoplayBlocked,
}: RemoteAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.srcObject = stream;

    const tryPlay = () => {
      void el.play().catch((err) => {
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          onAutoplayBlocked();
        }
      });
    };

    tryPlay();
    const tracks = stream.getAudioTracks();
    for (const t of tracks) {
      t.addEventListener('unmute', tryPlay);
    }

    return () => {
      for (const t of tracks) {
        t.removeEventListener('unmute', tryPlay);
      }
    };
  }, [stream, unlockSignal, onAutoplayBlocked]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = muted;
  }, [muted]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || typeof el.setSinkId !== 'function') return;
    if (!outputDeviceId || outputDeviceId === 'default') return;
    void el.setSinkId(outputDeviceId).catch(() => {});
  }, [outputDeviceId, unlockSignal]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      className="sr-only pointer-events-none h-0 w-0 opacity-0"
    />
  );
}

interface FloatingCommsDockProps {
  myPlayerId: string | null;
  isMod: boolean;
  chatMessages: ChatMessagePublic[];
  unreadChatCount: number;
  chatOpen: boolean;
  onSetChatOpen: (open: boolean) => void;
  onSendChatMessage: (text: string) => Promise<ActionAck>;
  onModAction: (action: ModActionInput) => Promise<unknown>;

  voicePeers: VoicePeerPublic[];
  inVoice: boolean;
  selfPeerId: string | null;
  isMuted: boolean;
  isListenOnly: boolean;
  isJoiningVoice: boolean;
  voiceError: string | null;
  remoteStreams: RemoteVoiceStream[];
  speakingMap: Record<string, boolean>;
  localPeerMuteMap: Record<string, boolean>;
  autoplayBlocked: boolean;
  onAutoplayBlocked: () => void;
  onClearAutoplayBlocked: () => void;
  peerTransportMap: Record<string, PeerTransportKind>;
  activeSpeaker: { peerId: string; nickname: string } | null;
  floorWarning: string | null;
  audioInputs: AudioDeviceOption[];
  audioOutputs: AudioDeviceOption[];
  selectedInputId: string;
  selectedOutputId: string;
  supportsOutputSelect: boolean;
  audioRefreshSignal: number;
  onJoinVoice: (opts?: { listenOnly?: boolean }) => Promise<{ ok: boolean; canListenOnly?: boolean }>;
  onLeaveVoice: () => void;
  onToggleVoiceMute: () => void;
  onStartTalking: () => void;
  onStopTalking: () => void;
  onSwitchToMic: () => Promise<void>;
  onSelectInputDevice: (deviceId: string) => Promise<void>;
  onSelectOutputDevice: (deviceId: string) => void;
  onRefreshAudioPipeline: () => Promise<void>;
  onToggleLocalPeerMute: (peerId: string) => void;
  onKickVoicePeer: (peerId: string) => Promise<ActionAck>;
  onClearVoiceError: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function FloatingCommsDock({
  myPlayerId,
  isMod,
  chatMessages,
  unreadChatCount,
  chatOpen,
  onSetChatOpen,
  onSendChatMessage,
  onModAction,
  voicePeers,
  inVoice,
  selfPeerId,
  isMuted,
  isListenOnly,
  isJoiningVoice,
  voiceError,
  remoteStreams,
  speakingMap,
  localPeerMuteMap,
  autoplayBlocked,
  onAutoplayBlocked,
  onClearAutoplayBlocked,
  peerTransportMap,
  activeSpeaker,
  floorWarning,
  audioInputs,
  audioOutputs,
  selectedInputId,
  selectedOutputId,
  supportsOutputSelect,
  audioRefreshSignal,
  onJoinVoice,
  onLeaveVoice,
  onToggleVoiceMute: _onToggleVoiceMute,
  onStartTalking,
  onStopTalking,
  onSwitchToMic,
  onSelectInputDevice,
  onSelectOutputDevice,
  onRefreshAudioPipeline,
  onToggleLocalPeerMute,
  onKickVoicePeer,
  onClearVoiceError,
}: FloatingCommsDockProps) {
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [audioUnlockSignal, setAudioUnlockSignal] = useState(0);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (chatOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatOpen, chatMessages.length]);

  const handleToggleChat = () => {
    const next = !chatOpen;
    if (next) setVoiceOpen(false);
    onSetChatOpen(next);
  };

  const handleToggleVoicePanel = () => {
    const next = !voiceOpen;
    if (next) onSetChatOpen(false);
    setVoiceOpen(next);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const res = await onSendChatMessage(trimmed);
      if (res.ok) {
        setDraft('');
        inputRef.current?.focus();
      }
    } finally {
      setSending(false);
    }
  };

  const activeSpeakers = voicePeers.filter(
    (p) => !p.isMuted && !p.isListenOnly && Boolean(speakingMap[p.peerId])
  );
  const someoneSpeaking = activeSpeakers.length > 0;
  const activeSpeakerLabel =
    activeSpeakers.length === 1
      ? `${activeSpeakers[0]!.nickname}`
      : activeSpeakers.length > 1
        ? `${activeSpeakers[0]!.nickname} +${activeSpeakers.length - 1}`
        : null;

  return (
    <>
      {/* Uzak ses akışları (görünmez ama DOM'da aktif ses oynatıcılar) */}
      {remoteStreams.map(({ peerId, stream }) => (
        <RemoteAudioPlayer
          key={peerId}
          stream={stream}
          muted={Boolean(localPeerMuteMap[peerId])}
          outputDeviceId={selectedOutputId}
          unlockSignal={audioUnlockSignal + audioRefreshSignal}
          onAutoplayBlocked={onAutoplayBlocked}
        />
      ))}

      <div className="pointer-events-none fixed right-3 bottom-[max(0.85rem,env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-2.5 sm:right-5 sm:bottom-5">
        {/* Sohbet Çekmecesi (Tamamen Sessiz) */}
        {chatOpen && (
          <section
            role="dialog"
            aria-label="Canlı Sohbet"
            className="pointer-events-auto flex max-h-[calc(100dvh-6.5rem)] w-[calc(100vw-1.5rem)] max-w-[360px] flex-col overflow-hidden rounded-[26px] bg-white/95 shadow-[0_24px_60px_-18px_rgba(136,20,74,0.32)] ring-1 ring-[#C91868]/12 backdrop-blur-xl dark:bg-[#200E19]/95 dark:shadow-[0_24px_60px_-18px_rgba(0,0,0,0.75)] dark:ring-[#FFB6D9]/12 sm:w-[370px]"
          >
            <div className="flex items-center justify-between gap-2 bg-[#FDF2F7] px-4 py-3 dark:bg-[#2B1422]">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#C91868] text-white">
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    Canlı Sohbet
                  </h2>
                  <p className="text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    Sessiz mod • {chatMessages.length} mesaj
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {isMod && chatMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void onModAction({ kind: 'clear-chat' })}
                    title="Sohbeti Temizle"
                    aria-label="Sohbeti Temizle"
                    className="inline-flex h-8 items-center gap-1 rounded-xl bg-white px-2.5 text-[11px] font-extrabold text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:bg-[#200E19] dark:text-[#FDA4AF] dark:hover:bg-[#43121E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Temizle</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSetChatOpen(false)}
                  aria-label="Sohbeti Kapat"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#5F2F48] transition hover:bg-[#FCE6F0] hover:text-[#240B18] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto px-3.5 py-3 sm:max-h-[320px]">
              {chatMessages.length === 0 ? (
                <div className="my-auto rounded-2xl bg-[#FDF2F7] px-4 py-6 text-center text-xs font-bold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
                  Henüz mesaj yok. İlk selamı sen gönder!
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const isMine = myPlayerId
                    ? msg.senderId === myPlayerId
                    : isMod && msg.senderId.startsWith('mod:');
                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`relative max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                          isMine
                            ? 'rounded-br-md bg-[#C91868] text-white'
                            : 'rounded-bl-md bg-[#FDF2F7] text-[#240B18] dark:bg-[#2B1422] dark:text-[#FCEEF5]'
                        }`}
                      >
                        <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-extrabold">
                          {!isMine && (
                            msg.avatarUrl ? (
                              <img
                                src={resolveAvatarUrl(msg.avatarUrl)}
                                alt={msg.nickname}
                                className="h-3.5 w-3.5 shrink-0 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className="inline-block h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: msg.avatarColor }}
                                aria-hidden="true"
                              />
                            )
                          )}
                          <span className={isMine ? 'text-white/90' : 'text-[#5F2F48] dark:text-[#DAB5C9]'}>
                            {isMine ? 'Sen' : msg.nickname}
                          </span>
                          {msg.isModerator && (
                            <Crown
                              className={`h-3 w-3 shrink-0 ${
                                isMine ? 'text-[#F5C43D]' : 'text-[#C91868] dark:text-[#FF6BB0]'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`font-scoreboard ml-1 text-[10px] font-semibold ${
                              isMine ? 'text-white/75' : 'text-[#7D4B65] dark:text-[#B488A0]'
                            }`}
                          >
                            {formatTime(msg.createdAt)}
                          </span>
                          {isMod && (
                            <button
                              type="button"
                              onClick={() =>
                                void onModAction({
                                  kind: 'delete-chat-message',
                                  messageId: msg.id,
                                })
                              }
                              aria-label="Mesajı Sil"
                              title="Mesajı Sil"
                              className={`ml-1 rounded p-0.5 transition ${
                                isMine
                                  ? 'text-white/75 hover:bg-white/20 hover:text-white'
                                  : 'text-[#7D4B65] hover:bg-[#FCE2EE] hover:text-[#C81E3D] dark:text-[#B488A0] dark:hover:bg-[#43121E] dark:hover:text-[#FDA4AF]'
                              }`}
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <p className="break-words font-semibold">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={listEndRef} />
            </div>

            <form
              onSubmit={handleSendChat}
              className="flex items-center gap-2 border-t border-[#F7D1E3]/60 bg-white px-3 py-2.5 dark:border-[#FFB6D9]/12 dark:bg-[#200E19]"
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={240}
                placeholder="Mesaj yaz..."
                aria-label="Sohbet mesajı"
                className="candy-input min-h-[40px] flex-1 rounded-xl px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Mesaj Gönder"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C91868] text-white transition hover:bg-[#AD1258] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </section>
        )}

        {/* Sesli İletişim Paneli */}
        {voiceOpen && (
          <section
            role="dialog"
            aria-label="Sesli İletişim"
            className="pointer-events-auto flex max-h-[calc(100dvh-6.5rem)] w-[calc(100vw-1.5rem)] max-w-[360px] flex-col overflow-hidden rounded-[26px] bg-white/95 shadow-[0_24px_60px_-18px_rgba(136,20,74,0.32)] ring-1 ring-[#C91868]/12 backdrop-blur-xl dark:bg-[#200E19]/95 dark:shadow-[0_24px_60px_-18px_rgba(0,0,0,0.75)] dark:ring-[#FFB6D9]/12 sm:w-[370px]"
          >
            <div className="flex items-center justify-between gap-2 bg-[#FDF2F7] px-4 py-3 dark:bg-[#2B1422]">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                    inVoice ? 'bg-[#C5DF3A] text-[#1A2603]' : 'bg-[#C91868] text-white'
                  }`}
                >
                  <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    Sesli İletişim
                  </h2>
                  <p className="text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    {voicePeers.length === 0
                      ? 'Şu an odada kimse yok'
                      : `${voicePeers.length} kişi seste`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {inVoice && (
                  <button
                    type="button"
                    onClick={() => void onRefreshAudioPipeline()}
                    title="Kulaklık / Ses Aygıtını Yenile"
                    aria-label="Kulaklık ve ses aygıtını yenile"
                    className="inline-flex h-8 items-center gap-1 rounded-xl bg-white px-2.5 text-[11px] font-extrabold text-[#C91868] transition hover:bg-[#FCE6F0] dark:bg-[#200E19] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Yenile</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setVoiceOpen(false)}
                  aria-label="Ses Panelini Kapat"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#5F2F48] transition hover:bg-[#FCE6F0] hover:text-[#240B18] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-3 p-3.5">
              {autoplayBlocked && inVoice && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFF8EB] p-2.5 text-xs font-bold text-[#78350F] dark:bg-[#3B2609] dark:text-[#FCD34D]">
                  <span>Tarayıcı sesi otomatik başlatmayı duraklattı.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioUnlockSignal((n) => n + 1);
                      onClearAutoplayBlocked();
                    }}
                    className="shrink-0 rounded-xl bg-[#C91868] px-3 py-1.5 text-[11px] font-extrabold text-white"
                  >
                    Sesi Başlat
                  </button>
                </div>
              )}

              {voiceError && (
                <div className="rounded-2xl bg-[#FFF0F3] p-3 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]">
                  <p>{voiceError}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearVoiceError();
                        void onJoinVoice({ listenOnly: true });
                      }}
                      className="rounded-xl bg-[#C91868] px-3 py-1.5 text-[11px] font-extrabold text-white"
                    >
                      Sadece Dinle ile Katıl
                    </button>
                    <button
                      type="button"
                      onClick={onClearVoiceError}
                      className="rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]"
                    >
                      Kapat
                    </button>
                  </div>
                </div>
              )}

              {!inVoice ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                    İsteyenler sesli sohbete katılıp konuşabilir veya mikrofon açmadan sadece dinleyebilir.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isJoiningVoice}
                      onClick={() => void onJoinVoice({ listenOnly: false })}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-[#C91868] px-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#AD1258] disabled:opacity-50"
                    >
                      <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{isJoiningVoice ? 'Bağlanıyor...' : 'Mikrofonla Katıl'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isJoiningVoice}
                      onClick={() => void onJoinVoice({ listenOnly: true })}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#C91868] transition hover:bg-[#FCE2EE] disabled:opacity-50 dark:bg-[#2B1422] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
                    >
                      <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Sadece Dinle</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F4F9DA] p-2.5 dark:bg-[#2B3709]">
                  <div>
                    <div className="text-xs font-extrabold text-[#1A2603] dark:text-[#DDF46E]">
                      {isListenOnly
                        ? 'Dinleyici Modundasın'
                        : activeSpeaker && activeSpeaker.peerId !== selfPeerId
                          ? `${activeSpeaker.nickname} konuşuyor...`
                          : isMuted
                            ? 'Sadece Bas ve Konuş (Susturulmuş)'
                            : 'Konuşuyorsun 🎙️'}
                    </div>
                    {!isListenOnly && (
                      <div className="text-[10px] font-bold text-[#3F5E06] dark:text-[#B4DA27]">
                        {activeSpeaker && activeSpeaker.peerId !== selfPeerId
                          ? 'Sıran için diğerinin susmasını bekle'
                          : 'Butona veya Space tuşuna basılı tut'}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isListenOnly ? (
                      <button
                        type="button"
                        onClick={() => void onSwitchToMic()}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#C91868] px-2.5 text-[11px] font-extrabold text-white transition hover:bg-[#AD1258]"
                      >
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bas ve Konuş&apos;a Geç</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                          onStartTalking();
                        }}
                        onPointerUp={onStopTalking}
                        onPointerCancel={onStopTalking}
                        onLostPointerCapture={onStopTalking}
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label="Bas ve Konuş"
                        className={`inline-flex min-h-[36px] select-none touch-none items-center gap-1 rounded-xl px-3 text-[11px] font-extrabold transition ${
                          activeSpeaker && activeSpeaker.peerId !== selfPeerId
                            ? 'bg-white/70 text-[#7D4B65] ring-1 ring-[#C91868]/15 dark:bg-[#200E19]/70 dark:text-[#B488A0]'
                            : isMuted
                              ? 'bg-white text-[#5F2F48] hover:bg-[#FCE6F0] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
                              : 'bg-[#1A2603] text-[#C5DF3A] ring-2 ring-[#1A2603]/30'
                        }`}
                      >
                        {isMuted ? (
                          <>
                            <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Bas ve Konuş</span>
                          </>
                        ) : (
                          <>
                            <Mic className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                            <span>Yayında...</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onLeaveVoice}
                      aria-label="Sesten Ayrıl"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#C81E3D] px-2.5 text-[11px] font-extrabold text-white transition hover:bg-[#A81631]"
                    >
                      <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ayrıl</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Kulaklık / Mikrofon Seçici (cihaz birden fazlaysa veya kulaklık takıldıysa) */}
              {inVoice && (audioInputs.length > 0 || (supportsOutputSelect && audioOutputs.length > 1)) && (
                <div className="space-y-1.5 rounded-2xl bg-[#FDF2F7] p-2.5 dark:bg-[#2B1422]">
                  {!isListenOnly && audioInputs.length > 0 && (
                    <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
                      <span className="shrink-0">Mikrofon:</span>
                      <Select
                        compact
                        wrapperClassName="min-w-0 flex-1"
                        value={selectedInputId}
                        onChange={(e) => void onSelectInputDevice(e.target.value)}
                        aria-label="Mikrofon aygıtı"
                        className="w-full truncate rounded-lg bg-white pl-2 py-1 text-[11px] font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                      >
                        {audioInputs.map((dev) => (
                          <option key={dev.deviceId} value={dev.deviceId}>
                            {dev.label}
                          </option>
                        ))}
                      </Select>
                    </label>
                  )}
                  {supportsOutputSelect && audioOutputs.length > 1 && (
                    <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
                      <span className="shrink-0">Çıkış:</span>
                      <Select
                        compact
                        wrapperClassName="min-w-0 flex-1"
                        value={selectedOutputId}
                        onChange={(e) => onSelectOutputDevice(e.target.value)}
                        aria-label="Hoparlör veya kulaklık aygıtı"
                        className="w-full truncate rounded-lg bg-white pl-2 py-1 text-[11px] font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                      >
                        {audioOutputs.map((dev) => (
                          <option key={dev.deviceId} value={dev.deviceId}>
                            {dev.label}
                          </option>
                        ))}
                      </Select>
                    </label>
                  )}
                </div>
              )}

              {/* Sesteki Katılımcılar */}
              <div className="max-h-[200px] space-y-1.5 overflow-y-auto">
                {voicePeers.length === 0 ? (
                  <div className="rounded-2xl bg-[#FDF2F7] px-3 py-4 text-center text-[11px] font-bold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
                    İlk katılan sen ol!
                  </div>
                ) : (
                  voicePeers.map((peer) => {
                    const isSelf = peer.peerId === selfPeerId;
                    const isSpeaking = Boolean(speakingMap[peer.peerId]) && !peer.isMuted;
                    const locallyMuted = Boolean(localPeerMuteMap[peer.peerId]);
                    return (
                      <div
                        key={peer.peerId}
                        className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 transition ${
                          isSpeaking
                            ? 'bg-[#F4F9DA] ring-1 ring-[#C5DF3A] dark:bg-[#2B3709]'
                            : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-extrabold text-white ${
                              isSpeaking ? 'ring-2 ring-[#8CA80C] ring-offset-1 dark:ring-offset-[#2B3709]' : ''
                            }`}
                            style={{ backgroundColor: peer.avatarColor }}
                          >
                            {peer.avatarUrl ? (
                              <img
                                src={resolveAvatarUrl(peer.avatarUrl)}
                                alt={peer.nickname}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              peer.nickname.slice(0, 1).toUpperCase()
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                              <span className="truncate">
                                {peer.nickname}
                                {isSelf ? ' (Sen)' : ''}
                              </span>
                              {peer.isModerator && (
                                <Crown className="h-3 w-3 shrink-0 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                              <span>
                                {peer.isListenOnly
                                  ? 'Sadece dinliyor'
                                  : peer.isMuted
                                    ? 'Mikrofon kapalı'
                                    : isSpeaking
                                      ? 'Konuşuyor...'
                                      : 'Bağlı'}
                              </span>
                              {inVoice && !isSelf && peerTransportMap[peer.peerId] && (
                                <span
                                  className={`rounded-full px-1.5 py-0.2 text-[9px] font-extrabold ${
                                    peerTransportMap[peer.peerId] === 'p2p'
                                      ? 'bg-[#DDF6EB] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                                      : peerTransportMap[peer.peerId] === 'relay'
                                        ? 'bg-[#FFF5D6] text-[#8C5A00] dark:bg-[#3A2B09] dark:text-[#FCD34D]'
                                        : 'bg-white text-[#7D4B65] dark:bg-[#200E19] dark:text-[#B488A0]'
                                  }`}
                                >
                                  {peerTransportMap[peer.peerId] === 'p2p'
                                    ? 'P2P'
                                    : peerTransportMap[peer.peerId] === 'relay'
                                      ? 'Aktarma'
                                      : 'Bağlanıyor'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {peer.isListenOnly ? (
                            <Headphones className="h-3.5 w-3.5 text-[#7D4B65] dark:text-[#B488A0]" aria-hidden="true" />
                          ) : peer.isMuted ? (
                            <MicOff className="h-3.5 w-3.5 text-[#7D4B65] dark:text-[#B488A0]" aria-hidden="true" />
                          ) : (
                            <Mic
                              className={`h-3.5 w-3.5 ${
                                isSpeaking
                                  ? 'text-[#0C7A4D] dark:text-[#34D399]'
                                  : 'text-[#5F2F48] dark:text-[#DAB5C9]'
                              }`}
                              aria-hidden="true"
                            />
                          )}

                          {inVoice && !isSelf && !peer.isListenOnly && (
                            <button
                              type="button"
                              onClick={() => onToggleLocalPeerMute(peer.peerId)}
                              aria-label={
                                locallyMuted
                                  ? `${peer.nickname} sesini aç`
                                  : `${peer.nickname} sesini kıs`
                              }
                              title={locallyMuted ? 'Kendi ekranımda sesini aç' : 'Kendi ekranımda sustur'}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#5F2F48] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]"
                            >
                              {locallyMuted ? (
                                <VolumeX className="h-3.5 w-3.5 text-[#C81E3D] dark:text-[#FB7185]" aria-hidden="true" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}

                          {isMod && !isSelf && (
                            <button
                              type="button"
                              onClick={() => void onKickVoicePeer(peer.peerId)}
                              aria-label={`${peer.nickname} sesten çıkar`}
                              title="Sesten Çıkar"
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:bg-[#200E19] dark:text-[#FDA4AF] dark:hover:bg-[#43121E]"
                            >
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}

        {/* Hafif Sıra Bekleme Uyarısı */}
        {floorWarning && inVoice && !isListenOnly && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none rounded-full bg-[#240B18]/88 px-3.5 py-1.5 text-[11px] font-bold text-[#FCEEF5] shadow-md backdrop-blur-md dark:bg-[#FCEEF5]/92 dark:text-[#240B18]"
          >
            {floorWarning}
          </div>
        )}

        {/* Sağ Altta Yüzen Bas ve Konuş, Ses & Chat Butonları */}
        <div className="pointer-events-auto flex items-center gap-2">
          {inVoice && !isListenOnly && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onStartTalking();
              }}
              onPointerUp={onStopTalking}
              onPointerCancel={onStopTalking}
              onLostPointerCapture={onStopTalking}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Bas ve Konuş (Basılı tut veya Space)"
              title="Bas ve Konuş (Basılı tut veya Space)"
              className={`inline-flex h-12 select-none touch-none items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold shadow-[0_12px_28px_-10px_rgba(36,11,24,0.35)] transition active:scale-95 ${
                activeSpeaker && activeSpeaker.peerId !== selfPeerId
                  ? 'bg-white/85 text-[#7D4B65] ring-1 ring-[#C91868]/15 dark:bg-[#200E19]/85 dark:text-[#B488A0] dark:ring-[#FFB6D9]/15'
                  : isMuted
                    ? 'bg-white text-[#5F2F48] ring-1 ring-[#C91868]/25 dark:bg-[#200E19] dark:text-[#DAB5C9] dark:ring-[#FFB6D9]/30'
                    : 'bg-[#1A2603] text-[#C5DF3A] ring-2 ring-[#C5DF3A]'
              }`}
            >
              {isMuted ? (
                <>
                  <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Bas ve Konuş</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
                  <span>Konuşuyorsun</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleVoicePanel}
            aria-label={
              activeSpeakerLabel
                ? `Sesli İletişim — ${activeSpeakerLabel} konuşuyor`
                : 'Sesli İletişim'
            }
            aria-expanded={voiceOpen}
            title="Sesli İletişim"
            className={`relative inline-flex h-12 max-w-[190px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold shadow-[0_14px_30px_-10px_rgba(136,20,74,0.34)] transition active:scale-95 ${
              inVoice
                ? 'bg-[#C5DF3A] text-[#1A2603] ring-2 ring-white dark:ring-[#200E19]'
                : voiceOpen
                  ? 'bg-[#240B18] text-white dark:bg-[#FF6BB0] dark:text-[#240B18]'
                  : 'bg-white/95 text-[#240B18] ring-1 ring-[#C91868]/15 hover:bg-[#FDF2F7] dark:bg-[#200E19]/95 dark:text-[#FCEEF5] dark:ring-[#FFB6D9]/20 dark:hover:bg-[#2B1422]'
            }`}
          >
            {someoneSpeaking ? (
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0C7A4D] animate-pulse"
              />
            ) : (
              <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {activeSpeakerLabel ? activeSpeakerLabel : inVoice ? 'Seste' : 'Ses'}
            </span>
            {voicePeers.length > 0 && (
              <span
                className={`font-scoreboard inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                  someoneSpeaking
                    ? 'bg-[#0C7A4D] text-white'
                    : inVoice
                      ? 'bg-[#1A2603]/15 text-[#1A2603]'
                      : 'bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]'
                }`}
              >
                {voicePeers.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleChat}
            aria-label={
              unreadChatCount > 0
                ? `Canlı Sohbet (${unreadChatCount} okunmamış mesaj)`
                : 'Canlı Sohbet'
            }
            aria-expanded={chatOpen}
            title="Canlı Sohbet"
            className={`relative flex h-13 w-13 items-center justify-center rounded-full shadow-[0_14px_32px_-10px_rgba(201,24,104,0.55)] transition active:scale-95 ${
              chatOpen
                ? 'bg-[#240B18] text-white dark:bg-[#FF6BB0] dark:text-[#240B18]'
                : 'bg-[#C91868] text-white hover:bg-[#AD1258]'
            }`}
          >
            {chatOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            )}

            {unreadChatCount > 0 && !chatOpen && (
              <span
                aria-hidden="true"
                className="font-scoreboard absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C81E3D] px-1 text-[11px] font-extrabold text-white ring-2 ring-white dark:ring-[#13070F]"
              >
                {unreadChatCount > 99 ? '99+' : unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </>
  );
}
