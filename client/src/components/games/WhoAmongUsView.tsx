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
    <div className="pink-stage-card space-y-6 rounded-3xl p-5 sm:p-8">
      <div className="space-y-1.5 border-b border-[#C91868]/12 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#9A4D00]">
            <ScanEye className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
            <span>Bizden Kim? • Canlı Oylama</span>
          </div>
          <span className="font-scoreboard rounded-xl bg-[#FDF0F6] px-2.5 py-1 text-xs font-extrabold text-[#5F2F48]">
            Soru {state.roundNumber} / {state.totalRounds}
          </span>
        </div>
        <p className="text-xs font-semibold text-[#7D4B65]">
          Çoğunluğun seçtiği ismi yakala, puanları topla.
        </p>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display text-2xl font-extrabold leading-snug text-[#240B18] sm:text-3xl">
        {state.prompt}
      </h2>

      {state.phase === 'voting' && (
        <div className="space-y-3">
          {state.candidates.length > 9 && (
            <div className="flex justify-end">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D4B65]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Oyuncu ara"
                  value={candSearch}
                  onChange={(e) => setCandSearch(e.target.value)}
                  placeholder="İsim ara..."
                  className="min-h-[44px] w-48 rounded-xl border-2 border-[#C91868]/20 bg-white pl-8 pr-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
                  className={`flex min-h-[56px] items-center gap-2.5 rounded-2xl border-2 px-3 text-left text-sm font-extrabold transition active:scale-[0.97] sm:text-base ${
                    isMine
                      ? 'border-[#C91868] bg-[#FCE9F2] text-[#C91868]'
                      : 'border-[#C91868]/15 bg-white text-[#240B18] hover:border-[#C91868]/55 hover:bg-[#FFF5F9]'
                  } disabled:cursor-default`}
                >
                  <VipAvatarBadge nickname={cand.nickname} isMe={isMine} size="sm" />
                  <span className="truncate">{cand.nickname}</span>
                </button>
              );
            })}
          </div>
          {state.myVoteTargetId && (
            <p className="text-center text-xs font-extrabold text-[#0C7A4D]">
              Oyun kaydedildi! ({state.votedPlayerIds.length} kişi oy verdi)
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
                className={`rounded-2xl border-2 p-4 ${
                  isWin
                    ? 'border-[#C91868] bg-[#FCE9F2]'
                    : 'border-[#C91868]/15 bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-sm font-extrabold sm:text-base">
                  <span className="text-[#240B18]">
                    {item.nickname} {isWin && <span className="text-[#C91868]">★</span>}
                  </span>
                  <span className="font-scoreboard text-[#C91868]">
                    {item.votes} oy ({item.percentage}%)
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#FDF0F6]">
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
            <div className="rounded-2xl border border-[#0C7A4D]/35 bg-[#E6FAF1] p-3.5">
              <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#06472C]">
                Çoğunluğu Yakalayanlar
              </div>
              <div className="flex flex-wrap gap-2">
                {state.reveal.winners.map((w) => (
                  <span
                    key={w.playerId}
                    className="rounded-xl border border-[#0C7A4D]/20 bg-white px-2.5 py-1 text-xs font-extrabold text-[#240B18]"
                  >
                    {w.nickname} <strong className="font-scoreboard text-[#0C7A4D]">+{w.points}p</strong>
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
