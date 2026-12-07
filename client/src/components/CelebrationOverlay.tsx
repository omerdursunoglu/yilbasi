import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { PartyPopper, X } from 'lucide-react';
import { BorderBeam } from './ui/BorderBeam.js';
import { soundEngine } from '../lib/soundEngine.js';

interface CelebrationOverlayProps {
  triggeredAt: number | null;
  isMod: boolean;
  onDismissLocal: () => void;
  onClearGlobal: () => void;
}

export function CelebrationOverlay({
  triggeredAt,
  isMod,
  onDismissLocal,
  onClearGlobal,
}: CelebrationOverlayProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!triggeredAt) return;

    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismissLocal();
      }
    };
    window.addEventListener('keydown', handleKey);

    soundEngine.playCelebration();
    const colors = ['#EC5298', '#C5DF3A', '#F5C43D', '#FFFFFF'];
    const burst = () => {
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.55 },
        colors,
        disableForReducedMotion: true,
      });
    };

    burst();
    const t1 = setTimeout(burst, 700);
    const t2 = setTimeout(burst, 1500);
    return () => {
      window.removeEventListener('keydown', handleKey);
      clearTimeout(t1);
      clearTimeout(t2);
      prevFocus?.focus?.();
    };
  }, [triggeredAt, onDismissLocal]);

  if (!triggeredAt) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismissLocal();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#240B18]/55 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="pink-stage-card relative w-full max-w-md overflow-hidden rounded-3xl p-7 text-center"
      >
        <BorderBeam colorFrom="#EC5298" colorTo="#C5DF3A" durationSec={5} />

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onDismissLocal}
          aria-label="Kutlama ekranını kapat"
          className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5F2F48] transition hover:bg-[#FCE9F2] hover:text-[#240B18]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FCE9F2] text-[#C91868]">
          <PartyPopper className="h-8 w-8" aria-hidden="true" />
        </div>

        <h2 id="celebration-title" className="font-display text-3xl font-extrabold text-[#C91868]">
          MUTLU YILLAR 2027
        </h2>
        <p className="mt-3 text-sm font-semibold leading-relaxed text-[#5F2F48]">
          Tüm manifestlerin gerçeğe dönüştüğü, toz pembe rüyalar gibi şans ve neşe dolu bir 2027 olsun.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onDismissLocal();
            }}
            className="min-h-[46px] rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#AD1258] active:scale-95"
          >
            Sahneye Devam Et
          </button>
          {isMod && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onClearGlobal();
              }}
              className="min-h-[46px] rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] px-4 text-xs font-extrabold text-[#240B18] transition hover:border-[#C91868]"
            >
              Herkesten Kapat
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
