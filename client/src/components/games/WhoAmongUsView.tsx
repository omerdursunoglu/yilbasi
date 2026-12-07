import { useEffect, useRef, useState } from 'react';
import { ScanEye, Search } from 'lucide-react';
import type { ActionAck, GameActionInput, WhoAmongUsPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { VipAvatarBadge } from '../ui/VipAvatarBadge.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: WhoAmongUsPublicState;
  myPlayerId?: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function WhoAmongUsView({
  state,
  myPlayerId = null,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const isReveal = state.phase === 'reveal' || state.phase === 'finished';
  const [candSearch, setCandSearch] = useState('');
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setCandSearch('');
  }, [state.roundId]);

  useEffect(() => {
    if (isReveal && state.reveal && revealedRoundRef.current !== state.roundId) {
      revealedRoundRef.current = state.roundId;
      const didWin =
        myPlayerId !== null && state.reveal.winners.some((w) => w.playerId === myPlayerId);
      if (didWin) {
        soundEngine.playSuccess();
      } else if (state.myVoteTargetId !== null) {
        soundEngine.playWrong();
      } else {
        soundEngine.playChime();
      }
    }
  }, [isReveal, state.reveal, state.roundId, state.myVoteTargetId, myPlayerId]);

  const filteredCandidates = candSearch.trim()
    ? state.candidates.filter((c) =>
        c.nickname.toLocaleLowerCase('tr-TR').includes(candSearch.trim().toLocaleLowerCase('tr-TR'))
      )
    : state.candidates;

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3D4] px-3 py-1 text-xs font-extrabold text-[#9A4D00] dark:bg-[#3B2609] dark:text-[#FCD34D]">
          <ScanEye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Bizden Kim?</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display break-words text-xl font-extrabold leading-snug text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl md:text-3xl">
        {state.prompt}
      </h2>

      {state.phase === 'voting' && (
        <div className="space-y-3">
          {state.candidates.length > 9 && (
            <div className="flex justify-end">
              <div className="relative w-full sm:w-auto">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D4B65] dark:text-[#B488A0]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Oyuncu ara"
                  value={candSearch}
                  onChange={(e) => setCandSearch(e.target.value)}
                  placeholder="İsim ara..."
                  className="candy-input min-h-[40px] w-full rounded-xl pl-8 pr-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0] sm:w-48"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2 md:grid-cols-3">
            {filteredCandidates.map((cand) => {
              const isMine = state.myVoteTargetId === cand.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  disabled={state.myVoteTargetId !== null || isAfk || isPaused}
                  onClick={() => {
                    soundEngine.playPop();
                    void onAction({
                      kind: 'who-among-us:vote',
                      roundId: state.roundId,
                      candidateId: cand.id,
                    });
                  }}
                  className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl px-3 text-left text-sm font-extrabold transition active:scale-[0.97] sm:text-base ${
                    isMine
                      ? 'bg-[#FCE2EE] text-[#C91868] ring-2 ring-[#C91868] dark:bg-[#471F36] dark:text-[#FF6BB0] dark:ring-[#FF6BB0]'
                      : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                  } disabled:cursor-default`}
                >
                  <VipAvatarBadge nickname={cand.nickname} isMe={isMine} size="sm" />
                  <span className="truncate">{cand.nickname}</span>
                </button>
              );
            })}
          </div>
          {state.myVoteTargetId && (
            <p className="text-center text-xs font-extrabold text-[#0C7A4D] dark:text-[#34D399]">
              Oyun kaydedildi ({state.votedPlayerIds.length} kişi oy verdi)
            </p>
          )}
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-3">
          {state.reveal.tally.map((item) => {
            const isWin = state.reveal!.winningCandidateIds.includes(item.candidateId);
            return (
              <div
                key={item.candidateId}
                className={`rounded-2xl p-4 ${
                  isWin
                    ? 'bg-[#FCE2EE] dark:bg-[#471F36]'
                    : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm font-extrabold sm:text-base">
                  <span className="min-w-0 truncate text-[#240B18] dark:text-[#FCEEF5]">
                    {item.nickname}{' '}
                    {isWin && <span className="text-[#C91868] dark:text-[#FF6BB0]">★</span>}
                  </span>
                  <span className="font-scoreboard shrink-0 text-[#C91868] dark:text-[#FF6BB0]">
                    {item.votes} oy ({item.percentage}%)
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white dark:bg-[#200E19]">
                  <div
                    className="h-full w-full origin-left rounded-full transition-transform duration-500"
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, item.percentage / 100))})`,
                      backgroundColor: isWin ? '#C91868' : '#C5DF3A',
                    }}
                  />
                </div>
              </div>
            );
          })}

          {state.reveal.winners.length > 0 && (
            <div className="rounded-2xl bg-[#DDF6EB] p-4 dark:bg-[#0D3826]">
              <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#06472C] dark:text-[#6EE7B7]">
                Çoğunluğu Yakalayanlar
              </div>
              <div className="flex flex-wrap gap-2">
                {state.reveal.winners.map((w) => (
                  <span
                    key={w.playerId}
                    className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                  >
                    {w.nickname}{' '}
                    <strong className="font-scoreboard text-[#0C7A4D] dark:text-[#34D399]">
                      +{w.points}p
                    </strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
