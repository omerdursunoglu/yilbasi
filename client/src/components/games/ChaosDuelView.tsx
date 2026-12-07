import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Crown, Flame, Swords } from 'lucide-react';
import type { ActionAck, ChaosDuelPublicState, GameActionInput } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: ChaosDuelPublicState;
  myPlayerId?: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function ChaosDuelView({
  state,
  myPlayerId = null,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const [answerText, setAnswerText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const revealedMatchupRef = useRef<string | null>(null);

  useEffect(() => {
    setAnswerText('');
    setError(null);
  }, [state.roundId, state.phase]);

  useEffect(() => {
    const mid = state.reveal?.matchupId;
    if (state.phase === 'reveal' && state.reveal && mid && revealedMatchupRef.current !== mid) {
      revealedMatchupRef.current = mid;
      const won =
        myPlayerId !== null &&
        state.reveal.results.some((r) => r.authorId === myPlayerId && r.isWinner);
      if (won) {
        soundEngine.playSuccess();
      } else {
        soundEngine.playChime();
      }
    }
  }, [state.phase, state.reveal, myPlayerId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = answerText.trim();
    if (!trimmed) {
      soundEngine.playWrong();
      setError('En komik cevabını yaz!');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'chaos-duel:submit',
      roundId: state.roundId,
      text: trimmed,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setAnswerText('');
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E8FF] px-3 py-1 text-xs font-extrabold text-[#7E22CE] dark:bg-[#32184E] dark:text-[#D8B4FE]">
          <Swords className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kaos Düellosu</span>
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
              ? 'Eşleşmendeki en komik cevabı yaz'
              : state.phase === 'voting'
                ? 'VS Sahnesi — En komiğine dokun!'
                : 'Düello sonucu'
          }
        />
      )}

      {state.phase === 'writing' && (
        <div className="space-y-4">
          {state.myPrompt ? (
            <>
              <div className="rounded-[22px] bg-[#FDF2F7] p-5 text-center dark:bg-[#2B1422]">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
                  Senin Düello Senaryon
                </p>
                <p className="font-display mt-1.5 text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-xl">
                  {state.myPrompt}
                </p>
              </div>

              {state.mySubmissionStatus === 'none' ? (
                <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-3">
                  <textarea
                    rows={3}
                    value={answerText}
                    maxLength={90}
                    disabled={isAfk || submitting}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="En komik cevabını yaz (maks. 90 karakter)..."
                    className="candy-input w-full rounded-2xl p-4 text-sm font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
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
                    className="min-h-[48px] w-full rounded-2xl bg-[#9333EA] px-6 text-sm font-extrabold text-white transition hover:bg-[#7E22CE] active:scale-[0.98] disabled:opacity-50"
                  >
                    {submitting ? 'Gönderiliyor...' : 'Sahneye Gönder'}
                  </button>
                </form>
              ) : (
                <div className="mx-auto max-w-md rounded-2xl bg-[#EAF4B6] p-4 text-center dark:bg-[#2B3709]">
                  <p className="text-xs font-extrabold text-[#1A2603] dark:text-[#DDF46E]">
                    {state.mySubmissionStatus === 'pending-mod'
                      ? 'Cevabın Ece’nin ön-onay kuyruğunda ⏳'
                      : state.mySubmissionStatus === 'rejected'
                        ? 'Cevabın moderatör tarafından reddedildi.'
                        : `Cevabın hazır: "${state.mySubmissionText}" 🔥`}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl bg-[#FDF2F7] p-6 text-center text-sm font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
              Oyuncular ikili eşleşmelerde cevaplarını yazıyor... Birazdan oy vereceksin!
            </div>
          )}
        </div>
      )}

      {state.phase === 'voting' && state.currentMatchup && (
        <div className="space-y-4">
          <div className="text-center">
            <span className="font-scoreboard text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
              Eşleşme {state.currentMatchup.index + 1} / {state.currentMatchup.total}
            </span>
            <h2 className="font-display mt-1 text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-xl">
              {state.currentMatchup.prompt}
            </h2>
          </div>

          {state.currentMatchup.isParticipant && (
            <div className="rounded-xl bg-[#FFF3D4] px-3 py-2 text-center text-xs font-extrabold text-[#9A4D00]">
              Bu senin düellon! Oda şu an cevapları oyluyor 👀
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {state.currentMatchup.submissions.map((sub, idx) => {
              const isSelected = state.currentMatchup?.myVoteSubmissionId === sub.submissionId;
              const disabled =
                isAfk ||
                state.currentMatchup?.isParticipant ||
                state.currentMatchup?.myVoteSubmissionId !== null;
              return (
                <button
                  key={sub.submissionId}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    soundEngine.playPop();
                    void onAction({
                      kind: 'chaos-duel:vote',
                      roundId: state.roundId,
                      matchupId: state.currentMatchup!.matchupId,
                      submissionId: sub.submissionId,
                    });
                  }}
                  className={`flex min-h-[110px] flex-col justify-between rounded-[22px] p-5 text-left transition active:scale-[0.98] ${
                    isSelected
                      ? 'bg-[#9333EA] text-white shadow-lg'
                      : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] disabled:opacity-75 dark:bg-[#2B1422] dark:text-[#FCEEF5]'
                  }`}
                >
                  <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-70">
                    Köşe #{idx + 1}
                  </span>
                  <span className="font-display mt-2 text-base font-extrabold leading-snug sm:text-lg">
                    “{sub.text}”
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {state.phase === 'reveal' && state.reveal && (
        <div className="space-y-4">
          <div className="text-center">
            <h2 className="font-display text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
              {state.reveal.prompt}
            </h2>
            {state.reveal.knockoutAwarded && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F5C43D] px-3 py-1 text-xs font-extrabold text-[#240B18]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                KAOS ŞAMPİYONU (NAKAVT) +75 BONUS!
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {state.reveal.results.map((r) => (
              <div
                key={r.submissionId}
                className={`rounded-[22px] p-4 ${
                  r.isWinner
                    ? 'bg-[#EAF4B6] ring-2 ring-[#4F6603] dark:bg-[#2B3709]'
                    : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    {r.isWinner && <Crown className="h-3.5 w-3.5 text-[#9A4D00]" aria-hidden="true" />}
                    {r.authorNickname}
                  </span>
                  <span className="font-scoreboard text-xs font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                    %{r.percentage} ({r.votes} oy) • +{r.pointsAwarded}p
                  </span>
                </div>
                <p className="font-display mt-2 text-base font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  “{r.text}”
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
