import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Clock, Lock, Shield, Sparkles } from 'lucide-react';
import type { ActionAck, RoomPublicState } from '@yilbasi/shared';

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
    setSubmitting(true);
    const res = await onJoin({
      nickname: nickname.trim(),
      honeypot,
      formOpenedAt: openedAtRef.current,
    });
    setSubmitting(false);
    if (!res.ok && res.message) {
      setError(res.message);
    }
  };

  if (isWaiting) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-10 text-center">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="manifest-card-glow w-full rounded-3xl p-7"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFD166]/15 text-[#FFD166]">
            <Clock className="h-8 w-8 animate-pulse" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Bekleme Odasındasın ✨</h2>
          <p className="mt-2 text-sm text-purple-200/80">
            Rumuzun: <strong className="text-[#FFD166]">{roomState?.me?.nickname}</strong>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-purple-200/75">
            Ece seni onayladığında oyun ekranı otomatik olarak açılacak. Sakın sayfayı kapatma!
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="manifest-card-glow w-full rounded-3xl p-6 sm:p-8"
      >
        <div className="mb-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF2E93]/40 bg-[#FF2E93]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FF70A6]">
            <Sparkles className="h-3.5 w-3.5" /> 31 Aralık 2026 Canlı Yayın
          </span>
          <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white">
            2027 Manifest Partisi
          </h1>
          <p className="mt-2 text-sm text-purple-200/80">
            Ece&apos;nin TikTok Yılbaşı yayınına katıl, 6 farklı parti oyununda zirveye oyna!
          </p>
        </div>

        {roomState?.roomLocked && !roomState?.mod?.authenticated && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs font-medium text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Oda şu anda yeni girişlere kilitli. Daha önce girdiysen otomatik bağlanırsın.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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
            <label htmlFor="nickname-input" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-purple-200/80">
              Oyuncu Rumuzun
            </label>
            <input
              id="nickname-input"
              type="text"
              maxLength={16}
              minLength={2}
              required
              autoComplete="nickname"
              placeholder="Örn: ManifestKraliçesi"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border border-white/15 bg-[#0D071A] px-4 text-base font-semibold text-white placeholder:text-purple-300/40 focus:border-[#FF2E93] focus:outline-none focus:ring-2 focus:ring-[#FF2E93]/30"
            />
            <p className="mt-1.5 text-[11px] text-purple-200/60">
              2–16 karakter; harf, rakam, boşluk veya alt çizgi. Küfür/reklam filtresi aktiftir.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !connected}
            className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#FF2E93] to-[#9D4EDD] px-5 text-base font-extrabold text-white shadow-lg shadow-[#FF2E93]/30 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Katılınıyor...' : connected ? 'Partiye Katıl ✨' : 'Sunucuya Bağlanılıyor...'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-purple-200/65">
          <span className="inline-flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-[#06D6A0]" /> Sunucu Korumalı
          </span>
          <button
            type="button"
            onClick={onOpenModLogin}
            className="min-h-[44px] px-2 font-semibold text-[#FFD166] hover:underline"
          >
            Yayıncı / Moderatör Girişi
          </button>
        </div>
      </motion.div>
    </div>
  );
}
