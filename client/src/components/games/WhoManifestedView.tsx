import { useState, type FormEvent } from 'react';
import { Eye, Sparkles } from 'lucide-react';
import type { ActionAck, GameActionInput, WhoManifestedPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';

interface Props {
  state: WhoManifestedPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function WhoManifestedView({ state, serverNow, isPaused, isAfk, onAction }: Props) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitManifest = async (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    setSubmitting(true);
    const res = await onAction({
      kind: 'who-manifested:submit',
      roundId: state.roundId,
      text: text.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      setText('');
    }
  };

  return (
    <div className="manifest-card-glow space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD166]/20 px-3 py-1 text-xs font-extrabold text-[#FFD166]">
          <Sparkles className="h-3.5 w-3.5" /> Bunu Kim Manifestledi?
        </span>
        {state.currentManifest && (
          <span className="font-display text-xs font-bold text-purple-200/80">
            Manifest {state.currentManifest.index} / {state.currentManifest.total}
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
          <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">
            {state.prompt}
          </h2>

          {state.myManifestStatus === 'none' ? (
            <form onSubmit={handleSubmitManifest} className="space-y-3">
              <textarea
                rows={3}
                maxLength={160}
                disabled={isAfk || isPaused}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="2027 manifestini anonim olarak buraya yaz..."
                className="w-full rounded-2xl border border-white/15 bg-[#0D071A] p-4 text-base text-white placeholder:text-purple-300/40 focus:border-[#FFD166] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || text.trim().length < 2 || isAfk || isPaused}
                className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#FFD166] to-[#FF2E93] px-5 text-sm font-extrabold text-[#120A24] disabled:opacity-50"
              >
                {submitting ? 'Gönderiliyor...' : 'Anonim Manifesti Gönder ✨'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl border border-white/15 bg-[#120926] p-4 text-center">
              <div className="text-sm font-extrabold text-[#FFD166]">
                {state.myManifestStatus === 'pending-mod' &&
                  '⏳ Manifestin Ece’nin Güvenli Mod onayında...'}
                {state.myManifestStatus === 'approved' && '✅ Manifestin onaylandı ve havuza girdi!'}
                {state.myManifestStatus === 'rejected' &&
                  '🚫 Bu manifest moderatör tarafından reddedildi.'}
              </div>
              {state.myManifestText && (
                <p className="mt-2 text-sm italic text-purple-100/80">
                  &ldquo;{state.myManifestText}&rdquo;
                </p>
              )}
              <p className="mt-2 text-xs text-purple-200/60">
                Gönderen: {state.submittedPlayerIds.length} kişi
                {state.pendingModerationCount > 0 && ` • Onay bekleyen: ${state.pendingModerationCount}`}
              </p>
            </div>
          )}
        </div>
      )}

      {(state.phase === 'guessing' || state.phase === 'reveal') && state.currentManifest && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#FFD166]/40 bg-[#1B1033] p-5 text-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200/60">
              Anonim 2027 Manifesti
            </span>
            <p className="font-display mt-2 text-xl font-extrabold leading-snug text-white sm:text-2xl">
              &ldquo;{state.currentManifest.text}&rdquo;
            </p>
          </div>

          {state.phase === 'guessing' && (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-purple-200/75">
                Sence bunu odadaki kim yazdı?
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {state.currentManifest.candidates.map((cand) => {
                  const isMine = state.myVoteAuthorId === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      disabled={state.myVoteAuthorId !== null || isAfk || isPaused}
                      onClick={() =>
                        void onAction({
                          kind: 'who-manifested:vote',
                          roundId: state.roundId,
                          manifestId: state.currentManifest!.manifestId,
                          authorId: cand.id,
                        })
                      }
                      className={`min-h-[48px] rounded-2xl border px-3 text-sm font-bold transition ${
                        isMine
                          ? 'border-[#FF2E93] bg-[#FF2E93]/25 text-white'
                          : 'border-white/15 bg-[#120926] text-purple-100 hover:border-[#FFD166]'
                      } disabled:cursor-default`}
                    >
                      {cand.nickname}
                    </button>
                  );
                })}
              </div>
              {state.myVoteAuthorId && (
                <p className="text-center text-xs font-bold text-[#06D6A0]">
                  Tahminin kaydedildi! ({state.votedPlayerIds.length} kişi oy verdi)
                </p>
              )}
            </>
          )}

          {state.phase === 'reveal' && state.reveal && (
            <div className="space-y-3 rounded-2xl border border-[#06D6A0]/40 bg-[#06D6A0]/10 p-4 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#06D6A0]">
                <Eye className="h-4 w-4" /> Gerçek Sahibi Açıklandı
              </div>
              <div className="font-display text-2xl font-extrabold text-white">
                {state.reveal.authorNickname}
              </div>
              {state.reveal.mysteryBonusAwarded ? (
                <p className="text-xs font-extrabold text-[#FFD166]">
                  🕵️ Kimse yakalayamadı! {state.reveal.authorNickname} +120 Gizem Bonusu kaptı!
                </p>
              ) : (
                <p className="text-xs font-semibold text-purple-100">
                  {state.reveal.correctGuesserIds.length} kişi doğru tahmin ederek +100 puan aldı!
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
