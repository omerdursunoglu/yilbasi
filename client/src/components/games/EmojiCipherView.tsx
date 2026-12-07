import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Delete, Send, SmilePlus } from 'lucide-react';
import {
  CURATED_EMOJI_KEYBOARD,
  type ActionAck,
  type EmojiCipherPublicState,
  type GameActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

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
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    CURATED_EMOJI_KEYBOARD[0]?.id ?? 'party'
  );
  const [guess, setGuess] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const solvedRoundRef = useRef<string | null>(null);
  const emojisPublishedRoundRef = useRef<string | null>(null);
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setSelectedEmojis([]);
    setGuess('');
    setError(null);
  }, [state.roundId]);

  const isNarrator = myPlayerId !== null && myPlayerId === state.narratorId;
  const currentCat =
    CURATED_EMOJI_KEYBOARD.find((c) => c.id === activeCategoryId) ?? CURATED_EMOJI_KEYBOARD[0];

  useEffect(() => {
    if (
      state.emojis.length > 0 &&
      !isNarrator &&
      emojisPublishedRoundRef.current !== state.roundId
    ) {
      emojisPublishedRoundRef.current = state.roundId;
      soundEngine.playNotification();
    }
  }, [state.emojis.length, state.roundId, isNarrator]);

  useEffect(() => {
    if (state.mySolved && solvedRoundRef.current !== state.roundId) {
      solvedRoundRef.current = state.roundId;
      soundEngine.playSuccess();
    }
  }, [state.mySolved, state.roundId]);

  useEffect(() => {
    if (
      (state.phase === 'reveal' || state.phase === 'finished') &&
      revealedRoundRef.current !== state.roundId
    ) {
      revealedRoundRef.current = state.roundId;
      if (!state.mySolved) {
        soundEngine.playChime();
      }
    }
  }, [state.phase, state.roundId, state.mySolved]);

  const toggleEmoji = (emoji: string) => {
    if (selectedEmojis.length >= 5) return;
    soundEngine.playEmojiPick(selectedEmojis.length);
    setSelectedEmojis((prev) => [...prev, emoji]);
  };

  const removeSlotAt = (idx: number) => {
    soundEngine.playRemove();
    setSelectedEmojis((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSendEmojis = async () => {
    if (selectedEmojis.length === 0) return;
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'emoji-cipher:set-emojis',
      roundId: state.roundId,
      emojis: selectedEmojis,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playSuccess();
      setSelectedEmojis([]);
    }
  };

  const handleSendGuess = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = guess.trim();
    if (!trimmed) {
      soundEngine.playWrong();
      setError('Lütfen bir tahmin yaz.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'emoji-cipher:guess',
      roundId: state.roundId,
      text: trimmed,
    });
    setSubmitting(false);
    if (res.ok) {
      setGuess('');
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  return (
    <div className="pink-stage-card space-y-6 rounded-3xl p-5 sm:p-8">
      <div className="space-y-1.5 border-b border-[#C91868]/12 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0C7A4D]">
            <SmilePlus className="h-4 w-4" aria-hidden="true" />
            <span>Emoji Şifresi • {state.categoryLabel}</span>
          </div>
          <span className="font-scoreboard rounded-xl bg-[#FDF0F6] px-2.5 py-1 text-xs font-extrabold text-[#5F2F48]">
            Tur {state.roundNumber} / {state.totalRounds}
          </span>
        </div>
        <p className="text-xs font-semibold text-[#7D4B65]">
          Anlatıcı en fazla 5 emoji seçer; ilk doğru bilen en yüksek puanı alır.
        </p>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] px-4 py-3 text-sm">
        <span className="font-semibold text-[#5F2F48]">
          Sahne Anlatıcısı:{' '}
          <strong className="text-[#C91868]">{state.narratorNickname}</strong>
        </span>
        {isNarrator && (
          <span className="rounded-xl bg-[#C5DF3A] px-3 py-0.5 text-xs font-extrabold uppercase text-[#1A2603]">
            Sıra Sende
          </span>
        )}
      </div>

      {isNarrator && state.secretTargetForNarrator && (
        <div className="rounded-2xl border-2 border-[#C91868]/25 bg-[#FCE9F2] p-5 text-center">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#C91868]">
            Sadece Senin Gördüğün Gizli Hedef
          </div>
          <div className="font-display mt-1.5 text-2xl font-extrabold text-[#240B18] sm:text-3xl">
            {state.secretTargetForNarrator.title}
          </div>
          <p className="mt-1.5 text-xs font-bold text-[#5F2F48]">
            İpucu: {state.secretTargetForNarrator.hint}
          </p>
        </div>
      )}

      {state.phase === 'narrator-picking' &&
        (isNarrator ? (
          <div className="space-y-4">
            <div className="flex min-h-[76px] items-center justify-between gap-2 rounded-2xl border-2 border-[#C91868]/25 bg-white px-3 py-2.5">
              <div className="grid flex-1 grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((slotIdx) => {
                  const emoji = selectedEmojis[slotIdx];
                  return emoji ? (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => removeSlotAt(slotIdx)}
                      aria-label={`${emoji} emojisini çıkar`}
                      title="Çıkarmak için dokun"
                      className="flex h-13 items-center justify-center rounded-xl border-2 border-[#C91868]/45 bg-[#FCE9F2] text-3xl transition hover:border-[#C81E3D] active:scale-95"
                    >
                      {emoji}
                    </button>
                  ) : (
                    <div
                      key={slotIdx}
                      className="flex h-13 items-center justify-center rounded-xl border-2 border-dashed border-[#C91868]/20 bg-[#FFF9FC]"
                    >
                      <span className="font-scoreboard text-xs font-extrabold text-[#7D4B65]">
                        {slotIdx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playRemove();
                  setSelectedEmojis((prev) => prev.slice(0, -1));
                }}
                disabled={selectedEmojis.length === 0}
                className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] text-[#240B18] transition hover:border-[#C81E3D] hover:text-[#C81E3D] active:scale-95 disabled:opacity-35"
                aria-label="Son emojiyi sil"
              >
                <Delete className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {selectedEmojis.length >= 5 && (
              <p className="text-center text-xs font-extrabold text-[#C91868]">
                5/5 emoji seçildi — değiştirmek için yukarıdaki emojiye dokunabilirsin.
              </p>
            )}

            <div role="tablist" aria-label="Emoji kategorileri" className="flex gap-2 overflow-x-auto pb-1">
              {CURATED_EMOJI_KEYBOARD.map((cat) => {
                const active = cat.id === currentCat?.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      soundEngine.playTap();
                      setActiveCategoryId(cat.id);
                    }}
                    className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                      active
                        ? 'border-[#C91868] bg-[#C91868] text-white'
                        : 'border-[#C91868]/15 bg-[#FDF0F6] text-[#5F2F48] hover:text-[#240B18]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {currentCat && (
              <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-3 sm:grid-cols-8">
                {currentCat.emojis.map((em) => (
                  <button
                    key={em}
                    type="button"
                    aria-label={`Emoji ekle ${em}`}
                    onClick={() => toggleEmoji(em)}
                    disabled={selectedEmojis.length >= 5}
                    className="flex h-13 w-full items-center justify-center rounded-xl border border-[#C91868]/15 bg-white text-3xl transition hover:border-[#C91868] hover:bg-[#FCE9F2] active:scale-90 disabled:opacity-35"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={selectedEmojis.length === 0 || submitting}
              onClick={() => void handleSendEmojis()}
              className="min-h-[52px] w-full rounded-2xl bg-[#0C7A4D] px-5 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-45"
            >
              Emojileri Yayınla ({selectedEmojis.length}/5)
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-7 text-center text-base font-bold text-[#5F2F48]">
            <strong className="text-[#C91868]">{state.narratorNickname}</strong> şu an gizli cevabı
            anlatacak emojileri seçiyor...
          </div>
        ))}

      {state.emojis.length > 0 && (
        <div className="rounded-2xl border-2 border-[#0C7A4D]/35 bg-[#E6FAF1] py-7 text-center">
          <div className="flex flex-wrap items-center justify-center gap-4 text-5xl sm:gap-5 sm:text-6xl">
            {state.emojis.map((em, idx) => (
              <span key={idx} className="drop-shadow-sm">
                {em}
              </span>
            ))}
          </div>
        </div>
      )}

      {state.phase === 'guessing' &&
        !isNarrator &&
        (state.mySolved ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#0C7A4D]/35 bg-[#D8F8EA] p-4 text-sm font-extrabold text-[#06472C]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> Tebrikler, doğru tahmin ettin!
          </div>
        ) : (
          <form onSubmit={handleSendGuess} noValidate className="space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#5F2F48]">
              <label htmlFor="emoji-guess-input">Tahminin</label>
              <span className="font-scoreboard text-[11px] text-[#7D4B65]">
                {guess.length}/80
              </span>
            </div>
            <div className="flex gap-2">
              <input
                id="emoji-guess-input"
                type="text"
                maxLength={80}
                disabled={isAfk || isPaused}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'emoji-guess-error' : undefined}
                value={guess}
                onChange={(e) => {
                  setGuess(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Tahminini yaz (örn: Evde Tek Başına)..."
                className="min-h-[52px] flex-1 rounded-2xl border-2 border-[#C91868]/20 bg-white px-4 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/75 focus:border-[#0C7A4D]"
              />
              <button
                type="submit"
                disabled={submitting || isAfk || isPaused}
                aria-label="Tahmin Gönder"
                className="flex min-h-[52px] min-w-[56px] items-center justify-center rounded-2xl bg-[#0C7A4D] px-4 font-extrabold text-white transition active:scale-95 disabled:opacity-45"
              >
                <Send className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {error && (
              <div
                id="emoji-guess-error"
                role="alert"
                className="flex items-center gap-2 rounded-2xl border border-[#C81E3D]/35 bg-[#FFF0F3] px-3 py-2 text-xs font-bold text-[#9F1239]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </form>
        ))}

      {state.recentGuesses.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-3.5">
          {state.recentGuesses.slice(0, 5).map((g) => (
            <div key={g.id} className="flex items-center justify-between text-xs sm:text-sm">
              <span>
                <strong className={g.isCorrect ? 'text-[#0C7A4D]' : 'text-[#C91868]'}>
                  {g.nickname}:
                </strong>{' '}
                <span className={g.isCorrect ? 'font-extrabold text-[#06472C]' : 'font-semibold text-[#240B18]'}>
                  {g.text}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {(state.phase === 'reveal' || state.phase === 'finished') && state.reveal && (
        <div className="space-y-2 rounded-2xl border-2 border-[#C91868]/25 bg-[#FCE9F2] p-5 text-center">
          <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#5F2F48]">
            Doğru Cevap ({state.reveal.categoryLabel})
          </div>
          <div className="font-display text-3xl font-extrabold text-[#C91868]">
            {state.reveal.title}
          </div>
          <p className="font-scoreboard text-xs font-bold text-[#5F2F48]">
            Bilenler: {state.reveal.solvedBy.length} kişi • Anlatıcı bonusu: +{state.reveal.narratorPoints}p
          </p>
        </div>
      )}
    </div>
  );
}
