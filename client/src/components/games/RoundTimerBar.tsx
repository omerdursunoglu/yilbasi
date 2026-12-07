import { Clock, MessageCircle } from 'lucide-react';

interface RoundTimerBarProps {
  startedAt: number;
  endsAt: number | null;
  serverNow: number;
  isPaused?: boolean;
  manualLabel?: string;
}

export function RoundTimerBar({
  startedAt,
  endsAt,
  serverNow,
  isPaused,
  manualLabel,
}: RoundTimerBarProps) {
  if (endsAt === null) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-[#06D6A0]">
            <MessageCircle className="h-3.5 w-3.5" />
            {isPaused ? 'Duraklatıldı' : (manualLabel ?? 'Sohbet & Eğlence Modu')}
          </span>
          <span className="rounded-full bg-[#06D6A0]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#06D6A0]">
            Moderatör Geçişli
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#06D6A0]/50 via-[#FFD166]/60 to-[#9D4EDD]/50" />
        </div>
      </div>
    );
  }

  const total = Math.max(1000, endsAt - startedAt);
  const remaining = Math.max(0, endsAt - serverNow);
  const pct = Math.max(0, Math.min(100, (remaining / total) * 100));
  const secondsLeft = Math.ceil(remaining / 1000);
  const urgent = secondsLeft <= 5;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="inline-flex items-center gap-1 text-purple-200/75">
          <Clock className="h-3.5 w-3.5" />
          {isPaused ? 'Duraklatıldı' : 'Kalan Süre'}
        </span>
        <span
          className={`font-display tabular-nums ${
            urgent ? 'text-rose-400 animate-pulse' : 'text-[#FFD166]'
          }`}
        >
          {secondsLeft} sn
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-[width] duration-200 ${
            urgent
              ? 'bg-gradient-to-r from-rose-500 to-amber-400'
              : 'bg-gradient-to-r from-[#FF2E93] to-[#FFD166]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
