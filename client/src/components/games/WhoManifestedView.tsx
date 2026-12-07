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
      setError('Manifestin en az 2 karakter olmalıdır.');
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
    <div className="pink-stage-card space-y-6 rounded-3xl p-5 sm:p-8">
      <div className="space-y-1.5 border-b border-[#C91868]/12 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#9F1254]">
            <Sparkles className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
            <span>Bunu Kim Manifestledi?</span>
          </div>
          {state.currentManifest && (
            <span className="font-scoreboard rounded-xl bg-[#FDF0F6] px-2.5 py-1 text-xs font-extrabold text-[#5F2F48]">
              Manifest {state.currentManifest.index} / {state.currentManifest.total}
            </span>
          )}
        </div>
        <p className="text-xs font-semibold text-[#7D4B65]">
          2027 dileğini anonim yaz; kimsenin yakalayamadığı dilek +120 gizem bonusu alır.
        </p>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {state.phase === 'collecting' && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-extrabold leading-snug text-[#240B18] sm:text-3xl">
            {state.prompt}
          </h2>

          {state.myManifestStatus === 'none' ? (
            <form onSubmit={handleSubmitManifest} noValidate className="space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#5F2F48]">
                <label htmlFor="manifest-textarea">Anonim 2027 Manifestin</label>
                <span className="font-scoreboard text-[11px] text-[#7D4B65]">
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
                placeholder="2027 manifestini anonim olarak buraya yaz..."
                className="w-full rounded-2xl border-2 border-[#C91868]/20 bg-white p-4 text-base font-semibold text-[#240B18] placeholder:text-[#7D4B65]/75 focus:border-[#C91868]"
              />
              {error && (
                <div
                  id="manifest-error"
                  role="alert"
                  className="flex items-center gap-2 rounded-2xl border border-[#C81E3D]/35 bg-[#FFF0F3] px-3 py-2 text-xs font-bold text-[#9F1239]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={submitting || isAfk || isPaused}
                className="min-h-[52px] w-full rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#AD1258] active:scale-[0.98] disabled:opacity-45"
              >
                {submitting ? 'Gönderiliyor...' : 'Anonim Manifesti Gönder'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-5 text-center">
              <div className="text-sm font-extrabold text-[#C91868]">
                {state.myManifestStatus === 'pending-mod' &&
                  'Manifestin Ece’nin Güvenli Mod onayında...'}
                {state.myManifestStatus === 'approved' && 'Manifestin onaylandı ve havuza girdi.'}
                {state.myManifestStatus === 'rejected' &&
                  'Bu manifest moderatör tarafından reddedildi.'}
              </div>
              {state.myManifestText && (
                <p className="mt-2.5 text-base font-bold italic text-[#240B18]">
                  &ldquo;{state.myManifestText}&rdquo;
                </p>
              )}
              <p className="font-scoreboard mt-3 text-xs font-bold text-[#5F2F48]">
                Gönderen: {state.submittedPlayerIds.length} kişi
                {state.pendingModerationCount > 0 &&
                  ` • Onay bekleyen: ${state.pendingModerationCount}`}
              </p>
            </div>
          )}
        </div>
      )}

      {(state.phase === 'guessing' || state.phase === 'reveal') && state.currentManifest && (
        <div className="space-y-5">
          <div className="rounded-2xl border-2 border-[#C91868]/25 bg-[#FDF0F6] p-6 text-center">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#C91868]">
              Anonim 2027 Manifesti
            </span>
            <p className="font-display mt-3 text-2xl font-extrabold leading-snug text-[#240B18] sm:text-3xl">
              &ldquo;{state.currentManifest.text}&rdquo;
            </p>
          </div>

          {state.phase === 'guessing' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#5F2F48]">
                  Sence bunu odadaki kim yazdı?
                </p>
                {candidates.length > 9 && (
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D4B65]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Aday filtrele"
                      value={candSearch}
                      onChange={(e) => setCandSearch(e.target.value)}
                      placeholder="İsim ara..."
                      className="min-h-[44px] w-44 rounded-xl border-2 border-[#C91868]/20 bg-white pl-8 pr-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
                      className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 px-3 text-left text-sm font-extrabold transition active:scale-[0.97] ${
                        isMine
                          ? 'border-[#C91868] bg-[#FCE9F2] text-[#C91868]'
                          : 'border-[#C91868]/15 bg-white text-[#240B18] hover:border-[#C91868]/55 hover:bg-[#FFF5F9]'
                      } disabled:cursor-default`}
                    >
                      <VipAvatarBadge nickname={cand.nickname} isMe={isMine} size="sm" />
                      <span className="truncate">{cand.nickname}</span>
                    </button>
                  );
                })}
              </div>
              {state.myVoteAuthorId && (
                <p className="text-center text-xs font-extrabold text-[#0C7A4D]">
                  Tahminin kaydedildi! ({state.votedPlayerIds.length} kişi oy verdi)
                </p>
              )}
            </>
          )}

          {state.phase === 'reveal' && state.reveal && (
            <div className="space-y-4">
              <div className="space-y-2 rounded-2xl border-2 border-[#0C7A4D]/35 bg-[#E6FAF1] p-5 text-center">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#06472C]">
                  <Eye className="h-4 w-4" aria-hidden="true" /> Gerçek Sahibi Açıklandı
                </div>
                <div className="font-display text-3xl font-extrabold text-[#240B18]">
                  {state.reveal.authorNickname}
                </div>
                {state.reveal.mysteryBonusAwarded ? (
                  <p className="text-xs font-extrabold text-[#8C5A00]">
                    Kimse yakalayamadı! {state.reveal.authorNickname} +120 Gizem Bonusu kaptı.
                  </p>
                ) : (
                  <p className="text-xs font-bold text-[#06472C]">
                    {state.reveal.correctGuesserIds.length} kişi doğru tahmin ederek +100 puan aldı.
                  </p>
                )}
              </div>

              {state.reveal.voteBreakdown.length > 0 && (
                <div className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4">
                  <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#5F2F48]">
                    Tahmin Dağılımı
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {state.reveal.voteBreakdown.map((vb) => (
                      <span
                        key={vb.candidateId}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C91868]/15 bg-white px-3 py-1.5 text-xs"
                      >
                        <span className="font-extrabold text-[#240B18]">{vb.candidateNickname}</span>
                        <span className="font-scoreboard font-extrabold text-[#C91868]">
                          {vb.count} oy
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
