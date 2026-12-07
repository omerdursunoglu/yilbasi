import { useEffect } from 'react';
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
  useEffect(() => {
    if (!triggeredAt) return;

    soundEngine.playCelebration();
    const colors = ['#F4C95D', '#C8FF00', '#F8F5EE', '#22E58B'];
    const burst = () => {
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.55 },
        colors,
      });
    };

    burst();
    const t1 = setTimeout(burst, 700);
    const t2 = setTimeout(burst, 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [triggeredAt]);

  if (!triggeredAt) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08080A]/82 p-4 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="vip-stage-card relative w-full max-w-md overflow-hidden rounded-2xl p-7 text-center"
      >
        <BorderBeam colorFrom="#F4C95D" colorTo="#C8FF00" durationSec={5} />

        <button
          type="button"
          onClick={onDismissLocal}
          aria-label="Kapat"
          className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#B8B4AC] transition hover:bg-[#22222B] hover:text-[#F8F5EE]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F4C95D]/40 bg-[#F4C95D]/15 text-[#F4C95D]">
          <PartyPopper className="h-8 w-8" />
        </div>

        <h2 className="font-display text-3xl font-extrabold text-[#F4C95D]">
          MUTLU YILLAR 2027
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#F8F5EE]/90">
          Tüm manifestlerin gerçeğe dönüştüğü, şans, sağlık ve bol neşeli unutulmaz bir 2027 olsun.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onDismissLocal();
            }}
            className="min-h-[46px] rounded-xl bg-[#F4C95D] px-6 text-sm font-extrabold uppercase tracking-wide text-[#08080A] transition hover:brightness-105 active:scale-95"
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
              className="min-h-[46px] rounded-xl border border-[#F8F5EE]/15 bg-[#111115] px-4 text-xs font-bold text-[#F8F5EE] transition hover:bg-[#22222B]"
            >
              Herkesten Kapat
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
