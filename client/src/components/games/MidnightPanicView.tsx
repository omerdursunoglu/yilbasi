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
      void confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#FF4D6D', '#FFD166', '#FF2E93'],
      });
    }
  }, [state.lastEvent]);

  const handleSubmitWord = async (e: FormEvent) => {
    e.preventDefault();
    if (!word.trim()) return;
    setSubmitting(true);
    const res = await onAction({
      kind: 'midnight-panic:word',
      roundId: state.roundId,
      word: word.trim(),
    });
    setSubmitting(false);
    if (res.ok) setWord('');
  };

  return (
    <div className="manifest-card-glow space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-extrabold text-rose-300">
          <Flame className="h-3.5 w-3.5" /> Gece Yarısı Paniği
        </span>
        <span className="font-display text-xs font-bold text-purple-200/80">
          Tur {state.roundNumber} / {state.totalRounds} • Kalan: {state.alivePlayerIds.length} kişi
        </span>
      </div>

      {/* Kategori + Baş Harf */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 bg-[#120926] p-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-purple-200/65">
            Kategori
          </div>
          <div className="font-display text-xl font-extrabold text-white sm:text-2xl">
            {state.category}
          </div>
        </div>
        <div className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-[#FFD166]/50 bg-[#FFD166]/15">
          <span className="text-[10px] font-bold uppercase text-[#FFD166]">Harf</span>
          <span className="font-display text-3xl font-extrabold text-white">{state.letter}</span>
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

          <div
            className={`rounded-2xl border p-4 text-center ${
              isMyTurn
                ? 'border-rose-500 bg-rose-500/20 animate-pulse'
                : 'border-white/15 bg-[#1B1033]'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-purple-200/75">
              Bomba Şu An Kimde?
            </div>
            <div className="font-display mt-1 text-2xl font-extrabold text-white">
              {isMyTurn ? '💣 SENDE! HEMEN YAZ!' : `💣 ${state.currentHolderNickname ?? '...'}`}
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
                className="min-h-[48px] flex-1 rounded-2xl border border-rose-400 bg-[#0D071A] px-4 text-base font-bold text-white placeholder:text-purple-300/40 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !word.trim() || isPaused}
                className="flex min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl bg-rose-500 px-4 font-extrabold text-white disabled:opacity-50"
              >
                <Send className="h-5 w-5" />
              </button>
            </form>
          ) : amEliminated ? (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-center text-xs font-bold text-rose-200">
              💥 Bu turda elendin! Son kalanları izleyebilirsin.
            </div>
          ) : null}
        </>
      )}

      {state.lastEvent && (
        <div className="rounded-xl border border-white/10 bg-[#100822] px-3.5 py-2.5 text-center text-xs font-bold text-[#FFD166]">
          {state.lastEvent.message}
        </div>
      )}

      {/* Kullanılan kelimeler + Moderatör İtiraz Butonu */}
      {state.usedWords.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-200/65">
            Son Kullanılan Kelimeler
          </div>
          <div className="flex flex-wrap gap-2">
            {state.usedWords.map((uw) => (
              <div
                key={uw.id}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                  uw.approved
                    ? 'border-white/15 bg-[#120926] text-white'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-300 line-through'
                }`}
              >
                <span className="font-bold">{uw.word}</span>
                <span className="text-purple-300/65">({uw.nickname})</span>
                {isMod && uw.approved && state.phase === 'playing' && (
                  <button
                    type="button"
                    onClick={() =>
                      void onModAction({
                        kind: 'midnight-panic:reject-word',
                        roundId: state.roundId,
                        wordId: uw.id,
                      })
                    }
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-rose-600 px-2 text-[11px] font-extrabold text-white hover:bg-rose-500"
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
          <div className="rounded-2xl border border-[#06D6A0]/40 bg-[#06D6A0]/10 p-4">
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#06D6A0]">
              🏆 Turun Hayatta Kalan Şampiyonları
            </div>
            <div className="flex flex-wrap gap-2">
              {state.survivorWinners.map((w, idx) => (
                <span
                  key={w.playerId}
                  className="rounded-xl border border-white/15 bg-[#120926] px-3 py-1.5 text-xs font-bold text-white"
                >
                  {idx + 1}. {w.nickname} <strong className="text-[#FFD166]">+{w.points}p</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
