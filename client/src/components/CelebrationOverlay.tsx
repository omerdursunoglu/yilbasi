import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { PartyPopper, X } from 'lucide-react';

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

    const colors = ['#FF2E93', '#FFD166', '#9D4EDD', '#06D6A0', '#FFFFFF'];
    const burst = () => {
      void confetti({
        particleCount: 80,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="manifest-card-glow relative w-full max-w-md rounded-3xl p-7 text-center"
      >
        <button
          type="button"
          onClick={onDismissLocal}
          aria-label="Kapat"
          className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-purple-200 hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFD166] to-[#FF2E93] text-[#120A24] shadow-xl">
          <PartyPopper className="h-8 w-8" />
        </div>

        <h2 className="font-display text-3xl font-extrabold text-[#FFD166]">
          MUTLU YILLAR 2027! 🥂
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-purple-100">
          Tüm manifestlerin gerçeğe dönüştüğü, şans, sağlık ve bol neşeli harika bir 2027 olsun! ✨
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onDismissLocal}
            className="min-h-[44px] rounded-2xl bg-gradient-to-r from-[#FF2E93] to-[#9D4EDD] px-5 text-sm font-extrabold text-white"
          >
            Oyuna Devam Et 🎉
          </button>
          {isMod && (
            <button
              type="button"
              onClick={onClearGlobal}
              className="min-h-[44px] rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-purple-100"
            >
              Herkesten Kapat
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
