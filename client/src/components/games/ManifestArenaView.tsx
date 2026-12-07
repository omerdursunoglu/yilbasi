import { CheckCircle2, XCircle, Zap } from 'lucide-react';
import type { ActionAck, GameActionInput, ManifestArenaPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';

interface Props {
  state: ManifestArenaPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export function ManifestArenaView({ state, serverNow, isPaused, isAfk, onAction }: Props) {
  const isReveal = state.phase === 'reveal' || state.phase === 'finished';
  const myChoice = state.mySubmission?.optionIndex ?? null;

  return (
    <div className="manifest-card-glow space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2E93]/20 px-3 py-1 text-xs font-extrabold text-[#FF70A6]">
          <Zap className="h-3.5 w-3.5" /> {state.question.categoryLabel}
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

      <h2 className="font-display text-xl font-extrabold leading-snug text-white sm:text-2xl">
        {state.question.prompt}
      </h2>

      <div className="grid gap-3 sm:grid-cols-2">
        {state.question.options.map((opt, idx) => {
          const isMine = myChoice === idx;
          const isCorrect = isReveal && state.reveal?.correctIndex === idx;
          const isWrongMine = isReveal && isMine && state.reveal?.correctIndex !== idx;
          const disabled = state.phase !== 'question' || myChoice !== null || isAfk || isPaused;

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() =>
                void onAction({
                  kind: 'manifest-arena:answer',
                  roundId: state.roundId,
                  optionIndex: idx,
                })
              }
              className={`flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition active:scale-[0.99] ${
                isCorrect
                  ? 'border-[#06D6A0] bg-[#06D6A0]/20 text-white'
                  : isWrongMine
                    ? 'border-rose-500 bg-rose-500/20 text-rose-100'
                    : isMine
                      ? 'border-[#FF2E93] bg-[#FF2E93]/25 text-white'
                      : 'border-white/15 bg-[#120926] text-purple-50 hover:border-[#FF2E93]/60 hover:bg-[#1C0F38]'
              } disabled:cursor-default`}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 font-display text-xs font-extrabold">
                  {OPTION_LABELS[idx]}
                </span>
                <span className="text-sm font-bold sm:text-base">{opt}</span>
              </div>

              {isCorrect && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#06D6A0]" />}
              {isWrongMine && <XCircle className="h-5 w-5 shrink-0 text-rose-400" />}
              {isReveal && state.reveal && (
                <span className="text-xs font-bold text-purple-200/80">
                  {state.reveal.optionCounts[idx] ?? 0} oy
                </span>
              )}
            </button>
          );
        })}
      </div>

      {state.phase === 'question' && myChoice !== null && (
        <div className="rounded-2xl border border-[#06D6A0]/30 bg-[#06D6A0]/10 p-3 text-center text-xs font-bold text-[#06D6A0]">
          Cevabın kilitlendi! Diğer oyuncular bekleniyor ({state.submittedPlayerIds.length} kişi cevapladı).
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-3 rounded-2xl border border-[#FFD166]/35 bg-[#1A0E34] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#FFD166]">
              {state.mySubmission?.isCorrect
                ? `🎉 Harika! +${state.mySubmission.pointsAwarded ?? 0} puan kazandın!`
                : state.mySubmission
                  ? 'Bu tur puan çıkmadı, sonraki soruda görüşürüz!'
                  : 'Süre doldu!'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-purple-100/85">{state.reveal.explanation}</p>
        </div>
      )}
    </div>
  );
}
