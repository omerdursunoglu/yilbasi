import { Moon, RotateCcw } from 'lucide-react';
import { soundEngine } from '../lib/soundEngine.js';

interface AfkBannerProps {
  onReturn: () => Promise<unknown>;
}

export function AfkBanner({ onReturn }: AfkBannerProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFF3DC] px-4 py-3 dark:bg-[#3B2609]">
      <div className="flex items-center gap-2.5 text-xs sm:text-sm">
        <Moon className="h-5 w-5 shrink-0 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
        <span className="font-bold text-[#78350F] dark:text-[#FCD34D]">
          2 tur işlem yapmadığın için <strong>İzleyici</strong> modundasın. Puanların güvende.
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          soundEngine.playChime();
          void onReturn();
        }}
        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C91868] px-4 text-xs font-extrabold text-white transition hover:bg-[#B0145A] active:scale-95"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Oyuna Dön
      </button>
    </div>
  );
}
