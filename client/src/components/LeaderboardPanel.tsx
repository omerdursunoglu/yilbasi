import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Trophy } from 'lucide-react';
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
          bg: 'bg-[#FFF5D6] dark:bg-[#3A2B09]',
          badge: 'bg-[#F5C43D] text-[#240B18]',
          height: 'pt-4 pb-3 min-h-[124px]',
          scoreColor: 'text-[#8C5A00] dark:text-[#FCD34D]',
        }
      : position === 2
        ? {
            bg: 'bg-[#F1F5F9] dark:bg-[#232A38]',
            badge: 'bg-[#CBD5E1] text-[#1E293B]',
            height: 'pt-3 pb-2.5 min-h-[106px]',
            scoreColor: 'text-[#334155] dark:text-[#CBD5E1]',
          }
        : {
            bg: 'bg-[#FDF1E6] dark:bg-[#361F12]',
            badge: 'bg-[#E29A63] text-[#240B18]',
            height: 'pt-3 pb-2.5 min-h-[96px]',
            scoreColor: 'text-[#7C3F0E] dark:text-[#FDBA74]',
          };

  return (
    <div
      className={`relative flex flex-col items-center justify-between rounded-2xl px-2 text-center transition ${palette.bg} ${palette.height} ${
        isMe ? 'ring-2 ring-[#C91868] ring-offset-2 ring-offset-white dark:ring-[#FF6BB0] dark:ring-offset-[#200E19]' : ''
      }`}
    >
      <span
        className={`font-scoreboard -mt-4 inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${palette.badge}`}
      >
        {position}
      </span>

      <div className="mt-1">
        <VipAvatarBadge
          nickname={entry.nickname}
          avatarUrl={entry.avatarUrl}
          isModeratorPlayer={entry.isModeratorPlayer}
          isMe={isMe}
          size={position === 1 ? 'md' : 'sm'}
        />
      </div>

      <div className="mt-1.5 w-full min-w-0">
        <div className="truncate text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
          {entry.nickname}
        </div>
        <div className={`font-scoreboard mt-0.5 text-sm font-extrabold ${palette.scoreColor}`}>
          <NumberTicker value={entry.score} />
          <span className="ml-0.5 text-[11px] font-bold">p</span>
        </div>
      </div>
    </div>
  );
}

export function LeaderboardPanel({ roomState }: LeaderboardPanelProps) {
  const [tab, setTab] = useState<'current' | 'overall'>(
    roomState.roomPhase === 'in-game' ? 'current' : 'overall'
  );
  const [showAllRows, setShowAllRows] = useState(false);

  useEffect(() => {
    setTab(roomState.roomPhase === 'in-game' ? 'current' : 'overall');
  }, [roomState.roomPhase]);

  const entries =
    tab === 'current' ? roomState.currentGameLeaderboard : roomState.overallLeaderboard;

  const myId = roomState.me?.playerId;
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const visibleRest = showAllRows ? rest : rest.slice(0, 6);

  const first = top3[0];
  const second = top3[1];
  const third = top3[2];

  return (
    <aside className="stage-surface flex flex-col rounded-[28px] p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <h3 className="font-display text-base font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Podyum
          </h3>
        </div>
        {tab === 'overall' && (
          <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
            {roomState.bestN === 'all' ? 'Tüm Oyunlar' : `En İyi ${roomState.bestN}`}
          </span>
        )}
      </div>

      {/* Sekme Anahtarı */}
      <div
        role="tablist"
        aria-label="Sıralama görünümü"
        className="relative mb-4 grid grid-cols-2 rounded-2xl bg-[#FDF2F7] p-1 dark:bg-[#2B1422]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'current'}
          onClick={() => {
            soundEngine.playTap();
            setTab('current');
          }}
          className={`relative z-10 min-h-[40px] rounded-xl px-2 text-xs font-extrabold transition-colors ${
            tab === 'current'
              ? 'text-[#1A2603]'
              : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
          }`}
        >
          {tab === 'current' && (
            <motion.span
              layoutId="leaderboard-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-xl bg-[#C5DF3A]"
            />
          )}
          Bu Oyun
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'overall'}
          onClick={() => {
            soundEngine.playTap();
            setTab('overall');
          }}
          className={`relative z-10 min-h-[40px] rounded-xl px-2 text-xs font-extrabold transition-colors ${
            tab === 'overall'
              ? 'text-white'
              : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
          }`}
        >
          {tab === 'overall' && (
            <motion.span
              layoutId="leaderboard-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-xl bg-[#C91868]"
            />
          )}
          Genel Sıralama
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl bg-[#FDF2F7] p-6 text-center text-xs font-bold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
          İlk puanlar burada belirecek.
        </div>
      ) : (
        <div className="space-y-4">
          {top3.length > 0 && (
            <div
              className={`grid items-end gap-2 pt-3 ${
                top3.length === 1
                  ? 'grid-cols-1'
                  : top3.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-3'
              }`}
            >
              {second && (
                <div className={top3.length === 3 ? 'order-1' : 'order-2'}>
                  <PodiumStep
                    entry={second}
                    position={2}
                    isMe={second.playerId === myId}
                  />
                </div>
              )}
              {first && (
                <div className={top3.length === 3 ? 'order-2' : 'order-1'}>
                  <PodiumStep
                    entry={first}
                    position={1}
                    isMe={first.playerId === myId}
                  />
                </div>
              )}
              {third && (
                <div className="order-3">
                  <PodiumStep
                    entry={third}
                    position={3}
                    isMe={third.playerId === myId}
                  />
                </div>
              )}
            </div>
          )}

          {rest.length > 0 && (
            <div className="divide-y divide-[#C91868]/8 dark:divide-[#FF6BB0]/10">
              {visibleRest.map((entry) => {
                const isMe = entry.playerId === myId;
                return (
                  <div
                    key={entry.playerId}
                    className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition ${
                      isMe ? 'bg-[#FCE6F0] dark:bg-[#471F36]' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-scoreboard w-5 shrink-0 text-center text-xs font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
                        {entry.rank}
                      </span>

                      <VipAvatarBadge
                        nickname={entry.nickname}
                        avatarUrl={entry.avatarUrl}
                        isModeratorPlayer={entry.isModeratorPlayer}
                        isMe={isMe}
                        size="sm"
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                            {entry.nickname}
                          </span>
                          {entry.isModeratorPlayer && (
                            <Crown className="h-3.5 w-3.5 shrink-0 text-[#D99B00] dark:text-[#F5C43D]" aria-hidden="true" />
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="font-scoreboard shrink-0 text-sm font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                      <NumberTicker value={entry.score} />
                      <span className="ml-0.5 text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">p</span>
                    </span>
                  </div>
                );
              })}

              {rest.length > 6 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setShowAllRows((v) => !v);
                  }}
                  className="mt-2 min-h-[40px] w-full rounded-xl bg-[#FDF2F7] text-xs font-extrabold text-[#C91868] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
                >
                  {showAllRows ? 'Daralt' : `Tümünü Gör (+${rest.length - 6})`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
