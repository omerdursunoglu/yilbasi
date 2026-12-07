import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Home, Medal, Sparkles, Trophy } from 'lucide-react';
import type { ModActionInput, PodiumSummary } from '@yilbasi/shared';
import { BorderBeam } from './ui/BorderBeam.js';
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
    <div className="pink-stage-card relative space-y-6 overflow-hidden rounded-3xl p-6 text-center sm:p-8">
      <BorderBeam colorFrom="#EC5298" colorTo="#C5DF3A" durationSec={6} />

      <div className="relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#C5DF3A] px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#1A2603]">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          <span>OYUN PODYUMU</span>
        </div>
        <h2 className="font-display mt-3 text-2xl font-extrabold text-[#240B18] sm:text-4xl">
          {podium.gameTitle} Tamamlandı
        </h2>
      </div>

      {/* İlk 3 Podyumu */}
      <div className="relative z-10 grid gap-3 sm:grid-cols-3 sm:items-end">
        {podium.top3.map((entry) => {
          const isFirst = entry.rank === 1;
          const isSecond = entry.rank === 2;
          return (
            <div
              key={entry.playerId}
              className={`flex flex-col items-center rounded-2xl border-2 p-5 ${
                isFirst
                  ? 'border-[#D99B00] bg-[#FFF5D6] sm:order-2 sm:py-7'
                  : isSecond
                    ? 'border-[#94A3B8] bg-[#F1F5F9] sm:order-1'
                    : 'border-[#C27838] bg-[#FDF1E6] sm:order-3'
              }`}
            >
              <div className="mb-3 flex items-center gap-2">
                <Medal
                  aria-hidden="true"
                  className={`h-5 w-5 ${
                    isFirst
                      ? 'text-[#B45309]'
                      : isSecond
                        ? 'text-[#475569]'
                        : 'text-[#9A3412]'
                  }`}
                />
                <span className="font-scoreboard text-xs font-extrabold uppercase tracking-wider text-[#5F2F48]">
                  {entry.rank}. Sıra
                </span>
              </div>

              <VipAvatarBadge
                nickname={entry.nickname}
                isModeratorPlayer={entry.isModeratorPlayer}
                size="lg"
              />

              <div className="font-display mt-3 w-full truncate text-lg font-extrabold text-[#240B18]">
                {entry.nickname}
              </div>
              <div
                className={`font-scoreboard mt-1 text-base font-extrabold ${
                  isFirst
                    ? 'text-[#8C5A00]'
                    : isSecond
                      ? 'text-[#334155]'
                      : 'text-[#7C3F0E]'
                }`}
              >
                <NumberTicker value={entry.score} /> puan
              </div>
            </div>
          );
        })}
      </div>

      {podium.f1PointsAwarded.length > 0 && (
        <div className="relative z-10 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 text-left">
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#5F2F48]">
            Genel Sıralamaya Eklenen Derece Puanları
          </h3>
          <div className="flex flex-wrap gap-2">
            {podium.f1PointsAwarded.map((item) => (
              <span
                key={item.playerId}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C91868]/15 bg-white px-3 py-1.5 text-xs"
              >
                <span className="font-scoreboard font-bold text-[#5F2F48]">{item.rank}.</span>
                <span className="font-extrabold text-[#240B18]">{item.nickname}</span>
                <span className="font-scoreboard font-extrabold text-[#0C7A4D]">
                  +{item.f1Points} puan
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
          className="relative z-10 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold uppercase tracking-wider text-white shadow-md transition hover:bg-[#AD1258] active:scale-95"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Lobiye Dön &amp; Yeni Oyun Seç</span>
        </button>
      ) : (
        <div className="relative z-10 inline-flex items-center gap-2 rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] px-4 py-2.5 text-xs font-bold text-[#5F2F48]">
          <Sparkles className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
          <span>Ece yeni oyunu seçtiğinde sahne otomatik açılacak.</span>
        </div>
      )}
    </div>
  );
}
