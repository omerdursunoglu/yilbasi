import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Check, Layers, Merge, X } from 'lucide-react';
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
  myNickname?: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  isMod: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
  onModAction: (action: ModActionInput) => Promise<ActionAck>;
}

export function CommonMindView({
  state,
  myNickname = null,
  serverNow,
  isPaused,
  isAfk,
  isMod,
  onAction,
  onModAction,
}: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const prevPhaseRef = useRef<CommonMindPublicState['phase']>(state.phase);
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setMergeSourceId(null);
    setText('');
    setError(null);
  }, [state.roundId]);

  useEffect(() => {
    if (state.phase === 'review' && prevPhaseRef.current !== 'review') {
      soundEngine.playWhoosh();
    }
    if (
      (state.phase === 'reveal' || state.phase === 'finished') &&
      revealedRoundRef.current !== state.roundId
    ) {
      revealedRoundRef.current = state.roundId;
      const inWinningGroup =
        myNickname !== null &&
        state.groups.some(
          (g) => g.isWinningGroup && g.playerNicknames.includes(myNickname)
        );
      if (inWinningGroup) {
        soundEngine.playSuccess();
      } else {
        soundEngine.playChime();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.roundId, state.groups, myNickname]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = text.trim();
    if (!trimmed) {
      soundEngine.playWrong();
      setError('Lütfen bir cevap yaz.');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'common-mind:submit',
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

  const handleGroupClickForMerge = (groupId: string) => {
    if (!isMod || state.phase !== 'review') return;
    if (!mergeSourceId) {
      soundEngine.playTap();
      setMergeSourceId(groupId);
      return;
    }
    if (mergeSourceId === groupId) {
      soundEngine.playRemove();
      setMergeSourceId(null);
      return;
    }
    soundEngine.playWhoosh();
    void onModAction({
      kind: 'common-mind:merge-groups',
      roundId: state.roundId,
      sourceGroupId: mergeSourceId,
      targetGroupId: groupId,
    });
    setMergeSourceId(null);
  };

  return (
    <div className="pink-stage-card space-y-6 rounded-3xl p-5 sm:p-8">
      <div className="space-y-1.5 border-b border-[#C91868]/12 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#C5DF3A] px-3 py-1 text-xs font-extrabold text-[#1A2603]">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ortak Zihin • Çoğunluğa Uy</span>
          </div>
          <span className="font-scoreboard rounded-xl bg-[#FDF0F6] px-2.5 py-1 text-xs font-extrabold text-[#5F2F48]">
            Tur {state.roundNumber} / {state.totalRounds}
          </span>
        </div>
        <p className="text-xs font-semibold text-[#7D4B65]">
          Çoğunlukla aynı cevabı yakala; en kalabalık grup puanları toplar.
        </p>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display text-2xl font-extrabold leading-snug text-[#240B18] sm:text-3xl">
        {state.prompt}
      </h2>

      {state.phase === 'answering' && (
        <>
          {state.myAnswerStatus === 'none' ? (
            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#5F2F48]">
                <label htmlFor="common-mind-input">Kısa Cevabın</label>
                <span className="font-scoreboard text-[11px] text-[#7D4B65]">
                  {text.length}/60
                </span>
              </div>
              <input
                id="common-mind-input"
                type="text"
                maxLength={60}
                disabled={isAfk || isPaused}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'common-mind-error' : undefined}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Aklına ilk gelen kısa cevabı yaz..."
                className="min-h-[52px] w-full rounded-2xl border-2 border-[#C91868]/20 bg-white px-4 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/75 focus:border-[#C91868]"
              />
              {error && (
                <div
                  id="common-mind-error"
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
                className="min-h-[52px] w-full rounded-2xl bg-[#C5DF3A] px-5 text-sm font-extrabold uppercase tracking-wider text-[#1A2603] shadow-sm transition hover:brightness-95 active:scale-[0.98] disabled:opacity-45"
              >
                {submitting ? 'Gönderiliyor...' : 'Gizli Cevabı Gönder'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-5 text-center">
              <div className="text-sm font-extrabold text-[#C91868]">
                {state.myAnswerStatus === 'pending-mod' && 'Cevabın Ece’nin ön-onayında...'}
                {state.myAnswerStatus === 'approved' && 'Cevabın kilitlendi!'}
                {state.myAnswerStatus === 'rejected' && 'Cevabın moderatör tarafından reddedildi.'}
              </div>
              {state.myAnswerText && (
                <p className="mt-2 text-base font-bold text-[#240B18]">
                  Cevabın: <strong className="text-[#C91868]">{state.myAnswerText}</strong>
                </p>
              )}
              <p className="font-scoreboard mt-2.5 text-xs font-bold text-[#5F2F48]">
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#9FB922] bg-[#ECF5B8] p-3.5 text-xs font-extrabold text-[#1A2603]">
              <span>
                {isMod
                  ? mergeSourceId
                    ? 'Hedef cevaba dokunarak birleştir (veya iptal et).'
                    : 'Aynı anlama gelen 2 cevaba sırayla dokunup Birleştir veya Sonuçları Aç'
                  : 'Ece benzer cevapları inceliyor ve birleştiriyor...'}
              </span>
              {isMod && (
                <div className="flex items-center gap-2">
                  {mergeSourceId && (
                    <button
                      type="button"
                      onClick={() => setMergeSourceId(null)}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#1A2603]/25 bg-white px-3 text-xs font-extrabold text-[#240B18]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" /> Seçimi İptal Et
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playChime();
                      void onModAction({ kind: 'common-mind:finalize', roundId: state.roundId });
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0C7A4D] px-3.5 text-xs font-extrabold uppercase text-white transition active:scale-95"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" /> Sonuçları Aç
                  </button>
                </div>
              )}
            </div>
          )}

          {state.groups.length === 0 ? (
            <div className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-5 text-center text-sm font-semibold text-[#5F2F48]">
              Bu turda onaylanmış cevap bulunamadı.
            </div>
          ) : (
            <div className="space-y-2.5">
              {state.groups.map((grp) => {
                const isSelectedSource = mergeSourceId === grp.groupId;
                const canMerge = isMod && state.phase === 'review';
                const cardClass = `flex w-full items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition ${
                  grp.isWinningGroup
                    ? 'border-[#0C7A4D] bg-[#D8F8EA]'
                    : isSelectedSource
                      ? 'border-[#C91868] bg-[#FCE9F2]'
                      : 'border-[#C91868]/15 bg-white'
                } ${canMerge ? 'cursor-pointer hover:border-[#C91868] active:scale-[0.98]' : ''}`;

                const inner = (
                  <>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-lg font-extrabold text-[#240B18]">
                          {grp.displayText}
                        </span>
                        {canMerge && (
                          <Merge className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
                        )}
                      </div>
                      {grp.playerNicknames.length > 0 && (
                        <p className="mt-1 text-xs font-semibold text-[#5F2F48]">
                          {grp.playerNicknames.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-scoreboard text-lg font-extrabold text-[#C91868]">
                        {grp.count} kişi
                      </div>
                      {state.phase === 'reveal' && (
                        <div className="font-scoreboard text-xs font-extrabold text-[#0C7A4D]">
                          +{grp.pointsEach}p
                        </div>
                      )}
                    </div>
                  </>
                );

                return canMerge ? (
                  <button
                    key={grp.groupId}
                    type="button"
                    onClick={() => handleGroupClickForMerge(grp.groupId)}
                    className={cardClass}
                  >
                    {inner}
                  </button>
                ) : (
                  <div key={grp.groupId} className={cardClass}>
                    {inner}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
