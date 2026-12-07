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
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF7C9] px-3 py-1 text-xs font-extrabold text-[#4F6603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ortak Zihin</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <h2 className="font-display break-words text-xl font-extrabold leading-snug text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl md:text-3xl">
        {state.prompt}
      </h2>

      {state.phase === 'answering' && (
        <>
          {state.myAnswerStatus === 'none' ? (
            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
                <label htmlFor="common-mind-input">Kısa Cevabın</label>
                <span className="font-scoreboard text-[11px] text-[#7D4B65] dark:text-[#B488A0]">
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
                className="candy-input min-h-[52px] w-full rounded-2xl px-4 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
              />
              {error && (
                <div
                  id="common-mind-error"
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
                className="min-h-[52px] w-full rounded-2xl bg-[#C5DF3A] px-5 text-sm font-extrabold text-[#1A2603] transition hover:brightness-95 active:scale-[0.98] disabled:opacity-45"
              >
                {submitting ? 'Gönderiliyor...' : 'Cevabı Gönder'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-[#FDF2F7] p-5 text-center dark:bg-[#2B1422]">
              <div className="text-sm font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                {state.myAnswerStatus === 'pending-mod' && 'Cevabın onay bekliyor...'}
                {state.myAnswerStatus === 'approved' && 'Cevabın kilitlendi!'}
                {state.myAnswerStatus === 'rejected' && 'Cevabın moderatör tarafından reddedildi.'}
              </div>
              {state.myAnswerText && (
                <p className="mt-2 text-base font-bold text-[#240B18] dark:text-[#FCEEF5]">
                  Cevabın:{' '}
                  <strong className="text-[#C91868] dark:text-[#FF6BB0]">{state.myAnswerText}</strong>
                </p>
              )}
              <p className="font-scoreboard mt-2.5 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
                {state.submittedPlayerIds.length} kişi cevapladı
                {state.pendingModerationCount > 0 && ` • ${state.pendingModerationCount} onay bekliyor`}
              </p>
            </div>
          )}
        </>
      )}

      {(state.phase === 'review' || state.phase === 'reveal' || state.phase === 'finished') && (
        <div className="space-y-3">
          {state.phase === 'review' && (
            <div className="flex flex-col items-stretch gap-2.5 rounded-2xl bg-[#EAF4B6] p-3.5 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <span>
                {isMod
                  ? mergeSourceId
                    ? 'Birleştirmek için hedef cevaba dokun.'
                    : 'Aynı anlama gelen 2 cevaba sırayla dokunup birleştir.'
                  : 'Cevaplar inceleniyor...'}
              </span>
              {isMod && (
                <div className="flex items-center gap-2">
                  {mergeSourceId && (
                    <button
                      type="button"
                      onClick={() => setMergeSourceId(null)}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-white px-3 text-xs font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" /> İptal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playChime();
                      void onModAction({ kind: 'common-mind:finalize', roundId: state.roundId });
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0C7A4D] px-3.5 text-xs font-extrabold text-white transition active:scale-95"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" /> Sonuçları Aç
                  </button>
                </div>
              )}
            </div>
          )}

          {state.groups.length === 0 ? (
            <div className="rounded-2xl bg-[#FDF2F7] p-5 text-center text-sm font-semibold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
              Bu turda onaylanmış cevap bulunamadı.
            </div>
          ) : (
            <div className="space-y-2.5">
              {state.groups.map((grp) => {
                const isSelectedSource = mergeSourceId === grp.groupId;
                const canMerge = isMod && state.phase === 'review';
                const cardClass = `flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left transition ${
                  grp.isWinningGroup
                    ? 'bg-[#DDF6EB] ring-2 ring-[#0C7A4D] dark:bg-[#0D3826] dark:ring-[#34D399]'
                    : isSelectedSource
                      ? 'bg-[#FCE2EE] ring-2 ring-[#C91868] dark:bg-[#471F36] dark:ring-[#FF6BB0]'
                      : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                } ${canMerge ? 'cursor-pointer hover:bg-[#FCE2EE] active:scale-[0.98] dark:hover:bg-[#381B2C]' : ''}`;

                const inner = (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display min-w-0 break-words text-base font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-lg">
                          {grp.displayText}
                        </span>
                        {canMerge && (
                          <Merge className="h-4 w-4 shrink-0 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
                        )}
                      </div>
                      {grp.playerNicknames.length > 0 && (
                        <p className="mt-1 break-words text-xs font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                          {grp.playerNicknames.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-scoreboard text-lg font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                        {grp.count} kişi
                      </div>
                      {state.phase === 'reveal' && (
                        <div className="font-scoreboard text-xs font-extrabold text-[#0C7A4D] dark:text-[#34D399]">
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
