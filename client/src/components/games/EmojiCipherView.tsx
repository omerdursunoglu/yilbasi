import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Delete, Send, SmilePlus } from 'lucide-react';
import {
  CURATED_EMOJI_KEYBOARD,
  type ActionAck,
  type EmojiCipherPublicState,
  type GameActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';

interface Props {
  state: EmojiCipherPublicState;
  myPlayerId: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function EmojiCipherView({
  state,
  myPlayerId,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const [selectedEmojis, setSelectedEmojis] = useState<string[]>([]);
  const [guess, setGuess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelectedEmojis([]);
    setGuess('');
  }, [state.roundId]);

  const isNarrator = myPlayerId !== null && myPlayerId === state.narratorId;

  const toggleEmoji = (emoji: string) => {
    if (selectedEmojis.length >= 5) return;
    setSelectedEmojis((prev) => [...prev, emoji]);
  };

  const handleSendEmojis = async () => {
    if (selectedEmojis.length === 0) return;
    setSubmitting(true);
    const res = await onAction({
      kind: 'emoji-cipher:set-emojis',
      roundId: state.roundId,
      emojis: selectedEmojis,
    });
    setSubmitting(false);
    if (res.ok) setSelectedEmojis([]);
  };

  const handleSendGuess = async (e: FormEvent) => {
    e.preventDefault();
    if (!guess.trim()) return;
    setSubmitting(true);
    const res = await onAction({
      kind: 'emoji-cipher:guess',
      roundId: state.roundId,
      text: guess.trim(),
    });
    setSubmitting(false);
    if (res.ok) setGuess('');
  };

  return (
    <div className="manifest-card-glow space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06D6A0]/20 px-3 py-1 text-xs font-extrabold text-[#06D6A0]">
          <SmilePlus className="h-3.5 w-3.5" /> Emoji Şifresi • {state.categoryLabel}
        </span>
        <span className="font-display text-xs font-bold text-purple-200/80">
          Tur {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <div className="rounded-2xl border border-white/10 bg-[#120926] px-4 py-3 text-sm">
        Anlatıcı: <strong className="text-[#FFD166]">{state.narratorNickname}</strong>
        {isNarrator && (
          <span className="ml-2 rounded-full bg-[#FFD166]/20 px-2 py-0.5 text-xs font-bold text-[#FFD166]">
            Sıra Sende!
          </span>
        )}
      </div>

      {/* Anlatıcı için gizli hedef */}
      {isNarrator && state.secretTargetForNarrator && (
        <div className="rounded-2xl border border-[#FFD166]/45 bg-[#23143D] p-4 text-center">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FFD166]">
            Sadece Senin Gördüğün Gizli Hedef
          </div>
          <div className="font-display mt-1 text-2xl font-extrabold text-white">
            {state.secretTargetForNarrator.title}
          </div>
          <p className="mt-1 text-xs text-purple-200/75">İpucu: {state.secretTargetForNarrator.hint}</p>
        </div>
      )}

      {/* Faz 1: Anlatıcı Emoji Klavyesi */}
      {state.phase === 'narrator-picking' && (
        isNarrator ? (
          <div className="space-y-4">
            <div className="flex min-h-[64px] items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0D071A] px-4 py-2">
              <div className="flex items-center gap-2 text-3xl">
                {selectedEmojis.length === 0 ? (
                  <span className="text-sm font-semibold text-purple-300/50">
                    En fazla 5 emoji seç...
                  </span>
                ) : (
                  selectedEmojis.map((em, idx) => <span key={idx}>{em}</span>)
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmojis((prev) => prev.slice(0, -1))}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/10 text-purple-100"
                aria-label="Son emojiyi sil"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-56 space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-[#100822] p-3">
              {CURATED_EMOJI_KEYBOARD.map((cat) => (
                <div key={cat.id}>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-200/65">
                    {cat.label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.emojis.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => toggleEmoji(em)}
                        disabled={selectedEmojis.length >= 5}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-[#1B1033] text-2xl transition hover:border-[#FFD166] active:scale-95 disabled:opacity-40"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={selectedEmojis.length === 0 || submitting}
              onClick={() => void handleSendEmojis()}
              className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#06D6A0] to-[#9D4EDD] px-5 text-sm font-extrabold text-[#081A14] disabled:opacity-50"
            >
              Emojileri Yayınla ({selectedEmojis.length}/5) 🚀
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#120926] p-6 text-center text-sm font-semibold text-purple-200/80">
            🎭 {state.narratorNickname} şu an gizli cevabı anlatacak emojileri seçiyor...
          </div>
        )
      )}

      {/* Seçilen Emojiler Ekranı */}
      {state.emojis.length > 0 && (
        <div className="rounded-2xl border border-[#06D6A0]/35 bg-[#120926] py-5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3 text-4xl sm:text-5xl">
            {state.emojis.map((em, idx) => (
              <span key={idx}>{em}</span>
            ))}
          </div>
        </div>
      )}

      {/* Faz 2: Tahmin Kutusu */}
      {state.phase === 'guessing' && !isNarrator && (
        state.mySolved ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#06D6A0]/40 bg-[#06D6A0]/15 p-4 text-sm font-extrabold text-[#06D6A0]">
            <CheckCircle2 className="h-5 w-5" /> Tebrikler, doğru tahmin ettin! 🎉
          </div>
        ) : (
          <form onSubmit={handleSendGuess} className="flex gap-2">
            <input
              type="text"
              maxLength={80}
              disabled={isAfk || isPaused}
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Tahminini yaz (örn: Evde Tek Başına)..."
              className="min-h-[48px] flex-1 rounded-2xl border border-white/15 bg-[#0D071A] px-4 text-base text-white placeholder:text-purple-300/40 focus:border-[#06D6A0] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !guess.trim() || isAfk || isPaused}
              aria-label="Tahmin Gönder"
              className="flex min-h-[48px] min-w-[54px] items-center justify-center rounded-2xl bg-[#06D6A0] px-4 font-extrabold text-[#081A14] disabled:opacity-50"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
        )
      )}

      {state.recentGuesses.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-white/10 bg-[#100822] p-3">
          {state.recentGuesses.slice(0, 5).map((g) => (
            <div key={g.id} className="flex items-center justify-between text-xs">
              <span>
                <strong className={g.isCorrect ? 'text-[#06D6A0]' : 'text-[#FF70A6]'}>
                  {g.nickname}:
                </strong>{' '}
                <span className={g.isCorrect ? 'font-bold text-[#06D6A0]' : 'text-purple-100/80'}>
                  {g.text}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {(state.phase === 'reveal' || state.phase === 'finished') && state.reveal && (
        <div className="space-y-2 rounded-2xl border border-[#FFD166]/40 bg-[#1B1033] p-4 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-200/70">
            Doğru Cevap ({state.reveal.categoryLabel})
          </div>
          <div className="font-display text-2xl font-extrabold text-[#FFD166]">
            {state.reveal.title}
          </div>
          <p className="text-xs text-purple-100/80">
            Bilenler: {state.reveal.solvedBy.length} kişi • Anlatıcı bonusu: +{state.reveal.narratorPoints}p
          </p>
        </div>
      )}
    </div>
  );
}
