import { useEffect, useState } from 'react';
import { Check, Music2, RotateCcw, Sparkles } from 'lucide-react';
import type { ActionAck, CatchLyricsPublicState, GameActionInput } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface CatchLyricsViewProps {
  state: CatchLyricsPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

const CONFETTI_PIECES = [
  { x: '12%', delay: '0ms', color: '#C91868' },
  { x: '26%', delay: '80ms', color: '#C5DF3A' },
  { x: '42%', delay: '40ms', color: '#F5C43D' },
  { x: '58%', delay: '110ms', color: '#06D6A0' },
  { x: '74%', delay: '30ms', color: '#EC5298' },
  { x: '88%', delay: '90ms', color: '#9D4EDD' },
];

export function CatchLyricsView({
  state,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: CatchLyricsViewProps) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    setSelectedIndices([]);
    setErrorMsg(null);
    setShowConfetti(false);
  }, [state.roundId]);

  const isSolved = Boolean(state.myResult?.isCorrect);
  const canInteract = state.phase === 'playing' && !isSolved && !isAfk && !isPaused;

  const handlePickBubble = (idx: number) => {
    if (!canInteract || selectedIndices.includes(idx)) return;
    soundEngine.playPop();
    setErrorMsg(null);
    setSelectedIndices((prev) => [...prev, idx]);
  };

  const handleRemoveSlot = (slotPos: number) => {
    if (!canInteract) return;
    soundEngine.playTap();
    setErrorMsg(null);
    setSelectedIndices((prev) => prev.filter((_, i) => i !== slotPos));
  };

  const handleReset = () => {
    if (!canInteract) return;
    soundEngine.playTap();
    setErrorMsg(null);
    setSelectedIndices([]);
  };

  const handleSubmit = async () => {
    if (!canInteract || busy || selectedIndices.length !== state.wordCount) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await onAction({
      kind: 'catch-lyrics:submit',
      roundId: state.roundId,
      indices: selectedIndices,
    });
    setBusy(false);
    if (res.ok) {
      soundEngine.playSuccess();
      setShowConfetti(true);
    } else {
      soundEngine.playWrong();
      setErrorMsg(res.message ?? 'Sıralama yanlış, tekrar dene!');
    }
  };

  return (
    <div className="relative space-y-4 overflow-hidden">
      {/* Mikro Konfeti Patlaması */}
      {showConfetti && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-32 overflow-hidden" aria-hidden="true">
          {CONFETTI_PIECES.map((c, i) => (
            <span
              key={i}
              className="absolute top-2 h-3 w-3 animate-bounce rounded-sm"
              style={{
                left: c.x,
                backgroundColor: c.color,
                animationDelay: c.delay,
                animationDuration: '650ms',
              }}
            />
          ))}
        </div>
      )}

      {/* Üst Bilgi */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE6F0] px-3 py-1 text-xs font-extrabold text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
            <Music2 className="h-3.5 w-3.5" aria-hidden="true" />
            Tur {state.roundNumber}/{state.totalRounds}
          </span>
          <span className="rounded-full bg-[#EAF4B6] px-3 py-1 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
            {state.context}
          </span>
        </div>
        <span className="font-scoreboard text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
          {state.solvedPlayerIds.length} kişi tamamladı
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {/* Boş Kelime Yuvaları */}
      <div className="rounded-[24px] bg-[#FDF2F7] p-4 dark:bg-[#2B1422] sm:p-5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
            {isSolved
              ? 'Harika! Doğru sırayı yakaladın'
              : 'Kelimelere dokunarak cümleyi kur (geri almak için yuvaya dokun):'}
          </span>
          {canInteract && selectedIndices.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-white px-2.5 text-xs font-extrabold text-[#7D4B65] transition hover:text-[#C91868] dark:bg-[#200E19] dark:text-[#B488A0]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sıfırla</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: state.wordCount }).map((_, slotPos) => {
            const wordIdx = selectedIndices[slotPos];
            const word = wordIdx !== undefined ? state.shuffledWords[wordIdx] : null;
            return (
              <button
                key={slotPos}
                type="button"
                disabled={!canInteract || word === null}
                onClick={() => handleRemoveSlot(slotPos)}
                className={`min-h-[46px] min-w-[72px] rounded-2xl px-3.5 py-2 text-sm font-extrabold transition active:scale-95 ${
                  word !== null
                    ? isSolved
                      ? 'bg-[#0C7A4D] text-white shadow-sm'
                      : 'bg-[#C91868] text-white shadow-sm hover:bg-[#B0145A]'
                    : 'border-2 border-dashed border-[#C91868]/30 bg-white/70 text-[#7D4B65]/60 dark:border-[#FF6BB0]/30 dark:bg-[#200E19]/70 dark:text-[#B488A0]/60'
                }`}
              >
                {word ?? `${slotPos + 1}.`}
              </button>
            );
          })}
        </div>

        {isSolved && state.myResult && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-[#E2F7EE] px-4 py-3 text-sm font-extrabold text-[#0C7A4D] dark:bg-[#103827] dark:text-[#4ADE80]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {state.myResult.rank}. sırada tamamladın • +{state.myResult.pointsAwarded} puan!
            </span>
          </div>
        )}
      </div>

      {/* Karışık Dokunmatik Kelime Baloncukları */}
      {state.phase === 'playing' && !isSolved && (
        <div className="space-y-3 rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          <div className="flex flex-wrap justify-center gap-2.5">
            {state.shuffledWords.map((word, idx) => {
              const used = selectedIndices.includes(idx);
              return (
                <button
                  key={`${idx}-${word}`}
                  type="button"
                  disabled={!canInteract || used}
                  onClick={() => handlePickBubble(idx)}
                  className={`min-h-[48px] rounded-full px-4 py-2 text-sm font-extrabold transition active:scale-95 ${
                    used
                      ? 'scale-95 bg-[#FDF2F7] text-[#7D4B65]/35 opacity-40 dark:bg-[#2B1422] dark:text-[#B488A0]/35'
                      : 'bg-[#EAF4B6] text-[#1A2603] shadow-sm hover:bg-[#DDF08A] dark:bg-[#2B3709] dark:text-[#DDF46E] dark:hover:bg-[#3A4B0C]'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!canInteract || busy || selectedIndices.length !== state.wordCount}
            onClick={() => void handleSubmit()}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:opacity-45"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Sırayı Onayla ({selectedIndices.length}/{state.wordCount})</span>
          </button>
        </div>
      )}

      {/* Tur Sonu Reveal */}
      {state.reveal && (state.phase === 'reveal' || state.phase === 'finished') && (
        <div className="space-y-2.5 rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          <div className="rounded-xl bg-[#FDF2F7] px-4 py-3 text-center dark:bg-[#2B1422]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
              {state.reveal.context}
            </div>
            <div className="font-display mt-1 text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-xl">
              “{state.reveal.correctPhrase}”
            </div>
          </div>

          {state.reveal.winners.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {state.reveal.winners.map((w) => (
                <div
                  key={w.playerId}
                  className="flex items-center justify-between rounded-xl bg-[#FDF2F7] px-3 py-2 text-xs dark:bg-[#2B1422]"
                >
                  <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    #{w.rank} {w.nickname}
                  </span>
                  <span className="font-scoreboard rounded-full bg-[#E2F7EE] px-2.5 py-0.5 font-extrabold text-[#0C7A4D] dark:bg-[#103827] dark:text-[#4ADE80]">
                    +{w.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-[#FFF0F3] px-3.5 py-2 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
