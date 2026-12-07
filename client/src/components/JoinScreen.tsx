import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, Crown, Lock, ShieldCheck, Ticket } from 'lucide-react';
import type { ActionAck, RoomPublicState } from '@yilbasi/shared';
import { BorderBeam } from './ui/BorderBeam.js';
import { soundEngine } from '../lib/soundEngine.js';

interface JoinScreenProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  onJoin: (input: { nickname: string; honeypot: string; formOpenedAt: number }) => Promise<ActionAck>;
  onOpenModLogin: () => void;
}

export function JoinScreen({ roomState, connected, onJoin, onOpenModLogin }: JoinScreenProps) {
  const [nickname, setNickname] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedAtRef = useRef<number>(Date.now());

  const isWaiting = Boolean(roomState?.me?.isWaitingApproval);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nickname.trim().length < 2) {
      setError('Rumuz en az 2 karakter olmalıdır.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onJoin({
      nickname: nickname.trim(),
      honeypot,
      formOpenedAt: openedAtRef.current,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
    } else if (res.message) {
      setError(res.message);
    }
  };

  if (isWaiting) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-2 py-10 text-center">
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="vip-stage-card relative w-full overflow-hidden rounded-2xl p-7"
        >
          <BorderBeam colorFrom="#F4C95D" colorTo="#C8FF00" durationSec={8} />
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/12 text-[#F4C95D]">
            <Clock className="h-7 w-7 animate-pulse" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#F8F5EE]">
            Sahne Arkasında Bekliyorsun
          </h2>
          <p className="mt-2 text-sm text-[#B8B4AC]">
            VIP Biletin:{' '}
            <strong className="text-[#F4C95D]">{roomState?.me?.nickname}</strong>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#B8B4AC]">
            Ece seni onayladığında sahne ekranı otomatik açılacak. Sayfayı açık tut.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center px-1 py-6 sm:py-10">
      <motion.div
        initial={{ y: 8, opacity: 0.92 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="vip-stage-card relative w-full overflow-hidden rounded-2xl"
      >
        <BorderBeam colorFrom="#F4C95D" colorTo="#C8FF00" durationSec={8} />

        {/* VIP Sahne Arkası Bileti Üst Şeridi */}
        <div className="vip-chrome-sheen flex items-center justify-between border-b border-dashed border-[#F8F5EE]/15 px-6 py-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[#F4C95D]">
            <Ticket className="h-4 w-4" />
            <span>VIP SAHNE BİLETİ</span>
          </div>
          <span className="font-scoreboard text-xs font-bold text-[#B8B4AC]">31.12.26</span>
        </div>

        <div className="p-6 sm:p-7">
          <h1 className="font-display text-3xl font-extrabold leading-[1.08] text-[#F8F5EE] sm:text-4xl">
            2027 Manifest Sahnesi
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#B8B4AC]">
            Ece&apos;nin canlı yılbaşı yayınına bağlan, 6 farklı parti oyununda sıralamaya adını yazdır.
          </p>

          {roomState?.roomLocked && !roomState?.mod?.authenticated && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#F4C95D]/35 bg-[#F4C95D]/10 p-3.5 text-xs font-medium text-[#F4C95D]">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Oda şu anda yeni girişlere kilitli. Daha önce katıldıysan otomatik bağlanırsın.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
              <label
                htmlFor="nickname-input"
                className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#B8B4AC]"
              >
                Sahne Adın (Rumuz)
              </label>
              <input
                id="nickname-input"
                type="text"
                maxLength={16}
                minLength={2}
                required
                autoComplete="nickname"
                placeholder="Örn: ManifestEce"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="min-h-[50px] w-full rounded-xl border border-[#F8F5EE]/15 bg-[#08080A] px-4 text-base font-semibold text-[#F8F5EE] placeholder:text-[#9A958E] focus:border-[#C8FF00] focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-[#9A958E]">
                2–16 karakter. Küfür, hakaret ve bağlantı filtresi aktiftir.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-[#FF2E54]/45 bg-[#FF2E54]/12 px-3.5 py-2.5 text-xs font-semibold text-[#FF9CAE]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !connected}
              className="group flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F4C95D] px-5 text-sm font-extrabold uppercase tracking-wider text-[#08080A] shadow-[0_12px_28px_-10px_rgba(244,201,93,0.5)] transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <span>
                {submitting
                  ? 'Sahneye Alınıyor...'
                  : connected
                    ? 'Sahneye Giriş Yap'
                    : 'Sunucuya Bağlanılıyor...'}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-[#F8F5EE]/10 pt-4 text-xs text-[#B8B4AC]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#22E58B]" />
              <span>Canlı Koruma Aktif</span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onOpenModLogin();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 font-bold text-[#F4C95D] transition hover:text-[#C8FF00]"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Yayıncı Girişi</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
