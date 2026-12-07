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
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-[#22E58B]">
            <MessageCircle className="h-4 w-4" />
            {isPaused ? 'Duraklatıldı' : (manualLabel ?? 'Sohbet & Yayın Modu')}
          </span>
          <span className="font-scoreboard rounded-lg border border-[#22E58B]/30 bg-[#22E58B]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#22E58B]">
            Moderatör Geçişli
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F8F5EE]/10">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#22E58B]/60 via-[#C8FF00]/65 to-[#F4C95D]/60" />
        </div>
      </div>
    );
  }

  const total = Math.max(1000, endsAt - startedAt);
  const pct = Math.max(0, Math.min(100, (remaining / total) * 100));
  const warning = secondsLeft <= 10 && secondsLeft > 5;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="inline-flex items-center gap-1.5 text-[#B8B4AC]">
          <Clock className="h-3.5 w-3.5" />
          {isPaused ? 'Duraklatıldı' : 'Sahne Süresi'}
        </span>
        <span
          className={`font-scoreboard text-sm font-extrabold ${
            urgent
              ? 'animate-pulse text-[#FF2E54]'
              : warning
                ? 'text-[#F4C95D]'
                : 'text-[#C8FF00]'
          }`}
        >
          {secondsLeft} sn
        </span>
      </div>

      {/* Renk değiştiren akıcı enerji barı */}
      <div className="h-3 w-full overflow-hidden rounded-full bg-[#08080A] p-0.5 ring-1 ring-[#F8F5EE]/10">
        <div
          className="h-full rounded-full transition-[width,background-color] duration-200"
          style={{
            width: `${pct}%`,
            background: urgent
              ? 'linear-gradient(90deg, #FF2E54 0%, #FF6B84 100%)'
              : warning
                ? 'linear-gradient(90deg, #F4C95D 0%, #FF8A3D 100%)'
                : 'linear-gradient(90deg, #C8FF00 0%, #F4C95D 100%)',
          }}
        />
      </div>
    </div>
  );
}
