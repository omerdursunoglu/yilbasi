import { useEffect, useState } from 'react';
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
          border: 'border-[#D99B00]',
          bg: 'bg-[#FFF5D6]',
          badge: 'bg-[#F5C43D] text-[#240B18]',
          height: 'pt-4 pb-3 min-h-[132px]',
          scoreColor: 'text-[#8C5A00]',
        }
      : position === 2
        ? {
            border: 'border-[#94A3B8]',
            bg: 'bg-[#F1F5F9]',
            badge: 'bg-[#CBD5E1] text-[#1E293B]',
            height: 'pt-3 pb-2.5 min-h-[112px]',
            scoreColor: 'text-[#334155]',
          }
        : {
            border: 'border-[#C27838]',
            bg: 'bg-[#FDF1E6]',
            badge: 'bg-[#D98A4E] text-[#240B18]',
            height: 'pt-3 pb-2.5 min-h-[102px]',
            scoreColor: 'text-[#7C3F0E]',
          };

  return (
    <div
      className={`relative flex flex-col items-center justify-between rounded-2xl border-2 px-2 text-center transition ${palette.border} ${palette.bg} ${palette.height} ${
        isMe ? 'ring-2 ring-[#C91868] ring-offset-2 ring-offset-[#FFF9FC]' : ''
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
        <div className="truncate text-xs font-extrabold text-[#240B18]">{entry.nickname}</div>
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
    <aside className="pink-card flex flex-col rounded-3xl p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
          <h3 className="font-display text-base font-extrabold text-[#240B18]">
            Canlı Podyum
          </h3>
        </div>
        <span className="font-scoreboard rounded-xl border border-[#C91868]/18 bg-[#FDF0F6] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5F2F48]">
          {roomState.bestN === 'all' ? 'Tüm Oyunlar' : `En İyi ${roomState.bestN}`}
        </span>
      </div>

      {/* Yay Animasyonlu Sekme Anahtarı */}
      <div
        role="tablist"
        aria-label="Sıralama görünümü"
        className="relative mb-4 grid grid-cols-2 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'current'}
          onClick={() => {
            soundEngine.playPop();
            setTab('current');
          }}
          className={`relative z-10 min-h-[44px] rounded-xl px-2 text-xs font-extrabold transition-colors ${
            tab === 'current' ? 'text-[#1A2603]' : 'text-[#5F2F48] hover:text-[#240B18]'
          }`}
        >
          {tab === 'current' && (
            <motion.span
              layoutId="leaderboard-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-xl bg-[#C5DF3A] shadow-xs"
            />
          )}
          Aktif Oyun
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'overall'}
          onClick={() => {
            soundEngine.playPop();
            setTab('overall');
          }}
          className={`relative z-10 min-h-[44px] rounded-xl px-2 text-xs font-extrabold transition-colors ${
            tab === 'overall' ? 'text-white' : 'text-[#5F2F48] hover:text-[#240B18]'
          }`}
        >
          {tab === 'overall' && (
            <motion.span
              layoutId="leaderboard-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-xl bg-[#C91868] shadow-xs"
            />
          )}
          Genel ({roomState.bestN === 'all' ? 'Tümü' : `En İyi ${roomState.bestN}`})
        </button>
      </div>

      {tab === 'overall' && (
        <p className="mb-3 rounded-2xl border border-[#C91868]/14 bg-[#FDF0F6] px-3 py-2 text-[11px] font-semibold leading-snug text-[#5F2F48]">
          Derece puanı (1.=25, 2.=18, 3.=15...) •{' '}
          {roomState.bestN === 'all'
            ? 'Tüm oyunlar toplama dahil.'
            : `En yüksek ${roomState.bestN} oyun puanı sayılır — geç katılanlar da yetişebilir.`}
        </p>
      )}

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-[#C91868]/12 bg-[#FDF0F6] p-6 text-center text-xs font-bold text-[#7D4B65]">
          Henüz sıralama oluşmadı. İlk turda puanlar burada belirecek.
        </div>
      ) : (
        <div className="space-y-4">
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
                  <div className="h-[100px] rounded-2xl border border-dashed border-[#C91868]/20 bg-[#FDF0F6]/70" />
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
                  <div className="h-[92px] rounded-2xl border border-dashed border-[#C91868]/20 bg-[#FDF0F6]/70" />
                )}
              </div>
            </div>
          )}

          {rest.length > 0 && (
            <div className="space-y-2">
              {visibleRest.map((entry) => {
                const isMe = entry.playerId === myId;
                return (
                  <div
                    key={entry.playerId}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                      isMe
                        ? 'border-[#C91868] bg-[#FCE9F2]'
                        : 'border-[#C91868]/12 bg-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-scoreboard flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FDF0F6] text-xs font-extrabold text-[#5F2F48]">
                        {entry.rank === 1 ? (
                          <Medal className="h-4 w-4 text-[#D99B00]" aria-hidden="true" />
                        ) : entry.rank <= 3 ? (
                          <Award className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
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
                          <span className="truncate text-sm font-extrabold text-[#240B18]">
                            {entry.nickname}
                          </span>
                          {entry.isModeratorPlayer && (
                            <Crown className="h-3.5 w-3.5 shrink-0 text-[#D99B00]" aria-hidden="true" />
                          )}
                        </div>
                        {tab === 'overall' &&
                          entry.bestGamePoints &&
                          entry.bestGamePoints.length > 0 && (
                            <div className="font-scoreboard text-[10px] font-bold text-[#7D4B65]">
                              En iyi: {entry.bestGamePoints.join(' + ')}
                            </div>
                          )}
                      </div>
                    </div>

                    <span className="font-scoreboard shrink-0 text-sm font-extrabold text-[#C91868]">
                      <NumberTicker value={entry.score} />
                      <span className="ml-0.5 text-[11px] font-bold text-[#5F2F48]">p</span>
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
                  className="min-h-[44px] w-full rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] text-xs font-extrabold text-[#C91868] hover:border-[#C91868]"
                >
                  {showAllRows ? 'Listeyi Daralt' : `Tüm Sıralamayı Gör (+${rest.length - 6})`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
