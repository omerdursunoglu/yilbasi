import { Users } from 'lucide-react';
import type { ActionAck, GameActionInput, WhoAmongUsPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';

interface Props {
  state: WhoAmongUsPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function WhoAmongUsView({ state, serverNow, isPaused, isAfk, onAction }: Props) {
  const isReveal = state.phase === 'reveal' || state.phase === 'finished';

  return (
    <div className="manifest-card-glow space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF70A6]/20 px-3 py-1 text-xs font-extrabold text-[#FF70A6]">
          <Users className="h-3.5 w-3.5" /> Bizden Kim?
        </span>
        <span className="font-display text-xs font-bold text-purple-200/80">
          Soru {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">
        {state.prompt}
      </h2>

      {state.phase === 'voting' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {state.candidates.map((cand) => {
              const isMine = state.myVoteTargetId === cand.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  disabled={state.myVoteTargetId !== null || isAfk || isPaused}
                  onClick={() =>
                    void onAction({
                      kind: 'who-among-us:vote',
                      roundId: state.roundId,
                      candidateId: cand.id,
                    })
                  }
                  className={`min-h-[48px] rounded-2xl border px-3 text-sm font-bold transition ${
                    isMine
                      ? 'border-[#FF2E93] bg-[#FF2E93]/25 text-white'
                      : 'border-white/15 bg-[#120926] text-purple-100 hover:border-[#FF70A6]'
                  } disabled:cursor-default`}
                >
                  {cand.nickname}
                </button>
              );
            })}
          </div>
          {state.myVoteTargetId && (
            <p className="text-center text-xs font-bold text-[#06D6A0]">
              Oyun kaydedildi! ({state.votedPlayerIds.length} kişi oy verdi)
            </p>
          )}
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-2.5">
          {state.reveal.tally.map((item) => {
            const isWin = state.reveal!.winningCandidateIds.includes(item.candidateId);
            return (
              <div
                key={item.candidateId}
                className={`rounded-2xl border p-3.5 ${
                  isWin
                    ? 'border-[#FFD166] bg-[#FFD166]/15'
                    : 'border-white/10 bg-[#120926]'
                }`}
              >
                <div className="flex items-center justify-between text-sm font-bold">
                  <span className="text-white">
                    {item.nickname} {isWin && '👑'}
                  </span>
                  <span className="text-[#FFD166]">
                    {item.votes} oy ({item.percentage}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${isWin ? 'bg-[#FFD166]' : 'bg-[#FF2E93]/70'}`}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
