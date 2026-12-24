import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Award, Crown, Home, Medal, Sparkles, Trophy } from 'lucide-react';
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

function getTierConfig(rank: number) {
  if (rank === 1) {
    return {
      isTop3: true as const,
      label: 'ALTIN',
      Icon: Trophy,
      cardClass:
        'border-2 border-[#F59E0B]/75 bg-gradient-to-r from-[#FFF6D1] via-[#FDE68A]/70 to-[#FFFDF5] px-4 py-4 shadow-[0_12px_32px_-12px_rgba(245,158,11,0.5)] dark:border-[#FBBF24]/65 dark:from-[#3D2B05] dark:via-[#543B08]/90 dark:to-[#291C04] dark:shadow-[0_12px_32px_-12px_rgba(251,191,36,0.32)] sm:px-5 sm:py-4.5',
      rankBadgeClass:
        'bg-gradient-to-br from-[#FBBF24] to-[#D97706] text-[#240B18] shadow-sm ring-2 ring-[#FEF3C7] dark:ring-[#78350F]',
      tierPillClass:
        'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#F59E0B]/40 dark:bg-[#78350F]/60 dark:text-[#FDE68A] dark:ring-[#FBBF24]/40',
      scoreClass: 'text-lg sm:text-xl text-[#92400E] dark:text-[#FCD34D]',
      nameClass: 'text-base sm:text-lg',
      avatarSize: 'lg' as const,
    };
  }
  if (rank === 2) {
    return {
      isTop3: true as const,
      label: 'GÜMÜŞ',
      Icon: Medal,
      cardClass:
        'border-2 border-[#94A3B8]/65 bg-gradient-to-r from-[#F8FAFC] via-[#E2E8F0]/80 to-[#F1F5F9] px-4 py-3.5 shadow-[0_10px_26px_-12px_rgba(100,116,139,0.38)] dark:border-[#CBD5E1]/45 dark:from-[#212938] dark:via-[#2E394E]/90 dark:to-[#1B2230] dark:shadow-[0_10px_26px_-12px_rgba(148,163,184,0.22)] sm:px-5',
      rankBadgeClass:
        'bg-gradient-to-br from-[#E2E8F0] to-[#94A3B8] text-[#0F172A] shadow-sm ring-2 ring-white dark:ring-[#334155]',
      tierPillClass:
        'bg-[#E2E8F0] text-[#334155] ring-1 ring-[#94A3B8]/40 dark:bg-[#334155]/70 dark:text-[#E2E8F0] dark:ring-[#94A3B8]/40',
      scoreClass: 'text-base sm:text-lg text-[#334155] dark:text-[#E2E8F0]',
      nameClass: 'text-sm sm:text-base',
      avatarSize: 'md' as const,
    };
  }
  if (rank === 3) {
    return {
      isTop3: true as const,
      label: 'BRONZ',
      Icon: Award,
      cardClass:
        'border-2 border-[#D97706]/55 bg-gradient-to-r from-[#FFF1E6] via-[#FDBA74]/45 to-[#FDF6EE] px-4 py-3.5 shadow-[0_10px_24px_-12px_rgba(180,83,9,0.34)] dark:border-[#FB923C]/45 dark:from-[#381E10] dark:via-[#4A2714]/90 dark:to-[#28150B] dark:shadow-[0_10px_24px_-12px_rgba(251,146,60,0.22)] sm:px-5',
      rankBadgeClass:
        'bg-gradient-to-br from-[#F59E0B] to-[#B45309] text-white shadow-sm ring-2 ring-[#FFEDD5] dark:ring-[#7C2D12]',
      tierPillClass:
        'bg-[#FFEDD5] text-[#9A3412] ring-1 ring-[#EA580C]/30 dark:bg-[#7C2D12]/60 dark:text-[#FDBA74] dark:ring-[#FB923C]/35',
      scoreClass: 'text-base sm:text-lg text-[#9A3412] dark:text-[#FDBA74]',
      nameClass: 'text-sm sm:text-base',
      avatarSize: 'md' as const,
    };
  }
  return {
    isTop3: false as const,
    label: null,
    Icon: null,
    cardClass:
      'border border-[#C91868]/10 bg-[#FDF2F7]/85 px-3.5 py-2.5 dark:border-[#FF6BB0]/10 dark:bg-[#2B1422]/90 sm:px-4',
    rankBadgeClass: 'text-[#7D4B65] dark:text-[#B488A0]',
    tierPillClass: '',
    scoreClass: 'text-sm text-[#C91868] dark:text-[#FF6BB0]',
    nameClass: 'text-sm',
    avatarSize: 'sm' as const,
  };
}

