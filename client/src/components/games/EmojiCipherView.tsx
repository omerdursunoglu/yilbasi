import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Delete, Send, SmilePlus } from 'lucide-react';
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
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelectedEmojis([]);
    setGuess('');
  }, [state.roundId]);

  const isNarrator = myPlayerId !== null && myPlayerId === state.narratorId;
  const currentCat =
    CURATED_EMOJI_KEYBOARD.find((c) => c.id === activeCategoryId) ?? CURATED_EMOJI_KEYBOARD[0];

  const toggleEmoji = (emoji: string) => {
    if (selectedEmojis.length >= 5) return;
    soundEngine.playPop();
    setSelectedEmojis((prev) => [...prev, emoji]);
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
      soundEngine.playChime();
      setSelectedEmojis([]);
    }
  };

  const handleSendGuess = async (e: FormEvent) => {
    e.preventDefault();
    if (!guess.trim()) return;
    soundEngine.playPop();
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
    <div className="vip-stage-card space-y-6 rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#22E58B]">
          <SmilePlus className="h-4 w-4" />
          <span>Emoji Şifresi • {state.categoryLabel}</span>
        </div>
        <span className="font-scoreboard rounded-lg border border-[#F8F5EE]/10 bg-[#111115] px-2.5 py-1 text-xs font-bold text-[#B8B4AC]">
          Tur {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] px-4 py-3 text-sm">
        <span className="text-[#B8B4AC]">
          Sahne Anlatıcısı:{' '}
          <strong className="text-[#F4C95D]">{state.narratorNickname}</strong>
        </span>
        {isNarrator && (
          <span className="rounded-lg bg-[#C8FF00] px-2.5 py-0.5 text-xs font-extrabold uppercase text-[#08080A]">
            Sıra Sende
          </span>
        )}
      </div>

      {/* Anlatıcı için gizli hedef */}
      {isNarrator && state.secretTargetForNarrator && (
        <div className="rounded-xl border border-[#F4C95D]/45 bg-[#111115] p-5 text-center">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F4C95D]">
            Sadece Senin Gördüğün Gizli Hedef
          </div>
          <div className="font-display mt-1.5 text-2xl font-extrabold text-[#F8F5EE] sm:text-3xl">
            {state.secretTargetForNarrator.title}
          </div>
          <p className="mt-1.5 text-xs text-[#B8B4AC]">
            İpucu: {state.secretTargetForNarrator.hint}
          </p>
        </div>
      )}

      {/* Faz 1: Özel Tasarlanmış Büyük Emoji Seçici Izgarası */}
      {state.phase === 'narrator-picking' &&
        (isNarrator ? (
          <div className="space-y-4">
            {/* Seçilen Emoji Yuvaları (5 Slot) */}
            <div className="flex min-h-[76px] items-center justify-between gap-2 rounded-xl border border-[#F4C95D]/35 bg-[#08080A] px-3 py-2.5">
              <div className="grid flex-1 grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((slotIdx) => {
                  const emoji = selectedEmojis[slotIdx];
                  return (
                    <div
                      key={slotIdx}
                      className={`flex h-13 items-center justify-center rounded-xl border text-3xl transition ${
                        emoji
                          ? 'border-[#C8FF00]/55 bg-[#18181F]'
                          : 'border-dashed border-[#F8F5EE]/15 bg-[#111115]'
                      }`}
                    >
                      {emoji ?? (
                        <span className="font-scoreboard text-xs font-bold text-[#9A958E]">
                          {slotIdx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setSelectedEmojis((prev) => prev.slice(0, -1));
                }}
                className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl border border-[#F8F5EE]/12 bg-[#18181F] text-[#F8F5EE] transition hover:border-[#FF2E54]/60 hover:text-[#FF2E54] active:scale-95"
                aria-label="Son emojiyi sil"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            {/* Kategori Sekmeleri */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {CURATED_EMOJI_KEYBOARD.map((cat) => {
                const active = cat.id === currentCat?.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      setActiveCategoryId(cat.id);
                    }}
                    className={`min-h-[38px] shrink-0 rounded-lg border px-3 text-xs font-extrabold transition ${
                      active
                        ? 'border-[#F4C95D] bg-[#F4C95D] text-[#08080A]'
                        : 'border-[#F8F5EE]/12 bg-[#111115] text-[#B8B4AC] hover:text-[#F8F5EE]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Büyük Dokunsal Emoji Izgarası */}
            {currentCat && (
              <div className="grid grid-cols-4 gap-2 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-3 sm:grid-cols-8">
                {currentCat.emojis.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => toggleEmoji(em)}
                    disabled={selectedEmojis.length >= 5}
                    className="flex h-13 w-full items-center justify-center rounded-xl border border-[#F8F5EE]/10 bg-[#18181F] text-3xl transition hover:border-[#F4C95D] hover:bg-[#22222B] active:scale-90 disabled:opacity-35"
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
              className="min-h-[52px] w-full rounded-xl bg-[#22E58B] px-5 text-sm font-extrabold uppercase tracking-wider text-[#08080A] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-45"
            >
              Emojileri Yayınla ({selectedEmojis.length}/5)
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-7 text-center text-base font-semibold text-[#B8B4AC]">
            <strong className="text-[#F4C95D]">{state.narratorNickname}</strong> şu an gizli cevabı
            anlatacak emojileri seçiyor...
          </div>
        ))}

      {/* Sahneye Yansıyan Dev Emoji Vitrini */}
      {state.emojis.length > 0 && (
        <div className="rounded-2xl border border-[#22E58B]/40 bg-[#111115] py-7 text-center">
          <div className="flex flex-wrap items-center justify-center gap-4 text-5xl sm:gap-5 sm:text-6xl">
            {state.emojis.map((em, idx) => (
              <span key={idx} className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]">
                {em}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Faz 2: Tahmin Kutusu */}
      {state.phase === 'guessing' &&
        !isNarrator &&
        (state.mySolved ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#22E58B]/45 bg-[#22E58B]/14 p-4 text-sm font-extrabold text-[#22E58B]">
            <CheckCircle2 className="h-5 w-5" /> Tebrikler, doğru tahmin ettin!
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
              className="min-h-[52px] flex-1 rounded-xl border border-[#F8F5EE]/15 bg-[#08080A] px-4 text-base font-semibold text-[#F8F5EE] placeholder:text-[#9A958E] focus:border-[#22E58B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !guess.trim() || isAfk || isPaused}
              aria-label="Tahmin Gönder"
              className="flex min-h-[52px] min-w-[56px] items-center justify-center rounded-xl bg-[#22E58B] px-4 font-extrabold text-[#08080A] transition active:scale-95 disabled:opacity-45"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
        ))}

      {state.recentGuesses.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-3.5">
          {state.recentGuesses.slice(0, 5).map((g) => (
            <div key={g.id} className="flex items-center justify-between text-xs sm:text-sm">
              <span>
                <strong className={g.isCorrect ? 'text-[#22E58B]' : 'text-[#F4C95D]'}>
                  {g.nickname}:
                </strong>{' '}
                <span className={g.isCorrect ? 'font-bold text-[#22E58B]' : 'text-[#F8F5EE]/85'}>
                  {g.text}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {(state.phase === 'reveal' || state.phase === 'finished') && state.reveal && (
        <div className="space-y-2 rounded-xl border border-[#F4C95D]/45 bg-[#111115] p-5 text-center">
          <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#B8B4AC]">
            Doğru Cevap ({state.reveal.categoryLabel})
          </div>
          <div className="font-display text-3xl font-extrabold text-[#F4C95D]">
            {state.reveal.title}
          </div>
          <p className="font-scoreboard text-xs text-[#B8B4AC]">
            Bilenler: {state.reveal.solvedBy.length} kişi • Anlatıcı bonusu: +{state.reveal.narratorPoints}p
          </p>
        </div>
      )}
    </div>
  );
}
