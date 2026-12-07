import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, Search, Sparkles } from 'lucide-react';
import type { ActionAck, GameActionInput, WhoManifestedPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { VipAvatarBadge } from '../ui/VipAvatarBadge.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: WhoManifestedPublicState;
  myPlayerId?: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function WhoManifestedView({
  state,
  myPlayerId = null,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [candSearch, setCandSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const prevManifestIdRef = useRef<string | null>(state.currentManifest?.manifestId ?? null);
  const revealedManifestRef = useRef<string | null>(null);

  useEffect(() => {
    setCandSearch('');
    const nextId = state.currentManifest?.manifestId ?? null;
    if (nextId && prevManifestIdRef.current !== nextId) {
      soundEngine.playWhoosh();
    }
    prevManifestIdRef.current = nextId;
  }, [state.currentManifest?.manifestId]);

  useEffect(() => {
    const manifestId = state.reveal?.manifestId;
    if (state.phase === 'reveal' && state.reveal && manifestId && revealedManifestRef.current !== manifestId) {
      revealedManifestRef.current = manifestId;
      const wonGuess =
        myPlayerId !== null && state.reveal.correctGuesserIds.includes(myPlayerId);
      const wonMystery =
        myPlayerId !== null &&
        state.reveal.authorId === myPlayerId &&
        state.reveal.mysteryBonusAwarded;
      if (wonGuess || wonMystery) {
        soundEngine.playSuccess();
      } else if (state.myVoteAuthorId !== null) {
        soundEngine.playWrong();
      } else {
        soundEngine.playChime();
      }
    }
  }, [state.phase, state.reveal, state.myVoteAuthorId, myPlayerId]);

  const handleSubmitManifest = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      soundEngine.playWrong();
      setError('Dileğin en az 2 karakter olmalıdır.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'who-manifested:submit',
      roundId: state.roundId,
      text: trimmed,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setText('');
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  const candidates = state.currentManifest?.candidates ?? [];
  const filteredCandidates = candSearch.trim()
    ? candidates.filter((c) =>
        c.nickname.toLocaleLowerCase('tr-TR').includes(candSearch.trim().toLocaleLowerCase('tr-TR'))
      )
    : candidates;

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAE4EE] px-3 py-1 text-xs font-extrabold text-[#9F1254] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Bu Dilek Kimin?</span>
        </div>
        {state.currentManifest && (
          <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
            {state.currentManifest.index} / {state.currentManifest.total}
          </span>
        )}
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {state.phase === 'collecting' && (
        <div className="space-y-4">
          <h2 className="font-display break-words text-xl font-extrabold leading-snug text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl md:text-3xl">
            {state.prompt}
          </h2>

          {state.myManifestStatus === 'none' ? (
            <form onSubmit={handleSubmitManifest} noValidate className="space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
                <label htmlFor="manifest-textarea">Anonim 2027 Dileğin</label>
                <span className="font-scoreboard text-[11px] text-[#7D4B65] dark:text-[#B488A0]">
                  {text.length}/160
                </span>
              </div>
              <textarea
                id="manifest-textarea"
                rows={3}
                maxLength={160}
                disabled={isAfk || isPaused}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'manifest-error' : undefined}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="2027 dileğini anonim olarak buraya yaz..."
                className="candy-input w-full rounded-2xl p-4 text-base font-semibold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
              />
              {error && (
                <div
                  id="manifest-error"
                  role="alert"
                  className="flex items-center gap-2 rounded-2xl bg-[#FFF0F3] px-3.5 py-2.5 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={submitting || isAfk || isPaused}
                className="min-h-[52px] w-full rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:opacity-45"
              >
                {submitting ? 'Gönderiliyor...' : 'Anonim Dileği Gönder'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-[#FDF2F7] p-5 text-center dark:bg-[#2B1422]">
              <div className="text-sm font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                {state.myManifestStatus === 'pending-mod' && 'Dileğin onay bekliyor...'}
                {state.myManifestStatus === 'approved' && 'Dileğin havuza eklendi.'}
                {state.myManifestStatus === 'rejected' && 'Bu içerik moderatör tarafından reddedildi.'}
              </div>
              {state.myManifestText && (
                <p className="mt-2.5 text-base font-bold italic text-[#240B18] dark:text-[#FCEEF5]">
                  &ldquo;{state.myManifestText}&rdquo;
                </p>
              )}
              <p className="font-scoreboard mt-3 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
                {state.submittedPlayerIds.length} kişi gönderdi
                {state.pendingModerationCount > 0 &&
                  ` • ${state.pendingModerationCount} onay bekliyor`}
              </p>
            </div>
          )}
        </div>
      )}

      {(state.phase === 'guessing' || state.phase === 'reveal') && state.currentManifest && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#FDF2F7] p-5 text-center dark:bg-[#2B1422] sm:p-6">
            <p className="font-display break-words text-xl font-extrabold leading-snug text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl md:text-3xl">
              &ldquo;{state.currentManifest.text}&rdquo;
            </p>
          </div>

          {state.phase === 'guessing' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
                  Bunu kim yazdı?
                </p>
                {candidates.length > 9 && (
                  <div className="relative w-full sm:w-auto">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D4B65] dark:text-[#B488A0]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Aday filtrele"
                      value={candSearch}
                      onChange={(e) => setCandSearch(e.target.value)}
                      placeholder="İsim ara..."
                      className="candy-input min-h-[40px] w-full rounded-xl pl-8 pr-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0] sm:w-44"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2 md:grid-cols-3">
                {filteredCandidates.map((cand) => {
                  const isMine = state.myVoteAuthorId === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      disabled={state.myVoteAuthorId !== null || isAfk || isPaused}
                      onClick={() => {
                        soundEngine.playPop();
                        void onAction({
                          kind: 'who-manifested:vote',
                          roundId: state.roundId,
                          manifestId: state.currentManifest!.manifestId,
                          authorId: cand.id,
                        });
                      }}
                      className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl px-3 text-left text-sm font-extrabold transition active:scale-[0.97] sm:text-base ${
                        isMine
                          ? 'bg-[#FCE2EE] text-[#C91868] ring-2 ring-[#C91868] dark:bg-[#471F36] dark:text-[#FF6BB0] dark:ring-[#FF6BB0]'
                          : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                      } disabled:cursor-default`}
                    >
                      <VipAvatarBadge nickname={cand.nickname} isMe={isMine} size="sm" />
                      <span className="truncate">{cand.nickname}</span>
                    </button>
                  );
                })}
              </div>
              {state.myVoteAuthorId && (
                <p className="text-center text-xs font-extrabold text-[#0C7A4D] dark:text-[#34D399]">
                  Tahminin kaydedildi ({state.votedPlayerIds.length} kişi oy verdi)
                </p>
              )}
            </>
          )}

          {state.phase === 'reveal' && state.reveal && (
            <div className="space-y-4">
              <div className="space-y-1.5 rounded-2xl bg-[#DDF6EB] p-5 text-center dark:bg-[#0D3826]">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#06472C] dark:text-[#6EE7B7]">
                  <Eye className="h-4 w-4" aria-hidden="true" /> Dileğin Sahibi
                </div>
                <div className="font-display text-3xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  {state.reveal.authorNickname}
                </div>
                {state.reveal.mysteryBonusAwarded ? (
                  <p className="text-xs font-extrabold text-[#8C5A00] dark:text-[#FCD34D]">
                    Kimse yakalayamadı — +120 Gizem Bonusu!
                  </p>
                ) : (
                  <p className="text-xs font-bold text-[#06472C] dark:text-[#6EE7B7]">
                    {state.reveal.correctGuesserIds.length} kişi doğru bildi (+100p)
                  </p>
                )}
              </div>

              {state.reveal.voteBreakdown.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {state.reveal.voteBreakdown.map((vb) => (
                    <span
                      key={vb.candidateId}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F7] px-3 py-1.5 text-xs dark:bg-[#2B1422]"
                    >
                      <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                        {vb.candidateNickname}
                      </span>
                      <span className="font-scoreboard font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                        {vb.count} oy
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
