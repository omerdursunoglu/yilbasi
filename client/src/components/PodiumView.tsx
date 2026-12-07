import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Home, Medal, Sparkles, Trophy } from 'lucide-react';
import type { ModActionInput, PodiumSummary } from '@yilbasi/shared';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { NumberTicker } from './ui/NumberTicker.js';
import { soundEngine } from '../lib/soundEngine.js';

interface PodiumViewProps {
  podium: PodiumSummary;
  isMod: boolean;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function PodiumView({ podium, isMod, onModAction }: PodiumViewProps) {
  useEffect(() => {
    soundEngine.playCelebration();
    void confetti({
      particleCount: 70,
      spread: 78,
      origin: { y: 0.58 },
      colors: ['#EC5298', '#C5DF3A', '#F5C43D', '#FFFFFF'],
      disableForReducedMotion: true,
    });
  }, [podium.finishedAt]);

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-6 text-center sm:p-8">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C5DF3A] px-3.5 py-1 text-xs font-extrabold text-[#1A2603]">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Oyun Podyumu</span>
        </div>
        <h2 className="font-display mt-3 text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
          {podium.gameTitle} Tamamlandı
        </h2>
      </div>

      {/* İlk 3 Podyumu */}
      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        {podium.top3.map((entry) => {
          const isFirst = entry.rank === 1;
          const isSecond = entry.rank === 2;
          return (
            <div
              key={entry.playerId}
              className={`flex flex-col items-center rounded-2xl p-5 ${
                isFirst
                  ? 'bg-[#FFF5D6] dark:bg-[#3A2B09] sm:order-2 sm:py-7'
                  : isSecond
                    ? 'bg-[#F1F5F9] dark:bg-[#232A38] sm:order-1'
                    : 'bg-[#FDF1E6] dark:bg-[#361F12] sm:order-3'
              }`}
            >
              <div className="mb-3 flex items-center gap-1.5">
                <Medal
                  aria-hidden="true"
                  className={`h-4 w-4 ${
                    isFirst
                      ? 'text-[#B45309] dark:text-[#FBBF24]'
                      : isSecond
                        ? 'text-[#475569] dark:text-[#94A3B8]'
                        : 'text-[#9A3412] dark:text-[#FB923C]'
                  }`}
                />
                <span className="font-scoreboard text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
                  {entry.rank}. Sıra
                </span>
              </div>

              <VipAvatarBadge
                nickname={entry.nickname}
                isModeratorPlayer={entry.isModeratorPlayer}
                size="lg"
              />

              <div className="font-display mt-3 w-full truncate text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                {entry.nickname}
              </div>
              <div
                className={`font-scoreboard mt-1 text-base font-extrabold ${
                  isFirst
                    ? 'text-[#8C5A00] dark:text-[#FCD34D]'
                    : isSecond
                      ? 'text-[#334155] dark:text-[#CBD5E1]'
                      : 'text-[#7C3F0E] dark:text-[#FDBA74]'
                }`}
              >
                <NumberTicker value={entry.score} /> p
              </div>
            </div>
          );
        })}
      </div>

      {podium.f1PointsAwarded.length > 0 && (
        <div className="rounded-2xl bg-[#FDF2F7] p-4 text-left dark:bg-[#2B1422]">
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
            Genel Sıralamaya Eklenen Puanlar
          </h3>
          <div className="flex flex-wrap gap-2">
            {podium.f1PointsAwarded.map((item) => (
              <span
                key={item.playerId}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs dark:bg-[#200E19]"
              >
                <span className="font-scoreboard font-bold text-[#7D4B65] dark:text-[#B488A0]">
                  {item.rank}.
                </span>
                <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  {item.nickname}
                </span>
                <span className="font-scoreboard font-extrabold text-[#0C7A4D] dark:text-[#34D399]">
                  +{item.f1Points}p
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {isMod ? (
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'back-to-lobby' });
          }}
          className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-95"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Lobiye Dön</span>
        </button>
      ) : (
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FDF2F7] px-4 py-2 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          <Sparkles className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <span>Ece yeni oyunu seçtiğinde sahne otomatik açılacak.</span>
        </div>
      )}
    </div>
  );
}
