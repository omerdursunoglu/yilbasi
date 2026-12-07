import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Camera, Clock, KeyRound, Lock, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import type { ActionAck, RoomPublicState } from '@yilbasi/shared';
import {
  clearCachedAvatar,
  compressAndUploadAvatar,
  ensureCachedAvatarUploaded,
  readCachedAvatar,
} from '../lib/avatarUpload.js';
import { soundEngine } from '../lib/soundEngine.js';
import type { SavedPlayerProfile, SavedPlayerSession } from '../hooks/useGameClient.js';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';

interface JoinScreenProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  savedSession: SavedPlayerSession | null;
  savedProfile: SavedPlayerProfile | null;
  autoReconnecting?: boolean;
  onJoin: (input: {
    nickname: string;
    entryPin?: string;
    avatarId?: string;
    honeypot: string;
    formOpenedAt: number;
  }) => Promise<ActionAck>;
  onResumeSession: () => Promise<ActionAck>;
  onDiscardSavedSession: () => void;
  onStartAsNewUser: () => void;
}

export function JoinScreen({
  roomState,
  connected,
  savedSession,
  savedProfile,
  autoReconnecting = false,
  onJoin,
  onResumeSession,
  onDiscardSavedSession,
  onStartAsNewUser,
}: JoinScreenProps) {
  const [initialCachedAvatar] = useState(() => readCachedAvatar());
  const [nickname, setNickname] = useState(() => savedProfile?.nickname ?? '');
  const [entryPin, setEntryPin] = useState('');
  const [avatarId, setAvatarId] = useState<string | undefined>(initialCachedAvatar?.avatarId);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | undefined>(
    initialCachedAvatar?.dataUrl
  );
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedAtRef = useRef<number>(Date.now());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isWaiting = Boolean(roomState?.me?.isWaitingApproval);
  const roomActive = Boolean(roomState?.roomActive);
  const needsEntryPin = Boolean(roomState?.entryPinRequired) && !roomState?.mod?.authenticated;
  const showPinField = needsEntryPin || !roomActive;

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setAvatarUploading(true);
    try {
      const uploaded = await compressAndUploadAvatar(file);
      setAvatarId(uploaded.avatarId);
      setAvatarPreviewUrl(uploaded.previewUrl);
      soundEngine.playPop();
    } catch (err) {
      soundEngine.playWrong();
      setError(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (avatarUploading) {
      setError('Fotoğrafınız yükleniyor, lütfen bir saniye bekleyin.');
      return;
    }
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      soundEngine.playWrong();
      setError('Adınız en az 2 karakter olmalıdır.');
      return;
    }
    const trimmedPin = entryPin.trim();
    if (showPinField && trimmedPin.length < 2) {
      soundEngine.playWrong();
      setError('Oyun PIN kodunu girin.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    let resolvedAvatarId = avatarId;
    if (avatarPreviewUrl && avatarPreviewUrl.startsWith('data:image/')) {
      const ensured = await ensureCachedAvatarUploaded(avatarPreviewUrl, avatarId);
      if (ensured) {
        resolvedAvatarId = ensured;
        setAvatarId(ensured);
      } else {
        resolvedAvatarId = undefined;
      }
    }
    const res = await onJoin({
      nickname: trimmed,
      entryPin: trimmedPin,
      avatarId: resolvedAvatarId,
      honeypot,
      formOpenedAt: openedAtRef.current,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playAdmitted();
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  if (autoReconnecting && !isWaiting) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-2 py-12 text-center">
        <motion.div
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="stage-surface w-full rounded-[28px] p-8"
        >
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
            <RefreshCw className="h-7 w-7 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Hesabına Bağlanılıyor
          </h1>
          {savedProfile?.nickname && (
            <p className="mt-2 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              <strong className="text-[#C91868] dark:text-[#FF6BB0]">{savedProfile.nickname}</strong> ile kaldığın yerden devam ediliyor...
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setNickname('');
              setAvatarId(undefined);
              setAvatarPreviewUrl(undefined);
              onStartAsNewUser();
            }}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FDF2F7] px-4 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Yeni Kullanıcı Olarak Devam Et</span>
          </button>
        </motion.div>
      </div>
    );
  }

  if (isWaiting) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-2 py-12 text-center">
        <motion.div
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="stage-surface w-full rounded-[28px] p-8"
        >
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
            <Clock className="h-7 w-7 animate-pulse" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Sahne Arkasında Bekliyorsun
          </h1>
          <p className="mt-2 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
            Adınız: <strong className="text-[#C91868] dark:text-[#FF6BB0]">{roomState?.me?.nickname}</strong>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#7D4B65] dark:text-[#B488A0]">
            Onaylandığında sahne otomatik açılacak.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center py-1 sm:py-2">
      <motion.div
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="stage-surface w-full overflow-hidden rounded-[28px]"
      >
        <div className="p-5 sm:p-6">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
            Hoş Geldin Sevgili İzleyicim
          </h1>
          <p className="mt-1.5 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
            Karmaşık isimler yerine direkt adını yazman oyun akışında daha iyi deneyim sunacaktır.
          </p>

          {savedSession ? (
            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={submitting || !connected}
                onClick={() => {
                  void (async () => {
                    soundEngine.playPop();
                    setSubmitting(true);
                    const res = await onResumeSession();
                    setSubmitting(false);
                    if (res.ok) {
                      soundEngine.playAdmitted();
                    } else if (res.message) {
                      soundEngine.playWrong();
                      setError(res.message);
                    }
                  })();
                }}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:opacity-60"
              >
                <span>{savedSession.nickname} ile Devam Et</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setNickname('');
                  setAvatarId(undefined);
                  setAvatarPreviewUrl(undefined);
                  onDiscardSavedSession();
                  onStartAsNewUser();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FDF2F7] text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Yeni Kullanıcı Olarak Devam Et</span>
              </button>
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-2xl bg-[#FFF0F3] px-3.5 py-2.5 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
              {roomState && !roomActive && (
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#FFF8EB] p-3.5 text-xs font-bold text-[#78350F] dark:bg-[#3B2609] dark:text-[#FCD34D]">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Şu an aktif bir oyun yok. Oyun kurulduğunda PIN ile katılabilirsiniz.</span>
                </div>
              )}

              {roomActive && roomState?.roomLocked && !roomState?.mod?.authenticated && (
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#FFF8EB] p-3.5 text-xs font-bold text-[#78350F] dark:bg-[#3B2609] dark:text-[#FCD34D]">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Oda şu an yeni girişlere kilitli.</span>
                </div>
              )}

              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '-9999px',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                  opacity: 0,
                }}
              >
                <label htmlFor="website_url">Website</label>
                <input
                  id="website_url"
                  name="website_url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                  aria-label="Profil fotoğrafı seç"
                />
                <div className="mb-3 flex items-center gap-3.5 rounded-2xl bg-[#FDF2F7] p-3 dark:bg-[#2B1422]">
                  <VipAvatarBadge
                    nickname={nickname.trim() || 'TP'}
                    avatarUrl={avatarPreviewUrl}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      Profil Fotoğrafı{' '}
                      <span className="font-bold text-[#7D4B65] dark:text-[#B488A0]">
                        (İsteğe Bağlı)
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                      Sahnede ve skor tablosunda görünür.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={avatarUploading || submitting}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#C91868] shadow-xs transition hover:bg-[#FCE6F0] disabled:opacity-60 dark:bg-[#3B1A2D] dark:text-[#FF6BB0] dark:hover:bg-[#4B2239]"
                      >
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {avatarUploading
                            ? 'Yükleniyor...'
                            : avatarPreviewUrl
                              ? 'Fotoğrafı Değiştir'
                              : 'Fotoğraf Yükle'}
                        </span>
                      </button>
                      {avatarPreviewUrl && !avatarUploading && (
                        <button
                          type="button"
                          onClick={() => {
                            clearCachedAvatar();
                            setAvatarId(undefined);
                            setAvatarPreviewUrl(undefined);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#7D4B65] transition hover:bg-white/70 hover:text-[#9F1239] dark:text-[#B488A0] dark:hover:bg-[#3B1A2D] dark:hover:text-[#FDA4AF]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Kaldır</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="nickname-input"
                    className="text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                  >
                    Adınız
                  </label>
                  <span className="font-scoreboard text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    {nickname.length}/16
                  </span>
                </div>
                <input
                  id="nickname-input"
                  type="text"
                  maxLength={16}
                  autoComplete="name"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'nickname-error' : undefined}
                  placeholder="Örn: Deniz"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (error) setError(null);
                  }}
                  className="candy-input min-h-[52px] w-full rounded-2xl px-4 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
                />
              </div>

              {showPinField && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="entry-pin-input"
                      className="flex items-center gap-1.5 text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
                      <span>Giriş PIN&apos;i</span>
                    </label>
                    <span className="text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                      Oyun giriş kodu
                    </span>
                  </div>
                  <input
                    id="entry-pin-input"
                    type="text"
                    maxLength={32}
                    autoComplete="one-time-code"
                    autoCapitalize="none"
                    autoCorrect="off"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'nickname-error' : undefined}
                    placeholder="Oyun PIN kodunu girin"
                    value={entryPin}
                    onChange={(e) => {
                      setEntryPin(e.target.value);
                      if (error) setError(null);
                    }}
                    className="candy-input min-h-[52px] w-full rounded-2xl px-4 text-base font-bold tracking-wider text-[#240B18] placeholder:tracking-normal placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
                  />
                </div>
              )}

              {error && (
                <div
                  id="nickname-error"
                  role="alert"
                  className="flex items-center gap-2 rounded-2xl bg-[#FFF0F3] px-3.5 py-2.5 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !connected}
                className="group flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Sahneye Alınıyor...'
                    : connected
                      ? 'Partiye Katıl'
                      : 'Bağlanılıyor...'}
                </span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>

              {(savedProfile || avatarPreviewUrl) && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    soundEngine.playPop();
                    setNickname('');
                    setAvatarId(undefined);
                    setAvatarPreviewUrl(undefined);
                    setError(null);
                    onStartAsNewUser();
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FDF2F7] text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] disabled:opacity-60 dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Yeni Kullanıcı Olarak Devam Et</span>
                </button>
              )}
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
