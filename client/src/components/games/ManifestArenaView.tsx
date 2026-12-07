import { useEffect, useRef } from 'react';
import { CheckCircle2, XCircle, Zap } from 'lucide-react';
import type { ActionAck, GameActionInput, ManifestArenaPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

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
  const chimePlayedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isReveal || chimePlayedRef.current === state.roundId) return;
    chimePlayedRef.current = state.roundId;
    if (state.mySubmission?.isCorrect) {
      soundEngine.playSuccess();
    } else if (state.mySubmission) {
      soundEngine.playWrong();
    } else {
      soundEngine.playChime();
    }
  }, [isReveal, state.mySubmission, state.roundId]);

  return (
    <div className="pink-stage-card space-y-6 rounded-3xl p-5 sm:p-8">
      <div className="space-y-1.5 border-b border-[#C91868]/12 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#C91868]">
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>Manifest Arenası • {state.question.categoryLabel}</span>
          </div>
          <span className="font-scoreboard rounded-xl bg-[#FDF0F6] px-2.5 py-1 text-xs font-extrabold text-[#5F2F48]">
            Soru {state.roundNumber} / {state.totalRounds}
          </span>
        </div>
        <p className="text-xs font-semibold text-[#7D4B65]">
          Doğru bilen ve en hızlı cevaplayan en yüksek puanı alır.
        </p>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display text-2xl font-extrabold leading-snug text-[#240B18] sm:text-3xl">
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
              onClick={() => {
                soundEngine.playPop();
                void onAction({
                  kind: 'manifest-arena:answer',
                  roundId: state.roundId,
                  optionIndex: idx,
                });
              }}
              className={`group flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition active:scale-[0.97] ${
                isCorrect
                  ? 'border-[#0C7A4D] bg-[#D8F8EA] text-[#06472C]'
                  : isWrongMine
                    ? 'border-[#C81E3D] bg-[#FFF0F3] text-[#9F1239]'
                    : isMine
                      ? 'border-[#C91868] bg-[#FCE9F2] text-[#240B18]'
                      : 'border-[#C91868]/15 bg-white text-[#240B18] hover:border-[#C91868]/55 hover:bg-[#FFF5F9]'
              } disabled:cursor-default`}
            >
              <div className="flex items-center gap-3.5">
                <span
                  className={`font-scoreboard flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold transition ${
                    isCorrect
                      ? 'bg-[#0C7A4D] text-white'
                      : isWrongMine
                        ? 'bg-[#C81E3D] text-white'
                        : isMine
                          ? 'bg-[#C91868] text-white'
                          : 'bg-[#FDF0F6] text-[#C91868] group-hover:bg-[#C91868] group-hover:text-white'
                  }`}
                >
                  {OPTION_LABELS[idx]}
                </span>
                <span className="text-base font-extrabold leading-snug sm:text-lg">{opt}</span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isCorrect && <CheckCircle2 className="h-5 w-5 text-[#0C7A4D]" aria-hidden="true" />}
                {isWrongMine && <XCircle className="h-5 w-5 text-[#C81E3D]" aria-hidden="true" />}
                {isReveal && state.reveal && (
                  <span className="font-scoreboard rounded-lg bg-white/80 px-2 py-0.5 text-xs font-extrabold text-[#5F2F48]">
                    {state.reveal.optionCounts[idx] ?? 0} oy
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {state.phase === 'question' && myChoice !== null && (
        <div className="rounded-2xl border border-[#9FB922] bg-[#ECF5B8] p-3.5 text-center text-xs font-extrabold text-[#1A2603]">
          Cevabın kilitlendi! Diğer oyuncular bekleniyor ({state.submittedPlayerIds.length} kişi cevapladı).
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-2 rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] p-4 sm:p-5">
          <div className="text-sm font-extrabold text-[#C91868] sm:text-base">
            {state.mySubmission?.isCorrect
              ? `Harikasın! +${state.mySubmission.pointsAwarded ?? 0} puan kazandın.`
              : state.mySubmission
                ? 'Bu tur puan çıkmadı, sonraki soruda görüşürüz.'
                : 'Süre doldu.'}
          </div>
          <p className="text-sm font-semibold leading-relaxed text-[#5F2F48]">
            {state.reveal.explanation}
          </p>
        </div>
      )}
    </div>
  );
}