export function PodiumView({ podium, myPlayerId, bestN, isMod, onModAction }: PodiumViewProps) {
  const isFinal = podium.mode === 'final';
  const leagueMap = new Map(podium.leaguePointsAwarded.map((item) => [item.playerId, item.leaguePoints]));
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
  }, [podium.finishedAt]);

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 text-center sm:p-8">
      <div>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold ${
            isFinal
              ? 'bg-[#C91868] text-white shadow-sm'
              : 'bg-[#C5DF3A] text-[#1A2603]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isFinal ? 'Genel Sıralama' : 'Oyun Sıralaması'}</span>
        </div>
        <h2 className="font-display mt-3 break-words text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
          {isFinal ? 'Genel Sıralama' : `${podium.gameTitle} Tamamlandı`}
        </h2>
        {!isFinal && <p className="mt-2 text-xs">{podium.practice ? 'Botlarla deneme tamamlandı. Bu sonuç lig puanını etkilemez.' : 'Lig puanı, oyunda alabileceğin toplam puanın yüzdesidir. Tekrar oynarsan en iyi sonucun sayılır.'}</p>}
        {isFinal && bestN && (
          <p className="mt-1 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
            {bestN === 'all' ? 'Tüm Oyunlar Toplamı' : `En iyi ${bestN} farklı oyunun toplamı`}
          </p>
        )}
      </div>

      {/* Yayıncı Sıralama Seçici (Bu Oyun / Genel) */}
      {isMod && podium.canToggleGameView && (
        <div className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-2xl bg-[#FDF2F7] p-2.5 dark:bg-[#2B1422]">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
            İzleyenlere Gösterilen Sıralama
          </span>
          <div
            role="tablist"
            aria-label="Sıralama görünümü"
            className="grid w-full grid-cols-2 gap-1.5 rounded-xl bg-white/80 p-1 dark:bg-[#200E19]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isFinal}
              onClick={() => {
                if (!isFinal) return;
                soundEngine.playPop();
                void onModAction({ kind: 'set-podium-view', view: 'game' });
              }}
              className={`min-h-[40px] rounded-lg px-3 text-xs font-extrabold transition ${
                !isFinal
                  ? 'bg-[#C5DF3A] text-[#1A2603] shadow-sm'
                  : 'text-[#5F2F48] hover:bg-[#FCE2EE] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
              }`}
            >
              Bu Oyun
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isFinal}
              onClick={() => {
                if (isFinal) return;
                soundEngine.playPop();
                void onModAction({ kind: 'set-podium-view', view: 'overall' });
              }}
              className={`min-h-[40px] rounded-lg px-3 text-xs font-extrabold transition ${
                isFinal
                  ? 'bg-[#C91868] text-white shadow-sm'
                  : 'text-[#5F2F48] hover:bg-[#FCE2EE] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
              }`}
            >
              Genel Sıralama
            </button>
          </div>
        </div>
      )}

      {/* Direkt Sıralama Listesi (Altın, Gümüş, Bronz ve Diğerleri) */}
      {rankings.length > 0 ? (
        <div className="space-y-2.5 text-left">
          <div className="flex items-center justify-between gap-2 px-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
              {isFinal ? 'Tüm Katılımcıların Genel Sıralaması' : 'Oyun Sıralaması'}
            </h3>
            <span className="font-scoreboard text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
              {rankings.length} kişi
            </span>
          </div>

          <div className="space-y-2.5">
            {rankings.map((entry, index) => {
              const isMe = entry.playerId === myPlayerId;
              const leaguePts = leagueMap.get(entry.playerId);
              const tier = getTierConfig(entry.rank);
              const TierIcon = tier.Icon;

              return (
                <motion.div
                  key={entry.playerId}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(index * 0.04, 0.35) }}
                  className={`flex items-center justify-between gap-2 sm:gap-3 rounded-2xl transition ${tier.cardClass} ${
                    isMe
                      ? 'ring-2 ring-[#C91868] ring-offset-2 ring-offset-white dark:ring-[#FF6BB0] dark:ring-offset-[#200E19]'
                      : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                    {tier.isTop3 && TierIcon ? (
                      <div
                        className={`font-scoreboard flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold sm:h-10 sm:w-10 sm:text-sm ${tier.rankBadgeClass}`}
                        aria-label={`${entry.rank}. sıra`}
                      >
                        {entry.rank}
                      </div>
                    ) : (
                      <span
                        className={`font-scoreboard w-7 shrink-0 text-center text-xs font-extrabold sm:w-8 ${tier.rankBadgeClass}`}
                      >
                        #{entry.rank}
                      </span>
                    )}

                    <VipAvatarBadge
                      nickname={entry.nickname}
                      avatarUrl={entry.avatarUrl}
                      isModeratorPlayer={entry.isModeratorPlayer}
                      isMe={isMe}
                      size={tier.avatarSize}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                        <span
                          className={`font-display min-w-0 max-w-full truncate font-extrabold text-[#240B18] dark:text-[#FCEEF5] ${tier.nameClass}`}
                        >
                          {entry.nickname}
                        </span>
                        {tier.isTop3 && TierIcon && tier.label && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide sm:px-2 sm:text-[10px] ${tier.tierPillClass}`}
                          >
                            <TierIcon className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                            <span>{tier.label}</span>
                          </span>
                        )}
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
                          {entry.gamesPlayedCount} oyun · {entry.bestGamePoints?.join(" + ")}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                    <span className={`font-scoreboard font-extrabold leading-tight sm:order-2 ${tier.scoreClass}`}>
                      <NumberTicker value={entry.score} />
                      <span className="ml-0.5 text-[11px] font-bold opacity-80">p</span>
                    </span>
                    {!isFinal && leaguePts !== undefined && (
                      <span className="font-scoreboard rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#0C7A4D] shadow-xs dark:bg-[#200E19]/90 dark:text-[#34D399] sm:order-1 sm:px-2.5 sm:text-[11px]">
                        {leaguePts}/100
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#FDF2F7] p-6 text-sm font-bold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
          Henüz sıralama puanı oluşmadı.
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

          {!isFinal && !podium.canToggleGameView && (
            <button
              type="button"
              onClick={() => {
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
