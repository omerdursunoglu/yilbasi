import { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Crown, Medal, Trophy } from 'lucide-react';
import type { LeaderboardEntry, RoomPublicState } from '@yilbasi/shared';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { NumberTicker } from './ui/NumberTicker.js';
import { soundEngine } from '../lib/soundEngine.js';

interface LeaderboardPanelProps {
  roomState: RoomPublicState;
}

function PodiumStep({
  entry,
  position,
  isMe,
}: {
  entry: LeaderboardEntry;
  position: 1 | 2 | 3;
  isMe: boolean;
}) {
  const palette =
    position === 1
      ? {
          border: 'border-[#F4C95D]/60',
          bg: 'bg-[#F4C95D]/12',
          badge: 'bg-[#F4C95D] text-[#08080A]',
          height: 'pt-4 pb-3 min-h-[132px]',
          scoreColor: 'text-[#F4C95D]',
        }
      : position === 2
        ? {
            border: 'border-[#D4D8E0]/40',
            bg: 'bg-[#D4D8E0]/8',
            badge: 'bg-[#D4D8E0] text-[#08080A]',
            height: 'pt-3 pb-2.5 min-h-[112px]',
            scoreColor: 'text-[#D4D8E0]',
          }
        : {
            border: 'border-[#D98A4E]/45',
            bg: 'bg-[#D98A4E]/10',
            badge: 'bg-[#D98A4E] text-[#08080A]',
            height: 'pt-3 pb-2.5 min-h-[102px]',
            scoreColor: 'text-[#D98A4E]',
          };

  return (
    <div
      className={`relative flex flex-col items-center justify-between rounded-xl border px-2 text-center transition ${palette.border} ${palette.bg} ${palette.height} ${
        isMe ? 'ring-1 ring-[#C8FF00]' : ''
      }`}
    >
      <span
        className={`font-scoreboard -mt-5 inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold shadow ${palette.badge}`}
      >
        {position}
      </span>

      <div className="mt-1.5">
        <VipAvatarBadge
          nickname={entry.nickname}
          isModeratorPlayer={entry.isModeratorPlayer}
          isMe={isMe}
          size={position === 1 ? 'md' : 'sm'}
        />
      </div>

      <div className="mt-1.5 w-full min-w-0">
        <div className="truncate text-xs font-extrabold text-[#F8F5EE]">{entry.nickname}</div>
        <div className={`font-scoreboard mt-0.5 text-sm font-extrabold ${palette.scoreColor}`}>
          <NumberTicker value={entry.score} />
          <span className="ml-0.5 text-[10px] font-semibold text-[#B8B4AC]">p</span>
        </div>
      </div>
    </div>
  );
}

