import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Clock, Crown, Lock, PartyPopper, ShieldCheck, Sparkles } from 'lucide-react';
import type { ActionAck, RoomPublicState } from '@yilbasi/shared';
import { BorderBeam } from './ui/BorderBeam.js';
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
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-2 py-10 text-center">
        <motion.div
          initial={{ scale: 0.97, opacity: 0.94 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="pink-stage-card relative w-full overflow-hidden rounded-3xl p-7"
        >
          <BorderBeam colorFrom="#EC5298" colorTo="#C5DF3A" durationSec={8} />
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCE9F2] text-[#C91868]">
            <Clock className="h-7 w-7 animate-pulse" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#240B18]">
            Sahne Arkasında Bekliyorsun
          </h1>
          <p className="mt-2 text-sm font-semibold text-[#5F2F48]">
            Parti Biletin:{' '}
            <strong className="text-[#C91868]">{roomState?.me?.nickname}</strong>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#5F2F48]">
            Ece seni onayladığında sahne ekranı otomatik açılacak. Sayfayı açık tut.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center justify-center px-1 py-4 sm:py-8">
      <motion.div
        initial={{ y: 8, opacity: 0.95 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="pink-stage-card relative w-full overflow-hidden rounded-3xl"
      >
        <BorderBeam colorFrom="#EC5298" colorTo="#C5DF3A" durationSec={8} />

        {/* Yılbaşı Partisi Sahne Başlık Kartı */}
        <div className="relative overflow-hidden border-b border-[#C91868]/15 bg-gradient-to-br from-[#FCE4F0] via-[#FFF6FA] to-[#EDF6C5] px-6 py-7 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C5DF3A] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1A2603] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yılbaşı Özel</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF9FC]/95 px-3 py-1 text-[11px] font-extrabold text-[#C91868] shadow-xs">
              <PartyPopper className="h-3.5 w-3.5" aria-hidden="true" />
              <span>6 Canlı Parti Oyunu</span>
            </span>
          </div>

          <h1 className="font-display mt-4 text-3xl font-extrabold leading-tight tracking-tight text-[#240B18] sm:text-4xl">
            ECE&apos;nin <span className="text-[#C91868]">YILBAŞI PARTİSİ</span>
          </h1>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-[#5F2F48]">
            Ece&apos;nin canlı yılbaşı partisine katıl, 6 farklı eğlenceli oyunda arkadaşlarınla yarış ve zirveye adını yazdır.
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {savedSession && (
            <div className="mb-5 rounded-2xl border border-[#C91868]/25 bg-[#FDF0F6] p-4">
              <p className="text-xs font-extrabold text-[#5F2F48]">
                Kayıtlı oturum bulundu:{' '}
                <strong className="text-[#C91868]">{savedSession.nickname}</strong>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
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
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#C5DF3A] px-4 text-xs font-extrabold text-[#1A2603] shadow-xs transition hover:brightness-95 active:scale-95 disabled:opacity-60"
                >
                  {savedSession.nickname} ile Devam Et
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onDiscardSavedSession();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#C91868]/20 bg-white px-3.5 text-xs font-bold text-[#5F2F48] hover:text-[#240B18]"
                >
                  Farklı Rumuz
                </button>
              </div>
            </div>
          )}

          {roomState?.roomLocked && !roomState?.mod?.authenticated && (
            <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#B45309]/35 bg-[#FFF8EB] p-3.5 text-xs font-bold text-[#78350F]">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Oda şu anda yeni girişlere kilitli. Kayıtlı oturumun varsa yukarıdan devam edebilirsin.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {/* Botlara karşı görünmez Honeypot alanı */}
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
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="nickname-input"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#5F2F48]"
                >
                  Oyuncu Rumuzun
                </label>
                <span className="font-scoreboard text-[11px] font-bold text-[#7D4B65]">
                  {nickname.length}/16
                </span>
              </div>
              <input
                id="nickname-input"
                type="text"
                maxLength={16}
                autoComplete="nickname"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'nickname-error' : 'nickname-hint'}
                placeholder="Örn: YıldızOyuncu"
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  if (error) setError(null);
                }}
                className="min-h-[50px] w-full rounded-2xl border-2 border-[#C91868]/20 bg-white px-4 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/75 focus:border-[#C91868]"
              />
              <p id="nickname-hint" className="mt-1.5 text-xs font-semibold text-[#7D4B65]">
                2–16 karakter. Küfür, hakaret ve reklam filtresi aktiftir.
              </p>
            </div>

            {error && (
              <div
                id="nickname-error"
                role="alert"
                className="flex items-center gap-2 rounded-2xl border border-[#C81E3D]/35 bg-[#FFF0F3] px-3.5 py-2.5 text-xs font-extrabold text-[#9F1239]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !connected}
              className="group flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_12px_24px_-10px_rgba(201,24,104,0.55)] transition hover:bg-[#AD1258] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
            >
              <span>
                {submitting
                  ? 'Sahneye Alınıyor...'
                  : connected
                    ? 'Partiye Katıl'
                    : 'Sunucuya Bağlanılıyor...'}
              </span>
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-[#C91868]/12 pt-4 text-xs font-bold text-[#5F2F48]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0C7A4D]" aria-hidden="true" />
              <span>Canlı Koruma Aktif</span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onOpenModLogin();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 font-extrabold text-[#C91868] hover:underline"
            >
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isModAuthenticated ? 'Yayıncı Sahnesine Dön' : 'Yayıncı Girişi'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
