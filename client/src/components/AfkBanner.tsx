import { Moon, RotateCcw } from 'lucide-react';

interface AfkBannerProps {
  onReturn: () => Promise<unknown>;
}

export function AfkBanner({ onReturn }: AfkBannerProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3">
      <div className="flex items-center gap-2.5 text-xs sm:text-sm">
        <Moon className="h-5 w-5 shrink-0 text-amber-300" />
        <span className="font-semibold text-amber-100">
          2 tur üst üste işlem yapmadığın için <strong>İzleyici / AFK</strong> modundasın. Puanların güvende!
        </span>
      </div>
      <button
        type="button"
        onClick={() => void onReturn()}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FFD166] px-4 text-xs font-extrabold text-[#120A24] transition hover:brightness-105"
      >
        <RotateCcw className="h-4 w-4" />
        Oyuna Dön
      </button>
    </div>
  );
}
