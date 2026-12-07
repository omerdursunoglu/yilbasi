import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { PartyPopper, X } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#240B18]/45 p-4 backdrop-blur-md dark:bg-black/65"
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="stage-surface relative w-full max-w-md rounded-[28px] p-8 text-center"
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onDismissLocal}
          aria-label="Kutlama ekranını kapat"
          className="absolute right-4 top-4 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#FDF2F7] text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
          <PartyPopper className="h-8 w-8" aria-hidden="true" />
        </div>

        <h2
          id="celebration-title"
          className="font-display text-3xl font-extrabold text-[#C91868] dark:text-[#FF6BB0]"
        >
          Mutlu Yıllar 2027
        </h2>
        <p className="mt-3 text-sm font-semibold leading-relaxed text-[#5F2F48] dark:text-[#DAB5C9]">
          Tüm dileklerinin gerçeğe dönüştüğü, sağlık, şans ve neşe dolu harika bir 2027 olsun!
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onDismissLocal();
            }}
            className="min-h-[46px] rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-95"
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
              className="min-h-[46px] rounded-2xl bg-[#FDF2F7] px-4 text-xs font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
            >
              Herkesten Kapat
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
