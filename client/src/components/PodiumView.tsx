import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Home, Medal, Trophy } from 'lucide-react';
import type { ModActionInput, PodiumSummary } from '@yilbasi/shared';

interface PodiumViewProps {
  podium: PodiumSummary;
  isMod: boolean;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function PodiumView({ podium, isMod, onModAction }: PodiumViewProps) {
  useEffect(() => {
    void confetti({
      particleCount: 65,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#FF2E93', '#FFD166', '#9D4EDD', '#06D6A0'],
    });
  }, [podium.finishedAt]);

  return (
    <div className="manifest-card-glow space-y-6 rounded-3xl p-6 text-center sm:p-8">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD166]/20 px-3 py-1 text-xs font-extrabold text-[#FFD166]">
          <Trophy className="h-3.5 w-3.5" /> Oyun Podyumu
        </span>
        <h2 className="font-display mt-2 text-2xl font-extrabold text-white sm:text-3xl">
          {podium.gameTitle} Tamamlandı! 🏆
        </h2>
      </div>

      {/* İlk 3 Podyumu */}
      <div className="grid gap-3 sm:grid-cols-3">
        {podium.top3.map((entry) => (
          <div
            key={entry.playerId}
            className={`rounded-2xl border p-4 ${
              entry.rank === 1
                ? 'border-[#FFD166] bg-[#FFD166]/15 sm:-translate-y-2'
                : entry.rank === 2
                  ? 'border-slate-300/40 bg-slate-400/10'
                  : 'border-amber-600/40 bg-amber-700/10'
            }`}
          >
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
              <Medal
                className={`h-6 w-6 ${
                  entry.rank === 1
                    ? 'text-[#FFD166]'
                    : entry.rank === 2
                      ? 'text-slate-200'
                      : 'text-amber-400'
                }`}
              />
            </div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-purple-200/75">
              {entry.rank}. Sıra
            </div>
            <div className="font-display mt-1 truncate text-lg font-extrabold text-white">
              {entry.nickname}
            </div>
            <div className="mt-1 text-sm font-bold text-[#FFD166]">{entry.score} puan</div>
          </div>
        ))}
      </div>

      {/* F1 Derece Puanları Özeti */}
      {podium.f1PointsAwarded.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#120926] p-4 text-left">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-purple-200/75">
            Genel Sıralamaya Eklenen F1 Derece Puanları
          </h3>
          <div className="flex flex-wrap gap-2">
            {podium.f1PointsAwarded.map((item) => (
              <span
                key={item.playerId}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs"
              >
                <span className="font-bold text-purple-200">{item.rank}.</span>
                <span className="font-semibold text-white">{item.nickname}</span>
                <span className="font-extrabold text-[#06D6A0]">+{item.f1Points} F1</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {isMod && (
        <button
          type="button"
          onClick={() => void onModAction({ kind: 'back-to-lobby' })}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF2E93] to-[#9D4EDD] px-6 text-sm font-extrabold text-white"
        >
          <Home className="h-4 w-4" /> Lobiye Dön &amp; Yeni Oyun Seç
        </button>
      )}
    </div>
  );
}
