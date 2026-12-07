import { Moon, RotateCcw } from 'lucide-react';
import { soundEngine } from '../lib/soundEngine.js';

interface AfkBannerProps {
  onReturn: () => Promise<unknown>;
}

export function AfkBanner({ onReturn }: AfkBannerProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F4C95D]/40 bg-[#18181F] px-4 py-3">
      <div className="flex items-center gap-2.5 text-xs sm:text-sm">
        <Moon className="h-5 w-5 shrink-0 text-[#F4C95D]" />
        <span className="font-semibold text-[#F8F5EE]">
          2 tur işlem yapmadığın için <strong className="text-[#F4C95D]">İzleyici</strong> modundasın. Puanların güvende.
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          soundEngine.playChime();
          void onReturn();
        }}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#F4C95D] px-4 text-xs font-extrabold uppercase tracking-wide text-[#08080A] transition hover:brightness-105 active:scale-95"
      >
        <RotateCcw className="h-4 w-4" />
        Oyuna Dön
      </button>
    </div>
  );
}
