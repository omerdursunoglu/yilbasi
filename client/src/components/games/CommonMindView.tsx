import { useEffect, useState, type FormEvent } from 'react';
import { Check, Layers, Merge } from 'lucide-react';
import type {
  ActionAck,
  CommonMindPublicState,
  GameActionInput,
  ModActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';

interface Props {
  state: CommonMindPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  isMod: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
  onModAction: (action: ModActionInput) => Promise<ActionAck>;
}

export function CommonMindView({
  state,
  serverNow,
  isPaused,
  isAfk,
  isMod,
  onAction,
  onModAction,
}: Props) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);

  useEffect(() => {
    setMergeSourceId(null);
    setText('');
  }, [state.roundId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    const res = await onAction({
      kind: 'common-mind:submit',
      roundId: state.roundId,
      text: text.trim(),
    });
    setSubmitting(false);
    if (res.ok) setText('');
  };

  const handleGroupClickForMerge = (groupId: string) => {
    if (!isMod || state.phase !== 'review') return;
    if (!mergeSourceId) {
      setMergeSourceId(groupId);
      return;
    }
    if (mergeSourceId === groupId) {
      setMergeSourceId(null);
      return;
    }
    void onModAction({
      kind: 'common-mind:merge-groups',
      roundId: state.roundId,
      sourceGroupId: mergeSourceId,
      targetGroupId: groupId,
    });
    setMergeSourceId(null);
  };

  return (
    <div className="manifest-card-glow space-y-5 rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9D4EDD]/25 px-3 py-1 text-xs font-extrabold text-purple-200">
          <Layers className="h-3.5 w-3.5" /> Ortak Zihin (Çoğunluğa Uy)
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

      <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">
        {state.prompt}
      </h2>

      {state.phase === 'answering' && (
        <>
          {state.myAnswerStatus === 'none' ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                maxLength={60}
                disabled={isAfk || isPaused}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Aklına ilk gelen kısa cevabı yaz..."
                className="min-h-[48px] w-full rounded-2xl border border-white/15 bg-[#0D071A] px-4 text-base text-white placeholder:text-purple-300/40 focus:border-[#9D4EDD] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !text.trim() || isAfk || isPaused}
                className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#9D4EDD] to-[#FF2E93] px-5 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {submitting ? 'Gönderiliyor...' : 'Gizli Cevabı Gönder 🧠'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl border border-white/15 bg-[#120926] p-4 text-center">
              <div className="text-sm font-extrabold text-[#FFD166]">
                {state.myAnswerStatus === 'pending-mod' && '⏳ Cevabın Ece’nin ön-onayında...'}
                {state.myAnswerStatus === 'approved' && '✅ Cevabın kilitlendi!'}
                {state.myAnswerStatus === 'rejected' && '🚫 Cevabın moderatör tarafından reddedildi.'}
              </div>
              {state.myAnswerText && (
                <p className="mt-1.5 text-sm text-purple-100/80">
                  Cevabın: <strong>{state.myAnswerText}</strong>
                </p>
              )}
              <p className="mt-2 text-xs text-purple-200/60">
                {state.submittedPlayerIds.length} kişi cevapladı
                {state.pendingModerationCount > 0 && ` • Onay bekleyen: ${state.pendingModerationCount}`}
              </p>
            </div>
          )}
        </>
      )}

      {(state.phase === 'review' || state.phase === 'reveal' || state.phase === 'finished') && (
        <div className="space-y-3">
          {state.phase === 'review' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFD166]/35 bg-[#FFD166]/10 p-3 text-xs font-bold text-[#FFD166]">
              <span>
                {isMod
                  ? mergeSourceId
                    ? 'Şimdi birleştirmek istediğin hedef cevaba dokun!'
                    : 'Aynı anlama gelen 2 cevaba sırayla dokunup Birleştir veya Sonuçları Aç!'
                  : 'Ece benzer cevapları inceliyor ve birleştiriyor...'}
              </span>
              {isMod && (
                <button
                  type="button"
                  onClick={() =>
                    void onModAction({ kind: 'common-mind:finalize', roundId: state.roundId })
                  }
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#06D6A0] px-3 text-xs font-extrabold text-[#081A14]"
                >
                  <Check className="h-4 w-4" /> Sonuçları Aç
                </button>
              )}
            </div>
          )}

          {state.groups.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#120926] p-4 text-center text-sm text-purple-200/70">
              Bu turda onaylanmış cevap bulunamadı.
            </div>
          ) : (
            <div className="space-y-2.5">
              {state.groups.map((grp) => {
                const isSelectedSource = mergeSourceId === grp.groupId;
                return (
                  <button
                    key={grp.groupId}
                    type="button"
                    disabled={!isMod || state.phase !== 'review'}
                    onClick={() => handleGroupClickForMerge(grp.groupId)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                      grp.isWinningGroup
                        ? 'border-[#06D6A0] bg-[#06D6A0]/20'
                        : isSelectedSource
                          ? 'border-[#FFD166] bg-[#FFD166]/20'
                          : 'border-white/15 bg-[#120926]'
                    } ${isMod && state.phase === 'review' ? 'hover:border-[#FFD166] cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-extrabold text-white">
                          {grp.displayText}
                        </span>
                        {isMod && state.phase === 'review' && (
                          <Merge className="h-3.5 w-3.5 text-[#FFD166]" />
                        )}
                      </div>
                      {grp.playerNicknames.length > 0 && (
                        <p className="mt-1 text-xs text-purple-200/75">
                          {grp.playerNicknames.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-display text-lg font-extrabold text-[#FFD166]">
                        {grp.count} kişi
                      </div>
                      {state.phase === 'reveal' && (
                        <div className="text-xs font-bold text-[#06D6A0]">
                          +{grp.pointsEach}p
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
