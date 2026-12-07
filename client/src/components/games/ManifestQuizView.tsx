import { useEffect, useRef } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  SkipForward,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  ActionAck,
  GameActionInput,
  ManifestQuizDifficulty,
  ManifestQuizPublicState,
  ModActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: ManifestQuizPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  isMod: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
  onModAction: (action: ModActionInput) => Promise<ActionAck>;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const DIFFICULTY_META: Record<
  ManifestQuizDifficulty,
  { label: string; badgeClass: string; basePoints: number }
> = {
  easy: {
    label: 'KOLAY',
    badgeClass:
      'bg-[#E2F7EE] text-[#0C7A4D] dark:bg-[#0D3826] dark:text-[#6EE7B7]',
    basePoints: 100,
  },
  medium: {
    label: 'ORTA',
    badgeClass:
      'bg-[#FFF3D4] text-[#9A4D00] dark:bg-[#3D2B05] dark:text-[#FCD34D]',
    basePoints: 150,
  },
  hard: {
    label: 'ZOR',
    badgeClass:
      'bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]',
    basePoints: 200,
  },
};

export function ManifestQuizView({
  state,
  serverNow,
  isPaused,
  isAfk,
  isMod,
  onAction,
  onModAction,
}: Props) {
  const isReveal = state.phase === 'reveal' || state.phase === 'finished';
  const myChoice = state.mySubmission?.optionIndex ?? null;
  const chimePlayedRef = useRef<string | null>(null);
  const diffMeta = DIFFICULTY_META[state.question.difficulty];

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

  const totalAnswers = state.reveal?.totalAnswers ?? 0;

  return (
    <div className="stage-surface space-y-5 rounded-[28px] p-4 sm:space-y-6 sm:p-8">
      {/* Üst Süre Barı */}
      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {/* Üst Bilgi Satırı: Soru Sayacı, Zorluk, Kategori ve Canlı Seri */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-scoreboard inline-flex items-center gap-1.5 rounded-full bg-[#240B18] px-3 py-1 text-xs font-extrabold text-[#F8F5EE] dark:bg-[#FCEEF5] dark:text-[#240B18]">
            <Crown className="h-3.5 w-3.5 text-[#F5C43D]" aria-hidden="true" />
            Soru {state.roundNumber} / {state.totalRounds}
          </span>

          <span
            className={`font-scoreboard rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wider ${diffMeta.badgeClass}`}
          >
            {diffMeta.label} • {diffMeta.basePoints}p
          </span>

          <span className="rounded-full bg-[#FDF2F7] px-2.5 py-1 text-[11px] font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
            {state.question.category}
          </span>
        </div>

        {state.myStreak >= 1 && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
              state.myStreak >= 5
                ? 'bg-[#C8FF00] text-[#1A2603] shadow-[0_0_16px_-4px_rgba(200,255,0,0.7)]'
                : state.myStreak >= 3
                  ? 'bg-[#F5C43D] text-[#240B18]'
                  : 'bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]'
            }`}
          >
            {state.myStreak >= 5 ? (
              <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
            <span>
              {state.myStreak} Seri
              {state.myStreak >= 5 ? ' • x1.5' : state.myStreak >= 3 ? ' • x1.25' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Yüksek Kontrastlı, Kameradan Rahat Okunan Soru Kartı */}
      <div className="rounded-[22px] bg-[#FDF2F7] p-4 dark:bg-[#2B1422] sm:p-6">
        <h2 className="font-display break-words text-xl font-extrabold leading-snug text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl md:text-3xl">
          {state.question.question}
        </h2>
      </div>

      {/* 2x2 (Mobilde Tek Sütun) Dokunsal Şık Kartları */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {state.question.options.map((opt, idx) => {
          const isMine = myChoice === idx;
          const isCorrect = isReveal && state.reveal?.correctIndex === idx;
          const isWrongMine = isReveal && isMine && state.reveal?.correctIndex !== idx;
          const isDimmed = isReveal && !isCorrect && !isWrongMine;
          const disabled = state.phase !== 'question' || myChoice !== null || isAfk || isPaused;

          const count = state.reveal?.optionCounts[idx] ?? 0;
          const pct =
            isReveal && totalAnswers > 0 ? Math.round((count / totalAnswers) * 100) : 0;

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() => {
                soundEngine.playTap();
                void onAction({
                  kind: 'manifest-quiz:answer',
                  roundId: state.roundId,
                  optionIndex: idx,
                });
              }}
              className={`group relative flex min-h-[60px] flex-col justify-center overflow-hidden rounded-2xl p-4 text-left transition active:scale-[0.98] ${
                isCorrect
                  ? 'bg-[#C8FF00] text-[#1A2603] ring-2 ring-[#7BA600] shadow-[0_0_26px_-6px_rgba(200,255,0,0.8)]'
                  : isWrongMine
                    ? 'bg-[#FFF0F3] text-[#9F1239] ring-2 ring-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF] dark:ring-[#FB7185]'
                    : isMine
                      ? 'bg-[#FCE2EE] text-[#240B18] ring-2 ring-[#C91868] dark:bg-[#471F36] dark:text-[#FCEEF5] dark:ring-[#FF6BB0]'
                      : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
              } ${isDimmed ? 'opacity-55' : ''} disabled:cursor-default`}
            >
              {/* Reveal Oy Dağılımı Arka Plan Barı */}
              {isReveal && totalAnswers > 0 && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-500 ${
                    isCorrect
                      ? 'bg-[#9ED900]/35'
                      : isWrongMine
                        ? 'bg-[#C81E3D]/15'
                        : 'bg-[#C91868]/10 dark:bg-[#FF6BB0]/15'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}

              <div className="relative z-10 flex w-full items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={`font-scoreboard flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold transition ${
                      isCorrect
                        ? 'bg-[#1A2603] text-[#C8FF00]'
                        : isWrongMine
                          ? 'bg-[#C81E3D] text-white'
                          : isMine
                            ? 'bg-[#C91868] text-white'
                            : 'bg-white text-[#C91868] group-hover:bg-[#C91868] group-hover:text-white dark:bg-[#200E19] dark:text-[#FF6BB0] dark:group-hover:bg-[#C91868] dark:group-hover:text-white'
                    }`}
                  >
                    {OPTION_LABELS[idx]}
                  </span>
                  <span className="min-w-0 break-words text-sm font-extrabold leading-snug sm:text-base md:text-lg">
                    {opt}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isCorrect && (
                    <CheckCircle2 className="h-5 w-5 text-[#1A2603]" aria-hidden="true" />
                  )}
                  {isWrongMine && (
                    <XCircle
                      className="h-5 w-5 text-[#C81E3D] dark:text-[#FB7185]"
                      aria-hidden="true"
                    />
                  )}
                  {isReveal && state.reveal && (
                    <span
                      className={`font-scoreboard rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        isCorrect
                          ? 'bg-[#1A2603]/15 text-[#1A2603]'
                          : 'bg-white/85 text-[#5F2F48] dark:bg-[#200E19]/85 dark:text-[#DAB5C9]'
                      }`}
                    >
                      %{pct}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Kilitlendi Mesajı */}
      {state.phase === 'question' && myChoice !== null && (
        <div
          role="status"
          className="rounded-2xl bg-[#EAF4B6] p-3.5 text-center text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]"
        >
          Cevabın kilitlendi, diğerleri bekleniyor... ({state.submittedPlayerIds.length} kişi
          cevapladı)
        </div>
      )}

      {/* Reveal Fazı: Puan, Biliyor Muydun? Kartı, Sıcak Seriler ve Moderatör Geçişi */}
      {isReveal && state.reveal && (
        <div className="space-y-3 rounded-[22px] bg-[#FDF2F7] p-4 dark:bg-[#2B1422] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-[#C91868] dark:text-[#FF6BB0] sm:text-base">
                {state.mySubmission?.isCorrect
                  ? `Doğru! +${state.mySubmission.pointsAwarded ?? 0} puan`
                  : state.mySubmission
                    ? 'Bu tur puan çıkmadı.'
                    : 'Süre doldu.'}
              </span>
              {state.mySubmission?.isCorrect && (state.mySubmission.multiplier ?? 1) > 1 && (
                <span className="font-scoreboard rounded-full bg-[#C8FF00] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1A2603]">
                  {state.mySubmission.multiplier === 1.5 ? '⚡ x1.5 Seri!' : '🔥 x1.25 Seri!'}
                </span>
              )}
            </div>

            {isMod && state.phase === 'reveal' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  void onModAction({ kind: 'next-step' });
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C91868] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#B0145A] active:scale-95"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {state.roundNumber >= state.totalRounds
                    ? 'Oyunu Bitir'
                    : 'Sonraki Soruya Geç'}
                </span>
              </button>
            )}
          </div>

          <div className="rounded-xl bg-white/90 p-3.5 dark:bg-[#200E19]/90">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#C91868] dark:text-[#FF6BB0]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Biliyor Muydun?</span>
            </div>
            <p className="text-sm font-semibold leading-relaxed text-[#240B18] dark:text-[#FCEEF5]">
              {state.reveal.funFact}
            </p>
          </div>

          {state.hotStreaks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
                Manifam Serisi:
              </span>
              {state.hotStreaks.map((hs) => (
                <span
                  key={hs.playerId}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                >
                  <span>{hs.streak >= 5 ? '⚡' : '🔥'}</span>
                  <span className="max-w-[120px] truncate">{hs.nickname}</span>
                  <span className="font-scoreboard text-[#C91868] dark:text-[#FF6BB0]">
                    {hs.streak}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
