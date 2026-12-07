import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Crown, Home, Medal, Sparkles, Trophy } from 'lucide-react';
import type { BestNSetting, ModActionInput, PodiumSummary } from '@yilbasi/shared';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { NumberTicker } from './ui/NumberTicker.js';
import { soundEngine } from '../lib/soundEngine.js';

interface PodiumViewProps {
  podium: PodiumSummary;
  myPlayerId?: string | null;
  bestN?: BestNSetting;
  isMod: boolean;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function PodiumView({ podium, myPlayerId, bestN, isMod, onModAction }: PodiumViewProps) {
  const isFinal = podium.mode === 'final';
  const f1Map = new Map(podium.f1PointsAwarded.map((item) => [item.playerId, item.f1Points]));
  const rankings = podium.rankings && podium.rankings.length > 0 ? podium.rankings : podium.top3;

  useEffect(() => {
    soundEngine.playCelebration();
    void confetti({
      particleCount: isFinal ? 110 : 70,
      spread: isFinal ? 92 : 78,
      origin: { y: 0.58 },
      colors: ['#EC5298', '#C5DF3A', '#F5C43D', '#FFFFFF'],
      disableForReducedMotion: true,
    });
  }, [podium.finishedAt, isFinal]);

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-6 text-center sm:p-8">
      <div>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold ${
            isFinal
              ? 'bg-[#C91868] text-white shadow-sm'
              : 'bg-[#C5DF3A] text-[#1A2603]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isFinal ? 'Nihai Sıralama' : 'Oyun Podyumu'}</span>
        </div>
        <h2 className="font-display mt-3 text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
          {isFinal ? 'Parti Final Podyumu' : `${podium.gameTitle} Tamamlandı`}
        </h2>
        {isFinal && bestN && (
          <p className="mt-1 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
            {bestN === 'all' ? 'Tüm Oyunlar Toplamı' : `En İyi ${bestN} Oyun Puanı`}
          </p>
        )}
      </div>

      {/* İlk 3 Podyumu */}
      {podium.top3.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
          {podium.top3.map((entry) => {
            const isFirst = entry.rank === 1;
            const isSecond = entry.rank === 2;
            const isMe = entry.playerId === myPlayerId;
            const f1Pts = f1Map.get(entry.playerId);
            return (
              <div
                key={entry.playerId}
                className={`flex flex-col items-center rounded-2xl p-5 ${
                  isFirst
                    ? 'bg-[#FFF5D6] dark:bg-[#3A2B09] sm:order-2 sm:py-7'
                    : isSecond
                      ? 'bg-[#F1F5F9] dark:bg-[#232A38] sm:order-1'
                      : 'bg-[#FDF1E6] dark:bg-[#361F12] sm:order-3'
                } ${
                  isMe
                    ? 'ring-2 ring-[#C91868] ring-offset-2 ring-offset-white dark:ring-[#FF6BB0] dark:ring-offset-[#200E19]'
                    : ''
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
                  isMe={isMe}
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
                {!isFinal && f1Pts !== undefined && f1Pts > 0 && (
                  <span className="font-scoreboard mt-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-extrabold text-[#0C7A4D] dark:bg-[#200E19]/80 dark:text-[#34D399]">
                    +{f1Pts}p Genel
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#FDF2F7] p-6 text-sm font-bold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
          Henüz sıralama puanı oluşmadı.
        </div>
      )}

      {/* Tam Rank Tablosu */}
      {rankings.length > 0 && (
        <div className="rounded-2xl bg-[#FDF2F7] p-4 text-left dark:bg-[#2B1422]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
              {isFinal ? 'Tüm Katılımcıların Nihai Sıralaması' : 'Oyun Rank Sıralaması'}
            </h3>
            <span className="font-scoreboard text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
              {rankings.length} kişi
            </span>
          </div>

          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/10">
            {rankings.map((entry) => {
              const isMe = entry.playerId === myPlayerId;
              const f1Pts = f1Map.get(entry.playerId);
              return (
                <div
                  key={entry.playerId}
                  className={`flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 ${
                    isMe ? 'bg-[#FCE2EE] dark:bg-[#471F36]' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-scoreboard w-6 shrink-0 text-center text-xs font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
                      #{entry.rank}
                    </span>
                    <VipAvatarBadge
                      nickname={entry.nickname}
                      isModeratorPlayer={entry.isModeratorPlayer}
                      isMe={isMe}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                          {entry.nickname}
                        </span>
                        {isMe && (
                          <span className="text-[11px] font-bold text-[#C91868] dark:text-[#FF6BB0]">
                            (Sen)
                          </span>
                        )}
                        {entry.isModeratorPlayer && (
                          <Crown
                            className="h-3.5 w-3.5 shrink-0 text-[#D99B00] dark:text-[#F5C43D]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      {isFinal && typeof entry.gamesPlayedCount === 'number' && (
                        <div className="text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                          {entry.gamesPlayedCount} oyun
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {!isFinal && f1Pts !== undefined && f1Pts > 0 && (
                      <span className="font-scoreboard rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#0C7A4D] dark:bg-[#200E19] dark:text-[#34D399]">
                        +{f1Pts}p
                      </span>
                    )}
                    <span className="font-scoreboard text-sm font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                      <NumberTicker value={entry.score} />
                      <span className="ml-0.5 text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                        p
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isMod ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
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

          {!isFinal && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playCelebration();
                void onModAction({ kind: 'show-final-podium' });
              }}
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#C5DF3A] px-6 text-sm font-extrabold text-[#1A2603] transition hover:bg-[#B7D329] active:scale-95"
            >
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span>Nihai Rankı Göster</span>
            </button>
          )}
        </div>
      ) : (
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FDF2F7] px-4 py-2 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          <Sparkles className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <span>
            {isFinal
              ? 'Moderatör yeni bir oyun başlattığında sahne açılacak.'
              : 'Yeni oyun seçildiğinde sahne otomatik açılacak.'}
          </span>
        </div>
      )}
    </div>
  );
}
