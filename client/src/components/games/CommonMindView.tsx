import { useEffect, useState, type FormEvent } from 'react';
import { Check, Layers, Merge } from 'lucide-react';
import type {
  ActionAck,
  CommonMindPublicState,
  GameActionInput,
  ModActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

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
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'common-mind:submit',
      roundId: state.roundId,
      text: text.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setText('');
    }
  };

  const handleGroupClickForMerge = (groupId: string) => {
    if (!isMod || state.phase !== 'review') return;
    soundEngine.playPop();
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
    <div className="vip-stage-card space-y-6 rounded-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#C8FF00]">
          <Layers className="h-4 w-4" />
          <span>Ortak Zihin • Çoğunluğa Uy</span>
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

      <h2 className="font-display text-2xl font-extrabold leading-tight text-[#F8F5EE] sm:text-3xl">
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
                className="min-h-[52px] w-full rounded-xl border border-[#F8F5EE]/15 bg-[#08080A] px-4 text-base font-semibold text-[#F8F5EE] placeholder:text-[#9A958E] focus:border-[#C8FF00] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !text.trim() || isAfk || isPaused}
                className="min-h-[52px] w-full rounded-xl bg-[#C8FF00] px-5 text-sm font-extrabold uppercase tracking-wider text-[#08080A] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-45"
              >
                {submitting ? 'Gönderiliyor...' : 'Gizli Cevabı Gönder'}
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-[#F8F5EE]/12 bg-[#111115] p-5 text-center">
              <div className="text-sm font-extrabold text-[#F4C95D]">
                {state.myAnswerStatus === 'pending-mod' && 'Cevabın Ece’nin ön-onayında...'}
                {state.myAnswerStatus === 'approved' && 'Cevabın kilitlendi!'}
                {state.myAnswerStatus === 'rejected' && 'Cevabın moderatör tarafından reddedildi.'}
              </div>
              {state.myAnswerText && (
                <p className="mt-2 text-base font-medium text-[#F8F5EE]">
                  Cevabın: <strong className="text-[#C8FF00]">{state.myAnswerText}</strong>
                </p>
              )}
              <p className="font-scoreboard mt-2.5 text-xs text-[#B8B4AC]">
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/10 p-3.5 text-xs font-bold text-[#F4C95D]">
              <span>
                {isMod
                  ? mergeSourceId
                    ? 'Şimdi birleştirmek istediğin hedef cevaba dokun!'
                    : 'Aynı anlama gelen 2 cevaba sırayla dokunup Birleştir veya Sonuçları Aç'
                  : 'Ece benzer cevapları inceliyor ve birleştiriyor...'}
              </span>
              {isMod && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playChime();
                    void onModAction({ kind: 'common-mind:finalize', roundId: state.roundId });
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#22E58B] px-3.5 text-xs font-extrabold uppercase text-[#08080A] transition active:scale-95"
                >
                  <Check className="h-4 w-4" /> Sonuçları Aç
                </button>
              )}
            </div>
          )}

          {state.groups.length === 0 ? (
            <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-5 text-center text-sm text-[#B8B4AC]">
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
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition active:scale-[0.98] ${
                      grp.isWinningGroup
                        ? 'border-[#22E58B] bg-[#22E58B]/14'
                        : isSelectedSource
                          ? 'border-[#F4C95D] bg-[#F4C95D]/14'
                          : 'border-[#F8F5EE]/12 bg-[#111115]'
                    } ${isMod && state.phase === 'review' ? 'cursor-pointer hover:border-[#F4C95D]' : 'cursor-default'}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-lg font-extrabold text-[#F8F5EE]">
                          {grp.displayText}
                        </span>
                        {isMod && state.phase === 'review' && (
                          <Merge className="h-4 w-4 text-[#F4C95D]" />
                        )}
                      </div>
                      {grp.playerNicknames.length > 0 && (
                        <p className="mt-1 text-xs text-[#B8B4AC]">
                          {grp.playerNicknames.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-scoreboard text-lg font-extrabold text-[#F4C95D]">
                        {grp.count} kişi
                      </div>
                      {state.phase === 'reveal' && (
                        <div className="font-scoreboard text-xs font-bold text-[#22E58B]">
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