export function LeaderboardPanel({ roomState }: LeaderboardPanelProps) {
  const [tab, setTab] = useState<'current' | 'overall'>(
    roomState.roomPhase === 'in-game' ? 'current' : 'overall'
  );

  const entries =
    tab === 'current' ? roomState.currentGameLeaderboard : roomState.overallLeaderboard;

  const myId = roomState.me?.playerId;
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  const first = top3[0];
  const second = top3[1];
  const third = top3[2];

  return (
    <aside className="vip-surface flex flex-col rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#F4C95D]" />
          <h3 className="font-display text-base font-extrabold text-[#F8F5EE]">
            Canlı Podyum
          </h3>
        </div>
        <span className="font-scoreboard rounded-lg border border-[#F8F5EE]/10 bg-[#18181F] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#B8B4AC]">
          {roomState.bestN === 'all' ? 'Tüm Oyunlar' : `En İyi ${roomState.bestN}`}
        </span>
      </div>

      {/* Framer Motion layoutId Yay Animasyonlu Sekme Anahtarı */}
      <div className="relative mb-4 grid grid-cols-2 rounded-xl border border-[#F8F5EE]/10 bg-[#08080A] p-1">
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            setTab('current');
          }}
          className={`relative z-10 min-h-[42px] rounded-lg text-xs font-extrabold transition-colors ${
            tab === 'current' ? 'text-[#08080A]' : 'text-[#B8B4AC] hover:text-[#F8F5EE]'
          }`}
        >
          {tab === 'current' && (
            <motion.span
              layoutId="leaderboard-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-lg bg-[#C8FF00]"
            />
          )}
          Aktif Oyun
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            setTab('overall');
          }}
          className={`relative z-10 min-h-[42px] rounded-lg text-xs font-extrabold transition-colors ${
            tab === 'overall' ? 'text-[#08080A]' : 'text-[#B8B4AC] hover:text-[#F8F5EE]'
          }`}
        >
          {tab === 'overall' && (
            <motion.span
              layoutId="leaderboard-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-lg bg-[#F4C95D]"
            />
          )}
          Genel (F1 En İyi {roomState.bestN === 'all' ? 'Tümü' : roomState.bestN})
        </button>
      </div>

      {tab === 'overall' && (
        <p className="mb-3 rounded-xl border border-[#F8F5EE]/8 bg-[#18181F] px-3 py-2 text-[11px] leading-snug text-[#B8B4AC]">
          F1 Puanı (25-18-15...) •{' '}
          {roomState.bestN === 'all'
            ? 'Tüm oyunlar toplama dahil.'
            : `En yüksek ${roomState.bestN} oyun puanı sayılır — geç katılanlar da yetişebilir.`}
        </p>
      )}

      {entries.length === 0 ? (
        <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#18181F] p-6 text-center text-xs font-medium text-[#9A958E]">
          Henüz sıralama oluşmadı. İlk turda puanlar burada belirecek.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Görsel İlk 3 Podyumu (2. - 1. - 3.) */}
          {top3.length > 0 && (
            <div className="grid grid-cols-3 items-end gap-2 pt-3">
              <div>
                {second ? (
                  <PodiumStep
                    entry={second}
                    position={2}
                    isMe={second.playerId === myId}
                  />
                ) : (
                  <div className="h-[100px] rounded-xl border border-dashed border-[#F8F5EE]/10 bg-[#18181F]/40" />
                )}
              </div>
              <div>
                {first && (
                  <PodiumStep
                    entry={first}
                    position={1}
                    isMe={first.playerId === myId}
                  />
                )}
              </div>
              <div>
                {third ? (
                  <PodiumStep
                    entry={third}
                    position={3}
                    isMe={third.playerId === myId}
                  />
                ) : (
                  <div className="h-[92px] rounded-xl border border-dashed border-[#F8F5EE]/10 bg-[#18181F]/40" />
                )}
              </div>
            </div>
          )}

          {/* 4. ve Sonraki Sıralar */}
          {rest.length > 0 && (
            <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
              {rest.map((entry) => {
                const isMe = entry.playerId === myId;
                return (
                  <div
                    key={entry.playerId}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isMe
                        ? 'border-[#C8FF00]/55 bg-[#C8FF00]/10'
                        : 'border-[#F8F5EE]/10 bg-[#18181F]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-scoreboard flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#111115] text-xs font-extrabold text-[#B8B4AC]">
                        {entry.rank === 1 ? (
                          <Medal className="h-4 w-4 text-[#F4C95D]" />
                        ) : entry.rank <= 3 ? (
                          <Award className="h-4 w-4 text-[#D4D8E0]" />
                        ) : (
                          entry.rank
                        )}
                      </span>

                      <VipAvatarBadge
                        nickname={entry.nickname}
                        isModeratorPlayer={entry.isModeratorPlayer}
                        isMe={isMe}
                        size="sm"
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-sm font-bold text-[#F8F5EE]">
                            {entry.nickname}
                          </span>
                          {entry.isModeratorPlayer && (
                            <Crown className="h-3.5 w-3.5 shrink-0 text-[#F4C95D]" />
                          )}
                        </div>
                        {tab === 'overall' &&
                          entry.bestGamePoints &&
                          entry.bestGamePoints.length > 0 && (
                            <div className="font-scoreboard text-[10px] text-[#9A958E]">
                              En iyi: {entry.bestGamePoints.join(' + ')}
                            </div>
                          )}
                      </div>
                    </div>

                    <span className="font-scoreboard shrink-0 text-sm font-extrabold text-[#F4C95D]">
                      <NumberTicker value={entry.score} />
                      <span className="ml-0.5 text-[10px] font-semibold text-[#B8B4AC]">p</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
