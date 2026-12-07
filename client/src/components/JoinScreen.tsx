import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Clock, Crown, Lock } from 'lucide-react';
import type { ActionAck, RoomPublicState } from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';
import type { SavedPlayerSession } from '../hooks/useGameClient.js';

interface JoinScreenProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  savedSession: SavedPlayerSession | null;
  onJoin: (input: { nickname: string; honeypot: string; formOpenedAt: number }) => Promise<ActionAck>;
  onResumeSession: () => Promise<ActionAck>;
  onDiscardSavedSession: () => void;
  onOpenModLogin: () => void;
}

export function JoinScreen({
  roomState,
  connected,
  savedSession,
  onJoin,
  onResumeSession,
  onDiscardSavedSession,
  onOpenModLogin,
}: JoinScreenProps) {
  const [nickname, setNickname] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedAtRef = useRef<number>(Date.now());

  const isWaiting = Boolean(roomState?.me?.isWaitingApproval);
  const isModAuthenticated = Boolean(roomState?.mod?.authenticated);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      soundEngine.playWrong();
      setError('Rumuz en az 2 karakter olmalıdır.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onJoin({
      nickname: trimmed,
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
            Rumuzun: <strong className="text-[#C91868] dark:text-[#FF6BB0]">{roomState?.me?.nickname}</strong>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#7D4B65] dark:text-[#B488A0]">
            Ece seni onayladığında sahne otomatik açılacak.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center py-2 sm:py-8">
      <motion.div
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="stage-surface w-full overflow-hidden rounded-[28px]"
      >
        {/* Toz Pembe Stüdyo Görseli */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F7D1E3] dark:bg-[#2B1422]">
          <img
            src="/toz-pembe-stage.jpg"
            alt="Toz Pembe Stüdyo Sahnesi"
            className="h-full w-full object-cover object-top"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent dark:from-[#200E19]"
          />
        </div>

        <div className="px-6 pb-7 pt-2 sm:px-8 sm:pb-8">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
            Test
          </h1>
          <p className="mt-1.5 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
            Rumuzunu yaz, canlı parti oyunlarına katıl.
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
                  onDiscardSavedSession();
                }}
                className="min-h-[44px] w-full rounded-2xl bg-[#FDF2F7] text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
              >
                Farklı bir rumuzla katıl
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
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {roomState?.roomLocked && !roomState?.mod?.authenticated && (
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
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="nickname-input"
                    className="text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                  >
                    Rumuzun
                  </label>
                  <span className="font-scoreboard text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    {nickname.length}/16
                  </span>
                </div>
                <input
                  id="nickname-input"
                  type="text"
                  maxLength={16}
                  autoComplete="nickname"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'nickname-error' : undefined}
                  placeholder="Örn: TozPembeYıldız"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (error) setError(null);
                  }}
                  className="candy-input min-h-[52px] w-full rounded-2xl px-4 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
                />
              </div>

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
            </form>
          )}
        </div>
      </motion.div>

      <button
        type="button"
        onClick={() => {
          soundEngine.playPop();
          onOpenModLogin();
        }}
        className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-extrabold text-[#7D4B65] transition hover:text-[#C91868] dark:text-[#B488A0] dark:hover:text-[#FF6BB0]"
      >
        <Crown className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{isModAuthenticated ? 'Yayıncı Sahnesine Dön' : 'Yayıncı Girişi'}</span>
      </button>
    </div>
  );
}
