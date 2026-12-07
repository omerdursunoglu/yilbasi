import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Home, Medal, Trophy } from 'lucide-react';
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
      colors: ['#F4C95D', '#C8FF00', '#F8F5EE', '#22E58B'],
    });
  }, [podium.finishedAt]);

  return (
    <div className="vip-stage-card relative space-y-6 overflow-hidden rounded-2xl p-6 text-center sm:p-8">
      <BorderBeam colorFrom="#F4C95D" colorTo="#C8FF00" durationSec={6} />

      <div className="relative z-10">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[#F4C95D]">
          <Trophy className="h-4 w-4" />
          <span>OYUN PODYUMU</span>
        </div>
        <h2 className="font-display mt-2 text-2xl font-extrabold text-[#F8F5EE] sm:text-4xl">
          {podium.gameTitle} Tamamlandı
        </h2>
      </div>

      {/* İlk 3 Podyumu (1. Altın, 2. Gümüş, 3. Bronz) */}
      <div className="relative z-10 grid gap-3 sm:grid-cols-3 sm:items-end">
        {podium.top3.map((entry) => {
          const isFirst = entry.rank === 1;
          const isSecond = entry.rank === 2;
          return (
            <div
              key={entry.playerId}
              className={`flex flex-col items-center rounded-2xl border p-5 ${
                isFirst
                  ? 'border-[#F4C95D] bg-[#F4C95D]/14 sm:order-2 sm:py-7'
                  : isSecond
                    ? 'border-[#D4D8E0]/45 bg-[#D4D8E0]/10 sm:order-1'
                    : 'border-[#D98A4E]/45 bg-[#D98A4E]/10 sm:order-3'
              }`}
            >
              <div className="mb-3 flex items-center gap-2">
                <Medal
                  className={`h-5 w-5 ${
                    isFirst
                      ? 'text-[#F4C95D]'
                      : isSecond
                        ? 'text-[#D4D8E0]'
                        : 'text-[#D98A4E]'
                  }`}
                />
                <span className="font-scoreboard text-xs font-extrabold uppercase tracking-wider text-[#B8B4AC]">
                  {entry.rank}. Sıra
                </span>
              </div>

              <VipAvatarBadge
                nickname={entry.nickname}
                isModeratorPlayer={entry.isModeratorPlayer}
                size="lg"
              />

              <div className="font-display mt-3 w-full truncate text-lg font-extrabold text-[#F8F5EE]">
                {entry.nickname}
              </div>
              <div
                className={`font-scoreboard mt-1 text-base font-extrabold ${
                  isFirst
                    ? 'text-[#F4C95D]'
                    : isSecond
                      ? 'text-[#D4D8E0]'
                      : 'text-[#D98A4E]'
                }`}
              >
                <NumberTicker value={entry.score} /> puan
              </div>
            </div>
          );
        })}
      </div>

      {/* F1 Derece Puanları Özeti */}
      {podium.f1PointsAwarded.length > 0 && (
        <div className="relative z-10 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-4 text-left">
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#B8B4AC]">
            Genel Sıralamaya Eklenen F1 Derece Puanları
          </h3>
          <div className="flex flex-wrap gap-2">
            {podium.f1PointsAwarded.map((item) => (
              <span
                key={item.playerId}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F8F5EE]/10 bg-[#18181F] px-3 py-1.5 text-xs"
              >
                <span className="font-scoreboard font-bold text-[#B8B4AC]">{item.rank}.</span>
                <span className="font-bold text-[#F8F5EE]">{item.nickname}</span>
                <span className="font-scoreboard font-extrabold text-[#22E58B]">
                  +{item.f1Points} F1
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {isMod && (
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'back-to-lobby' });
          }}
          className="relative z-10 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#F4C95D] px-6 text-sm font-extrabold uppercase tracking-wider text-[#08080A] transition hover:brightness-105 active:scale-95"
        >
          <Home className="h-4 w-4" /> Lobiye Dön &amp; Yeni Oyun Seç
        </button>
      )}
    </div>
  );
}
