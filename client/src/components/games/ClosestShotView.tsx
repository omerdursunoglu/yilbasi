import { useEffect, useRef, useState } from 'react';
import { Crosshair, Delete, Send, Sparkles } from 'lucide-react';
import type { ActionAck, ClosestShotPublicState, GameActionInput } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: ClosestShotPublicState;
  myPlayerId: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', 'BACK'] as const;

export function ClosestShotView({
  state,
  myPlayerId,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const [draft, setDraft] = useState('');
  const isReveal = state.phase === 'reveal' || state.phase === 'finished';
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setDraft('');
  }, [state.roundId]);

  useEffect(() => {
    if (isReveal && state.reveal && revealedRoundRef.current !== state.roundId) {
      revealedRoundRef.current = state.roundId;
      const myEntry = state.reveal.entries.find((e) => e.playerId === myPlayerId);
      if (myEntry && myEntry.rank <= 3) soundEngine.playSuccess();
      else soundEngine.playChime();
    }
  }, [isReveal, state.reveal, state.roundId, myPlayerId]);

  const parsedValue = Number(draft);
  const canSubmit =
    state.myGuess === null &&
    !isAfk &&
    !isPaused &&
    draft.trim().length > 0 &&
    draft.trim() !== '-' &&
    Number.isFinite(parsedValue);

  const handleSubmit = () => {
    if (!canSubmit) return;
    soundEngine.playPop();
    void onAction({
      kind: 'closest-shot:submit',
      roundId: state.roundId,
      value: parsedValue,
    });
  };

  const handleKeyPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    if (state.myGuess !== null || isAfk || isPaused) return;
    soundEngine.playTap();
    if (key === 'BACK') {
      setDraft((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '-') {
      setDraft((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
      return;
    }
    setDraft((prev) => (prev.length >= 10 ? prev : `${prev}${key}`));
  };

  const computeRadarPercent = (val: number, min: number, max: number): number => {
    if (max <= min) return 50;
    return Math.min(96, Math.max(4, ((val - min) / (max - min)) * 92 + 4));
  };

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-extrabold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Yakın Atış • {state.question.category}</span>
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

      <h2 className="font-display break-words text-xl font-extrabold leading-snug text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl">
        {state.question.prompt}
      </h2>

      {state.phase === 'answering' && (
        <div className="space-y-4">
          {state.myGuess !== null ? (
            <div className="rounded-2xl bg-[#E2F7EE] p-5 text-center dark:bg-[#0D3826]">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0C7A4D] dark:text-[#6EE7B7]">
                Tahminin Kilitlendi
              </p>
              <p className="font-scoreboard mt-1 text-3xl font-black text-[#06472C] dark:text-white">
                {state.myGuess.toLocaleString('tr-TR')} {state.question.unit}
              </p>
              <p className="mt-1 text-xs font-bold text-[#0C7A4D] dark:text-[#6EE7B7]">
                {state.submittedPlayerIds.length} kişi tahmin gönderdi
              </p>
            </div>
          ) : (
            <div className="mx-auto max-w-sm space-y-3">
              <div className="flex items-center gap-2 rounded-2xl border-2 border-[#C91868]/25 bg-white px-4 py-3 dark:border-[#FF6BB0]/25 dark:bg-[#200E19]">
                <input
                  type="number"
                  inputMode="numeric"
                  value={draft}
                  disabled={isAfk || isPaused}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit();
                  }}
                  placeholder="Tahminin..."
                  aria-label="Sayısal tahmin"
                  className="font-scoreboard min-w-0 flex-1 bg-transparent text-2xl font-black text-[#240B18] outline-none placeholder:text-[#7D4B65]/50 dark:text-[#FCEEF5]"
                />
                <span className="shrink-0 text-xs font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
                  {state.question.unit}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {KEYPAD_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={isAfk || isPaused}
                    onClick={() => handleKeyPress(k)}
                    className="font-scoreboard flex min-h-[50px] items-center justify-center rounded-2xl bg-[#FDF2F7] text-lg font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] active:scale-95 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
                  >
                    {k === 'BACK' ? <Delete className="h-5 w-5" aria-hidden="true" /> : k}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleSubmit}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Tahmini Gönder</span>
              </button>
            </div>
          )}
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-5">
          {/* Gerçek Değer Kartı */}
          <div className="rounded-2xl border-2 border-[#F5C43D] bg-[#FFFBEB] p-4 text-center dark:bg-[#3B2E09]">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#9A4D00] dark:text-[#FCD34D]">
              Gerçek Değer
            </p>
            <p className="font-scoreboard mt-1 text-3xl font-black text-[#240B18] dark:text-[#FEF3C7]">
              {state.reveal.answer.toLocaleString('tr-TR')} {state.reveal.unit}
            </p>
            <p className="mt-1.5 text-xs font-semibold text-[#5F2F48] dark:text-[#FDE68A]">
              {state.reveal.funFact}
            </p>
          </div>

          {/* Yatay Sayı Doğrusu (Görsel Radar) */}
          <div className="rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422]">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
              Sayı Doğrusu Radarı
            </p>
            <div className="relative h-16 w-full">
              <div className="absolute left-2 right-2 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#E5C6D6] dark:bg-[#4A2038]" />

              {/* Şampanya Altını Gerçek Değer İşaretçisi */}
              <div
                className="absolute top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{
                  left: `${computeRadarPercent(
                    state.reveal.answer,
                    state.reveal.minValue,
                    state.reveal.maxValue
                  )}%`,
                }}
              >
                <span className="h-5 w-5 rounded-full border-2 border-white bg-[#F5C43D] shadow-md" />
                <span className="font-scoreboard mt-1 rounded bg-[#F5C43D] px-1.5 py-0.5 text-[10px] font-black text-[#240B18]">
                  {state.reveal.answer.toLocaleString('tr-TR')}
                </span>
              </div>

              {/* Oyuncu Tahmin İşaretçileri */}
              {state.reveal.entries.map((entry) => {
                const pct = computeRadarPercent(
                  entry.guess,
                  state.reveal!.minValue,
                  state.reveal!.maxValue
                );
                const isMe = entry.playerId === myPlayerId;
                return (
                  <div
                    key={entry.playerId}
                    className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${pct}%` }}
                    title={`${entry.nickname}: ${entry.guess}`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full border border-white shadow ${
                        isMe ? 'bg-[#C91868] ring-2 ring-[#C91868]/40' : 'bg-[#0EA5E9]'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="font-scoreboard flex justify-between text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
              <span>{state.reveal.minValue.toLocaleString('tr-TR')}</span>
              <span>{state.reveal.maxValue.toLocaleString('tr-TR')}</span>
            </div>
          </div>

          {/* Sıralama Listesi */}
          <div className="space-y-2">
            {state.reveal.entries.map((entry) => (
              <div
                key={entry.playerId}
                className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 ${
                  entry.rank === 1
                    ? 'bg-[#EFF7C9] dark:bg-[#2B3709]'
                    : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-scoreboard flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-black text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]">
                    #{entry.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {entry.nickname}
                      {entry.exactBonus && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#F5C43D] px-2 py-0.5 text-[10px] font-black text-[#240B18]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" /> Tam İsabet
                        </span>
                      )}
                    </p>
                    <p className="font-scoreboard text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                      Tahmin: {entry.guess.toLocaleString('tr-TR')} • Fark:{' '}
                      {entry.distance.toLocaleString('tr-TR')}
                    </p>
                  </div>
                </div>
                <span className="font-scoreboard shrink-0 text-sm font-black text-[#0C7A4D] dark:text-[#34D399]">
                  +{entry.points}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
