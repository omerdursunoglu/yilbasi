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
    if (
      isReveal &&
      state.mySubmission?.isCorrect &&
      chimePlayedRef.current !== state.roundId
    ) {
      chimePlayedRef.current = state.roundId;
      soundEngine.playChime();
    }
  }, [isReveal, state.mySubmission?.isCorrect, state.roundId]);

  return (
    <div className="vip-stage-card space-y-6 rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#F4C95D]">
          <Zap className="h-4 w-4" />
          <span>Manifest Arenası • {state.question.categoryLabel}</span>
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

      {/* TikTok yayın kamerasında uzaktan rahat okunan yüksek kontrastlı soru başlığı */}
      <h2 className="font-display text-2xl font-extrabold leading-tight text-[#F8F5EE] sm:text-3xl">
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
              className={`group flex min-h-[64px] items-center justify-between gap-3 rounded-xl border p-4 text-left transition active:scale-[0.97] ${
                isCorrect
                  ? 'border-[#22E58B] bg-[#22E58B]/15 text-[#F8F5EE]'
                  : isWrongMine
                    ? 'border-[#FF2E54] bg-[#FF2E54]/15 text-[#FF9CAE]'
                    : isMine
                      ? 'border-[#C8FF00] bg-[#C8FF00]/14 text-[#F8F5EE]'
                      : 'border-[#F8F5EE]/12 bg-[#111115] text-[#F8F5EE] hover:border-[#F4C95D]/60 hover:bg-[#22222B]'
              } disabled:cursor-default`}
            >
              <div className="flex items-center gap-3.5">
                <span
                  className={`font-scoreboard flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-sm font-extrabold transition ${
                    isCorrect
                      ? 'border-[#22E58B] bg-[#22E58B] text-[#08080A]'
                      : isWrongMine
                        ? 'border-[#FF2E54] bg-[#FF2E54] text-[#F8F5EE]'
                        : isMine
                          ? 'border-[#C8FF00] bg-[#C8FF00] text-[#08080A]'
                          : 'border-[#F8F5EE]/15 bg-[#18181F] text-[#F4C95D] group-hover:border-[#F4C95D]'
                  }`}
                >
                  {OPTION_LABELS[idx]}
                </span>
                <span className="text-base font-bold leading-snug sm:text-lg">{opt}</span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isCorrect && <CheckCircle2 className="h-5 w-5 text-[#22E58B]" />}
                {isWrongMine && <XCircle className="h-5 w-5 text-[#FF2E54]" />}
                {isReveal && state.reveal && (
                  <span className="font-scoreboard rounded-md bg-[#08080A]/70 px-2 py-0.5 text-xs font-bold text-[#B8B4AC]">
                    {state.reveal.optionCounts[idx] ?? 0} oy
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {state.phase === 'question' && myChoice !== null && (
        <div className="rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/10 p-3.5 text-center text-xs font-bold text-[#C8FF00]">
          Cevabın kilitlendi! Diğer oyuncular bekleniyor ({state.submittedPlayerIds.length} kişi cevapladı).
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-2.5 rounded-xl border border-[#F4C95D]/40 bg-[#111115] p-4 sm:p-5">
          <div className="text-sm font-extrabold text-[#F4C95D] sm:text-base">
            {state.mySubmission?.isCorrect
              ? `Doğru cevap! +${state.mySubmission.pointsAwarded ?? 0} puan kazandın.`
              : state.mySubmission
                ? 'Bu tur puan çıkmadı, sonraki soruda görüşürüz.'
                : 'Süre doldu.'}
          </div>
          <p className="text-sm leading-relaxed text-[#B8B4AC]">{state.reveal.explanation}</p>
        </div>
      )}
    </div>
  );
}
