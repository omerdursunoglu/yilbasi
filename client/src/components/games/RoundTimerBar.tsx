import { useEffect, useRef } from 'react';
import { Clock, MessageCircle } from 'lucide-react';
import { soundEngine } from '../../lib/soundEngine.js';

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
  const lastBeepSecRef = useRef<number | null>(null);

  const remaining = endsAt == null ? 0 : Math.max(0, endsAt - serverNow);
  const secondsLeft = endsAt == null ? 0 : Math.ceil(remaining / 1000);
  const urgent = endsAt != null && secondsLeft <= 5 && secondsLeft > 0;

  useEffect(() => {
    if (endsAt == null || isPaused || !urgent) {
      lastBeepSecRef.current = null;
      return;
    }
    if (secondsLeft !== lastBeepSecRef.current) {
      lastBeepSecRef.current = secondsLeft;
      soundEngine.playTick(true);
    }
  }, [endsAt, isPaused, urgent, secondsLeft]);

  if (endsAt == null) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#DDF6EB] px-3.5 py-2 text-xs font-extrabold text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]">
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {isPaused ? 'Duraklatıldı' : (manualLabel ?? 'Sohbet Modu')}
        </span>
        <span className="font-scoreboard text-[11px]">Moderatör Geçişli</span>
      </div>
    );
  }

  const total = Math.max(1000, endsAt - startedAt);
  const ratio = Math.max(0, Math.min(1, remaining / total));
  const pct = Math.round(ratio * 100);
  const warning = secondsLeft <= 10 && secondsLeft > 5;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 text-[#7D4B65] dark:text-[#B488A0]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {isPaused ? 'Duraklatıldı' : 'Kalan Süre'}
        </span>
        <span
          className={`font-scoreboard text-sm font-extrabold ${
            urgent
              ? 'animate-pulse text-[#C81E3D] dark:text-[#FB7185]'
              : warning
                ? 'text-[#B45309] dark:text-[#FBBF24]'
                : 'text-[#C91868] dark:text-[#FF6BB0]'
          }`}
        >
          {secondsLeft}s
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Kalan tur süresi"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-2 w-full overflow-hidden rounded-full bg-[#FDF2F7] dark:bg-[#2B1422]"
      >
        <div
          className="h-full w-full origin-left rounded-full transition-transform duration-200 ease-linear"
          style={{
            transform: `scaleX(${ratio})`,
            background: urgent
              ? '#C81E3D'
              : warning
                ? '#E5A000'
                : 'linear-gradient(90deg, #C5DF3A 0%, #EC5298 100%)',
          }}
        />
      </div>
    </div>
  );
}
