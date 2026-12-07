import { ScanEye } from 'lucide-react';
import type { ActionAck, GameActionInput, WhoAmongUsPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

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
    <div className="vip-stage-card space-y-6 rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#F4C95D]">
          <ScanEye className="h-4 w-4" />
          <span>Bizden Kim? • Canlı Oylama</span>
        </div>
        <span className="font-scoreboard rounded-lg border border-[#F8F5EE]/10 bg-[#111115] px-2.5 py-1 text-xs font-bold text-[#B8B4AC]">
          Soru {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display text-2xl font-extrabold leading-tight text-[#F8F5EE] sm:text-3xl">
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
                  onClick={() => {
                    soundEngine.playPop();
                    void onAction({
                      kind: 'who-among-us:vote',
                      roundId: state.roundId,
                      candidateId: cand.id,
                    });
                  }}
                  className={`min-h-[56px] rounded-xl border px-3 text-sm font-bold transition active:scale-[0.97] sm:text-base ${
                    isMine
                      ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                      : 'border-[#F8F5EE]/12 bg-[#111115] text-[#F8F5EE] hover:border-[#F4C95D]/60 hover:bg-[#22222B]'
                  } disabled:cursor-default`}
                >
                  {cand.nickname}
                </button>
              );
            })}
          </div>
          {state.myVoteTargetId && (
            <p className="text-center text-xs font-bold text-[#22E58B]">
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
                className={`rounded-xl border p-4 ${
                  isWin
                    ? 'border-[#F4C95D] bg-[#F4C95D]/14'
                    : 'border-[#F8F5EE]/10 bg-[#111115]'
                }`}
              >
                <div className="flex items-center justify-between text-sm font-bold sm:text-base">
                  <span className="text-[#F8F5EE]">
                    {item.nickname} {isWin && <span className="text-[#F4C95D]">★</span>}
                  </span>
                  <span className="font-scoreboard text-[#F4C95D]">
                    {item.votes} oy ({item.percentage}%)
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#08080A]">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: isWin ? '#F4C95D' : '#C8FF00',
                    }}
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
