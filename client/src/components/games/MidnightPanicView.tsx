import { useEffect, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import { Flame, Send, ShieldAlert } from 'lucide-react';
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
  isMod: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
  onModAction: (action: ModActionInput) => Promise<ActionAck>;
}

export function MidnightPanicView({
  state,
  myPlayerId,
  serverNow,
  isPaused,
  isMod,
  onAction,
  onModAction,
}: Props) {
  const [word, setWord] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lastExplodedAtRef = useRef<number>(0);

  useEffect(() => {
    setWord('');
  }, [state.roundId]);

  const isMyTurn =
    state.phase === 'playing' &&
    myPlayerId !== null &&
    state.currentHolderId === myPlayerId;
  const amEliminated =
    myPlayerId !== null && state.eliminatedPlayerIds.includes(myPlayerId);

  useEffect(() => {
    if (
      state.lastEvent?.type === 'exploded' &&
      state.lastEvent.at !== lastExplodedAtRef.current
    ) {
      lastExplodedAtRef.current = state.lastEvent.at;
      soundEngine.playPanic();
      void confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#FF2E54', '#F4C95D', '#C8FF00'],
      });
    }
  }, [state.lastEvent]);

  const handleSubmitWord = async (e: FormEvent) => {
    e.preventDefault();
    if (!word.trim()) return;
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'midnight-panic:word',
      roundId: state.roundId,
      word: word.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setWord('');
    }
  };

  // Dinamik Sıcak Patates / Geri Sayım Halkası hesaplaması
  const totalMs = Math.max(1000, state.turnDurationMs || 10000);
  const remainingMs =
    state.phase === 'playing' ? Math.max(0, state.turnEndsAt - serverNow) : 0;
  const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const isCritical = state.phase === 'playing' && secondsLeft <= 3;

  return (
    <div className="vip-stage-card space-y-6 rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#FF2E54]">
          <Flame className="h-4 w-4" />
          <span>Gece Yarısı Paniği</span>
        </div>
        <span className="font-scoreboard rounded-lg border border-[#F8F5EE]/10 bg-[#111115] px-2.5 py-1 text-xs font-bold text-[#B8B4AC]">
          Tur {state.roundNumber} / {state.totalRounds} • Kalan: {state.alivePlayerIds.length} kişi
        </span>
      </div>

      {/* Kategori + Baş Harf Stadyum Göstergesi */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#F8F5EE]/12 bg-[#111115] p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#B8B4AC]">
            Kategori
          </div>
          <div className="font-display mt-1 text-2xl font-extrabold text-[#F8F5EE] sm:text-3xl">
            {state.category}
          </div>
        </div>
        <div className="flex h-18 w-18 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#F4C95D]/55 bg-[#F4C95D]/12">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F4C95D]">
            Harf
          </span>
          <span className="font-display text-3xl font-extrabold text-[#F8F5EE]">
            {state.letter}
          </span>
        </div>
      </div>

      {state.phase === 'playing' && (
        <>
          <RoundTimerBar
            startedAt={state.turnStartedAt}
            endsAt={state.turnEndsAt}
            serverNow={serverNow}
            isPaused={isPaused}
          />

          {/* Nabız Gibi Atan Dinamik "Sıcak Patates / Geri Sayım" Halkası */}
          <div
            className={`relative flex flex-col items-center justify-center rounded-2xl border p-6 text-center transition ${
              isMyTurn
                ? 'border-[#FF2E54] bg-[#FF2E54]/12'
                : 'border-[#F8F5EE]/12 bg-[#111115]'
            }`}
          >
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg
                className={`h-full w-full -rotate-90 ${isCritical || isMyTurn ? 'animate-pulse' : ''}`}
                viewBox="0 0 140 140"
                aria-hidden="true"
              >
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="rgba(248, 245, 238, 0.1)"
                  strokeWidth="8"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={isCritical || isMyTurn ? '#FF2E54' : '#F4C95D'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 180ms linear, stroke 200ms ease' }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#B8B4AC]">
                  {isMyTurn ? 'ACİL' : 'SÜRE'}
                </span>
                <span
                  className={`font-scoreboard text-3xl font-extrabold ${
                    isCritical || isMyTurn ? 'text-[#FF2E54]' : 'text-[#F4C95D]'
                  }`}
                >
                  {secondsLeft}
                </span>
                <span className="text-[10px] font-bold text-[#9A958E]">saniye</span>
              </div>
            </div>

            <div className="mt-3 text-xs font-extrabold uppercase tracking-[0.14em] text-[#B8B4AC]">
              Bomba Şu An Kimde?
            </div>
            <div
              className={`font-display mt-1 text-2xl font-extrabold sm:text-3xl ${
                isMyTurn ? 'text-[#FF2E54]' : 'text-[#F8F5EE]'
              }`}
            >
              {isMyTurn ? 'SENDE! HEMEN YAZ!' : (state.currentHolderNickname ?? '...')}
            </div>
          </div>

          {isMyTurn ? (
            <form onSubmit={handleSubmitWord} className="flex gap-2">
              <input
                type="text"
                autoFocus
                maxLength={40}
                disabled={isPaused}
                value={word}
                onChange={(e) => setWord(e.target.value)}
                placeholder={`"${state.letter}" ile başlayan kelime yaz...`}
                className="min-h-[54px] flex-1 rounded-xl border border-[#FF2E54] bg-[#08080A] px-4 text-base font-bold text-[#F8F5EE] placeholder:text-[#9A958E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !word.trim() || isPaused}
                aria-label="Kelime Gönder"
                className="flex min-h-[54px] min-w-[58px] items-center justify-center rounded-xl bg-[#FF2E54] px-4 font-extrabold text-[#F8F5EE] transition active:scale-95 disabled:opacity-45"
              >
                <Send className="h-5 w-5" />
              </button>
            </form>
          ) : amEliminated ? (
            <div className="rounded-xl border border-[#FF2E54]/40 bg-[#FF2E54]/10 p-3.5 text-center text-xs font-bold text-[#FF9CAE]">
              Bu turda elendin! Son kalanları izleyebilirsin.
            </div>
          ) : null}
        </>
      )}

      {state.lastEvent && (
        <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#111115] px-4 py-3 text-center text-xs font-bold text-[#F4C95D] sm:text-sm">
          {state.lastEvent.message}
        </div>
      )}

      {/* Kullanılan kelimeler + Moderatör İtiraz Butonu */}
      {state.usedWords.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#B8B4AC]">
            Son Kullanılan Kelimeler
          </div>
          <div className="flex flex-wrap gap-2">
            {state.usedWords.map((uw) => (
              <div
                key={uw.id}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                  uw.approved
                    ? 'border-[#F8F5EE]/12 bg-[#111115] text-[#F8F5EE]'
                    : 'border-[#FF2E54]/40 bg-[#FF2E54]/12 text-[#FF9CAE] line-through'
                }`}
              >
                <span className="font-bold">{uw.word}</span>
                <span className="text-[#9A958E]">({uw.nickname})</span>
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
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#FF2E54] px-2 text-[11px] font-extrabold text-[#F8F5EE] hover:brightness-110"
                  >
                    <ShieldAlert className="h-3 w-3" /> Reddet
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
              startedAt={serverNow}
              endsAt={state.roundOverEndsAt}
              serverNow={serverNow}
              isPaused={isPaused}
              manualLabel="Tur Sonu Sohbeti • Moderatör sonraki turu başlatınca devam edecek"
            />
          )}
          <div className="rounded-xl border border-[#22E58B]/40 bg-[#22E58B]/10 p-4">
            <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#22E58B]">
              Turun Hayatta Kalan Şampiyonları
            </div>
            <div className="flex flex-wrap gap-2">
              {state.survivorWinners.map((w, idx) => (
                <span
                  key={w.playerId}
                  className="rounded-xl border border-[#F8F5EE]/12 bg-[#111115] px-3 py-1.5 text-xs font-bold text-[#F8F5EE]"
                >
                  {idx + 1}. {w.nickname}{' '}
                  <strong className="font-scoreboard text-[#F4C95D]">+{w.points}p</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
