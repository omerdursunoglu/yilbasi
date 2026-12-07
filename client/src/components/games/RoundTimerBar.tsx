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

  const remaining = endsAt === null ? 0 : Math.max(0, endsAt - serverNow);
  const secondsLeft = endsAt === null ? 0 : Math.ceil(remaining / 1000);
  const urgent = endsAt !== null && secondsLeft <= 5 && secondsLeft > 0;

  useEffect(() => {
    if (endsAt === null || isPaused || !urgent) {
      lastBeepSecRef.current = null;
      return;
    }
    if (secondsLeft !== lastBeepSecRef.current) {
      lastBeepSecRef.current = secondsLeft;
      soundEngine.playTick(true);
    }
  }, [endsAt, isPaused, urgent, secondsLeft]);

  if (endsAt === null) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 text-[#0C7A4D]">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {isPaused ? 'Duraklatıldı' : (manualLabel ?? 'Sohbet & Yayın Modu')}
          </span>
          <span className="font-scoreboard rounded-xl bg-[#D8F8EA] px-2.5 py-0.5 text-[11px] font-extrabold text-[#06472C]">
            Moderatör Geçişli
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Sohbet modu süresi"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={100}
          className="h-3 w-full overflow-hidden rounded-full bg-[#FCE9F2] p-0.5"
        >
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#0C7A4D]/75 via-[#C5DF3A] to-[#EC5298]" />
        </div>
      </div>
    );
  }

  const total = Math.max(1000, endsAt - startedAt);
  const ratio = Math.max(0, Math.min(1, remaining / total));
  const pct = Math.round(ratio * 100);
  const warning = secondsLeft <= 10 && secondsLeft > 5;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 text-[#5F2F48]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {isPaused ? 'Duraklatıldı' : 'Sahne Süresi'}
        </span>
        <span
          className={`font-scoreboard text-sm font-extrabold ${
            urgent
              ? 'animate-pulse text-[#C81E3D]'
              : warning
                ? 'text-[#B45309]'
                : 'text-[#C91868]'
          }`}
        >
          {secondsLeft} sn
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Kalan tur süresi"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-3 w-full overflow-hidden rounded-full bg-[#FCE9F2] p-0.5 ring-1 ring-[#C91868]/15"
      >
        <div
          className="h-full w-full origin-left rounded-full transition-transform duration-200 ease-linear"
          style={{
            transform: `scaleX(${ratio})`,
            background: urgent
              ? 'linear-gradient(90deg, #C81E3D 0%, #EC5298 100%)'
              : warning
                ? 'linear-gradient(90deg, #F5C43D 0%, #EC5298 100%)'
                : 'linear-gradient(90deg, #C5DF3A 0%, #EC5298 100%)',
          }}
        />
      </div>
    </div>
  );
}
