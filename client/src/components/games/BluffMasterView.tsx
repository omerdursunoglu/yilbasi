import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, Theater } from 'lucide-react';
import type { ActionAck, BluffMasterPublicState, GameActionInput } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: BluffMasterPublicState;
  myPlayerId?: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function BluffMasterView({
  state,
  myPlayerId = null,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const [lieText, setLieText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setLieText('');
    setError(null);
  }, [state.roundId, state.phase]);

  useEffect(() => {
    if (state.phase === 'reveal' && state.reveal && revealedRoundRef.current !== state.roundId) {
      revealedRoundRef.current = state.roundId;
      const won =
        myPlayerId !== null && state.reveal.roundWinners.some((w) => w.playerId === myPlayerId);
      if (won) {
        soundEngine.playSuccess();
      } else {
        soundEngine.playChime();
      }
    }
  }, [state.phase, state.reveal, state.roundId, myPlayerId]);

  const handleSubmitLie = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = lieText.trim();
    if (!trimmed) {
      soundEngine.playWrong();
      setError('Boşluğa gerçek gibi duran bir yalan yaz.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'bluff-master:lie',
      roundId: state.roundId,
      text: trimmed,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setLieText('');
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3D4] px-3 py-1 text-xs font-extrabold text-[#9A4D00] dark:bg-[#3A280A] dark:text-[#FCD34D]">
          <Theater className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Salla Bakalım</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          Tur {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      {state.phase !== 'finished' && (
        <RoundTimerBar
          startedAt={state.startedAt}
          endsAt={state.endsAt}
          serverNow={serverNow}
          isPaused={isPaused}
          manualLabel={
            state.phase === 'writing'
              ? 'İnandırıcı bir yalan uydur'
              : state.phase === 'voting'
                ? 'Gerçek cevabı bul'
                : 'Kimin kimi kandırdığını gör'
          }
        />
      )}

      {/* Boşluklu Soru Kartı */}
      <div className="rounded-[22px] bg-[#FDF2F7] p-5 text-center dark:bg-[#2B1422]">
        <p className="font-display text-lg font-extrabold leading-relaxed text-[#240B18] dark:text-[#FCEEF5] sm:text-xl">
          {state.prompt}
        </p>
      </div>

      {state.gotPreBonus && state.phase === 'writing' && (
        <div className="mx-auto max-w-md rounded-xl bg-[#EAF4B6] px-3 py-2 text-center text-xs font-extrabold text-[#1A2603]">
          <Sparkles className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
          Gerçek cevaba çok yaklaştın! +30 ön bonus hesabında, şimdi başka bir yalan yaz.
        </div>
      )}

      {state.phase === 'writing' && (
        <div className="space-y-3">
          {state.myLieStatus === 'none' ? (
            <form onSubmit={handleSubmitLie} className="mx-auto max-w-md space-y-3">
              <input
                type="text"
                value={lieText}
                maxLength={50}
                disabled={isAfk || submitting}
                onChange={(e) => setLieText(e.target.value)}
                placeholder="Gerçek gibi duran yalanın (maks. 50 karakter)..."
                className="candy-input min-h-[52px] w-full rounded-2xl px-4 text-center text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
              />
              {error && (
                <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FCE6EA] px-3 py-2 text-xs font-bold text-[#C81E3D]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={isAfk || submitting}
                className="min-h-[48px] w-full rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? 'Gönderiliyor...' : 'Yalanı Gönder'}
              </button>
              <p className="text-center text-xs font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                <span className="font-scoreboard font-bold">{state.submittedPlayerIds.length}</span>{' '}
                oyuncu yalanını yazdı
              </p>
            </form>
          ) : (
            <div className="mx-auto max-w-md rounded-2xl bg-[#EAF4B6] p-4 text-center dark:bg-[#2B3709]">
              <p className="text-xs font-extrabold text-[#1A2603] dark:text-[#DDF46E]">
                {state.myLieStatus === 'pending-mod'
                  ? 'Yalanın Ece’nin ön-onay kuyruğunda ⏳'
                  : state.myLieStatus === 'rejected'
                    ? 'Yalanın moderatör tarafından reddedildi.'
                    : `Yalanın masaya kondu: "${state.myLieText}" 🎭`}
              </p>
            </div>
          )}
        </div>
      )}

      {state.phase === 'voting' && (
        <div className="space-y-3">
          <p className="text-center text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
            Hangisi gerçek cevap? (Kendi yazdığın şıkka oy veremezsin)
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {state.choices.map((c) => {
              const isSelected = state.myVoteChoiceId === c.choiceId;
              const disabled = isAfk || c.isMine || state.myVoteChoiceId !== null;
              return (
                <button
                  key={c.choiceId}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    soundEngine.playPop();
                    void onAction({
                      kind: 'bluff-master:vote',
                      roundId: state.roundId,
                      choiceId: c.choiceId,
                    });
                  }}
                  className={`min-h-[56px] rounded-2xl p-4 text-left text-sm font-extrabold transition active:scale-[0.98] ${
                    isSelected
                      ? 'bg-[#C91868] text-white'
                      : c.isMine
                        ? 'bg-[#FDF2F7]/60 text-[#7D4B65] opacity-65 dark:bg-[#2B1422]/60 dark:text-[#B488A0]'
                        : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] disabled:opacity-60 dark:bg-[#2B1422] dark:text-[#FCEEF5]'
                  }`}
                >
                  <span>{c.text}</span>
                  {c.isMine && (
                    <span className="mt-1 block text-[11px] font-bold opacity-80">(Senin yalanın)</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {state.phase === 'reveal' && state.reveal && (
        <div className="space-y-4">
          {state.reveal.funFact && (
            <div className="rounded-2xl bg-[#E2F7EE] p-4 text-center text-xs font-bold text-[#0C7A4D] dark:bg-[#103527] dark:text-[#5EEAD4]">
              💡 {state.reveal.funFact}
            </div>
          )}

          <div className="space-y-2.5">
            {state.reveal.choices.map((c) => (
              <div
                key={c.choiceId}
                className={`rounded-2xl p-4 ${
                  c.isTruth
                    ? 'bg-[#EAF4B6] ring-2 ring-[#4F6603] dark:bg-[#2B3709]'
                    : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {c.isTruth && <CheckCircle2 className="h-4 w-4 text-[#1A2603]" aria-hidden="true" />}
                    <span className="font-display text-base font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {c.text}
                    </span>
                  </div>
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-extrabold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]">
                    {c.isTruth ? 'GERÇEK CEVAP' : `${c.authorNickname ?? 'Anonim'}'in yalanı`}
                  </span>
                </div>
                {c.fooledPlayers.length > 0 && (
                  <p className="mt-2 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    {c.isTruth ? 'Doğru bilenler (+150): ' : 'Kananlar (+100/kişi): '}
                    {c.fooledPlayers.map((p) => p.nickname).join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
