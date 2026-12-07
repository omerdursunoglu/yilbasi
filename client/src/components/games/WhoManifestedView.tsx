import { useState, type FormEvent } from 'react';
import { Eye, Sparkles } from 'lucide-react';
import type { ActionAck, GameActionInput, WhoManifestedPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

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
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'who-manifested:submit',
      roundId: state.roundId,
      text: text.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setText('');
    }
  };

  return (
    <div className="vip-stage-card space-y-6 rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#E6E2D8]">
          <Sparkles className="h-4 w-4 text-[#F4C95D]" />
          <span>Bunu Kim Manifestledi?</span>
        </div>
        {state.currentManifest && (
          <span className="font-scoreboard rounded-lg border border-[#F8F5EE]/10 bg-[#111115] px-2.5 py-1 text-xs font-bold text-[#B8B4AC]">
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
          <h2 className="font-display text-2xl font-extrabold leading-tight text-[#F8F5EE] sm:text-3xl">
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
                className="w-full rounded-xl border border-[#F8F5EE]/15 bg-[#08080A] p-4 text-base text-[#F8F5EE] placeholder:text-[#9A958E] focus:border-[#F4C95D] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || text.trim().length < 2 || isAfk || isPaused}
                className="min-h-[52px] w-full rounded-xl bg-[#F4C95D] px-5 text-sm font-extrabold uppercase tracking-wider text-[#08080A] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-45"
              >
                {submitting ? 'Gönderiliyor...' : 'Anonim Manifesti Gönder'}
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-[#F8F5EE]/12 bg-[#111115] p-5 text-center">
              <div className="text-sm font-extrabold text-[#F4C95D]">
                {state.myManifestStatus === 'pending-mod' &&
                  'Manifestin Ece’nin Güvenli Mod onayında...'}
                {state.myManifestStatus === 'approved' && 'Manifestin onaylandı ve havuza girdi.'}
                {state.myManifestStatus === 'rejected' &&
                  'Bu manifest moderatör tarafından reddedildi.'}
              </div>
              {state.myManifestText && (
                <p className="mt-2.5 text-base font-medium italic text-[#F8F5EE]/90">
                  &ldquo;{state.myManifestText}&rdquo;
                </p>
              )}
              <p className="font-scoreboard mt-3 text-xs text-[#B8B4AC]">
                Gönderen: {state.submittedPlayerIds.length} kişi
                {state.pendingModerationCount > 0 && ` • Onay bekleyen: ${state.pendingModerationCount}`}
              </p>
            </div>
          )}
        </div>
      )}

      {(state.phase === 'guessing' || state.phase === 'reveal') && state.currentManifest && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#F4C95D]/45 bg-[#111115] p-6 text-center">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F4C95D]">
              Anonim 2027 Manifesti
            </span>
            <p className="font-display mt-3 text-2xl font-extrabold leading-snug text-[#F8F5EE] sm:text-3xl">
              &ldquo;{state.currentManifest.text}&rdquo;
            </p>
          </div>

          {state.phase === 'guessing' && (
            <>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#B8B4AC]">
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
                      onClick={() => {
                        soundEngine.playPop();
                        void onAction({
                          kind: 'who-manifested:vote',
                          roundId: state.roundId,
                          manifestId: state.currentManifest!.manifestId,
                          authorId: cand.id,
                        });
                      }}
                      className={`min-h-[54px] rounded-xl border px-3 text-sm font-bold transition active:scale-[0.97] ${
                        isMine
                          ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                          : 'border-[#F8F5EE]/12 bg-[#111115] text-[#F8F5EE] hover:border-[#F4C95D]/60 hover:bg-[#22222B]'
                      } disabled:cursor-default`}
                    >
                      {cand.nickname}
                    </button>
                  );
                })}
              </div>
              {state.myVoteAuthorId && (
                <p className="text-center text-xs font-bold text-[#22E58B]">
                  Tahminin kaydedildi! ({state.votedPlayerIds.length} kişi oy verdi)
                </p>
              )}
            </>
          )}

          {state.phase === 'reveal' && state.reveal && (
            <div className="space-y-2.5 rounded-xl border border-[#22E58B]/45 bg-[#22E58B]/10 p-5 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#22E58B]">
                <Eye className="h-4 w-4" /> Gerçek Sahibi Açıklandı
              </div>
              <div className="font-display text-3xl font-extrabold text-[#F8F5EE]">
                {state.reveal.authorNickname}
              </div>
              {state.reveal.mysteryBonusAwarded ? (
                <p className="text-xs font-extrabold text-[#F4C95D]">
                  Kimse yakalayamadı! {state.reveal.authorNickname} +120 Gizem Bonusu kaptı.
                </p>
              ) : (
                <p className="text-xs font-semibold text-[#F8F5EE]/90">
                  {state.reveal.correctGuesserIds.length} kişi doğru tahmin ederek +100 puan aldı.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
