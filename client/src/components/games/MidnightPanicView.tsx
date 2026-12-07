import { useEffect, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import { AlertCircle, Flame, Send, ShieldAlert } from 'lucide-react';
import type {
  ActionAck,
  GameActionInput,
  MidnightPanicPublicState,
  ModActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: MidnightPanicPublicState;
  myPlayerId: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk?: boolean;
  isMod: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
  onModAction: (action: ModActionInput) => Promise<ActionAck>;
}

export function MidnightPanicView({
  state,
  myPlayerId,
  serverNow,
  isPaused,
  isAfk,
  isMod,
  onAction,
  onModAction,
}: Props) {
  const [word, setWord] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastEventAtRef = useRef<number>(0);
  const wasMyTurnRef = useRef<boolean>(false);
  const lastUrgentTickKeyRef = useRef<string | null>(null);
  const roundOverPlayedRef = useRef<string | null>(null);
  const roundOverStartRef = useRef<{ roundId: string; startedAt: number } | null>(null);

  useEffect(() => {
    setWord('');
    setError(null);
  }, [state.roundId]);

  if (state.phase === 'round-over') {
    if (roundOverStartRef.current?.roundId !== state.roundId) {
      roundOverStartRef.current = { roundId: state.roundId, startedAt: serverNow };
    }
  } else {
    roundOverStartRef.current = null;
  }

  const isMyTurn =
    state.phase === 'playing' &&
    myPlayerId !== null &&
    state.currentHolderId === myPlayerId;
  const amEliminated =
    myPlayerId !== null && state.eliminatedPlayerIds.includes(myPlayerId);

  useEffect(() => {
    if (isMyTurn && !wasMyTurnRef.current) {
      soundEngine.playMyTurn();
      setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
    }
    wasMyTurnRef.current = isMyTurn;
  }, [isMyTurn]);

  useEffect(() => {
    const ev = state.lastEvent;
    if (!ev || ev.at === lastEventAtRef.current) return;
    lastEventAtRef.current = ev.at;

    if (ev.type === 'exploded') {
      soundEngine.playPanic();
      void confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#C81E3D', '#EC5298', '#C5DF3A'],
        disableForReducedMotion: true,
      });
    } else if (ev.type === 'passed') {
      soundEngine.playBombPass();
    } else if (ev.type === 'rejected') {
      soundEngine.playWrong();
    }
  }, [state.lastEvent]);

  useEffect(() => {
    if (
      (state.phase === 'round-over' || state.phase === 'finished') &&
      roundOverPlayedRef.current !== state.roundId
    ) {
      roundOverPlayedRef.current = state.roundId;
      const survived =
        myPlayerId !== null &&
        Boolean(state.survivorWinners?.some((w) => w.playerId === myPlayerId));
      if (survived) {
        soundEngine.playSuccess();
      } else {
        soundEngine.playChime();
      }
    }
  }, [state.phase, state.roundId, state.survivorWinners, myPlayerId]);

  const handleSubmitWord = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = word.trim();
    if (trimmed.length < 2) {
      soundEngine.playWrong();
      setError('Kelime en az 2 harf olmalıdır.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'midnight-panic:word',
      roundId: state.roundId,
      word: trimmed,
    });
    setSubmitting(false);
    if (res.ok) {
      setWord('');
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  const totalMs = Math.max(1000, state.turnDurationMs || 10000);
  const remainingMs =
    state.phase === 'playing'
      ? Math.max(0, state.turnEndsAt - (isPaused ? state.turnStartedAt : serverNow))
      : 0;
  const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const isCritical = state.phase === 'playing' && !isPaused && secondsLeft <= 3;

  useEffect(() => {
    if (!isCritical || secondsLeft < 1) {
      lastUrgentTickKeyRef.current = null;
      return;
    }
    const key = `${state.roundId}:${state.turnStartedAt}:${secondsLeft}`;
    if (lastUrgentTickKeyRef.current !== key) {
      lastUrgentTickKeyRef.current = key;
      soundEngine.playTick(true);
    }
  }, [isCritical, secondsLeft, state.roundId, state.turnStartedAt]);

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE6EA] px-3 py-1 text-xs font-extrabold text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF]">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Gece Yarısı Paniği</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          Tur {state.roundNumber}/{state.totalRounds} • {state.alivePlayerIds.length} kişi kaldı
        </span>
      </div>

      {/* Kategori + Baş Harf */}
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422] sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
            Kategori
          </div>
          <div className="font-display mt-0.5 break-words text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl md:text-3xl">
            {state.category}
          </div>
        </div>
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white shadow-xs dark:bg-[#200E19]">
          <span className="text-[10px] font-extrabold uppercase text-[#C91868] dark:text-[#FF6BB0]">
            Harf
          </span>
          <span className="font-display text-3xl font-extrabold leading-none text-[#240B18] dark:text-[#FCEEF5]">
            {state.letter}
          </span>
        </div>
      </div>

      {state.phase === 'playing' && (
        <>
          <div
            className={`relative flex flex-col items-center justify-center rounded-2xl p-6 text-center transition ${
              isMyTurn
                ? 'bg-[#FFF0F3] ring-2 ring-[#C81E3D] dark:bg-[#43121E] dark:ring-[#FB7185]'
                : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
            }`}
          >
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg
                className={`h-full w-full -rotate-90 ${isCritical || (isMyTurn && !isPaused) ? 'animate-pulse' : ''}`}
                viewBox="0 0 140 140"
                aria-hidden="true"
              >
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="rgba(201, 24, 104, 0.14)"
                  strokeWidth="9"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={isCritical || isMyTurn ? '#C81E3D' : '#EC5298'}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 180ms linear, stroke 200ms ease' }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
                  {isPaused ? 'Durdu' : isMyTurn ? 'Acil' : 'Süre'}
                </span>
                <span
                  className={`font-scoreboard text-3xl font-extrabold ${
                    isCritical || isMyTurn
                      ? 'text-[#C81E3D] dark:text-[#FB7185]'
                      : 'text-[#C91868] dark:text-[#FF6BB0]'
                  }`}
                >
                  {secondsLeft}
                </span>
                <span className="text-[10px] font-bold text-[#7D4B65] dark:text-[#B488A0]">sn</span>
              </div>
            </div>

            <div className="mt-3 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
              Bomba kimde?
            </div>
            <div
              className={`font-display mt-0.5 text-2xl font-extrabold sm:text-3xl ${
                isMyTurn ? 'text-[#C81E3D] dark:text-[#FDA4AF]' : 'text-[#240B18] dark:text-[#FCEEF5]'
              }`}
            >
              {isMyTurn ? 'SENDE! HEMEN YAZ!' : (state.currentHolderNickname ?? '...')}
            </div>
          </div>

          {amEliminated ? (
            <div className="rounded-2xl bg-[#FFF0F3] p-3.5 text-center text-xs font-extrabold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]">
              Bu turda elendin! Son kalanları izleyebilirsin.
            </div>
          ) : (
            <form onSubmit={handleSubmitWord} noValidate className="space-y-2">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  aria-label="Kelime girişi"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'panic-word-error' : undefined}
                  maxLength={40}
                  disabled={!isMyTurn || isPaused || isAfk}
                  value={word}
                  onChange={(e) => {
                    setWord(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={
                    isMyTurn
                      ? `"${state.letter}" ile başlayan kelime yaz...`
                      : 'Sıra sana gelince aktif olacak...'
                  }
                  className={`candy-input min-h-[54px] flex-1 rounded-2xl px-4 text-base font-extrabold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70 ${
                    isMyTurn ? 'bg-white ring-2 ring-[#C81E3D] dark:bg-[#1A0A14] dark:ring-[#FB7185]' : 'opacity-65'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!isMyTurn || submitting || isPaused || isAfk}
                  aria-label="Kelime Gönder"
                  className="flex min-h-[54px] min-w-[58px] items-center justify-center rounded-2xl bg-[#C81E3D] px-4 font-extrabold text-white transition hover:bg-[#A81631] active:scale-95 disabled:opacity-45"
                >
                  <Send className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {error && (
                <div
                  id="panic-word-error"
                  role="alert"
                  className="flex items-center gap-2 rounded-2xl bg-[#FFF0F3] px-3.5 py-2.5 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </form>
          )}
        </>
      )}

      {state.lastEvent && (
        <div className="rounded-2xl bg-[#FDF2F7] px-4 py-3 text-center text-xs font-extrabold text-[#C91868] dark:bg-[#2B1422] dark:text-[#FF6BB0] sm:text-sm">
          {state.lastEvent.message}
        </div>
      )}

      {state.usedWords.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
            Kullanılan Kelimeler
          </div>
          <div className="flex flex-wrap gap-2">
            {state.usedWords.map((uw) => (
              <div
                key={uw.id}
                className={`inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs ${
                  uw.approved
                    ? 'bg-[#FDF2F7] text-[#240B18] dark:bg-[#2B1422] dark:text-[#FCEEF5]'
                    : 'bg-[#FFF0F3] text-[#9F1239] line-through dark:bg-[#43121E] dark:text-[#FDA4AF]'
                }`}
              >
                <span className="break-words font-extrabold">{uw.word}</span>
                <span className="font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                  ({uw.nickname})
                </span>
                {isMod && uw.approved && state.phase === 'playing' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPanic();
                      void onModAction({
                        kind: 'midnight-panic:reject-word',
                        roundId: state.roundId,
                        wordId: uw.id,
                      });
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#C81E3D] px-2.5 text-[11px] font-extrabold text-white hover:bg-[#A81631]"
                  >
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" /> Reddet
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {(state.phase === 'round-over' || state.phase === 'finished') && state.survivorWinners && (
        <div className="space-y-3">
          {state.phase === 'round-over' && (
            <RoundTimerBar
              startedAt={roundOverStartRef.current?.startedAt ?? serverNow - 1000}
              endsAt={state.roundOverEndsAt}
              serverNow={serverNow}
              isPaused={isPaused}
              manualLabel="Tur Sonu Sohbeti"
            />
          )}
          <div className="rounded-2xl bg-[#DDF6EB] p-4 dark:bg-[#0D3826]">
            <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#06472C] dark:text-[#6EE7B7]">
              Hayatta Kalan Şampiyonlar
            </div>
            <div className="flex flex-wrap gap-2">
              {state.survivorWinners.map((w, idx) => (
                <span
                  key={w.playerId}
                  className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                >
                  {idx + 1}. {w.nickname}{' '}
                  <strong className="font-scoreboard text-[#C91868] dark:text-[#FF6BB0]">
                    +{w.points}p
                  </strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
